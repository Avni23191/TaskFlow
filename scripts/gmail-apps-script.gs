/**
 * TaskFlow Gmail HTTPS Relay (Google Apps Script)
 *
 * Why this exists:
 * Free cloud hosts like Render block outbound SMTP ports (465/587),
 * so traditional Nodemailer SMTP fails in production.
 * Deploying this script in your own Google account sends OTP emails
 * directly from your own Gmail ID over standard HTTPS (port 443) at ₹0 cost.
 *
 * Setup:
 * 1. Open https://script.google.com and click "New project".
 * 2. Replace the code with this file.
 * 3. In Project Settings -> Script Properties (or replace the constant below),
 *    set SHARED_SECRET to a long random string (matching APPS_SCRIPT_SECRET in Render).
 * 4. Click Deploy -> New deployment -> Type: Web app
 *    - Execute as: Me (your Gmail ID)
 *    - Who has access: Anyone
 * 5. Copy the Web app URL (https://script.google.com/macros/s/.../exec)
 *    into APPS_SCRIPT_WEBHOOK_URL on Render.
 */

const SHARED_SECRET =
  PropertiesService.getScriptProperties().getProperty('SHARED_SECRET') ||
  'REPLACE_WITH_YOUR_RANDOM_SECRET';

function doGet() {
  return ContentService.createTextOutput(
    JSON.stringify({ ok: true, service: 'TaskFlow Gmail Relay' })
  ).setMimeType(ContentService.MimeType.JSON);
}

function doPost(e) {
  try {
    const body = JSON.parse(e.postData.contents || '{}');

    if (!body.secret || body.secret !== SHARED_SECRET) {
      return ContentService.createTextOutput(
        JSON.stringify({ ok: false, error: 'Unauthorized' })
      ).setMimeType(ContentService.MimeType.JSON);
    }

    if (!body.to || !body.subject) {
      return ContentService.createTextOutput(
        JSON.stringify({ ok: false, error: 'Missing required fields' })
      ).setMimeType(ContentService.MimeType.JSON);
    }

    GmailApp.sendEmail(body.to, body.subject, body.text || '', {
      htmlBody: body.html || '',
      name: body.fromName || 'TaskFlow',
    });

    return ContentService.createTextOutput(
      JSON.stringify({ ok: true })
    ).setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService.createTextOutput(
      JSON.stringify({ ok: false, error: String(err) })
    ).setMimeType(ContentService.MimeType.JSON);
  }
}
