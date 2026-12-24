import nodemailer, { type Transporter } from 'nodemailer';
import { env } from '../config/env.js';

let transport: Promise<Transporter> | undefined;

async function createTransport(): Promise<Transporter> {
  if (env.MAIL_MODE === 'smtp') {
    return nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: env.SMTP_PORT === 465,
      auth: env.SMTP_USER ? { user: env.SMTP_USER, pass: env.SMTP_PASSWORD } : undefined,
    });
  }
  if (env.MAIL_MODE === 'ethereal') {
    const { smtp, user, pass } = await nodemailer.createTestAccount();
    return nodemailer.createTransport({ ...smtp, auth: { user, pass } });
  }
  return nodemailer.createTransport({ jsonTransport: true });
}

const escapeHtml = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
const euro = (cents: number) => `€${(cents / 100).toFixed(2)}`;

async function send(to: string, subject: string, heading: string, lines: string[], link: { url: string; text: string }) {
  const text = [heading, '', ...lines, '', `${link.text}: ${link.url}`].join('\n');
  const html = `
<div style="background:#e9edff;padding:40px 16px;font-family:Arial,sans-serif;color:#0b1440">
  <div style="max-width:480px;margin:0 auto;background:#fff;padding:32px">
    <p style="margin:0 0 24px;font-size:20px;font-weight:bold">Selvage</p>
    <h1 style="margin:0 0 20px;font-size:24px">${escapeHtml(heading)}</h1>
    ${lines.map((l) => `<p style="margin:0 0 8px;font-size:16px">${escapeHtml(l)}</p>`).join('')}
    <a href="${link.url}" style="display:inline-block;margin-top:20px;background:#1f3bff;color:#fff;font-weight:bold;padding:14px 26px;text-decoration:none">${link.text}</a>
  </div>
</div>`;
  try {
    transport ??= createTransport();
    const info = await (await transport).sendMail({ from: env.MAIL_FROM, to, subject, text, html });
    if (env.MAIL_MODE === 'console') console.log(`\n--- email to ${to} ---\nSubject: ${subject}\n\n${text}\n---\n`);
    if (env.MAIL_MODE === 'ethereal') console.log(`Email preview: ${nodemailer.getTestMessageUrl(info)}`);
  } catch (err) {
    // A failed email must never undo an order that is already saved.
    transport = undefined;
    console.error('Could not send email:', err);
  }
}

interface Mail {
  publicId: string;
  email: string;
  name: string;
  address: string;
  goodsCents: number;
  shippingCents: number;
  cuts: { cm: number; kind: string; fabric: string; colour: string }[];
}
const pieces = (o: Mail) => o.cuts.map((c) => `${c.kind === 'sample' ? 'Sample' : `${c.cm / 100} m`} of ${c.fabric}, ${c.colour.toLowerCase()}`);
const link = (o: Mail) => ({ url: `${env.CLIENT_URL}/order/${o.publicId}`, text: 'Open your order' });

export const sendOrderMail = (o: Mail) => send(o.email, 'We have your order', `Thank you, ${o.name}`, [...pieces(o), `To pay the courier: ${euro(o.goodsCents + o.shippingCents)}`, 'You can cancel until we make the first cut.'], link(o));
export const sendParcelMail = (o: Mail) => send(o.email, 'Your fabric is on its way', 'Your parcel has left', [...pieces(o), `It goes to ${o.address}.`, `Have ${euro(o.goodsCents + o.shippingCents)} ready for the courier.`], link(o));
