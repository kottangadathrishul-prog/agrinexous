const crypto = require('crypto');
const nodemailer = require('nodemailer');
const { getEffectiveIntegrations } = require('./integrations');

function createMailTransporter(gmailCfg) {
  if (!gmailCfg.configured) return null;
  return nodemailer.createTransport({
    host: gmailCfg.smtpHost || 'smtp.gmail.com',
    port: Number(gmailCfg.smtpPort || 587),
    secure: Number(gmailCfg.smtpPort || 587) === 465,
    auth: {
      user: gmailCfg.user,
      pass: gmailCfg.appPassword,
    },
  });
}

async function sendMetaWhatsApp(whatsappCfg, toPhone, message) {
  try {
    const cleanPhone = String(toPhone).replace(/\D/g, '');
    const version = whatsappCfg.metaApiVersion || 'v21.0';
    const url = `https://graph.facebook.com/${version}/${whatsappCfg.metaPhoneId}/messages`;
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${whatsappCfg.metaToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        to: cleanPhone,
        type: 'text',
        text: { body: message },
      }),
    });
    if (!res.ok) {
      const errText = await res.text();
      return { status: 'failed', provider: 'meta_whatsapp', error: errText };
    }
    const json = await res.json();
    return {
      status: 'delivered',
      provider: 'meta_whatsapp',
      externalId: json.messages?.[0]?.id,
    };
  } catch (err) {
    return { status: 'failed', provider: 'meta_whatsapp', error: err.message };
  }
}

async function sendTwilioChannel(channel, toPhone, message, integrations) {
  const cfg = integrations || getEffectiveIntegrations();
  if (channel === 'whatsapp' && cfg.whatsapp.provider === 'meta') {
    if (!cfg.whatsapp.configured) {
      return { status: 'simulated_delivered', provider: 'simulator' };
    }
    return sendMetaWhatsApp(cfg.whatsapp, toPhone, message);
  }

  const sid =
    channel === 'whatsapp' ? cfg.whatsapp.twilioAccountSid : cfg.sms.twilioAccountSid;
  const token =
    channel === 'whatsapp' ? cfg.whatsapp.twilioAuthToken : cfg.sms.twilioAuthToken;
  const from =
    channel === 'whatsapp' ? cfg.whatsapp.twilioWhatsappFrom : cfg.sms.fromNumber;

  if (!sid || !token || !from) {
    return { status: 'simulated_delivered', provider: 'simulator' };
  }

  const formattedTo =
    channel === 'whatsapp' && !toPhone.startsWith('whatsapp:')
      ? `whatsapp:${toPhone}`
      : toPhone;
  const formattedFrom =
    channel === 'whatsapp' && !from.startsWith('whatsapp:')
      ? `whatsapp:${from}`
      : from;

  try {
    const auth = Buffer.from(`${sid}:${token}`).toString('base64');
    const params = new URLSearchParams({
      To: formattedTo,
      From: formattedFrom,
      Body: message,
    });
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
      return { status: 'failed', provider: 'twilio', error: errText };
    }
    const json = await res.json();
    return { status: 'delivered', provider: 'twilio', externalId: json.sid };
  } catch (err) {
    return { status: 'failed', provider: 'twilio', error: err.message };
  }
}

async function sendEmailAlert(toEmail, subject, textBody, integrations) {
  const cfg = integrations || getEffectiveIntegrations();
  const transporter = createMailTransporter(cfg.gmail);
  if (!transporter || !toEmail) {
    return { status: 'simulated_delivered', provider: 'simulator' };
  }
  try {
    const info = await transporter.sendMail({
      from: cfg.gmail.from || cfg.gmail.user || 'alerts@agrinexous.local',
      to: toEmail,
      subject,
      text: textBody,
    });
    return { status: 'delivered', provider: 'gmail_smtp', externalId: info.messageId };
  } catch (err) {
    return { status: 'failed', provider: 'gmail_smtp', error: err.message };
  }
}

function formatInr(num) {
  return `₹${Number(num || 0).toLocaleString('en-IN')}`;
}

async function dispatchPriceAlerts(
  state,
  { cropName, cropId, season, buyer, listing, priceSummary, isUpdate }
) {
  const integrations = getEffectiveIntegrations();
  const farmers = state.farmers || [];
  const dirArrow =
    priceSummary.direction === 'up' ? '↑' : priceSummary.direction === 'down' ? '↓' : '→';
  const sign = priceSummary.delta > 0 ? '+' : '';
  const verb = isUpdate ? 'updated daily price for' : 'listed new asking price for';
  const buyerLocation =
    listing.buyerLocation ||
    [buyer.place?.taluk, buyer.place?.district, buyer.place?.state].filter(Boolean).join(', ');

  const whatsappText =
    `*Agrinexous Market Alert*\n` +
    `Buyer: ${buyer.shopName} (${buyerLocation})\n` +
    `Crop: ${cropName} | Season: ${season}\n` +
    `Buyer Quote: ${formatInr(listing.pricePerQuintal)}/Qtl (${formatInr((listing.pricePerQuintal / 100).toFixed(2))}/kg)\n` +
    `Daily Average: ${formatInr(priceSummary.previousAverage)} -> ${formatInr(priceSummary.currentAverage)} (${dirArrow} ${sign}${formatInr(priceSummary.delta)} / ${sign}${priceSummary.deltaPercent}%)`;

  const smsText =
    `Agrinexous: ${buyer.shopName} ${verb} ${cropName} (${season}) at ${formatInr(listing.pricePerQuintal)}/Qtl. ` +
    `Daily Avg: ${formatInr(priceSummary.previousAverage)}->${formatInr(priceSummary.currentAverage)} (${dirArrow}${sign}${priceSummary.deltaPercent}%).`;

  const emailSubject = `[Agrinexous Alert] ${cropName} (${season}) Daily Avg ${dirArrow} ${formatInr(priceSummary.currentAverage)}/Qtl`;
  const emailText =
    `Hello Farmer,\n\n` +
    `${buyer.shopName} (${buyer.name}, ${buyerLocation}) ${verb} ${cropName} for the ${season} season.\n\n` +
    `• Buyer Asking Price: ${formatInr(listing.pricePerQuintal)} / Quintal\n` +
    `• Previous Daily Average: ${formatInr(priceSummary.previousAverage)} / Quintal\n` +
    `• New Daily Average: ${formatInr(priceSummary.currentAverage)} / Quintal (${dirArrow} ${sign}${formatInr(priceSummary.delta)}, ${sign}${priceSummary.deltaPercent}%)\n` +
    `• Active Competing Buyers Today: ${priceSummary.buyerCount}\n\n` +
    `Open your Agrinexous Farmer Dashboard to compare all buyer offers.\n`;

  const createdNotifications = [];
  const nowIso = new Date().toISOString();

  for (const farmer of farmers) {
    const channels = farmer.notifyChannels || { whatsapp: true, sms: true, email: true };

    if (channels.whatsapp && farmer.phone) {
      const res = await sendTwilioChannel('whatsapp', farmer.phone, whatsappText, integrations);
      const entry = {
        id: `notif-${crypto.randomUUID()}`,
        farmerId: farmer.id,
        farmerName: farmer.name,
        recipientPhone: farmer.phone,
        recipientEmail: farmer.email,
        channel: 'whatsapp',
        cropId,
        cropName,
        season,
        buyerShopName: buyer.shopName,
        buyerLocation,
        buyerPrice: listing.pricePerQuintal,
        previousAverage: priceSummary.previousAverage,
        newAverage: priceSummary.currentAverage,
        delta: priceSummary.delta,
        deltaPercent: priceSummary.deltaPercent,
        direction: priceSummary.direction,
        message: whatsappText,
        status: res.status,
        provider: res.provider,
        read: false,
        createdAt: nowIso,
      };
      state.notifications.unshift(entry);
      createdNotifications.push(entry);
    }

    if (channels.sms && farmer.phone) {
      const res = await sendTwilioChannel('sms', farmer.phone, smsText, integrations);
      const entry = {
        id: `notif-${crypto.randomUUID()}`,
        farmerId: farmer.id,
        farmerName: farmer.name,
        recipientPhone: farmer.phone,
        recipientEmail: farmer.email,
        channel: 'sms',
        cropId,
        cropName,
        season,
        buyerShopName: buyer.shopName,
        buyerLocation,
        buyerPrice: listing.pricePerQuintal,
        previousAverage: priceSummary.previousAverage,
        newAverage: priceSummary.currentAverage,
        delta: priceSummary.delta,
        deltaPercent: priceSummary.deltaPercent,
        direction: priceSummary.direction,
        message: smsText,
        status: res.status,
        provider: res.provider,
        read: false,
        createdAt: nowIso,
      };
      state.notifications.unshift(entry);
      createdNotifications.push(entry);
    }

    if (channels.email && farmer.email) {
      const res = await sendEmailAlert(farmer.email, emailSubject, emailText, integrations);
      const entry = {
        id: `notif-${crypto.randomUUID()}`,
        farmerId: farmer.id,
        farmerName: farmer.name,
        recipientPhone: farmer.phone,
        recipientEmail: farmer.email,
        channel: 'email',
        cropId,
        cropName,
        season,
        buyerShopName: buyer.shopName,
        buyerLocation,
        buyerPrice: listing.pricePerQuintal,
        previousAverage: priceSummary.previousAverage,
        newAverage: priceSummary.currentAverage,
        delta: priceSummary.delta,
        deltaPercent: priceSummary.deltaPercent,
        direction: priceSummary.direction,
        subject: emailSubject,
        message: emailText,
        status: res.status,
        provider: res.provider,
        read: false,
        createdAt: nowIso,
      };
      state.notifications.unshift(entry);
      createdNotifications.push(entry);
    }
  }

  if (state.notifications.length > 500) {
    state.notifications = state.notifications.slice(0, 500);
  }

  return createdNotifications;
}

module.exports = {
  dispatchPriceAlerts,
  sendTwilioChannel,
  sendEmailAlert,
};
