import { chantSource, greatCompassionArticle, greatCompassionVerses } from './scripture-library.mjs';

const scriptures = {
  'chu-dai-bi': {
    id: 'chu-dai-bi', title: 'Chú Đại Bi', unit: 'biến',
    opening: 'Nam mô Đại Bi Hội Thượng Phật Bồ-tát (3 lần).\nThiên thủ thiên nhãn vô ngại Đại Bi Tâm Đà-la-ni.',
    verses: greatCompassionVerses, source: chantSource, article: greatCompassionArticle.path,
  },
  'hoi-huong': {
    id: 'hoi-huong', title: 'Kệ hồi hướng', unit: 'lượt',
    verses: ['Nguyện đem công đức này', 'Hướng về khắp tất cả',
      'Đệ tử và chúng sinh', 'Đều trọn thành Phật đạo.'],
  },
};
const audioFiles = new Set(['chuong-v1.mp3', 'mo-v1.mp3', 'a-di-da-v1.mp3',
  'quan-the-am-v1.mp3', 'bon-su-v1.mp3']);
const audioPath = '/tu-tap/am-thanh/';
const catalogPath = '/api/tu-tap/bai-tung';

export async function practiceCatalog(readRecord) {
  let record;
  try { record = await readRecord?.(); } catch { /* use the bundled catalog */ }
  const ids = record?.visibility === 'published' && Array.isArray(record.entries)
    ? [...new Set(record.entries)].filter(id => typeof id === 'string' && Object.hasOwn(scriptures, id))
    : [];
  return { entries: (ids.length ? ids : Object.keys(scriptures)).map(id => scriptures[id]) };
}

export async function practiceResponse(request, env, url = new URL(request.url)) {
  if (url.pathname !== catalogPath && !url.pathname.startsWith(audioPath)) return;
  const head = request.method === 'HEAD';
  if (!head && request.method !== 'GET') {
    return new Response(null, { status: 405, headers: { Allow: 'GET, HEAD' } });
  }
  if (url.pathname === catalogPath) {
    const catalog = await practiceCatalog(async () => {
      const row = await env.DB.prepare('SELECT body FROM records WHERE kind=? AND id=?')
        .bind('practice', 'scriptures').first();
      return row && JSON.parse(row.body);
    });
    return new Response(head ? null : JSON.stringify(catalog), { headers: {
      'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'public, max-age=300',
      'X-Content-Type-Options': 'nosniff',
    } });
  }

  const file = url.pathname.slice(audioPath.length);
  if (!audioFiles.has(file)) return new Response(null, { status: 404 });
  let object;
  try {
    const key = 'tu-tap/' + file;
    object = await (head ? env.BUCKET?.head(key) : env.BUCKET?.get(key));
  } catch { /* the same versioned bytes are available in Assets */ }
  if (!object) {
    return env.ASSETS?.fetch(new Request(new URL('/tu-tap/' + file, url), { method: request.method }))
      ?? new Response(null, { status: 404 });
  }
  return new Response(head ? null : object.body, { headers: {
    'Content-Type': 'audio/mpeg', 'Cache-Control': 'public, max-age=31536000, immutable',
    'X-Content-Type-Options': 'nosniff', 'X-Practice-Audio': 'r2', ETag: object.httpEtag,
  } });
}
