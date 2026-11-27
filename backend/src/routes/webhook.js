import crypto from 'crypto';
import { Router } from 'express';
import { env } from '../config/env.js';
import { getClient, query } from '../config/db.js';
import { normalizePhone } from '../utils/phone.js';

const router = Router();
const GRAPH_API_BASE = 'https://graph.facebook.com/v21.0';

/**
 * Verify Meta X-Hub-Signature-256 header against raw request body using APP_SECRET.
 */
export function verifyMetaSignature(rawBody, signatureHeader, appSecret) {
  if (!appSecret) return true; // Allow local dev if APP_SECRET is intentionally unset
  if (!signatureHeader || !rawBody) return false;

  const expectedPrefix = 'sha256=';
  if (!signatureHeader.startsWith(expectedPrefix)) return false;

  const receivedHex = signatureHeader.slice(expectedPrefix.length);
  const expectedHex = crypto
    .createHmac('sha256', appSecret)
    .update(rawBody)
    .digest('hex');

  const receivedBuf = Buffer.from(receivedHex, 'hex');
  const expectedBuf = Buffer.from(expectedHex, 'hex');
  if (receivedBuf.length !== expectedBuf.length) return false;

  return crypto.timingSafeEqual(receivedBuf, expectedBuf);
}

/**
 * Map Meta Lead Ads field_data array into { name, phone, email }.
 */
export function extractLeadFields(fieldData = []) {
  const map = {};
  for (const item of fieldData) {
    if (item?.name && Array.isArray(item.values) && item.values.length > 0) {
      map[item.name.toLowerCase()] = item.values[0];
    }
  }

  const fullName =
    map.full_name ||
    map.name ||
    [map.first_name, map.last_name].filter(Boolean).join(' ') ||
    'Meta Lead';

  const rawPhone = map.phone_number || map.phone || map.mobile || '';
  const email = map.email || null;

  return {
    name: String(fullName).trim(),
    phone: normalizePhone(String(rawPhone)),
    email: email ? String(email).trim() : null,
  };
}

/**
 * Insert a new lead or append a note if the phone number already exists.
 */
async function upsertLeadOrAddNote({
  name,
  phone,
  email = null,
  source,
  campaignName = null,
  adName = null,
  formName = null,
  remark = null,
  duplicateNote,
}) {
  if (!phone || phone.length < 7) {
    console.warn(`[WEBHOOK] Skipping ${source} lead: invalid or missing phone`);
    return;
  }

  const client = await getClient();
  try {
    await client.query('BEGIN');

    const existing = await client.query('SELECT id FROM leads WHERE phone = $1', [phone]);
    if (existing.rows[0]) {
      const leadId = existing.rows[0].id;
      await client.query(
        'INSERT INTO notes (lead_id, note_text) VALUES ($1, $2)',
        [leadId, duplicateNote || `Follow-up ${source} interaction: ${remark || 'No message'}`]
      );
      await client.query('COMMIT');
      return;
    }

    const insertRes = await client.query(
      `INSERT INTO leads (
        name, phone, email, source, lead_type,
        campaign_name, ad_name, form_name, status, remark
      ) VALUES ($1, $2, $3, $4, 'Warm', $5, $6, $7, 'New', $8)
      RETURNING id`,
      [name, phone, email, source, campaignName, adName, formName, remark]
    );

    const leadId = insertRes.rows[0].id;
    await client.query(
      `INSERT INTO status_history (lead_id, old_status, new_status)
       VALUES ($1, NULL, 'New')`,
      [leadId]
    );

    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

/**
 * Fetch leadgen details from Meta Graph API and store in CRM.
 */
async function processLeadgenEvent(value) {
  const leadgenId = value?.leadgen_id;
  if (!leadgenId) return;

  if (!env.pageAccessToken) {
    console.warn('[WEBHOOK] PAGE_ACCESS_TOKEN not configured; cannot fetch leadgen_id:', leadgenId);
    return;
  }

  const url = `${GRAPH_API_BASE}/${encodeURIComponent(
    leadgenId
  )}?fields=id,created_time,field_data,platform,campaign_name,ad_name,form_id&access_token=${encodeURIComponent(
    env.pageAccessToken
  )}`;

  const response = await fetch(url);
  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    throw new Error(`Graph API leadgen lookup failed (${response.status}): ${errText}`);
  }

  const data = await response.json();
  const { name, phone, email } = extractLeadFields(data.field_data || []);

  const platform = String(data.platform || '').toLowerCase();
  const source = platform === 'ig' || platform === 'instagram' ? 'Instagram' : 'Facebook';

  let formName = value?.form_name || null;
  if (!formName && data.form_id) {
    try {
      const formRes = await fetch(
        `${GRAPH_API_BASE}/${encodeURIComponent(data.form_id)}?fields=name&access_token=${encodeURIComponent(
          env.pageAccessToken
        )}`
      );
      if (formRes.ok) {
        const formData = await formRes.json();
        formName = formData.name || data.form_id;
      }
    } catch {
      formName = data.form_id;
    }
  }

  await upsertLeadOrAddNote({
    name,
    phone,
    email,
    source,
    campaignName: data.campaign_name || value?.campaign_name || null,
    adName: data.ad_name || value?.ad_name || null,
    formName,
    remark: `Lead submitted via ${source} Lead Ad`,
    duplicateNote: `Re-submitted ${source} Lead Ad (${data.campaign_name || 'N/A'})`,
  });
}

/**
 * Process Click-to-WhatsApp incoming message event.
 */
async function processWhatsAppMessages(value) {
  const messages = value?.messages || [];
  const contacts = value?.contacts || [];

  for (const msg of messages) {
    const rawFrom = msg.from || contacts[0]?.wa_id || '';
    const phone = normalizePhone(rawFrom);
    const contactMatch = contacts.find((c) => normalizePhone(c.wa_id) === phone) || contacts[0];
    const name = contactMatch?.profile?.name || `WhatsApp ${phone}`;

    const messageText =
      msg.text?.body ||
      msg.button?.text ||
      msg.interactive?.button_reply?.title ||
      msg.interactive?.list_reply?.title ||
      `[${msg.type || 'message'} received]`;

    await upsertLeadOrAddNote({
      name,
      phone,
      source: 'WhatsApp',
      campaignName: msg.referral?.headline || 'Click-to-WhatsApp',
      adName: msg.referral?.source_id || null,
      remark: messageText,
      duplicateNote: `WhatsApp message: ${messageText}`,
    });
  }
}

/**
 * Process full Meta webhook payload asynchronously after 200 ACK.
 */
async function processWebhookPayload(payload) {
  try {
    await query('INSERT INTO webhook_logs (payload) VALUES ($1)', [JSON.stringify(payload)]);
  } catch (err) {
    console.error('[WEBHOOK] Failed to log payload:', err.message);
  }

  const entries = Array.isArray(payload?.entry) ? payload.entry : [];
  for (const entry of entries) {
    const changes = Array.isArray(entry?.changes) ? entry.changes : [];
    for (const change of changes) {
      try {
        if (change.field === 'leadgen') {
          await processLeadgenEvent(change.value);
        } else if (
          change.field === 'messages' ||
          payload.object === 'whatsapp_business_account'
        ) {
          await processWhatsAppMessages(change.value);
        }
      } catch (err) {
        console.error(`[WEBHOOK] Error processing ${change.field}:`, err.message);
      }
    }
  }
}

/**
 * GET /webhook/meta
 * Meta webhook verification endpoint.
 */
router.get('/meta', (req, res) => {
  const mode = req.query['hub.mode'];
  const token = req.query['hub.verify_token'];
  const challenge = req.query['hub.challenge'];

  if (mode === 'subscribe' && env.verifyToken && token === env.verifyToken) {
    return res.status(200).send(String(challenge || ''));
  }

  return res.status(403).json({ error: 'Webhook verification failed' });
});

/**
 * POST /webhook/meta
 * Receive Meta Lead Ads and WhatsApp Cloud API events.
 * Verifies X-Hub-Signature-256, responds 200 immediately, then processes asynchronously.
 */
router.post('/meta', (req, res) => {
  const signature = req.headers['x-hub-signature-256'];
  if (!verifyMetaSignature(req.rawBody, signature, env.appSecret)) {
    return res.status(401).json({ error: 'Invalid X-Hub-Signature-256' });
  }

  // Acknowledge immediately to prevent Meta retries
  res.status(200).send('EVENT_RECEIVED');

  // Process asynchronously
  setImmediate(() => {
    processWebhookPayload(req.body).catch((err) => {
      console.error('[WEBHOOK] Unhandled processing error:', err.message);
    });
  });
});

export default router;
