// Edge Function: kirim pesan WhatsApp (Fonnte) dan email (SMTP) yang
// menunggu di tabel outbound_messages. Dipanggil oleh database lewat
// pg_net setiap ada pesan baru. Pengaturan dibaca dari tabel app_settings,
// sehingga token, akun SMTP, dan nomor pengirim bisa diubah dari menu
// Pengaturan tanpa deploy ulang.
import { createClient } from 'npm:@supabase/supabase-js@2';
import nodemailer from 'npm:nodemailer@6.9.16';

type Message = {
  id: number;
  channel: 'email' | 'wa';
  target: string;
  subject: string;
  body: string;
  recipient_name: string;
};

const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json' } });

const escapeHtml = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// 0812xxxx / +62812xxxx / 62812xxxx -> 62812xxxx
function normalizePhone(raw: string) {
  const digits = raw.replace(/\D/g, '');
  if (digits.startsWith('0')) return '62' + digits.slice(1);
  return digits;
}

function emailHtml(subject: string, body: string, appUrl: string) {
  const text = escapeHtml(body).replace(/\n/g, '<br>');
  const link = appUrl
    ? `<p style="margin:24px 0 0"><a href="${escapeHtml(appUrl)}" style="background:#0082c8;color:#ffffff;padding:10px 18px;border-radius:8px;text-decoration:none;font-weight:600">Buka FacilityDesk</a></p>`
    : '';
  return `<!DOCTYPE html><html><body style="margin:0;background:#f1f5f9;font-family:Arial,Helvetica,sans-serif;color:#1e293b">
<div style="max-width:560px;margin:0 auto;padding:24px">
  <div style="background:#083b63;color:#ffffff;padding:16px 20px;border-radius:12px 12px 0 0;font-weight:700">FacilityDesk &middot; PT PLN Batam</div>
  <div style="background:#ffffff;padding:20px;border:1px solid #e2e8f0;border-top:none;border-radius:0 0 12px 12px">
    <h2 style="margin:0 0 12px;font-size:18px;color:#0f172a">${escapeHtml(subject)}</h2>
    <p style="margin:0;font-size:14px;line-height:1.6">${text}</p>
    ${link}
  </div>
  <p style="font-size:12px;color:#64748b;text-align:center">Pesan otomatis dari sistem pengaduan fasilitas gedung PT PLN Batam.</p>
</div></body></html>`;
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405);

  const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
    auth: { persistSession: false },
  });

  const { data: s, error: settingsError } = await supabase.from('app_settings').select('*').eq('id', 1).single();
  if (settingsError || !s) return json({ error: 'Pengaturan tidak ditemukan' }, 500);

  // Hanya database (yang tahu webhook_secret) yang boleh memanggil fungsi ini
  if (req.headers.get('x-webhook-secret') !== s.webhook_secret) return json({ error: 'Unauthorized' }, 401);

  const { data: messages, error: claimError } = await supabase.rpc('claim_outbound_messages', { p_limit: 50 });
  if (claimError) return json({ error: claimError.message }, 500);
  if (!messages?.length) return json({ sent: 0, failed: 0 });

  let transporter: ReturnType<typeof nodemailer.createTransport> | null = null;
  const getTransporter = () => {
    if (!transporter) {
      transporter = nodemailer.createTransport({
        host: s.smtp_host,
        port: s.smtp_port,
        secure: s.smtp_port === 465,
        auth: { user: s.smtp_user, pass: s.smtp_pass },
      });
    }
    return transporter;
  };

  const appUrl = (s.app_url || '').trim();
  let sent = 0;
  let failed = 0;

  for (const m of messages as Message[]) {
    let error: string | null = null;
    try {
      if (m.channel === 'wa') {
        if (!s.wa_enabled) throw new Error('WhatsApp dinonaktifkan di Pengaturan.');
        if (!s.fonnte_token) throw new Error('Token Fonnte belum diisi.');
        const form = new FormData();
        form.append('target', normalizePhone(m.target));
        form.append('message', `*${m.subject}*\n\n${m.body}${appUrl ? `\n\nBuka aplikasi: ${appUrl}` : ''}\n\n_FacilityDesk PT PLN Batam_`);
        form.append('countryCode', '62');
        const res = await fetch('https://api.fonnte.com/send', {
          method: 'POST',
          headers: { Authorization: s.fonnte_token },
          body: form,
        });
        const out = await res.json().catch(() => ({}));
        if (!res.ok || out.status === false) throw new Error(`Fonnte: ${out.reason || out.detail || res.statusText}`);
      } else {
        if (!s.email_enabled) throw new Error('Email dinonaktifkan di Pengaturan.');
        if (!s.smtp_user || !s.smtp_pass) throw new Error('Akun SMTP belum lengkap.');
        await getTransporter().sendMail({
          from: { name: s.mail_from_name || 'FacilityDesk', address: s.smtp_user },
          to: m.target,
          subject: m.subject,
          text: `${m.body}${appUrl ? `\n\nBuka aplikasi: ${appUrl}` : ''}`,
          html: emailHtml(m.subject, m.body, appUrl),
        });
      }
    } catch (err) {
      error = err instanceof Error ? err.message : String(err);
    }

    await supabase
      .from('outbound_messages')
      .update(error ? { status: 'failed', error: error.slice(0, 500) } : { status: 'sent', error: null, sent_at: new Date().toISOString() })
      .eq('id', m.id);
    if (error) failed += 1;
    else sent += 1;
  }

  return json({ sent, failed });
});
