const crypto = require('crypto');

const AUTH_SECRET = process.env.AUTH_SECRET || 'agrinexous-local-dev-secret-change-in-production';

function normalizePhone(rawPhone) {
  if (!rawPhone) return '';
  const trimmed = String(rawPhone).trim();
  const hasPlus = trimmed.startsWith('+');
  const digits = trimmed.replace(/\D/g, '');
  if (!digits) return '';
  if (hasPlus) return `+${digits}`;
  if (digits.length === 10) return `+91${digits}`;
  return `+${digits}`;
}

function generateOtpCode() {
  return String(crypto.randomInt(100000, 999999));
}

function signToken(payload, expiresInSeconds = 7 * 24 * 3600) {
  const header = Buffer.from(JSON.stringify({ alg: 'HS256', typ: 'JWT' })).toString('base64url');
  const body = Buffer.from(
    JSON.stringify({
      ...payload,
      iat: Math.floor(Date.now() / 1000),
      exp: Math.floor(Date.now() / 1000) + expiresInSeconds,
    })
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', AUTH_SECRET).update(`${header}.${body}`).digest('base64url');
  return `${header}.${body}.${sig}`;
}

function verifyToken(token) {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [header, body, sig] = parts;
  const expected = crypto.createHmac('sha256', AUTH_SECRET).update(`${header}.${body}`).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expected);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
    if (parsed.exp && parsed.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

const { getEffectiveIntegrations } = require('./integrations');

async function sendTwilioSmsIfConfigured(toPhone, textBody) {
  const { sms } = getEffectiveIntegrations();
  const sid = sms.twilioAccountSid;
  const token = sms.twilioAuthToken;
  const from = sms.fromNumber;
  if (!sid || !token || !from) {
    return { mode: 'simulator', status: 'simulated_delivered' };
  }
  try {
    const auth = Buffer.from(`${sid}:${token}`).toString('base64');
    const params = new URLSearchParams({ To: toPhone, From: from, Body: textBody });
    const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
      method: 'POST',
      headers: {
        Authorization: `Basic ${auth}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: params.toString(),
    });
    if (!res.ok) {
      const errText = await res.text();
      return { mode: 'twilio', status: 'failed', error: errText };
    }
    const data = await res.json();
    return { mode: 'twilio', status: 'delivered', sid: data.sid };
  } catch (err) {
    return { mode: 'twilio', status: 'failed', error: err.message };
  }
}

function createAuthMiddleware(store, requiredRole = null) {
  return (req, res, next) => {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;
    const payload = verifyToken(token);
    if (!payload) {
      return res.status(401).json({ error: 'Authentication required. Please sign in with OTP.' });
    }
    if (requiredRole && payload.role !== requiredRole) {
      return res.status(403).json({ error: `Access restricted to ${requiredRole} accounts.` });
    }
    const state = store.getState();
    const collection = payload.role === 'farmer' ? state.farmers : state.buyers;
    const user = collection.find((u) => u.id === payload.sub);
    if (!user) {
      return res.status(401).json({ error: 'Session account no longer exists.' });
    }
    req.user = user;
    req.auth = payload;
    next();
  };
}

module.exports = {
  normalizePhone,
  generateOtpCode,
  signToken,
  verifyToken,
  sendTwilioSmsIfConfigured,
  createAuthMiddleware,
};
