const express = require('express');
const crypto = require('crypto');
const {
  normalizePhone,
  generateOtpCode,
  signToken,
  sendTwilioSmsIfConfigured,
  createAuthMiddleware,
} = require('../services/auth');

function createAuthRouter(store) {
  const router = express.Router();
  const requireAnyUser = createAuthMiddleware(store);

  router.post('/request-otp', async (req, res) => {
    try {
      const { phone, role, purpose = 'login' } = req.body || {};
      if (!['farmer', 'buyer'].includes(role)) {
        return res.status(400).json({ error: 'Role must be either farmer or buyer.' });
      }
      const normalized = normalizePhone(phone);
      if (!normalized || normalized.length < 8) {
        return res.status(400).json({ error: 'Please enter a valid phone number.' });
      }

      const state = store.getState();
      const collection = role === 'farmer' ? state.farmers : state.buyers;
      const existing = collection.find((u) => u.phone === normalized);

      if (purpose === 'login' && !existing) {
        return res.status(404).json({
          error: `No ${role} account found for ${normalized}. Please register first.`,
        });
      }
      if (purpose === 'register' && existing) {
        return res.status(409).json({
          error: `A ${role} account already exists for ${normalized}. Please sign in instead.`,
        });
      }

      const code = generateOtpCode();
      const expiresAt = Date.now() + 10 * 60 * 1000;

      await store.update((db) => {
        db.otps = (db.otps || []).filter(
          (o) => !(o.phone === normalized && o.role === role) && o.expiresAt > Date.now()
        );
        db.otps.push({
          id: `otp-${crypto.randomUUID()}`,
          phone: normalized,
          role,
          purpose,
          code,
          expiresAt,
          createdAt: new Date().toISOString(),
        });
      });

      const smsResult = await sendTwilioSmsIfConfigured(
        normalized,
        `Your Agrinexous ${role} OTP is ${code}. Valid for 10 minutes.`
      );

      const response = {
        ok: true,
        phone: normalized,
        role,
        expiresInSeconds: 600,
        deliveryMode: smsResult.mode,
      };
      if (smsResult.mode === 'simulator' || process.env.NODE_ENV !== 'production') {
        response.demoOtp = code;
      }
      return res.json(response);
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  });

  function consumeOtp(db, phone, role, otpCode) {
    const idx = (db.otps || []).findIndex(
      (o) =>
        o.phone === phone &&
        o.role === role &&
        String(o.code) === String(otpCode).trim() &&
        o.expiresAt > Date.now()
    );
    if (idx === -1) return false;
    db.otps.splice(idx, 1);
    return true;
  }

  router.post('/farmer/register', async (req, res) => {
    try {
      const { name, phone, email, otpCode, farmerConfirmed, place, notifyChannels } = req.body || {};
      const normalized = normalizePhone(phone);

      if (!farmerConfirmed) {
        return res.status(400).json({
          error: 'Please confirm that you are registering as a Farmer (Seller).',
        });
      }
      if (!name || !normalized || !email) {
        return res.status(400).json({ error: 'Name, phone number, and email are required.' });
      }
      if (
        !place ||
        !place.nation ||
        !place.state ||
        !place.district ||
        !place.taluk ||
        !place.pincode
      ) {
        return res.status(400).json({
          error: 'Complete place details (Nation, State, District, Taluk, and Pincode) are required.',
        });
      }
      if (!otpCode) {
        return res.status(400).json({ error: 'Phone OTP code is required to complete registration.' });
      }

      const result = await store.update((db) => {
        if (db.farmers.some((f) => f.phone === normalized)) {
          return { errorStatus: 409, error: 'Farmer with this phone number is already registered.' };
        }
        if (!consumeOtp(db, normalized, 'farmer', otpCode)) {
          return { errorStatus: 400, error: 'Invalid or expired OTP code.' };
        }

        const farmer = {
          id: `farmer-${crypto.randomUUID()}`,
          role: 'farmer',
          name: String(name).trim(),
          phone: normalized,
          email: String(email).trim(),
          farmerConfirmed: true,
          place: {
            nation: String(place.nation).trim(),
            state: String(place.state).trim(),
            district: String(place.district).trim(),
            taluk: String(place.taluk).trim(),
            pincode: String(place.pincode).trim(),
            lat: place.lat != null ? Number(place.lat) : null,
            lng: place.lng != null ? Number(place.lng) : null,
          },
          notifyChannels: {
            whatsapp: notifyChannels?.whatsapp !== false,
            sms: notifyChannels?.sms !== false,
            email: notifyChannels?.email !== false,
          },
          createdAt: new Date().toISOString(),
        };

        db.farmers.push(farmer);
        return { farmer };
      });

      if (result.error) {
        return res.status(result.errorStatus).json({ error: result.error });
      }

      const token = signToken({ sub: result.farmer.id, role: 'farmer', phone: result.farmer.phone });
      return res.status(201).json({ token, user: result.farmer });
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  });

  router.post('/farmer/login', async (req, res) => {
    try {
      const { phone, otpCode, farmerConfirmed } = req.body || {};
      const normalized = normalizePhone(phone);

      if (!farmerConfirmed) {
        return res.status(400).json({
          error: 'Please confirm the Farmer (Seller) option to access the Farmer Dashboard.',
        });
      }
      if (!normalized || !otpCode) {
        return res.status(400).json({ error: 'Phone number and OTP code are required.' });
      }

      const result = await store.update((db) => {
        const farmer = db.farmers.find((f) => f.phone === normalized);
        if (!farmer) {
          return { errorStatus: 404, error: 'Farmer account not found. Please register first.' };
        }
        if (!consumeOtp(db, normalized, 'farmer', otpCode)) {
          return { errorStatus: 400, error: 'Invalid or expired OTP code.' };
        }
        farmer.farmerConfirmed = true;
        return { farmer };
      });

      if (result.error) {
        return res.status(result.errorStatus).json({ error: result.error });
      }

      const token = signToken({ sub: result.farmer.id, role: 'farmer', phone: result.farmer.phone });
      return res.json({ token, user: result.farmer });
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  });

  router.post('/buyer/register', async (req, res) => {
    try {
      const {
        name,
        phone,
        email,
        otpCode,
        shopName,
        buyerCategory,
        buyerOptions,
        place,
      } = req.body || {};
      const normalized = normalizePhone(phone);

      if (!name || !normalized || !shopName) {
        return res.status(400).json({
          error: 'Buyer name, phone number, and Shop Name are required.',
        });
      }
      if (!place || !place.district || !place.state) {
        return res.status(400).json({
          error: 'Current location (at least State & District or GPS coordinates) is required.',
        });
      }
      if (!otpCode) {
        return res.status(400).json({ error: 'Phone OTP code is required.' });
      }

      const result = await store.update((db) => {
        if (db.buyers.some((b) => b.phone === normalized)) {
          return { errorStatus: 409, error: 'Buyer with this phone number is already registered.' };
        }
        if (!consumeOtp(db, normalized, 'buyer', otpCode)) {
          return { errorStatus: 400, error: 'Invalid or expired OTP code.' };
        }

        const buyer = {
          id: `buyer-${crypto.randomUUID()}`,
          role: 'buyer',
          name: String(name).trim(),
          phone: normalized,
          email: email ? String(email).trim() : '',
          shopName: String(shopName).trim(),
          buyerCategory: buyerCategory ? String(buyerCategory).trim() : 'Wholesale Mandi Trader',
          buyerOptions: Array.isArray(buyerOptions) ? buyerOptions : [],
          place: {
            nation: String(place.nation || 'India').trim(),
            state: String(place.state).trim(),
            district: String(place.district).trim(),
            taluk: String(place.taluk || '').trim(),
            pincode: String(place.pincode || '').trim(),
            addressLine: String(place.addressLine || '').trim(),
            lat: place.lat != null ? Number(place.lat) : null,
            lng: place.lng != null ? Number(place.lng) : null,
          },
          createdAt: new Date().toISOString(),
        };

        db.buyers.push(buyer);
        return { buyer };
      });

      if (result.error) {
        return res.status(result.errorStatus).json({ error: result.error });
      }

      const token = signToken({ sub: result.buyer.id, role: 'buyer', phone: result.buyer.phone });
      return res.status(201).json({ token, user: result.buyer });
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  });

  router.post('/buyer/login', async (req, res) => {
    try {
      const { phone, otpCode } = req.body || {};
      const normalized = normalizePhone(phone);

      if (!normalized || !otpCode) {
        return res.status(400).json({ error: 'Phone number and OTP code are required.' });
      }

      const result = await store.update((db) => {
        const buyer = db.buyers.find((b) => b.phone === normalized);
        if (!buyer) {
          return { errorStatus: 404, error: 'Buyer account not found. Please register first.' };
        }
        if (!consumeOtp(db, normalized, 'buyer', otpCode)) {
          return { errorStatus: 400, error: 'Invalid or expired OTP code.' };
        }
        return { buyer };
      });

      if (result.error) {
        return res.status(result.errorStatus).json({ error: result.error });
      }

      const token = signToken({ sub: result.buyer.id, role: 'buyer', phone: result.buyer.phone });
      return res.json({ token, user: result.buyer });
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  });

  router.get('/me', requireAnyUser, (req, res) => {
    return res.json({ user: req.user });
  });

  router.patch('/profile', requireAnyUser, async (req, res) => {
    try {
      const updates = req.body || {};
      const updatedUser = await store.update((db) => {
        const collection = req.user.role === 'farmer' ? db.farmers : db.buyers;
        const user = collection.find((u) => u.id === req.user.id);
        if (!user) return null;

        if (updates.name) user.name = String(updates.name).trim();
        if (updates.email !== undefined) user.email = String(updates.email).trim();
        if (updates.place && typeof updates.place === 'object') {
          user.place = { ...user.place, ...updates.place };
        }
        if (req.user.role === 'farmer' && updates.notifyChannels) {
          user.notifyChannels = { ...user.notifyChannels, ...updates.notifyChannels };
        }
        if (req.user.role === 'buyer') {
          if (updates.shopName) user.shopName = String(updates.shopName).trim();
          if (updates.buyerCategory) user.buyerCategory = String(updates.buyerCategory).trim();
          if (Array.isArray(updates.buyerOptions)) user.buyerOptions = updates.buyerOptions;
        }
        return user;
      });
      return res.json({ user: updatedUser });
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  });

  return router;
}

module.exports = {
  createAuthRouter,
};
