/** Poin 6: setiap panggilan API di Laravel harus punya pasangan route (method + URL) di Express. */
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..', '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');
const PREFIX = { auth: 'auth', bank: 'bank', lecturer: 'lecturer', reports: 'reports', kkm: 'student/activity-submissions', kkmAdmin: 'admin/activity-submissions' };
for (const file of ['home', 'registration', 'billing', 'studies', 'classes', 'activities']) PREFIX[`student/${file}`] = 'student';
for (const file of ['dashboard', 'master', 'people', 'classes', 'invoices', 'activities']) PREFIX[`admin/${file}`] = 'admin';

const routes = [];
for (const [file, prefix] of Object.entries(PREFIX)) {
  const source = read(`backend/src/routes/${file}.js`);
  for (const [, method, url] of source.matchAll(/router\.(get|post|put|delete)\(\s*'([^']+)'/g)) {
    routes.push([method, `${prefix}${url}`.replace(/\/$/, '')]);
  }
  for (const [, name] of source.matchAll(/^crud\('([\w-]+)'/gm)) {
    for (const method of ['get', 'post']) routes.push([method, `${prefix}/${name}`]);
    for (const method of ['get', 'put', 'delete']) routes.push([method, `${prefix}/${name}/:id`]);
  }
}

// "student/classes/$id" atau "admin/{$name}/{$id}" -> potongan variabel dianggap cocok dengan apa pun
function matches(call, route) {
  const a = call.split('/');
  const b = route.split('/');
  return a.length === b.length && a.every((part, i) => part.includes('$') || b[i].startsWith(':') || part === b[i]);
}

test('semua panggilan Api di controller Laravel ada di Express', () => {
  const dir = 'frontend/app/Http/Controllers';
  let total = 0;
  const missing = [];
  for (const file of fs.readdirSync(path.join(root, dir))) {
    for (const [, verb, url] of read(`${dir}/${file}`).matchAll(/api->(get|post|put|delete|upload|download)\(\s*['"]([^'"]+)['"]/g)) {
      const method = { upload: 'post', download: 'get' }[verb] || verb;
      total += 1;
      if (!routes.some(([m, route]) => m === method && matches(url.replace(/[{}]/g, ''), route))) missing.push(`${file}: ${method} ${url}`);
    }
  }
  assert.ok(total > 50, `hanya ${total} panggilan terbaca`);
  assert.deepStrictEqual(missing, []);
});

test('semua nama route yang dipakai view terdaftar', () => {
  const web = read('frontend/routes/web.php');
  const views = fs.readdirSync(path.join(root, 'frontend/resources/views'), { recursive: true }).filter((f) => f.endsWith('.php'));
  const declared = new Set([...web.matchAll(/->name\(["']([\w.$-]+)["']\)/g)].map((m) => m[1]));
  const groups = [...web.matchAll(/->name\('(\w+\.)'\)/g)].map((m) => m[1]);
  const known = (name) => declared.has(name) || groups.some((g) => name.startsWith(g) && (declared.has(name.slice(g.length)) || name.startsWith(`${g}res.`)));
  const missing = [];
  for (const view of views) {
    for (const [, name] of read(`frontend/resources/views/${view}`).matchAll(/route\('([\w.-]+)'[,)]/g)) {
      if (!known(name)) missing.push(`${view}: ${name}`);
    }
  }
  assert.deepStrictEqual(missing, []);
});

test('token, header, dan base URL dikirim dari satu tempat', () => {
  const api = read('frontend/app/Services/Api.php');
  for (const needle of ['withToken', 'acceptJson', 'X-Forwarded-For', "config('siasat.api_url')"]) assert.ok(api.includes(needle), needle);
});
