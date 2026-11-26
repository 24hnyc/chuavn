import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';
import worker from '../src/worker.mjs';

const shell = await readFile(new URL('../public/index.html', import.meta.url), 'utf8');
const origin = 'https://chuavn.test';

function fixture(t) {
  const sqlite = new DatabaseSync(':memory:');
  t.after(() => sqlite.close());
  sqlite.exec('CREATE TABLE records (kind TEXT, id TEXT, body TEXT NOT NULL, PRIMARY KEY(kind,id))');
  const insert = sqlite.prepare('INSERT INTO records VALUES (?, ?, ?)');
  const record = (kind, item) => insert.run(kind, item.id, JSON.stringify(item));
  record('temples', { id: 'example', name: 'Chùa Mẫu', province: 'Huế', address: 'Huế' });
  record('temples', { id: 'hidden', name: 'Chùa Ẩn', visibility: 'archived' });
  record('photos', { id: 'example-img', temple: 'example', url: '/anh/11111111-1111-1111-1111-111111111111', title: 'Ảnh chùa', cover: true });
  record('photos', { id: 'draft-img', temple: 'example', url: '/anh/22222222-2222-2222-2222-222222222222', title: 'Ảnh nháp', visibility: 'draft' });
  record('posts', { id: 'example-post', temple: 'example', title: 'Bài viết', body: '</script><script>example</script>' });
  record('posts', { id: 'hidden-post', temple: 'hidden', title: 'Tin Ẩn', body: 'Ẩn' });
  record('stays', { id: 'legacy-stay', temple: 'example', title: 'Chỗ nghỉ thiếu trạng thái' });
  record('comments', { id: 'approved', temple: 'example', kind: 'posts', target: 'example-post', status: 'approved', author: 'Khách', text: 'Nội dung đã duyệt', email: 'private@example.com' });
  record('comments', { id: 'pending', temple: 'example', kind: 'posts', target: 'example-post', status: 'pending', text: 'Nội dung chờ duyệt' });
  for (let i = 0; i < 1000; i++) record('photos', { id: `other-${i}`, temple: 'another', url: '/other.jpg' });
  const queries = [];
  const objects = new Map();
  let denyD1 = false;
  const env = {
    PAGODA_PUBLIC_ORIGIN: origin,
    ASSETS: { fetch: async () => new Response(shell) },
    DB: {
      prepare(sql) {
        if (denyD1) throw new Error('D1 read limit reached');
        const statement = sqlite.prepare(sql);
        const execute = (args = []) => ({
          first: async () => statement.get(...args),
          all: async () => {
            const results = statement.all(...args);
            queries.push({ sql, args, count: results.length });
            return { results };
          },
          run: async () => ({ meta: statement.run(...args) })
        });
        return { ...execute(), bind: (...args) => execute(args) };
      },
      async batch(statements) { return Promise.all(statements.map(statement => statement.run())); }
    },
    BUCKET: {
      async put(key, value) { objects.set(key, value); },
      async get(key) {
        const value = objects.get(key);
        return value === undefined ? null : { json: async () => JSON.parse(value) };
      }
    }
  };
  const call = path => worker.fetch(new Request(origin + path), env);
  return { call, env, queries, sqlite, disableD1: () => { denyD1 = true; } };
}

test('Worker only serves the admin page to a signed-in admin', async t => {
  const { call, env, sqlite } = fixture(t);
  const insert = sqlite.prepare('INSERT INTO records VALUES (?, ?, ?)');
  const adminToken = 'a'.repeat(64);
  const memberToken = 'b'.repeat(64);
  const expiredToken = 'c'.repeat(64);
  for (const [token, role, expires] of [
    [adminToken, 'admin', Date.now() + 60_000],
    [memberToken, 'member', Date.now() + 60_000],
    [expiredToken, 'admin', 0]
  ]) {
    const sessionId = createHash('sha256').update(token).digest('hex');
    const userId = `${role}-${token[0]}@example.com`;
    insert.run('users', userId, JSON.stringify({ id: userId, role }));
    insert.run('sessions', sessionId, JSON.stringify({ id: sessionId, user: userId, expires }));
  }
  const request = (path, token, method = 'GET') => worker.fetch(new Request(origin + path, {
    method,
    headers: token ? { Cookie: `pagoda=${token}` } : {}
  }), env);
  for (const response of [await call('/quan-tri'), await request('/quan-tri/', expiredToken, 'HEAD')]) {
    assert.equal(response.status, 302);
    assert.equal(response.headers.get('Location'), '/tai-khoan?return=%2Fquan-tri');
    assert.equal(response.headers.get('Cache-Control'), 'private, no-store');
    assert.equal(response.headers.get('X-Robots-Tag'), 'noindex');
  }
  assert.equal((await request('/quan-tri', memberToken)).status, 404);
  const admin = await request('/quan-tri', adminToken);
  assert.equal(admin.status, 200);
  assert.equal(admin.headers.get('Cache-Control'), 'private, no-store');
  assert.equal((await call('/api/admin/posts')).status, 403);
  assert.equal((await request('/api/admin/posts', memberToken)).status, 403);
});

test('temple HTML reuses one indexed public payload without scanning other temples', async t => {
  const { call, env, queries, sqlite } = fixture(t);
  const response = await call('/chua/example');
  assert.equal(response.status, 200);
  const html = await response.text();
  const boot = html.match(/<script type="application\/json" id="temple-data">([^<]*)<\/script>/);
  assert.ok(boot);
  const details = JSON.parse(boot[1]);
  assert.equal(details.temple.id, 'example');
  assert.deepEqual(details.photos.map(photo => photo.id), ['example-img']);
  assert.deepEqual(details.stays, []);
  assert.deepEqual(details.comments.map(comment => comment.id), ['approved']);
  assert.doesNotMatch(boot[1], /private@example\.com|<script>/);
  const detailQueries = queries.slice();
  assert.equal(detailQueries.length, 1);
  assert.ok(detailQueries[0].count < 10);
  const api = await call('/api/temples/example');
  assert.deepEqual(await api.json(), details);
  const article = await call('/chua/example/bai-viet/example-post');
  assert.match(await article.text(), /Nội dung đã duyệt/);
  assert.equal((await call('/chua/hidden')).status, 404);
  assert.equal((await call('/api/temples/hidden')).status, 404);
  assert.equal((await call('/anh/22222222-2222-2222-2222-222222222222')).status, 404);
  await worker.scheduled({}, env);
  const queryPlan = sqlite.prepare('EXPLAIN QUERY PLAN ' + detailQueries[0].sql).all(...detailQueries[0].args);
  assert.ok(queryPlan.some(step => step.detail.includes('records_by_temple')));
  const imagePlan = sqlite.prepare("EXPLAIN QUERY PLAN SELECT body FROM records WHERE kind='photos' AND json_extract(body,'$.url')=? ORDER BY rowid LIMIT 1").all('/example.jpg');
  assert.ok(imagePlan.some(step => step.detail.includes('records_by_photo_url')));
});

test('directory searches, sitemap and guest session avoid D1 even when the daily limit is reached', async t => {
  const { call, env, disableD1 } = fixture(t);
  await worker.scheduled({}, env);
  disableD1();
  const map = await (await call('/api/temples?view=map')).json();
  assert.equal(map.total, 1);
  assert.equal(map.temples[0].cover.url, '/anh/11111111-1111-1111-1111-111111111111');
  const list = await (await call('/api/temples?q=mau&view=list')).json();
  assert.deepEqual(list.temples.map(temple => temple.id), ['example']);
  const sitemap = await (await call('/sitemap.xml')).text();
  assert.match(sitemap, /example-post/);
  assert.doesNotMatch(sitemap, /hidden-post/);
  assert.deepEqual(await (await call('/api/session?public=1')).json(), { user: null });
});

test('missing pages serve the illustrated HTML 404 while API and asset errors stay JSON', async t => {
  const { env } = fixture(t);
  env.ASSETS.fetch = async request => new URL(request.url).pathname === '/index.html'
    ? new Response(shell)
    : new Response(null, { status: 404 });
  const request = (path, options) => worker.fetch(new Request(origin + path, options), env);

  for (const path of ['/duong-dan-cu', '/chua/hidden', '/chua/example/bai-viet/missing']) {
    const response = await request(path, { headers: { Accept: 'text/html' } });
    assert.equal(response.status, 404);
    assert.match(response.headers.get('Content-Type'), /^text\/html/);
    assert.equal(response.headers.get('X-Robots-Tag'), 'noindex');
    const html = await response.text();
    assert.match(html, /<h1>Không tìm thấy trang<\/h1>/);
    assert.match(html, /<span class="not-found-number">404<\/span>/);
    assert.match(html, /src="\/chu-tieu-404-nhay\.webp"/);
    assert.match(html, /href="\/danh-sach"/);
    assert.doesNotMatch(html, /<script\b/);
  }

  const head = await request('/duong-dan-cu', { method: 'HEAD' });
  assert.equal(head.status, 404);
  assert.match(head.headers.get('Content-Type'), /^text\/html/);
  assert.equal(await head.text(), '');

  for (const path of ['/duong-dan-cu', '/api/temples/missing', '/missing.png']) {
    const response = await request(path, path === '/duong-dan-cu'
      ? { headers: { Accept: 'application/json' } }
      : undefined);
    assert.equal(response.status, 404);
    assert.match(response.headers.get('Content-Type'), /^application\/json/);
    assert.ok((await response.json()).error);
  }
});
