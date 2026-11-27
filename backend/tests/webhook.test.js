import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import http from 'node:http';
import app from '../src/app.js';
import { env } from '../src/config/env.js';
import { extractLeadFields, verifyMetaSignature } from '../src/routes/webhook.js';

test('verifyMetaSignature validates HMAC-SHA256 signatures correctly', () => {
  const secret = 'test_app_secret';
  const body = Buffer.from(JSON.stringify({ object: 'page', entry: [] }));
  const validSig =
    'sha256=' + crypto.createHmac('sha256', secret).update(body).digest('hex');

  assert.equal(verifyMetaSignature(body, validSig, secret), true);
  assert.equal(verifyMetaSignature(body, 'sha256=deadbeef', secret), false);
  assert.equal(verifyMetaSignature(body, undefined, secret), false);
});

test('extractLeadFields maps Meta field_data into normalized lead fields', () => {
  const result = extractLeadFields([
    { name: 'full_name', values: ['Rohan Verma'] },
    { name: 'phone_number', values: ['+91 98765-43210'] },
    { name: 'email', values: ['rohan@example.com'] },
  ]);

  assert.deepEqual(result, {
    name: 'Rohan Verma',
    phone: '919876543210',
    email: 'rohan@example.com',
  });
});

test('GET /webhook/meta verifies hub.verify_token and returns hub.challenge', async () => {
  const prevToken = env.verifyToken;
  env.verifyToken = 'auhiro_test_token';
  const server = app.listen(0);

  try {
    const port = server.address().port;

    const okRes = await fetch(
      `http://127.0.0.1:${port}/webhook/meta?hub.mode=subscribe&hub.verify_token=auhiro_test_token&hub.challenge=123456`
    );
    assert.equal(okRes.status, 200);
    assert.equal(await okRes.text(), '123456');

    const badRes = await fetch(
      `http://127.0.0.1:${port}/webhook/meta?hub.mode=subscribe&hub.verify_token=wrong&hub.challenge=123456`
    );
    assert.equal(badRes.status, 403);
  } finally {
    env.verifyToken = prevToken;
    await new Promise((resolve) => server.close(resolve));
  }
});

test('POST /webhook/meta rejects invalid X-Hub-Signature-256 and accepts valid signature', async () => {
  const prevSecret = env.appSecret;
  env.appSecret = 'my_test_secret';
  const server = app.listen(0);

  try {
    const port = server.address().port;
    const payload = JSON.stringify({ object: 'whatsapp_business_account', entry: [] });
    const sig =
      'sha256=' + crypto.createHmac('sha256', env.appSecret).update(payload).digest('hex');

    const invalidRes = await fetch(`http://127.0.0.1:${port}/webhook/meta`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Hub-Signature-256': 'sha256=bad' },
      body: payload,
    });
    assert.equal(invalidRes.status, 401);

    const validRes = await fetch(`http://127.0.0.1:${port}/webhook/meta`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Hub-Signature-256': sig },
      body: payload,
    });
    assert.equal(validRes.status, 200);
    assert.equal(await validRes.text(), 'EVENT_RECEIVED');
  } finally {
    env.appSecret = prevSecret;
    await new Promise((resolve) => server.close(resolve));
  }
});
