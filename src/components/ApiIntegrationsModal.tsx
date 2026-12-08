import { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Mail,
  MessageCircle,
  Save,
  Send,
  Smartphone,
  X,
} from 'lucide-react';
import { api } from '../api';

interface ApiIntegrationsModalProps {
  open: boolean;
  onClose: () => void;
}

export function ApiIntegrationsModal({ open, onClose }: ApiIntegrationsModalProps) {
  const [gmailUser, setGmailUser] = useState('');
  const [gmailAppPassword, setGmailAppPassword] = useState('');
  const [smtpHost, setSmtpHost] = useState('smtp.gmail.com');
  const [smtpPort, setSmtpPort] = useState('587');

  const [twilioAccountSid, setTwilioAccountSid] = useState('');
  const [twilioAuthToken, setTwilioAuthToken] = useState('');
  const [twilioSmsFrom, setTwilioSmsFrom] = useState('');

  const [whatsappProvider, setWhatsappProvider] = useState<'twilio' | 'meta'>('twilio');
  const [twilioWhatsappFrom, setTwilioWhatsappFrom] = useState('whatsapp:+14155238886');
  const [metaPhoneId, setMetaPhoneId] = useState('');
  const [metaToken, setMetaToken] = useState('');

  const [gmailConfigured, setGmailConfigured] = useState(false);
  const [smsConfigured, setSmsConfigured] = useState(false);
  const [waConfigured, setWaConfigured] = useState(false);

  const [testEmail, setTestEmail] = useState('');
  const [testPhone, setTestPhone] = useState('');
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState<string | null>(null);
  const [statusBanner, setStatusBanner] = useState<string | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    api
      .getIntegrations()
      .then(({ integrations }) => {
        setGmailConfigured(integrations.gmail.configured);
        setGmailUser(integrations.gmail.user || '');
        setSmtpHost(integrations.gmail.smtpHost || 'smtp.gmail.com');
        setSmtpPort(String(integrations.gmail.smtpPort || 587));

        setSmsConfigured(integrations.sms.configured);
        setTwilioSmsFrom(integrations.sms.fromNumber || '');

        setWaConfigured(integrations.whatsapp.configured);
        setWhatsappProvider(integrations.whatsapp.provider || 'twilio');
        setTwilioWhatsappFrom(
          integrations.whatsapp.twilioWhatsappFrom || 'whatsapp:+14155238886'
        );
        setMetaPhoneId(integrations.whatsapp.metaPhoneId || '');
      })
      .catch(() => {});
  }, [open]);

  if (!open) return null;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setStatusBanner(null);
    setErrorBanner(null);
    try {
      await api.saveIntegrations({
        gmailUser,
        gmailAppPassword,
        smtpHost,
        smtpPort: Number(smtpPort || 587),
        smtpFrom: gmailUser || undefined,
        twilioAccountSid,
        twilioAuthToken,
        twilioSmsFrom,
        whatsappProvider,
        twilioWhatsappFrom,
        metaWhatsappPhoneId: metaPhoneId,
        metaWhatsappToken: metaToken,
      });
      const latest = await api.getIntegrations();
      setGmailConfigured(latest.integrations.gmail.configured);
      setSmsConfigured(latest.integrations.sms.configured);
      setWaConfigured(latest.integrations.whatsapp.configured);
      setGmailAppPassword('');
      setTwilioAuthToken('');
      setMetaToken('');
      setStatusBanner(
        'API settings saved! Live Gmail, WhatsApp, and Phone SMS delivery will be used immediately when configured.'
      );
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Failed to save API settings');
    } finally {
      setSaving(false);
    }
  };

  const handleTest = async (channel: 'email' | 'whatsapp' | 'sms') => {
    setTesting(channel);
    setStatusBanner(null);
    setErrorBanner(null);
    try {
      const res = await api.testIntegration({
        channel,
        email: testEmail,
        phone: testPhone,
      });
      if (res.status === 'failed') {
        setErrorBanner(`${channel.toUpperCase()} test failed: ${res.error}`);
      } else {
        setStatusBanner(
          `${channel.toUpperCase()} test result: ${res.status} (provider: ${res.provider})`
        );
      }
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Test failed');
    } finally {
      setTesting(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs">
      <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-3xl border border-stone-200 bg-white p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-4 border-b border-stone-200 pb-4">
          <div>
            <h2 className="font-display text-xl font-bold text-stone-900">
              API &amp; Messaging Setup (Gmail, WhatsApp &amp; Phone SMS)
            </h2>
            <p className="mt-1 text-xs text-stone-500">
              Connect your own API keys here (saved locally in <code>server/data/integrations.json</code>) or in{' '}
              <code>.env</code>. Leave blank to keep running in built-in Simulator Mode.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl p-1.5 text-stone-500 hover:bg-stone-100 hover:text-stone-900"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {statusBanner && (
          <div className="mt-4 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-900">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" />
            <span>{statusBanner}</span>
          </div>
        )}

        {errorBanner && (
          <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-800">
            {errorBanner}
          </div>
        )}

        <form onSubmit={handleSave} className="mt-5 space-y-5">
          {/* 1. Gmail Setup */}
          <div className="rounded-2xl border border-stone-200 bg-[#FAF9F4] p-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-bold text-stone-900">
                <Mail className="h-4 w-4 text-amber-700" />
                <span>Gmail / Email Alerts</span>
              </div>
              <span
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                  gmailConfigured
                    ? 'bg-emerald-100 text-emerald-800'
                    : 'bg-stone-200 text-stone-600'
                }`}
              >
                {gmailConfigured ? 'Live Gmail Connected' : 'Simulator Mode'}
              </span>
            </div>
            <p className="mt-1 text-[11px] text-stone-500">
              Use your Gmail address and a 16-character Google App Password (from Google Account → Security → App Passwords).
            </p>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-stone-700">
                  Gmail Address
                </label>
                <input
                  type="email"
                  value={gmailUser}
                  onChange={(e) => setGmailUser(e.target.value)}
                  placeholder="yourfarmalerts@gmail.com"
                  className="w-full rounded-xl border border-stone-300 bg-white px-3 py-1.5 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-stone-700">
                  Gmail App Password {gmailConfigured && '(leave blank to keep existing)'}
                </label>
                <input
                  type="password"
                  value={gmailAppPassword}
                  onChange={(e) => setGmailAppPassword(e.target.value)}
                  placeholder="xxxx xxxx xxxx xxxx"
                  className="w-full rounded-xl border border-stone-300 bg-white px-3 py-1.5 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-stone-700">
                  SMTP Host
                </label>
                <input
                  type="text"
                  value={smtpHost}
                  onChange={(e) => setSmtpHost(e.target.value)}
                  className="w-full rounded-xl border border-stone-300 bg-white px-3 py-1.5 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-stone-700">
                  SMTP Port
                </label>
                <input
                  type="number"
                  value={smtpPort}
                  onChange={(e) => setSmtpPort(e.target.value)}
                  className="w-full rounded-xl border border-stone-300 bg-white px-3 py-1.5 text-sm"
                />
              </div>
            </div>
          </div>

          {/* 2. Phone Number SMS (Twilio) */}
          <div className="rounded-2xl border border-stone-200 bg-[#FAF9F4] p-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-bold text-stone-900">
                <Smartphone className="h-4 w-4 text-sky-700" />
                <span>Phone Number SMS &amp; OTP (Twilio)</span>
              </div>
              <span
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                  smsConfigured ? 'bg-emerald-100 text-emerald-800' : 'bg-stone-200 text-stone-600'
                }`}
              >
                {smsConfigured ? 'Live SMS Connected' : 'Simulator Mode'}
              </span>
            </div>
            <div className="mt-3 grid gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-stone-700">
                  Twilio Account SID
                </label>
                <input
                  type="text"
                  value={twilioAccountSid}
                  onChange={(e) => setTwilioAccountSid(e.target.value)}
                  placeholder="ACxxxxxxxx..."
                  className="w-full rounded-xl border border-stone-300 bg-white px-3 py-1.5 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-stone-700">
                  Twilio Auth Token
                </label>
                <input
                  type="password"
                  value={twilioAuthToken}
                  onChange={(e) => setTwilioAuthToken(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-xl border border-stone-300 bg-white px-3 py-1.5 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-stone-700">
                  Twilio SMS From Number
                </label>
                <input
                  type="text"
                  value={twilioSmsFrom}
                  onChange={(e) => setTwilioSmsFrom(e.target.value)}
                  placeholder="+14155551234"
                  className="w-full rounded-xl border border-stone-300 bg-white px-3 py-1.5 text-sm"
                />
              </div>
            </div>
          </div>

          {/* 3. WhatsApp API (Twilio or Meta Cloud API) */}
          <div className="rounded-2xl border border-stone-200 bg-[#FAF9F4] p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-bold text-stone-900">
                <MessageCircle className="h-4 w-4 text-green-700" />
                <span>WhatsApp Business Alerts</span>
              </div>
              <div className="flex items-center gap-2">
                <select
                  value={whatsappProvider}
                  onChange={(e) => setWhatsappProvider(e.target.value as 'twilio' | 'meta')}
                  className="rounded-lg border border-stone-300 bg-white px-2.5 py-1 text-xs font-semibold"
                >
                  <option value="twilio">Twilio WhatsApp</option>
                  <option value="meta">Meta WhatsApp Cloud API</option>
                </select>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                    waConfigured ? 'bg-emerald-100 text-emerald-800' : 'bg-stone-200 text-stone-600'
                  }`}
                >
                  {waConfigured ? 'Live WhatsApp Connected' : 'Simulator Mode'}
                </span>
              </div>
            </div>

            {whatsappProvider === 'twilio' ? (
              <div className="mt-3">
                <label className="mb-1 block text-[11px] font-semibold text-stone-700">
                  Twilio WhatsApp From Number (uses Twilio SID &amp; Auth Token above)
                </label>
                <input
                  type="text"
                  value={twilioWhatsappFrom}
                  onChange={(e) => setTwilioWhatsappFrom(e.target.value)}
                  placeholder="whatsapp:+14155238886"
                  className="w-full rounded-xl border border-stone-300 bg-white px-3 py-1.5 text-sm"
                />
              </div>
            ) : (
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-stone-700">
                    Meta Phone Number ID
                  </label>
                  <input
                    type="text"
                    value={metaPhoneId}
                    onChange={(e) => setMetaPhoneId(e.target.value)}
                    placeholder="109876543210..."
                    className="w-full rounded-xl border border-stone-300 bg-white px-3 py-1.5 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-stone-700">
                    Meta Permanent / Cloud Access Token
                  </label>
                  <input
                    type="password"
                    value={metaToken}
                    onChange={(e) => setMetaToken(e.target.value)}
                    placeholder="EAAG..."
                    className="w-full rounded-xl border border-stone-300 bg-white px-3 py-1.5 text-sm"
                  />
                </div>
              </div>
            )}
          </div>

          <button
            type="submit"
            disabled={saving}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-800 py-2.5 text-sm font-bold text-white hover:bg-emerald-900 disabled:opacity-60"
          >
            <Save className="h-4 w-4" />
            <span>{saving ? 'Saving Credentials...' : 'Save API Credentials'}</span>
          </button>
        </form>

        {/* Live Connection Tester */}
        <div className="mt-5 rounded-2xl border border-stone-200 bg-stone-50 p-4">
          <div className="text-xs font-bold text-stone-800">Test Delivery Connection</div>
          <div className="mt-2 grid gap-3 sm:grid-cols-2">
            <div className="flex gap-2">
              <input
                type="email"
                value={testEmail}
                onChange={(e) => setTestEmail(e.target.value)}
                placeholder="Test email address"
                className="flex-1 rounded-xl border border-stone-300 bg-white px-3 py-1.5 text-xs"
              />
              <button
                type="button"
                disabled={testing === 'email'}
                onClick={() => handleTest('email')}
                className="inline-flex items-center gap-1 rounded-xl bg-amber-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-800"
              >
                <Send className="h-3 w-3" />
                <span>Test Gmail</span>
              </button>
            </div>
            <div className="flex gap-2">
              <input
                type="tel"
                value={testPhone}
                onChange={(e) => setTestPhone(e.target.value)}
                placeholder="Test phone (+91...)"
                className="flex-1 rounded-xl border border-stone-300 bg-white px-3 py-1.5 text-xs"
              />
              <button
                type="button"
                disabled={testing === 'whatsapp'}
                onClick={() => handleTest('whatsapp')}
                className="rounded-xl bg-green-700 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-green-800"
              >
                WhatsApp
              </button>
              <button
                type="button"
                disabled={testing === 'sms'}
                onClick={() => handleTest('sms')}
                className="rounded-xl bg-sky-700 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-sky-800"
              >
                SMS
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
