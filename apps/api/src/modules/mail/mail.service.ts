import nodemailer from 'nodemailer';
import { env } from '../../config/env.js';
import { AppError } from '../../errors/AppError.js';

export interface SentEmailRecord {
  from: string;
  to: string;
  subject: string;
  text: string;
  html: string;
  sentAt: Date;
}

/**
 * In-memory email outbox used ONLY when EMAIL_TRANSPORT=memory (e.g. automated tests).
 */
export const testMailOutbox: SentEmailRecord[] = [];

function getNormalizedAppPassword(): string {
  // Google displays 16-char App Passwords in groups of 4 separated by spaces; strip whitespace safely.
  return env.GMAIL_APP_PASSWORD.replace(/\s+/g, '');
}

function isGmailConfigured(): boolean {
  return Boolean(env.GMAIL_USER && getNormalizedAppPassword());
}

function createGmailTransporter() {
  const port = env.GMAIL_SMTP_PORT || 587;
  const isImplicitSsl = port === 465;

  return nodemailer.createTransport({
    host: 'smtp.gmail.com',
    port,
    secure: isImplicitSsl,
    requireTLS: !isImplicitSsl,
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 15_000,
    auth: {
      user: env.GMAIL_USER,
      pass: getNormalizedAppPassword(),
    },
  });
}

export const mailService = {
  assertReady() {
    if (env.EMAIL_TRANSPORT === 'memory') {
      return;
    }

    if (env.EMAIL_TRANSPORT === 'apps_script') {
      if (!env.APPS_SCRIPT_WEBHOOK_URL || !env.APPS_SCRIPT_SECRET) {
        throw new AppError(
          'Google Apps Script Gmail relay is not configured. Set APPS_SCRIPT_WEBHOOK_URL and APPS_SCRIPT_SECRET in environment variables.',
          503,
          'EMAIL_NOT_CONFIGURED'
        );
      }
      return;
    }

    if (env.EMAIL_TRANSPORT === 'brevo') {
      if (!env.BREVO_API_KEY || !env.GMAIL_USER) {
        throw new AppError(
          'Brevo email transport is not configured. Set BREVO_API_KEY and GMAIL_USER (sender email) in environment variables.',
          503,
          'EMAIL_NOT_CONFIGURED'
        );
      }
      return;
    }

    if (!isGmailConfigured()) {
      throw new AppError(
        'Gmail email authorization is not configured yet. Please set GMAIL_USER and GMAIL_APP_PASSWORD in your .env file and restart the backend.',
        503,
        'EMAIL_NOT_CONFIGURED'
      );
    }
  },

  async sendEmail(params: { to: string; subject: string; text: string; html: string }) {
    this.assertReady();

    const fromAddress = env.GMAIL_USER || 'noreply@taskflow.local';
    const fromHeader = `"${env.GMAIL_FROM_NAME}" <${fromAddress}>`;

    if (env.EMAIL_TRANSPORT === 'memory') {
      testMailOutbox.push({
        from: fromHeader,
        to: params.to,
        subject: params.subject,
        text: params.text,
        html: params.html,
        sentAt: new Date(),
      });
      return;
    }

    if (env.EMAIL_TRANSPORT === 'apps_script') {
      const webhookUrl = env.APPS_SCRIPT_WEBHOOK_URL.trim();
      const secret = env.APPS_SCRIPT_SECRET.trim();

      if (webhookUrl.endsWith('/dev')) {
        throw new AppError(
          'APPS_SCRIPT_WEBHOOK_URL must use the production /exec URL, not /dev.',
          502,
          'EMAIL_DELIVERY_FAILED'
        );
      }

      try {
        const res = await fetch(webhookUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: AbortSignal.timeout(15_000),
          body: JSON.stringify({
            secret,
            to: params.to,
            subject: params.subject,
            text: params.text,
            html: params.html,
            fromName: env.GMAIL_FROM_NAME,
          }),
        });

        const rawText = await res.text();
        let parsed: { ok?: boolean; error?: string } | null = null;
        try {
          parsed = JSON.parse(rawText) as { ok?: boolean; error?: string };
        } catch {
          parsed = null;
        }

        if (!res.ok || !parsed?.ok) {
          console.error('[MailService] Apps Script relay failed:', res.status, rawText.slice(0, 300));

          const looksLikeHtml = rawText.trimStart().startsWith('<');
          if (looksLikeHtml) {
            throw new AppError(
              'Google Apps Script returned a webpage instead of JSON. Check that APPS_SCRIPT_WEBHOOK_URL ends in /exec and deployment "Who has access" is set to "Anyone".',
              502,
              'EMAIL_DELIVERY_FAILED'
            );
          }

          if (parsed?.error === 'Unauthorized') {
            throw new AppError(
              'Google Apps Script rejected the secret (Unauthorized). Verify SHARED_SECRET in Apps Script matches APPS_SCRIPT_SECRET in Render.',
              502,
              'EMAIL_DELIVERY_FAILED'
            );
          }

          throw new AppError(
            `Google Apps Script relay error: ${parsed?.error || `HTTP ${res.status}`}`,
            502,
            'EMAIL_DELIVERY_FAILED'
          );
        }
        return;
      } catch (err) {
        if (err instanceof AppError) throw err;
        console.error('[MailService] Apps Script send failed:', err);
        throw new AppError(
          `Failed to reach Google Apps Script Gmail relay: ${err instanceof Error ? err.message : 'network error'}`,
          502,
          'EMAIL_DELIVERY_FAILED'
        );
      }
    }

    if (env.EMAIL_TRANSPORT === 'brevo') {
      try {
        const res = await fetch('https://api.brevo.com/v3/smtp/email', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'api-key': env.BREVO_API_KEY,
          },
          body: JSON.stringify({
            sender: { name: env.GMAIL_FROM_NAME, email: fromAddress },
            to: [{ email: params.to }],
            subject: params.subject,
            textContent: params.text,
            htmlContent: params.html,
          }),
        });
        if (!res.ok) {
          const errText = await res.text();
          console.error('[MailService] Brevo HTTPS API failed:', res.status, errText);
          throw new Error(`Brevo HTTP ${res.status}`);
        }
        return;
      } catch (err) {
        console.error('[MailService] Brevo send failed:', err);
        throw new AppError(
          'Failed to send verification email via Brevo HTTPS API.',
          502,
          'EMAIL_DELIVERY_FAILED'
        );
      }
    }

    try {
      const transporter = createGmailTransporter();
      await transporter.sendMail({
        from: fromHeader,
        to: params.to,
        subject: params.subject,
        text: params.text,
        html: params.html,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unknown SMTP error';
      console.error('[MailService] Gmail SMTP send failed:', msg);
      throw new AppError(
        'Failed to send verification email via Gmail. Please verify GMAIL_USER and GMAIL_APP_PASSWORD in .env.',
        502,
        'EMAIL_DELIVERY_FAILED'
      );
    }
  },

  async sendSignupOtpEmail(params: { toEmail: string; displayName: string; otp: string }) {
    const subject = `${params.otp} is your TaskFlow verification code`;
    const text = [
      `Hi ${params.displayName},`,
      '',
      `Welcome to TaskFlow! Use the following 6-digit One-Time Password (OTP) to verify and authorize your account:`,
      '',
      `    ${params.otp}`,
      '',
      `This OTP expires in 10 minutes and allows up to 5 attempts.`,
      `If you did not create a TaskFlow account, you can safely ignore this email.`,
    ].join('\n');

    const html = `
      <div style="font-family: Inter, Arial, sans-serif; max-width: 520px; margin: 0 auto; padding: 24px; background: #0f172a; color: #f8fafc; border-radius: 12px; border: 1px solid #1e293b;">
        <h2 style="margin: 0 0 12px; color: #38bdf8; font-size: 20px;">TaskFlow Email Verification</h2>
        <p style="margin: 0 0 16px; color: #cbd5e1; font-size: 14px; line-height: 1.6;">
          Hi <strong>${escapeHtml(params.displayName)}</strong>,
        </p>
        <p style="margin: 0 0 16px; color: #cbd5e1; font-size: 14px; line-height: 1.6;">
          Enter this 6-digit OTP on the TaskFlow verification screen to authorize your new account:
        </p>
        <div style="background: #020617; border: 1px solid #38bdf8; border-radius: 10px; padding: 18px; text-align: center; margin: 20px 0;">
          <span style="font-family: 'Courier New', monospace; font-size: 32px; font-weight: 700; letter-spacing: 8px; color: #38bdf8;">
            ${params.otp}
          </span>
        </div>
        <p style="margin: 0 0 8px; color: #94a3b8; font-size: 12px;">
          This code expires in <strong>10 minutes</strong>. Do not share this code with anyone.
        </p>
        <p style="margin: 0; color: #64748b; font-size: 12px;">
          If you did not request this signup, you can safely ignore this email.
        </p>
      </div>
    `;

    await this.sendEmail({
      to: params.toEmail,
      subject,
      text,
      html,
    });
  },
};

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
