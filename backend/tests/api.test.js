import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import jwt from 'jsonwebtoken';
import app from '../src/app.js';
import { env } from '../src/config/env.js';
import { normalizePhone } from '../src/utils/phone.js';

function request(server, method, path, headers = {}) {
  return new Promise((resolve, reject) => {
    const addr = server.address();
    const req = http.request(
      {
        hostname: '127.0.0.1',
        port: addr.port,
        path,
        method,
        headers,
      },
      (res) => {
        let body = '';
        res.on('data', (chunk) => {
          body += chunk;
        });
        res.on('end', () => {
          try {
            resolve({ status: res.statusCode, body: JSON.parse(body || '{}') });
          } catch {
            resolve({ status: res.statusCode, body });
          }
        });
      }
    );
    req.on('error', reject);
    req.end();
  });
}

test('normalizePhone strips non-digit characters consistently', () => {
  assert.equal(normalizePhone('+91 98765-43210'), '919876543210');
  assert.equal(normalizePhone('919876543210'), '919876543210');
  assert.equal(normalizePhone('(555) 123-4567'), '5551234567');
  assert.equal(normalizePhone(''), '');
});

test('Protected endpoints enforce JWT and admin roles', async () => {
  const server = app.listen(0);
  try {
    // 1. Unauthenticated request to /api/leads returns 401
    const unauth = await request(server, 'GET', '/api/leads');
    assert.equal(unauth.status, 401);

    // 2. Telecaller JWT cannot access /api/users (403)
    const teleToken = jwt.sign(
      { sub: '00000000-0000-0000-0000-000000000001', email: 't@auhiro.com', name: 'Tele', role: 'telecaller' },
      env.jwtSecret
    );
    const forbidden = await request(server, 'GET', '/api/users', {
      Authorization: `Bearer ${teleToken}`,
    });
    assert.equal(forbidden.status, 403);

    // 3. Unknown route returns 404
    const notFound = await request(server, 'GET', '/api/does-not-exist');
    assert.equal(notFound.status, 404);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
