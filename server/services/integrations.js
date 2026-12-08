function getEffectiveIntegrations() {
  const gmailUser = process.env.GMAIL_USER || process.env.SMTP_USER || '';
  const gmailAppPassword = process.env.GMAIL_APP_PASSWORD || process.env.SMTP_PASS || '';
  const smtpHost = process.env.SMTP_HOST || (gmailUser ? 'smtp.gmail.com' : '');
  const smtpPort = Number(process.env.SMTP_PORT || 587);
  const smtpFrom = process.env.SMTP_FROM || gmailUser || 'alerts@agrinexous.local';

  const twilioAccountSid = process.env.TWILIO_ACCOUNT_SID || '';
  const twilioAuthToken = process.env.TWILIO_AUTH_TOKEN || '';
  const twilioSmsFrom = process.env.TWILIO_SMS_FROM || '';
  const twilioWhatsappFrom =
    process.env.TWILIO_WHATSAPP_FROM || 'whatsapp:+14155238886';

  const whatsappProvider = process.env.WHATSAPP_PROVIDER || 'twilio';
  const metaWhatsappToken = process.env.META_WHATSAPP_TOKEN || '';
  const metaWhatsappPhoneId = process.env.META_WHATSAPP_PHONE_ID || '';
  const metaWhatsappApiVersion = process.env.META_WHATSAPP_API_VERSION || 'v21.0';

  return {
    gmail: {
      user: gmailUser,
      appPassword: gmailAppPassword,
      smtpHost,
      smtpPort,
      from: smtpFrom,
      configured: Boolean(gmailUser && gmailAppPassword && smtpHost),
    },
    sms: {
      twilioAccountSid,
      twilioAuthToken,
      fromNumber: twilioSmsFrom,
      configured: Boolean(twilioAccountSid && twilioAuthToken && twilioSmsFrom),
    },
    whatsapp: {
      provider: whatsappProvider, // 'twilio' | 'meta'
      twilioAccountSid,
      twilioAuthToken,
      twilioWhatsappFrom,
      metaToken: metaWhatsappToken,
      metaPhoneId: metaWhatsappPhoneId,
      metaApiVersion: metaWhatsappApiVersion,
      configured:
        whatsappProvider === 'meta'
          ? Boolean(metaWhatsappToken && metaWhatsappPhoneId)
          : Boolean(twilioAccountSid && twilioAuthToken && twilioWhatsappFrom),
    },
  };
}

module.exports = {
  getEffectiveIntegrations,
};
