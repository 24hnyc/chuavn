import { fallbackRecords } from './fallback-records.mjs';

const catalogKey = 'internal/public-catalog-v1.json';
const catalogMemory = new WeakMap();
let bundledCatalog;
const contentKinds = ['events', 'posts', 'photos', 'stays', 'comments'];
const publicRecord = record => record && (record.visibility ?? 'published') === 'published';
const fallbackRows = kind => Object.values(fallbackRecords[kind] ?? {});

export async function templeContent(db, temple) {
  const groups = Object.fromEntries(contentKinds.map(kind => [kind, []]));
  try {
    const { results } = await db.prepare(`SELECT kind, body FROM records
      WHERE kind IN ('events','posts','photos','stays','comments') AND json_extract(body,'$.temple')=? ORDER BY rowid`)
      .bind(temple).all();
    if (results && results.length > 0) {
      for (const { kind, body } of results) groups[kind].push(JSON.parse(body));
      if (results.every(row => row.kind === 'comments')) {
        for (const kind of contentKinds.filter(kind => kind !== 'comments')) {
          groups[kind] = fallbackRows(kind).filter(row => row.temple === temple);
        }
      }
    } else {
      for (const kind of contentKinds) groups[kind] = fallbackRows(kind).filter(row => row.temple === temple);
    }
  } catch {
    for (const kind of contentKinds) groups[kind] = fallbackRows(kind).filter(row => row.temple === temple);
  }

  const { events, posts, photos, stays, comments } = groups;
  const visiblePosts = posts.filter(publicRecord);
  const visiblePhotos = photos.filter(publicRecord);
  const publicTargets = new Map([
    ['temples', new Set([temple])],
    ['posts', new Set(visiblePosts.map(row => row.id))],
    ['photos', new Set(visiblePhotos.map(row => row.id))]
  ]);
  const visibleComments = comments.filter(row => row.status === 'approved' && publicTargets.get(row.kind)?.has(row.target))
    .map(({ id, target, kind, text, author, created, parentId }) => ({ id, target, kind, text, author, created, parentId }));
  return { events: events.filter(publicRecord), posts: visiblePosts, photos: visiblePhotos,
    stays: stays.filter(row => row.visibility === 'published'), comments: visibleComments };
}

export async function photoAtPath(db, pathname) {
  const row = await db.prepare("SELECT body FROM records WHERE kind='photos' AND json_extract(body,'$.url')=? ORDER BY rowid LIMIT 1")
    .bind(pathname).first();
  return row && JSON.parse(row.body);
}

export async function refreshPublicCatalog({ DB, BUCKET }) {
  await DB.batch([
    DB.prepare("CREATE INDEX IF NOT EXISTS records_by_temple ON records (kind, json_extract(body,'$.temple'))"),
    DB.prepare("CREATE INDEX IF NOT EXISTS records_by_photo_url ON records (json_extract(body,'$.url')) WHERE kind='photos'")
  ]);
  const { results } = await DB.prepare(`WITH ranked_photos AS (
    SELECT rowid, body, row_number() OVER (PARTITION BY json_extract(body,'$.temple') ORDER BY
      CASE WHEN coalesce(json_extract(body,'$.cover'),0) NOT IN (0,'') THEN -rowid ELSE rowid END) AS choice
    FROM records WHERE kind='photos' AND coalesce(json_extract(body,'$.visibility'),'published')='published'
  )
  SELECT kind, record FROM (
    SELECT kind, rowid, CASE WHEN kind='posts' THEN json_object('id',id,'temple',json_extract(body,'$.temple'),
      'updatedAt',json_extract(body,'$.updatedAt'),'date',json_extract(body,'$.date')) ELSE body END AS record
    FROM records WHERE kind IN ('temples','posts') AND coalesce(json_extract(body,'$.visibility'),'published')='published'
    UNION ALL
    SELECT 'photos', rowid, body FROM ranked_photos WHERE choice=1
  ) ORDER BY rowid`).all();
  const groups = { temples: [], photos: [], posts: [] };
  for (const { kind, record } of results) groups[kind].push(record);
  const payload = Object.entries(groups).map(([kind, rows]) => `"${kind}":[${rows.join(',')}]`).join(',');
  await BUCKET.put(catalogKey, `{${payload}}`, { httpMetadata: { contentType: 'application/json' } });
  catalogMemory.delete(BUCKET);
}

export async function publicCatalog(bucket) {
  const cached = catalogMemory.get(bucket);
  if (cached?.expires > Date.now()) return cached.data;
  try {
    const object = await bucket?.get(catalogKey);
    if (object) {
      const data = await object.json();
      catalogMemory.set(bucket, { data, expires: Date.now() + 30000 });
      return data;
    }
  } catch (error) {
    console.warn('Could not load the public directory catalog from R2', error.message);
  }
  if (!bundledCatalog) {
    const covers = new Map();
    for (const photo of fallbackRows('photos')) {
      if (publicRecord(photo) && (!covers.has(photo.temple) || photo.cover)) covers.set(photo.temple, photo);
    }
    bundledCatalog = {
      temples: fallbackRows('temples').filter(publicRecord),
      photos: [...covers.values()],
      posts: fallbackRows('posts').filter(publicRecord)
    };
  }
  return bundledCatalog;
}
