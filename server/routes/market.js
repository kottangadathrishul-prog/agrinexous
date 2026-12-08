const express = require('express');
const crypto = require('crypto');
const { CROP_CATALOG } = require('../data/cropCatalog');
const { createAuthMiddleware } = require('../services/auth');
const { recalculateCropDailyAverage } = require('../services/pricing');
const { dispatchPriceAlerts } = require('../services/notifications');

function createMarketRouter(store) {
  const router = express.Router();
  const requireBuyer = createAuthMiddleware(store, 'buyer');
  const requireFarmer = createAuthMiddleware(store, 'farmer');

  router.get('/market/summary', (req, res) => {
    const state = store.getState();
    const { cropId, season } = req.query;

    const buyerMap = new Map((state.buyers || []).map((b) => [b.id, b]));
    let listings = (state.buyerListings || [])
      .filter((l) => l.active !== false)
      .map((l) => {
        const b = buyerMap.get(l.buyerId);
        return {
          ...l,
          buyerPhone: b?.phone || '',
          buyerEmail: b?.email || '',
        };
      });
    if (cropId) listings = listings.filter((l) => l.cropId === cropId);
    if (season && season !== 'All') listings = listings.filter((l) => l.season === season);

    const summaries = Object.values(state.cropMarketStats || {}).filter((s) =>
      cropId ? s.cropId === cropId : true
    );

    res.json({
      summaries,
      listings,
      farmerCount: (state.farmers || []).length,
      buyers: (state.buyers || []).map((b) => ({
        id: b.id,
        name: b.name,
        phone: b.phone,
        email: b.email,
        shopName: b.shopName,
        buyerCategory: b.buyerCategory,
        buyerOptions: b.buyerOptions,
        place: b.place,
      })),
    });
  });

  router.get('/market/listings', (req, res) => {
    const state = store.getState();
    const { cropId, season, buyerId } = req.query;
    let listings = (state.buyerListings || []).filter((l) => l.active !== false);
    if (cropId) listings = listings.filter((l) => l.cropId === cropId);
    if (season && season !== 'All') listings = listings.filter((l) => l.season === season);
    if (buyerId) listings = listings.filter((l) => l.buyerId === buyerId);
    res.json({ listings });
  });

  router.get('/buyer/listings', requireBuyer, (req, res) => {
    const state = store.getState();
    const listings = (state.buyerListings || []).filter((l) => l.buyerId === req.user.id);
    res.json({ listings });
  });

  router.post('/buyer/listings', requireBuyer, async (req, res) => {
    try {
      const {
        cropId,
        cropName,
        grade = 'FAQ / Standard Grade',
        season,
        pricePerQuintal,
        minQtyQuintals = 1,
        maxQtyQuintals = 100,
        notes = '',
      } = req.body || {};

      const catalog = CROP_CATALOG.find((c) => c.id === cropId);
      const resolvedCropName = catalog?.name || cropName;
      const numericPrice = Number(pricePerQuintal);

      if (!resolvedCropName || !season || !numericPrice || numericPrice <= 0) {
        return res.status(400).json({
          error: 'Valid crop, selling season, and positive asking price are required.',
        });
      }

      const resolvedCropId = catalog?.id || cropId || resolvedCropName.toLowerCase().replace(/\s+/g, '-');
      const today = new Date().toISOString().slice(0, 10);
      const nowIso = new Date().toISOString();

      const outcome = await store.update(async (db) => {
        const buyer = db.buyers.find((b) => b.id === req.user.id);
        const buyerLocation = [
          buyer.place?.taluk,
          buyer.place?.district,
          buyer.place?.state,
        ]
          .filter(Boolean)
          .join(', ');

        // If this buyer already has a listing for same crop+season+grade, update it; otherwise insert new
        let existing = db.buyerListings.find(
          (l) =>
            l.buyerId === buyer.id &&
            l.cropId === resolvedCropId &&
            l.season === season &&
            l.grade === String(grade).trim()
        );

        let isUpdate = false;
        if (existing) {
          isUpdate = true;
          existing.previousQuotePrice = existing.pricePerQuintal;
          existing.pricePerQuintal = numericPrice;
          existing.minQtyQuintals = Number(minQtyQuintals || 1);
          existing.maxQtyQuintals = Number(maxQtyQuintals || 100);
          existing.notes = String(notes).trim();
          existing.active = true;
          existing.priceDate = today;
          existing.updatedAt = nowIso;
          existing.buyerLocation = buyerLocation;
          existing.shopName = buyer.shopName;
        } else {
          existing = {
            id: `listing-${crypto.randomUUID()}`,
            buyerId: buyer.id,
            buyerName: buyer.name,
            shopName: buyer.shopName,
            buyerLocation,
            cropId: resolvedCropId,
            cropName: resolvedCropName,
            grade: String(grade).trim(),
            season: String(season).trim(),
            pricePerQuintal: numericPrice,
            minQtyQuintals: Number(minQtyQuintals || 1),
            maxQtyQuintals: Number(maxQtyQuintals || 100),
            notes: String(notes).trim(),
            active: true,
            priceDate: today,
            updatedAt: nowIso,
          };
          db.buyerListings.unshift(existing);
        }

        const pricingResult = recalculateCropDailyAverage(db, {
          cropId: resolvedCropId,
          cropName: resolvedCropName,
          triggeredByShop: buyer.shopName,
          season,
        });

        const notifications = await dispatchPriceAlerts(db, {
          cropId: resolvedCropId,
          cropName: resolvedCropName,
          season,
          buyer,
          listing: existing,
          priceSummary: pricingResult.summary,
          isUpdate,
        });

        return {
          listing: existing,
          marketSummary: pricingResult.summary,
          notificationsSent: notifications.length,
          notifications,
        };
      });

      res.status(201).json(outcome);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  router.patch('/buyer/listings/:id', requireBuyer, async (req, res) => {
    try {
      const { pricePerQuintal, season, grade, minQtyQuintals, maxQtyQuintals, notes, active } =
        req.body || {};

      const outcome = await store.update(async (db) => {
        const listing = db.buyerListings.find(
          (l) => l.id === req.params.id && l.buyerId === req.user.id
        );
        if (!listing) return { notFound: true };

        const buyer = db.buyers.find((b) => b.id === req.user.id);
        const oldPrice = listing.pricePerQuintal;

        if (pricePerQuintal !== undefined && Number(pricePerQuintal) > 0) {
          listing.previousQuotePrice = oldPrice;
          listing.pricePerQuintal = Number(pricePerQuintal);
        }
        if (season !== undefined) listing.season = String(season).trim();
        if (grade !== undefined) listing.grade = String(grade).trim();
        if (minQtyQuintals !== undefined) listing.minQtyQuintals = Number(minQtyQuintals);
        if (maxQtyQuintals !== undefined) listing.maxQtyQuintals = Number(maxQtyQuintals);
        if (notes !== undefined) listing.notes = String(notes).trim();
        if (active !== undefined) listing.active = Boolean(active);

        listing.priceDate = new Date().toISOString().slice(0, 10);
        listing.updatedAt = new Date().toISOString();

        const pricingResult = recalculateCropDailyAverage(db, {
          cropId: listing.cropId,
          cropName: listing.cropName,
          triggeredByShop: buyer.shopName,
          season: listing.season,
        });

        let notifications = [];
        if (listing.active && (pricePerQuintal !== undefined || pricingResult.priceChanged)) {
          notifications = await dispatchPriceAlerts(db, {
            cropId: listing.cropId,
            cropName: listing.cropName,
            season: listing.season,
            buyer,
            listing,
            priceSummary: pricingResult.summary,
            isUpdate: true,
          });
        }

        return {
          listing,
          marketSummary: pricingResult.summary,
          notificationsSent: notifications.length,
        };
      });

      if (outcome.notFound) {
        return res.status(404).json({ error: 'Listing not found.' });
      }
      res.json(outcome);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  router.delete('/buyer/listings/:id', requireBuyer, async (req, res) => {
    const outcome = await store.update((db) => {
      const idx = db.buyerListings.findIndex(
        (l) => l.id === req.params.id && l.buyerId === req.user.id
      );
      if (idx === -1) return null;
      const [removed] = db.buyerListings.splice(idx, 1);
      const pricingResult = recalculateCropDailyAverage(db, {
        cropId: removed.cropId,
        cropName: removed.cropName,
        triggeredByShop: req.user.shopName,
        season: removed.season,
      });
      return { ok: true, marketSummary: pricingResult.summary };
    });

    if (!outcome) {
      return res.status(404).json({ error: 'Listing not found.' });
    }
    res.json(outcome);
  });

  router.get('/farmer/notifications', requireFarmer, (req, res) => {
    const state = store.getState();
    const { channel } = req.query;
    let items = (state.notifications || []).filter((n) => n.farmerId === req.user.id);
    if (channel && ['whatsapp', 'sms', 'email'].includes(channel)) {
      items = items.filter((n) => n.channel === channel);
    }
    const unreadCount = (state.notifications || []).filter(
      (n) => n.farmerId === req.user.id && !n.read
    ).length;
    res.json({ notifications: items, unreadCount });
  });

  router.post('/farmer/notifications/read-all', requireFarmer, async (req, res) => {
    await store.update((db) => {
      for (const n of db.notifications) {
        if (n.farmerId === req.user.id) {
          n.read = true;
        }
      }
    });
    res.json({ ok: true });
  });

  // Farmer <-> Buyer Direct Sell Inquiries
  router.get('/farmer/inquiries', requireFarmer, (req, res) => {
    const state = store.getState();
    const inquiries = (state.sellInquiries || []).filter((i) => i.farmerId === req.user.id);
    res.json({ inquiries });
  });

  router.post('/farmer/inquiries', requireFarmer, async (req, res) => {
    try {
      const {
        listingId,
        buyerId,
        cropId,
        cropName,
        season = 'Rabi (Winter)',
        quantityQuintals,
        preferredPickupDate = '',
        contactChannel = 'whatsapp',
        message = '',
      } = req.body || {};

      const qty = Number(quantityQuintals);
      if (!qty || qty <= 0) {
        return res.status(400).json({ error: 'Please enter a valid crop quantity in Quintals.' });
      }

      const outcome = await store.update((db) => {
        const listing = listingId
          ? db.buyerListings.find((l) => l.id === listingId)
          : null;
        const resolvedBuyerId = listing?.buyerId || buyerId;
        const buyer = db.buyers.find((b) => b.id === resolvedBuyerId);
        if (!buyer) {
          return { errorStatus: 404, error: 'Selected buyer shop not found.' };
        }

        const farmerPlace = [
          req.user.place?.taluk,
          req.user.place?.district,
          req.user.place?.state,
        ]
          .filter(Boolean)
          .join(', ') + (req.user.place?.pincode ? ` (${req.user.place.pincode})` : '');

        const nowIso = new Date().toISOString();
        const inquiry = {
          id: `inq-${crypto.randomUUID()}`,
          farmerId: req.user.id,
          farmerName: req.user.name,
          farmerPhone: req.user.phone,
          farmerEmail: req.user.email,
          farmerPlace,
          buyerId: buyer.id,
          buyerName: buyer.name,
          shopName: buyer.shopName,
          buyerPhone: buyer.phone,
          buyerEmail: buyer.email,
          listingId: listing?.id || '',
          cropId: listing?.cropId || cropId || 'custom',
          cropName: listing?.cropName || cropName || 'Crop',
          season: listing?.season || season,
          quantityQuintals: qty,
          quotedPricePerQuintal: listing?.pricePerQuintal || 0,
          preferredPickupDate: String(preferredPickupDate || '').trim(),
          contactChannel,
          message: String(message || '').trim(),
          status: 'pending',
          buyerReply: '',
          createdAt: nowIso,
          updatedAt: nowIso,
        };

        if (!Array.isArray(db.sellInquiries)) db.sellInquiries = [];
        db.sellInquiries.unshift(inquiry);
        return { inquiry };
      });

      if (outcome.error) {
        return res.status(outcome.errorStatus).json({ error: outcome.error });
      }
      res.status(201).json(outcome);
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  router.get('/buyer/inquiries', requireBuyer, (req, res) => {
    const state = store.getState();
    const inquiries = (state.sellInquiries || []).filter((i) => i.buyerId === req.user.id);
    res.json({ inquiries });
  });

  router.patch('/buyer/inquiries/:id', requireBuyer, async (req, res) => {
    try {
      const { status, buyerReply = '' } = req.body || {};
      const allowed = ['pending', 'accepted', 'scheduled', 'completed', 'declined'];
      if (status && !allowed.includes(status)) {
        return res.status(400).json({ error: 'Invalid inquiry status.' });
      }

      const outcome = await store.update((db) => {
        const inq = (db.sellInquiries || []).find(
          (i) => i.id === req.params.id && i.buyerId === req.user.id
        );
        if (!inq) return null;

        if (status) inq.status = status;
        if (buyerReply !== undefined) inq.buyerReply = String(buyerReply).trim();
        inq.updatedAt = new Date().toISOString();

        // Notify the farmer of the buyer's response
        const farmer = db.farmers.find((f) => f.id === inq.farmerId);
        if (farmer) {
          const text = `Agrinexous Trade Update: ${req.user.shopName} marked your sell request for ${inq.quantityQuintals} Qtl of ${inq.cropName} as "${inq.status.toUpperCase()}". ${inq.buyerReply ? `Message: ${inq.buyerReply}` : ''}`;
          db.notifications.unshift({
            id: `notif-${crypto.randomUUID()}`,
            farmerId: farmer.id,
            farmerName: farmer.name,
            recipientPhone: farmer.phone,
            recipientEmail: farmer.email,
            channel: inq.contactChannel === 'email' ? 'email' : inq.contactChannel === 'sms' ? 'sms' : 'whatsapp',
            cropId: inq.cropId,
            cropName: inq.cropName,
            season: inq.season,
            buyerShopName: req.user.shopName,
            buyerLocation: [req.user.place?.taluk, req.user.place?.district].filter(Boolean).join(', '),
            buyerPrice: inq.quotedPricePerQuintal,
            previousAverage: inq.quotedPricePerQuintal,
            newAverage: inq.quotedPricePerQuintal,
            delta: 0,
            deltaPercent: 0,
            direction: 'unchanged',
            message: text,
            status: 'simulated_delivered',
            read: false,
            createdAt: new Date().toISOString(),
          });
        }

        return inq;
      });

      if (!outcome) {
        return res.status(404).json({ error: 'Sell inquiry not found.' });
      }
      res.json({ inquiry: outcome });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  return router;
}

module.exports = {
  createMarketRouter,
};
