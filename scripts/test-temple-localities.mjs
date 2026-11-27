import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { once } from 'node:events';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';
import { directoryData, renderDirectoryShell } from '../src/directory.mjs';
import { wardOptions } from '../src/administrative-areas.mjs';
import { provinces } from '../provinces.mjs';
import worker from '../src/worker.mjs';

const normalize = value => String(value ?? '').toLowerCase().normalize('NFD')
  .replace(/\p{M}/gu, '').replace(/đ/g, 'd').trim();
const temples = [
  { id: 'ba-dinh', name: 'Chùa An', province: 'Hà Nội', provinceCode: '01', wardCode: '00004' },
  { id: 'ngoc-ha', name: 'Chùa An', province: 'Hà Nội', provinceCode: '01', wardCode: '00008' },
  { id: 'legacy', name: 'Chùa An', province: 'Hà Nội' }
];

function directory(query) {
  return directoryData(new URLSearchParams(query), temples, [], normalize, () => true);
}

test('filter and suggest same-name temples by different wards', () => {
  assert.deepEqual(directory('province=01&ward=00004&view=list').temples.map(t => t.id), ['ba-dinh']);
  assert.deepEqual(directory('province=01&ward=00008&q=Chua+An&suggest=1').suggestions.map(t => [t.id, t.ward]), [['ngoc-ha', 'Phường Ngọc Hà']]);
  assert.deepEqual(directory('province=01&q=Chua+An+Ba+Dinh&view=list').temples.map(t => t.id), ['ba-dinh']);
});

test('continue to list legacy records under province name links', () => {
  assert.equal(directory('province=Hà Nội&view=list').total, 3);
  assert.equal(directory('province=Hà Nội&ward=99999&view=list').total, 0);
});

test('render selected ward options on direct navigation', () => {
  const html = renderDirectoryShell('<main></main>', new URL('https://example.test/danh-sach?province=01&ward=00004'), normalize);
  assert.match(html, /name="ward"/);
  assert.match(html, /value="00004" selected>Phường Ba Đình/);
});

test('the locality catalog covers the existing provinces and all ward codes', () => {
  const wards = provinces.flatMap(province => {
    const options = wardOptions(province, normalize);
    assert.ok(options.length, province);
    return options;
  });
  assert.equal(wards.length, 3321);
  assert.equal(new Set(wards.map(({ code }) => code)).size, 3321);
});

test('local admin saves ward-only addresses and checks CSV duplicates', { timeout: 15000 }, async t => {
  const temp = await mkdtemp(join(tmpdir(), 'chuavn-localities-'));
  const child = spawn(process.execPath, ['server.mjs'], {
    env: { ...process.env, PAGODA_DATA_DIR: temp, PAGODA_PUBLIC_MODE: '0', PORT: '0' },
    stdio: ['ignore', 'pipe', 'inherit']
  });
  t.after(async () => {
    if (child.exitCode === null) {
      const closed = once(child, 'close');
      child.kill();
      await closed;
    }
    await rm(temp, { recursive: true, force: true });
  });
  const [output] = await once(child.stdout, 'data');
  const origin = output.toString().trim();
  let cookie;
  const post = (path, body) => fetch(origin + '/api/' + path, {
    method: 'POST', headers: { 'Content-Type': 'application/json', ...(cookie ? { Cookie: cookie } : {}) },
    body: JSON.stringify(body)
  });
  const setup = await post('account/setup', { name: 'Admin', email: 'demo@example.test', password: 'demo-password' });
  assert.equal(setup.status, 200);
  cookie = setup.headers.get('set-cookie').split(';')[0];

  const first = { name: 'Chùa Kiểm Thử', province: 'Hà Nội', wardCode: '00004', visibility: 'published' };
  const second = { ...first, wardCode: '00008' };
  const response = await post('admin/temples', first);
  assert.equal(response.status, 200, await response.clone().text());
  const saved = await response.json();
  assert.equal(saved.provinceCode, '01');
  assert.equal(saved.wardCode, '00004');
  assert.equal(saved.address, '');
  assert.equal(saved.lat, null);
  const detail = await fetch(origin + '/chua/' + saved.id).then(r => r.text());
  assert.match(detail, /Phường Ba Đình, Hà Nội/);
  assert.equal((await post('admin/temples', second)).status, 200);
  assert.equal((await post('admin/temples', first)).status, 409);
  assert.equal((await post('admin/temples', { ...first, province: 'Huế' })).status, 400);
  const unchanged = await post('admin/temples', { ...saved, province: 'Hà Nội', wardCode: '' });
  assert.equal((await unchanged.json()).id, saved.id);
  const legacy = { name: 'Chùa CSV cũ', province: 'Hà Nội', address: 'Địa chỉ cũ' };
  assert.equal((await post('admin/temples/import', { rows: [legacy] })).status, 200);
  assert.equal((await post('admin/temples/import', { rows: [{ ...first, name: 'Chùa CSV' }], preview: true })).status, 200);
  assert.equal((await post('admin/temples/import', { rows: [second], preview: true })).status, 409);
  const wards = await fetch(origin + '/api/wards?province=01').then(r => r.json());
  assert.ok(wards.wards.some(ward => ward.code === '00004' && ward.name === 'Phường Ba Đình'));
});

test('Worker validates CSV preview and inserts the batch together', async t => {
  const sqlite = new DatabaseSync(':memory:');
  t.after(() => sqlite.close());
  sqlite.exec('CREATE TABLE records (kind TEXT, id TEXT, body TEXT, PRIMARY KEY(kind,id))');
  const token = 'a'.repeat(64);
  const sessionId = createHash('sha256').update(token).digest('hex');
  const insert = sqlite.prepare('INSERT INTO records VALUES (?,?,?)');
  insert.run('sessions', sessionId, JSON.stringify({ user: 'admin', expires: Date.now() + 60000 }));
  insert.run('users', 'admin', JSON.stringify({ name: 'Admin', role: 'admin' }));
  const DB = {
    prepare(sql) {
      const statement = sqlite.prepare(sql);
      return { run: () => statement.run(), all: () => ({ results: statement.all() }), bind: (...args) => ({
        first: () => statement.get(...args),
        all: () => ({ results: statement.all(...args) }),
        run: () => statement.run(...args)
      }) };
    },
    async batch(statements) {
      sqlite.exec('BEGIN');
      try {
        const results = statements.map(statement => statement.run());
        sqlite.exec('COMMIT');
        return results;
      } catch (error) {
        sqlite.exec('ROLLBACK');
        throw error;
      }
    }
  };
  const origin = 'https://example.test';
  let catalog;
  const BUCKET = {
    head: async () => catalog,
    async put(_key, payload) {
      catalog = { etag: createHash('sha256').update(payload).digest('hex') };
      return catalog;
    }
  };
  const postCSV = (rows, preview) => worker.fetch(new Request(origin + '/api/admin/temples/import', {
    method: 'POST', headers: { 'Content-Type': 'application/json', Cookie: `pagoda=${token}` },
    body: JSON.stringify({ rows, preview })
  }), { DB, BUCKET });
  const count = () => sqlite.prepare("SELECT count(*) AS count FROM records WHERE kind='temples'").get().count;
  const first = { name: 'Chùa Thử Worker', provinceCode: '01', wardCode: '00004' };
  const second = { ...first, wardCode: '00008' };
  assert.equal((await postCSV([first, first], true)).status, 409);
  assert.equal((await postCSV([first, { ...first, provinceCode: '46' }], false)).status, 400);
  assert.equal((await postCSV([first, second], true)).status, 200);
  assert.equal(count(), 0);
  assert.equal((await postCSV([first, second], false)).status, 200);
  assert.equal(count(), 2);
  assert.equal((await postCSV([second], true)).status, 409);

  assert.equal((await postCSV([{ ...first, name: 'Chùa Ân' }], false)).status, 200);
  const overlapping = await Promise.all([
    postCSV([{ ...first, name: 'Chùa An' }], false),
    postCSV([{ ...first, name: 'Chùa An' }], false)
  ]);
  assert.deepEqual(overlapping.map(({ status }) => status).sort(), [200, 409]);
  assert.equal(count(), 4);
});
