import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';
import worker from '../src/worker.mjs';
import { refreshPublicCatalog } from '../src/public-content.mjs';
import { contributionsForUser } from '../src/contribution-queries.mjs';
import { renderSourceLink } from '../public/source-links.js';
import { renderPhotoCredit } from '../public/temple-cover.js';

const shell = await readFile(new URL('../public/index.html', import.meta.url), 'utf8');
const origin = 'https://chuavn.test';

test('information URLs can be edited without losing the original link', async t => {
  const { call, env, sqlite } = fixture(t);
  const token = '7'.repeat(64);
  const sessionId = createHash('sha256').update(token).digest('hex');
  const user = 'slug-admin@example.com';
  const insert = sqlite.prepare('INSERT INTO records VALUES (?, ?, ?)');
  insert.run('users', user, JSON.stringify({ id:user, role:'admin' }));
  insert.run('sessions', sessionId, JSON.stringify({ id:sessionId, user, expires:Date.now()+60000 }));
  const save = body => worker.fetch(new Request(origin+'/api/admin/information', {
    method:'POST',headers:{Cookie:'pagoda='+token,'Content-Type':'application/json'},body:JSON.stringify(body),
  }),env);
  const fields={title:'Đường dẫn bài mới',category:'di-chua',body:'Nội dung bài viết',visibility:'published'};
  const item=await (await save(fields)).json();
  assert.equal(item.href,'/thong-tin/duong-dan-bai-moi');
  assert.equal((await save(fields)).status,409);
  assert.equal((await save({...fields,slug:'lan-dau-di-chua'})).status,409);
  const saved=await (await save({...item,title:'Tiêu đề đã đổi',slug:'duong-dan-da-doi'})).json();
  assert.equal(saved.id,item.id);
  const redirect=await call(item.href+'?ref=test');
  assert.equal(redirect.status,301);
  assert.equal(redirect.headers.get('Location'),origin+saved.href+'?ref=test');
  assert.match(await (await call(saved.href)).text(),new RegExp('rel="canonical" href="'+origin+saved.href+'"'));
  assert.equal((await save({...fields,slug:item.slug})).status,409);
  const sitemap=await (await call('/sitemap.xml')).text();
  assert.ok(sitemap.includes(saved.href+'</loc>'));
  assert.ok(!sitemap.includes(item.href+'</loc>'));
});

test('information articles preserve formatted runs and inline images while validating links', async t => {
  const { call, env, sqlite } = fixture(t);
  const token = 'f'.repeat(64);
  const sessionId = createHash('sha256').update(token).digest('hex');
  const insert = sqlite.prepare('INSERT INTO records VALUES (?, ?, ?)');
  const user = 'editor-admin@example.com';
  insert.run('users', user, JSON.stringify({ id: user, role: 'admin' }));
  insert.run('sessions', sessionId, JSON.stringify({ id: sessionId, user, expires: Date.now() + 60_000 }));
  const save = (body, action = '') => worker.fetch(new Request(origin + '/api/admin/information' + action, {
    method: 'POST', headers: { Cookie: 'pagoda=' + token, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  }), env);
  const image = await save({ upload: 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aY9sAAAAASUVORK5CYII=' }, '/image');
  assert.equal(image.status, 200);
  const { url } = await image.json();
  assert.equal((await call(url)).status, 404);
  const document = {version:1, blocks:[
    {id:'text',type:'paragraph',children:[
      {text:'Chữ đậm',marks:{bold:true}}, {text:'Chữ nghiêng',marks:{italic:true}},
      {text:'Chữ gạch chân',marks:{underline:true}}, {text:'Liên kết',marks:{link:{href:'/kinh-phat'}}},
    ]},
    {id:'image',type:'image',src:url,alt:'Ảnh trong bài',caption:'Chú thích'},
  ]};
  const payload = { title:'Bài có định dạng', category:'di-chua', visibility:'published', document };
  const bad = structuredClone(payload);
  bad.document.blocks[0].children[3].marks.link.href = 'javascript:invalid';
  assert.equal((await save(bad)).status, 400);
  const saved = await save(payload);
  assert.equal(saved.status, 200);
  const item = await saved.json();
  const html = await (await call(item.href)).text();
  assert.match(html, /<strong>Chữ đậm<\/strong><em>Chữ nghiêng<\/em><u>Chữ gạch chân<\/u><a href="\/kinh-phat">Liên kết<\/a>/);
  assert.ok(html.includes('src="' + url + '" alt="Ảnh trong bài"'));
  assert.match(html, /<figcaption>Chú thích<\/figcaption>/);
  assert.equal((await call(url)).status, 200);
  assert.equal((await save({...item, visibility:'archived'})).status, 200);
  assert.equal((await call(url)).status, 404);
});

test('information cover uploads appear in the authenticated library and follow article visibility', async t => {
  const { call, env, sqlite } = fixture(t);
  const token = '9'.repeat(64);
  const sessionId = createHash('sha256').update(token).digest('hex');
  const user = 'cover-admin@example.com';
  const insert = sqlite.prepare('INSERT INTO records VALUES (?, ?, ?)');
  insert.run('users', user, JSON.stringify({ id:user, role:'admin' }));
  insert.run('sessions', sessionId, JSON.stringify({ id:sessionId, user, expires:Date.now() + 60000 }));
  const request = (action, data) => worker.fetch(new Request(origin + '/api/admin/information' + action, {
    method:data ? 'POST' : 'GET', headers:{ Cookie:'pagoda=' + token, 'Content-Type':'application/json' },
    ...(data ? { body:JSON.stringify(data) } : {}),
  }), env);
  assert.equal((await call('/api/admin/information/media')).status,403);
  const { url } = await (await request('/image', {
    name:'Ảnh bìa thử.png', upload:'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aY9sAAAAASUVORK5CYII=',
  })).json();
  const library = await (await request('/media')).json();
  assert.ok(library.some(item => item.url === url && item.name === 'Ảnh bìa thử.png'));
  assert.ok(library.some(item => item.name === 'Ảnh chùa'));
  assert.ok(library.every(item => item.title !== 'Ảnh nháp' && item.name !== 'Ảnh nháp'));
  const draft = await (await request('',{title:'Bài thử ảnh bìa',category:'di-chua',image:url,body:'Nội dung',visibility:'draft',
    imageAlt:'Mô tả ảnh bìa',imageTitle:'Tiêu đề ảnh bìa',imageCaption:'Chú thích ảnh bìa'})).json();
  assert.equal(draft.image,url);
  assert.equal((await call(url)).status,404);
  const publicPost = await request('',{...draft,visibility:'published'});
  assert.equal(publicPost.status,200);
  assert.ok((await (await call('/thong-tin')).text()).includes(url));
  const article = await (await call(draft.href)).text();
  assert.match(article,/alt="Mô tả ảnh bìa" title="Tiêu đề ảnh bìa"/);
  assert.match(article,/<figcaption>Chú thích ảnh bìa<\/figcaption>/);
  assert.equal((await call(url)).status,200);
  assert.equal((await request('',{...draft,revision:2,visibility:'archived'})).status,200);
  assert.equal((await call(url)).status,404);
});

test('information lists 12 public articles per page with crawlable next and previous links', async t => {
  const { call, sqlite } = fixture(t);
  const insert = sqlite.prepare('INSERT INTO records VALUES (?, ?, ?)');
  for (let index = 1; index <= 13; index++) {
    const id = 'phan-trang-' + index;
    insert.run('information', id, JSON.stringify({ id, title: 'Bài số ' + index,
      category: 'di-chua', visibility: index === 13 ? 'draft' : 'published' }));
  }
  const first = await (await call('/thong-tin')).text();
  const second = await (await call('/thong-tin?trang=2')).text();
  assert.equal((first.match(/class="information-card"/g) || []).length, 12);
  assert.equal((second.match(/class="information-card"/g) || []).length, 2);
  assert.match(first, /href="\/thong-tin\?trang=2" rel="next"/);
  assert.match(second, /href="\/thong-tin" rel="prev"/);
  assert.match(second, /rel="canonical" href="https:\/\/chuavn\.test\/thong-tin\?trang=2"/);
  assert.doesNotMatch(first, /\/thong-tin\/phan-trang-13\b/);
  assert.equal((await call('/thong-tin?trang=3')).status, 404);
});

test('information posts publish through admin and appear in the article index and sitemap', async t => {
  const { call, env, sqlite, disableD1 } = fixture(t);
  const token = 'e'.repeat(64);
  const sessionId = createHash('sha256').update(token).digest('hex');
  const insert = sqlite.prepare('INSERT INTO records VALUES (?, ?, ?)');
  const user = 'information-admin@example.com';
  insert.run('users', user, JSON.stringify({ id: user, role: 'admin' }));
  insert.run('sessions', sessionId, JSON.stringify({ id: sessionId, user, expires: Date.now() + 60_000 }));
  const admin = '/api/admin/information';
  async function save(data) {
    return worker.fetch(new Request(origin + admin, {
      method: 'POST', headers: { Cookie: 'pagoda=' + token, 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    }), env);
  }
  assert.equal((await call(admin)).status, 403);
  const index = await (await call('/thong-tin')).text();
  assert.match(index, /href="https:\/\/chuavn\.test\/thong-tin"/);
  assert.match(index, /\/thong-tin\/lan-dau-di-chua/);

  const response = await save({ title: 'Bài thông tin mới', category: 'di-chua', visibility: 'draft',
    body: '## Ứng xử\n\n<iframe>văn bản</iframe>', sources: 'https://example.org/tai-lieu' });
  assert.equal(response.status, 200);
  const draft = await response.json();
  assert.equal((await call(draft.href)).status, 404);
  assert.doesNotMatch(await (await call('/sitemap.xml')).text(), new RegExp(draft.id));
  assert.equal((await save({ ...draft, visibility:'published', sources:'javascript:invalid' })).status, 400);
  assert.equal((await save({ ...draft, visibility:'published' })).status, 200);
  assert.equal((await save({ ...draft, visibility:'archived' })).status, 409);
  const article = await (await call(draft.href)).text();
  assert.match(article, /<h2>Ứng xử<\/h2>/);
  assert.match(article, /&lt;iframe&gt;văn bản&lt;\/iframe&gt;/);
  assert.match(article, /https:\/\/example\.org\/tai-lieu/);
  assert.match(await (await call('/thong-tin')).text(), /Bài thông tin mới/);
  assert.ok((await (await call('/sitemap.xml')).text()).includes(origin + draft.href));
  assert.equal((await save({ ...draft, revision:2, visibility:'archived' })).status, 200);
  assert.equal((await call(draft.href)).status, 404);
  assert.ok(!(await (await call('/sitemap.xml')).text()).includes(origin + draft.href));
  assert.equal((await save({ id:'lan-dau-di-chua', revision:0, visibility:'archived' })).status, 200);
  disableD1();
  assert.equal((await call('/thong-tin/lan-dau-di-chua')).status, 404);
  assert.doesNotMatch(await (await call('/thong-tin')).text(), /Lần đầu đi chùa cần biết gì/);
});

test('scripture admin publishes categorized editions and keeps drafts private', async t => {
  const { call, env, sqlite } = fixture(t);
  const token = 'd'.repeat(64);
  const sessionId = createHash('sha256').update(token).digest('hex');
  const insert = sqlite.prepare('INSERT INTO records VALUES (?, ?, ?)');
  const user = 'scripture-admin@example.com';
  insert.run('users', user, JSON.stringify({ id: user, role: 'admin' }));
  insert.run('sessions', sessionId, JSON.stringify({ id: sessionId, user, expires: Date.now() + 60_000 }));
  const admin = '/api/admin/scriptures';
  const create = data => worker.fetch(new Request(origin + admin, {
    method: 'POST',
    headers: { Cookie: 'pagoda=' + token, 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  }), env);

  assert.equal((await call(admin)).status, 403);
  const library = await (await call('/kinh-phat')).text();
  assert.equal((library.match(/data-tradition="nam-tong"/g) || []).length, 3);
  assert.equal((library.match(/data-tradition="bac-tong"/g) || []).length, 1);
  assert.equal((await create({ title: 'Sai truyền thống', tradition: 'other' })).status, 400);

  const draft = await (await create({ title: 'Bản tụng thử', tradition: 'bac-tong', visibility: 'draft',
    body: 'Dòng đầu\nDòng sau <script>ví dụ</script>', source: 'https://example.org/ban-tung',
  })).json();
  assert.equal(draft.revision, 1);
  assert.doesNotMatch(await (await call('/kinh-phat')).text(), /Bản tụng thử/);
  assert.equal((await call(draft.href)).status, 404);
  assert.equal((await create({ ...draft, visibility: 'published', body: '' })).status, 400);
  assert.equal((await create({ ...draft, visibility: 'published' })).status, 200);
  assert.equal((await create({ ...draft, visibility: 'archived' })).status, 409);
  assert.match(await (await call('/kinh-phat')).text(), /Bản tụng thử/);
  const article = await (await call(draft.href)).text();
  assert.match(article, /Dòng sau &lt;script&gt;ví dụ&lt;\/script&gt;/);
  assert.match(article, /https:\/\/example\.org\/ban-tung/);
  assert.equal((await create({ ...draft, revision: 2, visibility: 'archived' })).status, 200);
  assert.equal((await call(draft.href)).status, 404);
  const adminEntries = await (await worker.fetch(new Request(origin + admin, {
    headers: { Cookie: 'pagoda=' + token },
  }), env)).json();
  const chant = adminEntries.find(item => item.id === 'chu-dai-bi');
  assert.equal(chant.tradition, 'bac-tong');
  assert.equal((await create({ ...chant, visibility: 'archived' })).status, 200);
  assert.doesNotMatch(await (await call('/kinh-phat')).text(), /Chú Đại Bi/);
  assert.equal((await call('/kinh-phat/chu-dai-bi')).status, 200);
});

test('confirmed dead sources retain credit without a clickable link and verified moves use their new destination', () => {
  assert.match(renderSourceLink('https://bacninh.gov.vn/chua-dau', 'Chùa Dâu'), /href="https:\/\/dsvh.gov.vn\//);
  assert.match(renderSourceLink('https://thuathienhue.gov.vn', 'Cổng thông tin Huế'), /href="https:\/\/hue.gov.vn\/vi-vn"/);
  assert.doesNotMatch(renderSourceLink('https://commons.wikimedia.org/wiki/File:Chua_Thanh_Lang_Son.jpg', 'Ảnh & tác giả'), /href=/);
  assert.doesNotMatch(renderPhotoCredit({source:'https://bacninh.gov.vn/chua-dau',credit:'Tác giả ảnh'}), /href=/);
  assert.match(renderSourceLink('https://phatgiaohcm.vn', 'Tư liệu & ghi công'), /Tư liệu &amp; ghi công/);
  assert.match(renderSourceLink('https://example.org/other-source', 'Nguồn'), /href="https:\/\/example.org\/other-source"/);
});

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
      async head(key) { return objects.get(key) ?? null; },
    async put(key, value, { onlyIf, httpMetadata } = {}) {
        const current = objects.get(key);
        if (onlyIf instanceof Headers && onlyIf.get('If-None-Match') === '*' && current) return null;
        if (onlyIf?.etagMatches && current?.etag !== onlyIf.etagMatches) return null;
        const object = { etag: createHash('sha256').update(value).digest('hex'), json: async () => JSON.parse(value),
          body: value, writeHttpMetadata: headers => {
            if (httpMetadata?.contentType) headers.set('Content-Type', httpMetadata.contentType);
          },
        };
        objects.set(key, object);
        return object;
      },
      async get(key) {
        return objects.get(key) ?? null;
      }
    }
  };
  const call = path => worker.fetch(new Request(origin + path), env);
  return { call, env, queries, sqlite, disableD1: () => { denyD1 = true; } };
}

test('anonymous detail cache serves repeated reads and bypasses signed-in requests', async t => {
  const { env, queries } = fixture(t);
  const saved = new Map();
  const previous = globalThis.caches;
  globalThis.caches = { default: {
    match: async key => saved.get(key.url)?.clone(),
    put: async (key, response) => saved.set(key.url, response)
  } };
  t.after(() => { if (previous) globalThis.caches = previous; else delete globalThis.caches; });
  const pending = [];
  const request = (path, options) => worker.fetch(new Request(origin + path, options), env,
    { waitUntil: job => pending.push(job) });
  const first = await request('/chua/example');
  assert.match(first.headers.get('Cache-Control') || '', /s-maxage=60/);
  await Promise.all(pending);
  const reads = queries.length;
  assert.equal(await (await request('/chua/example')).text(), await first.text());
  assert.equal(queries.length, reads);
  await request('/chua/example', { headers: { Cookie: 'pagoda=session' } });
  assert.ok(queries.length > reads);
  assert.equal(saved.size, 1);
  assert.equal((await request('/chua/hidden')).status, 404);
  assert.equal(saved.size, 1);
});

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
  assert.doesNotMatch(await admin.text(), /id="account"/);
  assert.doesNotMatch(await (await request('/quan-tri/', adminToken)).text(), /id="account"/);
  assert.match(await (await call('/tai-khoan')).text(), /id="account"/);
  assert.equal((await call('/api/admin/posts')).status, 403);
  assert.equal((await request('/api/admin/posts', memberToken)).status, 403);
});

test('temple HTML reuses one indexed public payload without scanning other temples', async t => {
  const { call, env, queries, sqlite } = fixture(t);
  const guide = { title: 'Guide for this temple', description: 'Overview', sections: [
    { id: 'history', title: 'History', paragraphs: ['Original narrative'] }
  ] };
  const insert = sqlite.prepare("INSERT INTO records VALUES ('guides', ?, ?)");
  insert.run('example', JSON.stringify(guide));
  insert.run('another', JSON.stringify({ ...guide, title: 'Unrelated guide' }));
  const response = await call('/chua/example');
  assert.equal(response.status, 200);
  const html = await response.text();
  const boot = html.match(/<script type="application\/json" id="temple-data">([^<]*)<\/script>/);
  assert.ok(boot);
  const details = JSON.parse(boot[1]);
  assert.deepEqual(details.guide, guide);
  assert.match(html, /<title>Guide for this temple/);
  assert.match(html, /<p>Original narrative<\/p>/);
  assert.doesNotMatch(html, /Unrelated guide/);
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

test('public redirects resolve in one hop to published pages and unknown legacy articles stay 404', async t => {
  const { call, env, sqlite } = fixture(t);
  sqlite.prepare('INSERT INTO records VALUES (?, ?, ?)').run('temples', 'chua-ba-chau-doc-3',
    JSON.stringify({ id: 'chua-ba-chau-doc-3', name: 'Chùa Phước Long' }));
  sqlite.prepare('INSERT INTO records VALUES (?, ?, ?)').run('posts', 'verified-legacy-post',
    JSON.stringify({ id: 'verified-legacy-post', temple: 'chua-ba-chau-doc-3', body: 'Nội dung', title: 'Bài viết' }));
  for (const [path, target] of [
    ['/chua/example/?ref=1', '/chua/example?ref=1'],
    ['/chua/phuoc-long/bai-viet/verified-legacy-post/', '/chua/chua-ba-chau-doc-3/bai-viet/verified-legacy-post'],
    ['/muc-dong', '/chua/muc-dong'],
    ['/danh-sach/?q=Chua', '/danh-sach?q=Chua'],
    ['/tu-tap?ref=test', '/tu-tap/?ref=test'],
  ]) {
    const response = await call(path);
    assert.equal(response.status, 301, path);
    assert.equal(response.headers.get('Location'), origin + target);
  }
  assert.equal((await call('/chua/phuoc-long/bai-viet/missing/')).status, 404);
  assert.equal((await call('/chua/thien-hau-binh-duong/bai-viet/missing')).status, 404);
  assert.equal((await call('/chua/missing/')).status, 404);
  for (const path of ['/', '/danh-sach', '/dieu-khoan', '/chinh-sach', '/kinh-phat']) {
    const response = await call(path + '?ref=test');
    assert.ok((await response.text()).includes(`rel="canonical" href="${origin + path}"`), path);
  }
  const insecure = await worker.fetch(new Request('http://chuavn.test/danh-sach/?q=Chua'), env);
  assert.equal(insecure.status, 301);
  assert.equal(insecure.headers.get('Location'), origin + '/danh-sach?q=Chua');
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

test('each homepage request samples three distinct public temples from the catalog', async t => {
  const { call, env, sqlite } = fixture(t);
  const insert = sqlite.prepare('INSERT INTO records VALUES (?, ?, ?)');
  const ids = ['example', 'sample-1', 'sample-2', 'sample-3', 'sample-4'];
  for (const id of ids.slice(1)) {
    insert.run('temples', id, JSON.stringify({ id, name: id }));
  }
  await refreshPublicCatalog(env);

  let draw = 0;
  t.mock.method(Math, 'random', () => draw);
  const featured = async () => {
    const response = await call('/api/temples?view=home');
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('Cache-Control'), 'no-store');
    const { featured } = await response.json();
    return featured.map(temple => temple.id);
  };

  const first = await featured();
  draw = 0.99;
  const second = await featured();
  for (const sample of [first, second]) {
    assert.equal(sample.length, 3);
    assert.equal(new Set(sample).size, 3);
    assert.ok(sample.every(id => ids.includes(id)));
  }
  assert.notDeepEqual(new Set(first), new Set(second));
});

test('a delayed catalog refresh cannot overwrite a newer snapshot', async t => {
  const { env, sqlite, call } = fixture(t);
  const put = env.BUCKET.put.bind(env.BUCKET);
  const started = Promise.withResolvers();
  const resume = Promise.withResolvers();
  env.BUCKET.put = async (...args) => {
    env.BUCKET.put = put;
    started.resolve();
    await resume.promise;
    return put(...args);
  };
  const first = refreshPublicCatalog(env);
  await started.promise;
  sqlite.prepare('DELETE FROM records WHERE kind=? AND id=?').run('posts', 'example-post');
  await refreshPublicCatalog(env);
  resume.resolve();
  await first;
  assert.doesNotMatch(await (await call('/sitemap.xml')).text(), /example-post/);
});

test('import previews and rejected suggestions leave the catalog alone while approved writes refresh it', async t => {
  const { env, sqlite, call } = fixture(t);
  const token = 'f'.repeat(64);
  const insert = sqlite.prepare('INSERT INTO records VALUES (?,?,?)');
  insert.run('users', 'reviewer', JSON.stringify({ id: 'reviewer', name: 'Admin', role: 'admin' }));
  insert.run('sessions', createHash('sha256').update(token).digest('hex'), JSON.stringify({ user: 'reviewer', expires: Date.now() + 60000 }));
  const post = async (path, body) => {
    const pending = [];
    const response = await worker.fetch(new Request(origin + '/api/admin/' + path, { method: 'POST',
      headers: { Cookie: 'pagoda=' + token, 'Content-Type': 'application/json' }, body: JSON.stringify(body)
    }), env, { waitUntil: job => pending.push(job) });
    assert.equal(response.status, 200, await response.clone().text());
    await Promise.all(pending);
    return pending.length;
  };
  const rows = [{ name: 'Chùa thử', province: 'Hà Nội', wardCode: '00004' }];
  assert.equal(await post('temples/import', { rows, preview: true }), 0);
  assert.equal(await post('temples/import', { rows }), 1);
  const directory = async () => (await (await call('/api/temples?view=map')).json()).temples;
  const temple = (await directory()).find(item => item.name === rows[0].name);
  for (const status of ['rejected','approved']) {
    insert.run('suggestions', status, JSON.stringify({ id: status, temple: temple.id, field: 'name', before: temple.name,
      value: 'Chùa sau duyệt', status: 'pending' }));
    assert.equal(await post('suggestions', { id: status, status }), status === 'approved' ? 1 : 0);
  }
  assert.equal((await directory()).find(item => item.id === temple.id).name, 'Chùa sau duyệt');
});

test('saving a cover updates the public catalog and contributions use the account index', async t => {
  const { env, sqlite, call, queries } = fixture(t);
  await worker.scheduled({}, env);
  await call('/api/temples?view=map');
  const token = 'e'.repeat(64);
  const sessionId = createHash('sha256').update(token).digest('hex');
  const insert = sqlite.prepare('INSERT INTO records VALUES (?,?,?)');
  insert.run('users', 'admin', JSON.stringify({ id: 'admin', role: 'admin' }));
  insert.run('sessions', sessionId, JSON.stringify({ user: 'admin', expires: Date.now() + 60000 }));
  const headers = { Cookie: 'pagoda=' + token, 'Content-Type': 'application/json' };
  const photo = await worker.fetch(new Request(origin + '/api/admin/photos', { method: 'POST', headers,
    body: JSON.stringify({ temple: 'example', title: 'New cover', url: '/new.jpg', cover: true })
  }), env);
  assert.equal(photo.status, 200);
  assert.equal((await (await call('/api/temples?view=map')).json()).temples[0].cover.url, '/new.jpg');
  const previous = JSON.parse(sqlite.prepare("SELECT body FROM records WHERE kind='photos' AND id='example-img'").get().body);
  assert.equal(previous.cover, false);
  assert.equal(previous.revision, 1);
  for (const userId of ['admin','member']) {
    insert.run('comments', userId, JSON.stringify({ userId, temple: 'example', kind: 'posts', target: 'example-post', text: userId }));
  }
  const result = await worker.fetch(new Request(origin + '/api/contributions', { headers }), env);
  const rows = await result.json();
  assert.deepEqual(rows.map(row => [row.name, row.label, row.text]), [['Chùa Mẫu', 'Bài viết', 'admin']]);
  assert.ok(sqlite.prepare('EXPLAIN QUERY PLAN ' + contributionsForUser).all('admin')
    .some(step => step.detail.includes('records_by_contributor')));
  assert.ok(!queries.some(q => q.sql.includes('SELECT body FROM records WHERE kind=? ORDER BY rowid') && q.args[0] === 'photos'));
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
