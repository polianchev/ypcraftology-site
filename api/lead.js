// Vercel serverless function: receives the quote form and emails it via Resend.
// Required environment variables (Vercel → Project → Settings → Environment Variables):
//   RESEND_API_KEY   - API key from resend.com
//   LEAD_TO_EMAIL    - inbox that receives requests
//   LEAD_FROM_EMAIL  - verified sender, e.g. "Website <leads@ypcraftology.com>"

const esc = (s) => String(s || '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clip = (s, n) => String(s || '').trim().slice(0, n);

module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const b = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};
  if (b.company) return res.status(200).json({ ok: true }); // honeypot: silently drop bots

  const lead = {
    name: clip(b.name, 120), phone: clip(b.phone, 40), email: clip(b.email, 160),
    city: clip(b.city, 80), category: clip(b.category, 80), job: clip(b.job, 3000), page: clip(b.page, 500),
  };
  if (!lead.name || !lead.phone || !lead.job) return res.status(400).json({ error: 'Missing fields' });

  const { RESEND_API_KEY, LEAD_TO_EMAIL, LEAD_FROM_EMAIL } = process.env;
  if (!RESEND_API_KEY || !LEAD_TO_EMAIL || !LEAD_FROM_EMAIL) return res.status(500).json({ error: 'Email is not configured' });

  const rows = [['Name', lead.name], ['Phone', lead.phone], ['Email', lead.email || '-'], ['City', lead.city || '-'], ['Type of work', lead.category || '-'], ['Job', lead.job], ['Page', lead.page]];
  const html = '<h2>New quote request</h2><table cellpadding="6">' +
    rows.map(([k, v]) => `<tr><td valign="top"><b>${k}</b></td><td>${esc(v).replace(/\n/g, '<br>')}</td></tr>`).join('') + '</table>';

  const r = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${RESEND_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: LEAD_FROM_EMAIL, to: [LEAD_TO_EMAIL],
      reply_to: lead.email || undefined,
      subject: `Quote request: ${lead.category || 'General'} · ${lead.name}${lead.city ? ' (' + lead.city + ')' : ''}`,
      html,
    }),
  });
  if (!r.ok) return res.status(502).json({ error: 'Email send failed' });
  return res.status(200).json({ ok: true });
};
