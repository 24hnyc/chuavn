import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';
import worker from '../src/worker.mjs';
import { readCommentGuest, rememberCommentGuest } from '../public/comment-guest.js';

test('guest details are saved and cleared in browser storage', t => {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  t.after(() => original ? Object.defineProperty(globalThis, 'localStorage', original) : delete globalThis.localStorage);
  const values = new Map();
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: key => values.get(key) ?? null,
      setItem: (key, value) => values.set(key, value),
      removeItem: key => values.delete(key)
    }
  });
  assert.equal(readCommentGuest(), null);
  rememberCommentGuest({ name: ' Khách ', email: ' guest@example.com ', text: 'Cảm ơn!' });
  assert.deepEqual(readCommentGuest(), { name: 'Khách', email: 'guest@example.com' });
  rememberCommentGuest(null);
  assert.equal(readCommentGuest(), null);
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    get() { throw new Error('Storage blocked'); }
  });
  rememberCommentGuest({ name: 'Khách', email: 'guest@example.com' });
  assert.equal(readCommentGuest(), null);
});

test('guest comments stay private until approval and trigger one Resend notification', async t => {
  const sqlite = new DatabaseSync(':memory:');
  t.after(() => sqlite.close());
  sqlite.exec('CREATE TABLE records (kind TEXT, id TEXT, body TEXT, PRIMARY KEY(kind, id))');
  const insert = sqlite.prepare('INSERT INTO records VALUES (?, ?, ?)');
  for (const [kind, record] of [
    ['temples', { id: 'temple', name: 'Chùa' }],
    ['posts', { id: 'article', temple: 'temple', title: 'Bài viết' }],
    ['users', { id: 'admin@example.com', role: 'admin', name: 'Admin' }]
  ]) insert.run(kind, record.id, JSON.stringify(record));
  const env = {
    PAGODA_PUBLIC_ORIGIN: 'https://chuavn.test',
    RESEND_API_KEY: 'test-key', PAGODA_MAIL_FROM: 'Chùa Việt <thongbao@chuavn.test>',
    DB: { prepare(sql) {
      const statement = sqlite.prepare(sql);
      return { bind(...args) { return {
        first: () => statement.get(...args),
        all: () => ({ results: statement.all(...args) }),
        run: () => ({ meta: statement.run(...args) })
      }; } };
    } }
  };
  const { createHash } = await import('node:crypto');
  const token = 'a'.repeat(64);
  const session = createHash('sha256').update(token).digest('hex');
  insert.run('sessions', session, JSON.stringify({ id: session, user: 'admin@example.com', expires: Date.now() + 60000 }));
  const deliveries = [];
  let resendStatus = 200;
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    deliveries.push({ url, headers: options.headers, body: JSON.parse(options.body) });
    return Response.json({ id: 'sent' }, { status: resendStatus });
  });
  const call = (path, body, admin = false) => worker.fetch(new Request('https://chuavn.test/api/' + path, {
    method: body ? 'POST' : 'GET',
    headers: { ...(body && { 'Content-Type': 'application/json' }), ...(admin && { Cookie: 'pagoda=' + token }) },
    body: body && JSON.stringify(body)
  }), env);
  const payload = { kind: 'posts', target: 'article', name: 'Khách', email: 'guest@example.com', text: 'Cảm ơn!' };
  assert.equal((await call('comments', { ...payload, email: 'invalid' })).status, 400);
  assert.equal((await call('comments', { ...payload, name: '' })).status, 400);
  const created = await call('comments', payload);
  assert.equal(created.status, 200);
  const { id, status } = await created.json();
  assert.equal(status, 'pending');
  assert.equal(deliveries.length, 0);
  assert.deepEqual((await (await call('temples/temple')).json()).comments, []);
  assert.equal((await call('admin/comments', { id, status: 'approved' })).status, 403);
  const decisions = await Promise.all([
    call('admin/comments', { id, status: 'approved' }, true),
    call('admin/comments', { id, status: 'approved' }, true)
  ]);
  assert.deepEqual(decisions.map(response => response.status).sort(), [200, 409]);
  assert.equal(deliveries.length, 1);
  assert.equal(deliveries[0].url, 'https://api.resend.com/emails');
  assert.deepEqual(deliveries[0].body.to, ['guest@example.com']);
  assert.equal(deliveries[0].body.subject, 'Bình luận của bạn đã được duyệt | Chùa Việt');
  assert.match(deliveries[0].body.text, /Nội dung bình luận:\nCảm ơn!/);
  assert.match(deliveries[0].body.text, /https:\/\/chuavn\.test\/chua\/temple\/bai-viet\/article#binh-luan/);
  const published = (await (await call('temples/temple')).json()).comments;
  assert.equal(published[0].author, 'Khách');
  assert.doesNotMatch(JSON.stringify(published), /guest@example\.com/);
  const adminComments = await (await call('admin/comments', undefined, true)).json();
  assert.equal(adminComments[0].emailStatus, 'sent');
  const rejected = await (await call('comments', { ...payload, text: 'Một bình luận khác' })).json();
  assert.equal((await call('admin/comments', { id: rejected.id, status: 'rejected' }, true)).status, 200);
  assert.equal(deliveries.length, 1);
  const template = { subject: 'Cảm ơn bạn!', message: 'Bình luận đã được đăng.', signature: 'Ban biên tập Chùa Việt' };
  assert.equal((await call('admin/email-template')).status, 403);
  assert.equal((await call('admin/email-template', template)).status, 403);
  const defaults = await (await call('admin/email-template', undefined, true)).json();
  assert.equal(defaults.subject, 'Bình luận của bạn đã được duyệt | Chùa Việt');
  assert.equal((await call('admin/email-template', { ...template, subject: 'Tiêu đề\nBcc: bad@example.com' }, true)).status, 400);
  assert.equal((await call('admin/email-template', { ...template, message: '  ' }, true)).status, 400);
  assert.equal((await call('admin/email-template', { ...template, from: 'bad@example.com' }, true)).status, 200);
  const saved = await (await call('admin/email-template', undefined, true)).json();
  assert.deepEqual(saved, template);
  resendStatus = 429;
  t.mock.method(console, 'warn', () => {});
  const another = await (await call('comments', { ...payload, text: 'Bình luận mới' })).json();
  const approved = await (await call('admin/comments', { id: another.id, status: 'approved' }, true)).json();
  assert.equal(approved.status, 'approved');
  assert.equal(approved.emailStatus, 'failed');
  assert.equal(deliveries[1].body.subject, template.subject);
  assert.equal(deliveries[1].body.from, 'Chùa Việt <thongbao@chuavn.test>');
  assert.match(deliveries[1].body.text, /^Bình luận đã được đăng\.\n\nNội dung bình luận:\nBình luận mới\n\nXem bình luận tại https:\/\/chuavn\.test\/chua\/temple\/bai-viet\/article#binh-luan\n\nBan biên tập Chùa Việt/);

  assert.equal((await call('comments', { ...payload, kind: 'temples', target: 'article' })).status, 404);
  const overview = await call('comments', { ...payload, kind: 'temples', target: 'temple', text: 'Bình luận giới thiệu' });
  assert.equal(overview.status, 200);
  const { id: overviewId } = await overview.json();
  assert.equal((await (await call('temples/temple')).json()).comments.some(item => item.id === overviewId), false);
  resendStatus = 200;
  assert.equal((await call('admin/comments', { id: overviewId, status: 'approved' }, true)).status, 200);
  assert.match(deliveries[2].body.text, /https:\/\/chuavn\.test\/chua\/temple#gioi-thieu-binh-luan/);
  const overviewComment = (await (await call('temples/temple')).json()).comments.find(item => item.id === overviewId);
  assert.equal(overviewComment?.kind, 'temples');
  assert.equal(overviewComment.email, undefined);
  const reply = { ...payload, kind: 'temples', target: 'temple', text: 'Cảm ơn bạn.\nChúc an lành.', parentId: overviewId };
  assert.equal((await call('comments', { ...reply, parentId: id })).status, 404);
  const replyResponse = await call('comments', reply);
  assert.equal(replyResponse.status, 200);
  const { id: replyId } = await replyResponse.json();
  assert.equal((await (await call('temples/temple')).json()).comments.some(item => item.id === replyId), false);
  assert.equal((await call('admin/comments', { id: replyId, status: 'approved' }, true)).status, 200);
  assert.ok(deliveries[3].body.text.includes(reply.text));
  assert.equal((await (await call('temples/temple')).json()).comments.find(item => item.id === replyId)?.parentId, overviewId);
  assert.equal((await call('comments', { ...reply, parentId: replyId })).status, 404);
});

test('local admin and a guest can complete moderation using the Node server', { timeout: 10000 }, async t => {
  const dir = await mkdtemp(join(tmpdir(), 'chuavn-comments-'));
  const child = spawn(process.execPath, ['server.mjs'], {
    env: { ...process.env, PORT: '0', PAGODA_DATA_DIR: dir, PAGODA_PUBLIC_MODE: '0', RESEND_API_KEY: '' },
    stdio: ['ignore', 'pipe', 'pipe']
  });
  const closed = once(child, 'close');
  t.after(async () => {
    child.kill();
    await closed;
    await rm(dir, { recursive: true, force: true });
  });
  const [stdout] = await once(child.stdout, 'data', { signal: AbortSignal.timeout(7000) });
  const origin = stdout.toString().trim();
  const postJSON = (path, body, cookie) => fetch(origin + '/api/' + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(cookie && { Cookie: cookie }) },
    body: JSON.stringify(body)
  });
  const setup = await postJSON('account/setup', { name: 'Admin', email: 'admin@example.com', password: 'example-test-password' });
  assert.equal(setup.status, 200);
  const cookie = setup.headers.get('Set-Cookie').split(';')[0];
  const template = { subject: 'Thông báo', message: 'Đã duyệt.', signature: '' };
  assert.equal((await postJSON('admin/email-template', template)).status, 403);
  assert.equal((await postJSON('admin/email-template', template, cookie)).status, 200);
  const templateResponse = await fetch(origin + '/api/admin/email-template', { headers: { Cookie: cookie } });
  assert.deepEqual(await templateResponse.json(), template);
  const detailURL = origin + '/api/temples/thien-mu';
  const detail = await (await fetch(detailURL)).json();
  const created = await postJSON('comments', {
    kind: 'posts', target: detail.posts[0].id, name: 'Khách thử nghiệm', email: 'guest@example.com', text: 'Cảm ơn.'
  });
  assert.equal(created.status, 200);
  const { id } = await created.json();
  assert.deepEqual((await (await fetch(detailURL)).json()).comments, []);
  const approved = await postJSON('admin/comments', { id, status: 'approved' }, cookie);
  assert.equal(approved.status, 200);
  assert.equal((await approved.json()).emailStatus, 'not_configured');
  const [comment] = (await (await fetch(detailURL)).json()).comments;
  assert.equal(comment.author, 'Khách thử nghiệm');
  assert.equal(comment.email, undefined);

  const overviewURL = origin + '/chua/thien-mu';
  const openingMarkup = await (await fetch(overviewURL)).text();
  assert.match(openingMarkup, /id="gioi-thieu-binh-luan"/);
  assert.match(openingMarkup, /data-comment-target="thien-mu"/);
  const overview = await postJSON('comments', {
    kind: 'temples', target: 'thien-mu', name: 'Khách giới thiệu', email: 'guest@example.com', text: 'Bình luận giới thiệu <chùa>'
  });
  assert.equal(overview.status, 200);
  const { id: overviewId } = await overview.json();
  assert.doesNotMatch(await (await fetch(overviewURL)).text(), /Khách giới thiệu/);
  assert.equal((await postJSON('admin/comments', { id: overviewId, status: 'approved' }, cookie)).status, 200);
  const markup = await (await fetch(overviewURL)).text();
  assert.match(markup, /Bình luận giới thiệu &lt;chùa&gt;/);
  const [, renderedMain] = markup.match(/<main\b[^>]*>([\s\S]*?)<\/main>/);
  assert.doesNotMatch(renderedMain, /Khách thử nghiệm/);
  assert.doesNotMatch(markup, /guest@example\.com/);
  const overviewComment = (await (await fetch(detailURL)).json()).comments.find(item => item.id === overviewId);
  assert.equal(overviewComment?.kind, 'temples');

  const reply = await postJSON('comments', {
    kind: 'temples', target: 'thien-mu', parentId: overviewId, name: 'Khách trả lời', email: 'reply@example.com', text: 'Nội dung trả lời'
  });
  assert.equal(reply.status, 200);
  const { id: replyId } = await reply.json();
  assert.doesNotMatch(await (await fetch(overviewURL)).text(), /Nội dung trả lời/);
  assert.equal((await postJSON('admin/comments', { id: replyId, status: 'approved' }, cookie)).status, 200);
  const withReply = await (await fetch(overviewURL)).text();
  assert.match(withReply, new RegExp('data-reply-to="' + overviewId + '"'));
  assert.match(withReply, /class="story-comment-replies"[^>]*>.*Nội dung trả lời/);
  assert.doesNotMatch(withReply, /reply@example\.com/);
});
