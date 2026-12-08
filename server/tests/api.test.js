const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const http = require('node:http');
const { JsonStore } = require('../db');
const { createApp } = require('../app');

function startTestServer() {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'agrinexous-test-'));
  const dbPath = path.join(tmpDir, 'db.json');
  const store = new JsonStore(dbPath);
  const app = createApp(store);
  const server = http.createServer(app);

  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolve({
        baseUrl: `http://127.0.0.1:${addr.port}`,
        close: () =>
          new Promise((done) => {
            server.close(() => {
              fs.rmSync(tmpDir, { recursive: true, force: true });
              done();
            });
          }),
      });
    });
  });
}

async function apiJson(baseUrl, pathName, options = {}) {
  const res = await fetch(`${baseUrl}${pathName}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });
  const body = await res.json();
  return { status: res.status, body };
}

async function registerFarmer(baseUrl, { name, phone, email, district, taluk, pincode }) {
  const otpRes = await apiJson(baseUrl, '/api/auth/request-otp', {
    method: 'POST',
    body: JSON.stringify({ phone, role: 'farmer', purpose: 'register' }),
  });
  assert.equal(otpRes.status, 200);
  const regRes = await apiJson(baseUrl, '/api/auth/farmer/register', {
    method: 'POST',
    body: JSON.stringify({
      name,
      phone,
      email,
      otpCode: otpRes.body.demoOtp,
      farmerConfirmed: true,
      place: {
        nation: 'India',
        state: 'Karnataka',
        district,
        taluk,
        pincode,
        lat: 12.9,
        lng: 75.7,
      },
    }),
  });
  assert.equal(regRes.status, 201);
  return regRes.body;
}

async function registerBuyer(baseUrl, { name, phone, email, shopName, district, taluk, addressLine }) {
  const otpRes = await apiJson(baseUrl, '/api/auth/request-otp', {
    method: 'POST',
    body: JSON.stringify({ phone, role: 'buyer', purpose: 'register' }),
  });
  assert.equal(otpRes.status, 200);
  const regRes = await apiJson(baseUrl, '/api/auth/buyer/register', {
    method: 'POST',
    body: JSON.stringify({
      name,
      phone,
      email,
      otpCode: otpRes.body.demoOtp,
      shopName,
      buyerCategory: 'Coffee & Spice Exporter',
      buyerOptions: ['Instant UPI/NEFT Settlement', 'Farm-Gate Pickup'],
      place: {
        nation: 'India',
        state: 'Karnataka',
        district,
        taluk,
        pincode: '575001',
        addressLine,
      },
    }),
  });
  assert.equal(regRes.status, 201);
  return regRes.body;
}

test('Marketplace starts clean with zero pre-seeded unknown farmers or traders', async () => {
  const srv = await startTestServer();
  try {
    const market = await apiJson(srv.baseUrl, '/api/market/summary');
    assert.equal(market.status, 200);
    assert.equal(market.body.farmerCount, 0);
    assert.equal(market.body.buyers.length, 0);
    assert.equal(market.body.listings.length, 0);
    assert.ok(market.body.summaries.length >= 14);
    assert.equal(market.body.summaries[0].buyerCount, 0);
    assert.equal(market.body.summaries[0].currentAverage, 0);
  } finally {
    await srv.close();
  }
});

test('Farmer registration requires farmerConfirmed, complete place, and OTP', async () => {
  const srv = await startTestServer();
  try {
    const phone = '+919900112233';
    const otpRes = await apiJson(srv.baseUrl, '/api/auth/request-otp', {
      method: 'POST',
      body: JSON.stringify({ phone, role: 'farmer', purpose: 'register' }),
    });
    assert.equal(otpRes.status, 200);
    assert.ok(otpRes.body.demoOtp);

    // Reject without farmerConfirmed
    const unconfirmed = await apiJson(srv.baseUrl, '/api/auth/farmer/register', {
      method: 'POST',
      body: JSON.stringify({
        name: 'Mahesh Naik',
        phone,
        email: 'mahesh@farm.in',
        otpCode: otpRes.body.demoOtp,
        farmerConfirmed: false,
        place: {
          nation: 'India',
          state: 'Karnataka',
          district: 'Kodagu',
          taluk: 'Madikeri',
          pincode: '571201',
        },
      }),
    });
    assert.equal(unconfirmed.status, 400);

    // Succeed with farmerConfirmed = true and valid OTP
    const registered = await apiJson(srv.baseUrl, '/api/auth/farmer/register', {
      method: 'POST',
      body: JSON.stringify({
        name: 'Mahesh Naik',
        phone,
        email: 'mahesh@farm.in',
        otpCode: otpRes.body.demoOtp,
        farmerConfirmed: true,
        place: {
          nation: 'India',
          state: 'Karnataka',
          district: 'Kodagu',
          taluk: 'Madikeri',
          pincode: '571201',
          lat: 12.4244,
          lng: 75.7382,
        },
      }),
    });
    assert.equal(registered.status, 201);
    assert.ok(registered.body.token);
    assert.equal(registered.body.user.farmerConfirmed, true);
    assert.equal(registered.body.user.place.taluk, 'Madikeri');
  } finally {
    await srv.close();
  }
});

test('Farmer can save land survey, add crops, and toggle seasonal maintenance', async () => {
  const srv = await startTestServer();
  try {
    const fAuth = await registerFarmer(srv.baseUrl, {
      name: 'Kaveri Farmer',
      phone: '+919911223344',
      email: 'kaveri@farm.in',
      district: 'Kodagu',
      taluk: 'Virajpet',
      pincode: '571218',
    });
    const authHeaders = { Authorization: `Bearer ${fAuth.token}` };

    const surveyRes = await apiJson(srv.baseUrl, '/api/farmer/surveys', {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        plotName: 'Kodagu Pepper Ridge',
        soilType: 'Forest Loam',
        irrigationType: 'Sprinkler',
        areaAcres: 3.2,
        center: { lat: 12.42, lng: 75.74 },
        polygon: [
          { lat: 12.421, lng: 75.739 },
          { lat: 12.421, lng: 75.741 },
          { lat: 12.419, lng: 75.741 },
        ],
      }),
    });
    assert.equal(surveyRes.status, 201);
    assert.equal(surveyRes.body.survey.areaAcres, 3.2);

    const cropRes = await apiJson(srv.baseUrl, '/api/farmer/crops', {
      method: 'POST',
      headers: authHeaders,
      body: JSON.stringify({
        cropId: 'arabica-coffee',
        surveyId: surveyRes.body.survey.id,
        variety: 'S.795',
        season: 'Rabi (Winter)',
        areaAcres: 2.0,
        expectedYieldQuintals: 18,
      }),
    });
    assert.equal(cropRes.status, 201);
    assert.equal(cropRes.body.crop.cropName, 'Arabica Coffee');

    const task =
      'Harvest ripe cherries in multiple rounds (fly picking, main picking, stripping).';
    const toggleRes = await apiJson(srv.baseUrl, `/api/farmer/crops/${cropRes.body.crop.id}`, {
      method: 'PATCH',
      headers: authHeaders,
      body: JSON.stringify({ toggleTask: task }),
    });
    assert.equal(toggleRes.status, 200);
    assert.ok(toggleRes.body.crop.completedTasks.includes(task));
  } finally {
    await srv.close();
  }
});

test('Multiple buyers posting prices recalculates daily average, sends alerts, and supports farmer sell requests', async () => {
  const srv = await startTestServer();
  try {
    const f1 = await registerFarmer(srv.baseUrl, {
      name: 'Farmer One',
      phone: '+919900001111',
      email: 'farmer1@farm.in',
      district: 'Chikkamagaluru',
      taluk: 'Mudigere',
      pincode: '577132',
    });
    await registerFarmer(srv.baseUrl, {
      name: 'Farmer Two',
      phone: '+919900002222',
      email: 'farmer2@farm.in',
      district: 'Kodagu',
      taluk: 'Madikeri',
      pincode: '571201',
    });

    const b1 = await registerBuyer(srv.baseUrl, {
      name: 'Buyer One',
      phone: '+919988001111',
      email: 'b1@shop.in',
      shopName: 'Hilltop Coffee Buyers',
      district: 'Chikkamagaluru',
      taluk: 'Mudigere',
      addressLine: 'Main Market Road, Shop 12',
    });
    const b2 = await registerBuyer(srv.baseUrl, {
      name: 'Buyer Two',
      phone: '+919988002222',
      email: 'b2@shop.in',
      shopName: 'Mangalore Spice Depot',
      district: 'Dakshina Kannada',
      taluk: 'Mangaluru',
      addressLine: 'Bunder Road, Depot 4',
    });

    // Buyer 1 posts 21000 -> daily average = 21000, alerts sent to 2 farmers * 3 channels = 6
    const p1 = await apiJson(srv.baseUrl, '/api/buyer/listings', {
      method: 'POST',
      headers: { Authorization: `Bearer ${b1.token}` },
      body: JSON.stringify({
        cropId: 'robusta-coffee',
        grade: 'Robusta Cherry FAQ',
        season: 'Rabi (Winter)',
        pricePerQuintal: 21000,
      }),
    });
    assert.equal(p1.status, 201);
    assert.equal(p1.body.marketSummary.currentAverage, 21000);
    assert.equal(p1.body.notificationsSent, 6);

    // Buyer 2 posts 23000 -> daily average = (21000+23000)/2 = 22000, previous = 21000, up
    const p2 = await apiJson(srv.baseUrl, '/api/buyer/listings', {
      method: 'POST',
      headers: { Authorization: `Bearer ${b2.token}` },
      body: JSON.stringify({
        cropId: 'robusta-coffee',
        grade: 'Robusta Parchment Bold',
        season: 'Rabi (Winter)',
        pricePerQuintal: 23000,
      }),
    });
    assert.equal(p2.status, 201);
    assert.equal(p2.body.marketSummary.previousAverage, 21000);
    assert.equal(p2.body.marketSummary.currentAverage, 22000);
    assert.equal(p2.body.marketSummary.direction, 'up');
    assert.equal(p2.body.notificationsSent, 6);

    // Buyer 2 updates price downward to 20000 -> new average = (21000+20000)/2 = 20500, previous = 22000, down
    const patchRes = await apiJson(srv.baseUrl, `/api/buyer/listings/${p2.body.listing.id}`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${b2.token}` },
      body: JSON.stringify({ pricePerQuintal: 20000 }),
    });
    assert.equal(patchRes.status, 200);
    assert.equal(patchRes.body.marketSummary.previousAverage, 22000);
    assert.equal(patchRes.body.marketSummary.currentAverage, 20500);
    assert.equal(patchRes.body.marketSummary.direction, 'down');

    // Verify farmer received WhatsApp, SMS, Email alerts and can contact buyer to sell crop
    const notifsRes = await apiJson(srv.baseUrl, '/api/farmer/notifications', {
      headers: { Authorization: `Bearer ${f1.token}` },
    });
    assert.equal(notifsRes.status, 200);
    const channels = new Set(notifsRes.body.notifications.slice(0, 3).map((n) => n.channel));
    assert.deepEqual([...channels].sort(), ['email', 'sms', 'whatsapp']);

    const sellRes = await apiJson(srv.baseUrl, '/api/farmer/inquiries', {
      method: 'POST',
      headers: { Authorization: `Bearer ${f1.token}` },
      body: JSON.stringify({
        listingId: p2.body.listing.id,
        cropId: 'robusta-coffee',
        cropName: 'Robusta Coffee',
        season: 'Rabi (Winter)',
        quantityQuintals: 15,
        preferredPickupDate: '2026-12-10',
        contactChannel: 'whatsapp',
        message: '15 Qtl ready at estate.',
      }),
    });
    assert.equal(sellRes.status, 201);
    assert.equal(sellRes.body.inquiry.shopName, 'Mangalore Spice Depot');

    const buyerAccept = await apiJson(
      srv.baseUrl,
      `/api/buyer/inquiries/${sellRes.body.inquiry.id}`,
      {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${b2.token}` },
        body: JSON.stringify({ status: 'scheduled', buyerReply: 'Pickup scheduled.' }),
      }
    );
    assert.equal(buyerAccept.status, 200);
    assert.equal(buyerAccept.body.inquiry.status, 'scheduled');
  } finally {
    await srv.close();
  }
});

test('Developer-only integrations service reads Gmail, WhatsApp, and SMS from env without user endpoints', async () => {
  const srv = await startTestServer();
  try {
    const res = await fetch(`${srv.baseUrl}/api/integrations`);
    assert.equal(res.status, 404);
  } finally {
    await srv.close();
  }

  const { getEffectiveIntegrations } = require('../services/integrations');
  const prevUser = process.env.GMAIL_USER;
  const prevPass = process.env.GMAIL_APP_PASSWORD;
  process.env.GMAIL_USER = 'dev@gmail.com';
  process.env.GMAIL_APP_PASSWORD = 'app-password-1234';
  try {
    const cfg = getEffectiveIntegrations();
    assert.equal(cfg.gmail.configured, true);
    assert.equal(cfg.gmail.smtpHost, 'smtp.gmail.com');
  } finally {
    if (prevUser === undefined) delete process.env.GMAIL_USER;
    else process.env.GMAIL_USER = prevUser;
    if (prevPass === undefined) delete process.env.GMAIL_APP_PASSWORD;
    else process.env.GMAIL_APP_PASSWORD = prevPass;
  }
});
