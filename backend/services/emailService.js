const nodemailer = require('nodemailer');

let transporter = null;

if (process.env.EMAIL_USER && process.env.EMAIL_PASS) {
  transporter = nodemailer.createTransport({
    host: process.env.EMAIL_HOST || 'smtp.mailtrap.io',
    port: parseInt(process.env.EMAIL_PORT || '587', 10),
    secure: process.env.EMAIL_SECURE === 'true',
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_PASS,
    },
  });
}

/**
 * Send an email. When SMTP credentials are not configured the call succeeds
 * silently so the rest of the application is not blocked in development.
 * Returns { sent: boolean, info?: any, skipped?: boolean }.
 */
async function sendEmail({ to, subject, text, html }) {
  if (!transporter) {
    return { sent: false, skipped: true, reason: 'SMTP not configured' };
  }
  try {
    const info = await transporter.sendMail({
      from: process.env.EMAIL_FROM || process.env.EMAIL_USER,
      to,
      subject,
      text,
      html,
    });
    return { sent: true, info: { messageId: info.messageId } };
  } catch (error) {
    return { sent: false, error: error.message };
  }
}

module.exports = { sendEmail, transporter };
