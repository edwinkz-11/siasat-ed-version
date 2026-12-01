/** Penyiapan bersama. Memakai database uji terpisah (siasat_test) yang DIKOSONGKAN. */
const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '.env'), quiet: true });
process.env.DB_NAME = process.env.TEST_DB_NAME || 'siasat_test';
process.env.APP_ENV = 'development';
process.env.NODE_ENV = 'test';
process.env.BANK_SIMULATOR = 'true';
process.env.RATE_LIMIT_PER_MINUTE ||= '100000';

const test = require('node:test');
const assert = require('node:assert');
const config = require('../src/config');
const app = require('../src/app');
const { db } = require('../src/db');

let server;
let base;
const tokens = {};

async function api(method, url, { as, body, raw, form, headers = {} } = {}) {
  const res = await fetch(base + url, {
    method,
    headers: {
      ...(body !== undefined || raw !== undefined ? { 'Content-Type': 'application/json' } : {}), // form: fetch menentukan batas multipart sendiri
      ...(as ? { Authorization: `Bearer ${tokens[as]}` } : {}),
      ...headers,
    },
    body: form ?? raw ?? (body !== undefined ? JSON.stringify(body) : undefined),
  });
  const type = res.headers.get('content-type') || '';
  const data = type.includes('json') ? await res.json() : Buffer.from(await res.arrayBuffer());
  return { status: res.status, data, type, headers: res.headers };
}

async function login(name, password = 'password123') {
  const res = await api('POST', '/api/auth/login', { body: { identifier: name, password } });
  if (res.status === 200) tokens[name] = res.data.token;
  return res;
}

function setup(users = ['admin']) {
  test.before(async () => {
    await db.migrate.rollback(undefined, true);
    await db.migrate.latest();
    await db.seed.run();
    server = app.listen(0, '127.0.0.1');
    await new Promise((resolve) => server.once('listening', resolve));
    base = `http://127.0.0.1:${server.address().port}`;
    for (const user of users) await login(user);
  });
  test.after(async () => {
    server.close();
    await db.destroy();
  });
}

const expect = (res, status) => assert.strictEqual(res.status, status, `${res.status} ${JSON.stringify(res.data)}`);

module.exports = { test, assert, api, login, setup, expect, db, config };
