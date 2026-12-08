const express = require('express');
const {
  getEffectiveIntegrations,
  getPublicIntegrationStatus,
  saveIntegrations,
} = require('../services/integrations');
const { sendEmailAlert, sendTwilioChannel } = require('../services/notifications');
const { normalizePhone } = require('../services/auth');

function createIntegrationsRouter() {
  const router = express.Router();

  router.get('/integrations', (_req, res) => {
    res.json({ integrations: getPublicIntegrationStatus() });
  });

  router.post('/integrations', (req, res) => {
    try {
      const status = saveIntegrations(req.body || {});
      res.json({ ok: true, integrations: status });
    } catch (err) {
      res.status(500).json({ error: err.message });
    }
  });

  router.post('/integrations/test', async (req, res) => {
    try {
      const { channel, phone, email } = req.body || {};
      const cfg = getEffectiveIntegrations();
      const testMsg =
        'Agrinexous Test Alert: Your live messaging integration is connected and working!';

      if (channel === 'email') {
        if (!email) {
          return res.status(400).json({ error: 'Please enter a recipient email address.' });
        }
        const result = await sendEmailAlert(
          email,
          '[Agrinexous] Test Gmail/SMTP Connection',
          testMsg,
          cfg
        );
        return res.json({ channel: 'email', ...result });
      }

      if (channel === 'whatsapp' || channel === 'sms') {
        const normalized = normalizePhone(phone);
        if (!normalized) {
          return res.status(400).json({ error: 'Please enter a valid phone number.' });
        }
        const result = await sendTwilioChannel(channel, normalized, testMsg, cfg);
        return res.json({ channel, ...result });
      }

      return res.status(400).json({ error: 'Channel must be email, whatsapp, or sms.' });
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  });

  return router;
}

module.exports = {
  createIntegrationsRouter,
};
