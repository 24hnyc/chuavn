import assert from 'node:assert/strict';
import { test } from 'node:test';
import { practiceResponse } from '../src/practice.mjs';

const visit = (path, env = {}, init) =>
  practiceResponse(new Request('https://chuavn.top' + path, init), env);

test('practice leaves the home and existing APIs to their normal routes', async () => {
  assert.equal(await visit('/'), undefined);
  assert.equal(await visit('/api/temples?q=thien+mu'), undefined);
});

test('practice uses D1 to order only published, known scripture entries', async () => {
  const DB = { prepare(query) {
    assert.match(query, /SELECT body FROM records/);
    return { bind(kind, id) {
      assert.deepEqual([kind, id], ['practice', 'scriptures']);
      return { first: async () => ({ body: JSON.stringify({
        visibility: 'published', entries: ['hoi-huong', '../private', 'chu-dai-bi', 'hoi-huong'],
      }) }) };
    } };
  } };
  const response = await visit('/api/tu-tap/bai-tung', { DB });
  const { entries } = await response.json();
  assert.deepEqual(entries.map(entry => entry.id), ['hoi-huong', 'chu-dai-bi']);
  assert.equal(entries[1].verses.length, 84);
  assert.equal((await (await visit('/api/tu-tap/bai-tung')).json()).entries.length, 2);
  assert.equal((await visit('/api/tu-tap/bai-tung', {}, { method: 'POST' })).status, 405);
});

test('audio only exposes approved R2 keys and uses a bundled fallback', async () => {
  const keys = [];
  const BUCKET = { get: async key => {
    keys.push(key);
    return { body: 'audio', httpEtag: '"test"' };
  } };
  const path = '/tu-tap/am-thanh/chuong-v1.mp3';
  const response = await visit(path, { BUCKET });
  assert.equal(response.headers.get('Content-Type'), 'audio/mpeg');
  assert.equal(response.headers.get('X-Practice-Audio'), 'r2');
  assert.equal(await response.text(), 'audio');
  assert.equal((await visit('/tu-tap/am-thanh/private.mp3', { BUCKET })).status, 404);
  assert.deepEqual(keys, ['tu-tap/chuong-v1.mp3']);
  const fallback = await visit(path, { ASSETS: { fetch: request => {
    assert.equal(new URL(request.url).pathname, '/tu-tap/chuong-v1.mp3');
    return new Response('fallback');
  } } });
  assert.equal(await fallback.text(), 'fallback');
});
