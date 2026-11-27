import { createHash, randomBytes, randomUUID, scryptSync, timingSafeEqual } from 'node:crypto';
import { isDuplicateTemple, templeLocality, templeLocalityIndex, templeSuggestionLocality, templeWithEditLocality, validateTempleLocality, wardOptions } from './administrative-areas.mjs';
import { legalPages } from '../legal-pages.mjs';
import { directoryData, isDirectoryPath, renderDirectoryShell } from './directory.mjs';
import { isPageNavigation, notFoundResponse } from './not-found.mjs';
import { greatCompassionArticle, renderGreatCompassionArticle, renderScriptureLibrary, renderScriptureArticle, scriptureArticleMetadata, scriptureArticleRoute, scriptureEntries, scriptureLibrary, prepareScripture, scriptureListingSQL, scriptureWriteSQL } from './scripture-library.mjs';
import { stayFields, validateStay } from './stays.mjs';
import { canReplyToComment, commentAuthor, commentEmailTemplateId, limitGuestComments, notifyCommentApproval, validateCommentEmail } from './comment-notifications.mjs';
import { defaultCommentEmail } from '../public/comment-email.js';
import { withoutHeaderAccount } from '../public/html.js';
import { escapeHTML, renderTempleGuide } from '../public/temple-guide-renderer.js';
import { selectTempleCover } from '../public/temple-cover.js';
import { renderTempleDetail, renderTempleOverview } from '../public/temple-detail.js';
import { renderNextTempleEvent, startOf } from '../public/temple-events.js';
import { excerpt, isHistorical, postPath, renderPostArticle, renderPostCards } from '../public/temple-post.js';
import { fallbackRecords } from './fallback-records.mjs';
import { ensurePublicIndexes, photoAtPath, publicCatalog, refreshPublicCatalog, templeContent } from './public-content.mjs';
import { clearTempleCovers, contributionsForUser } from './contribution-queries.mjs';
import { practiceResponse } from './practice.mjs';
import { addPublicCanonical, canonicalTempleId, publicRedirectPath } from './public-routes.mjs';
import { informationPage, informationRoute, informationListingSQL, informationWriteSQL, initialInformationArticle, informationEntries, prepareInformation, informationIndex, informationArticle } from './information.mjs';
import { informationImagePrefix, informationImagePublishedSQL, informationMediaEntries, informationMediaSQL, informationPublicPhotosSQL, informationArticleSQL, matchesInformationURL } from './information.mjs';
import { informationImagePath } from '../public/rich-editor-model.js';

// D1 Helpers with Fallback
const get = async (db, kind, id) => {
  try {
    const row = await db.prepare('SELECT body FROM records WHERE kind=? AND id=?').bind(kind, id).first();
    if (row && row.body) return JSON.parse(row.body);
    return null;
  } catch (err) {
    if (fallbackRecords[kind] && fallbackRecords[kind][id]) {
      return fallbackRecords[kind][id];
    }
    return null;
  }
};

const all = async (db, kind) => {
  try {
    const { results } = await db.prepare('SELECT body FROM records WHERE kind=? ORDER BY rowid').bind(kind).all();
    return results.map(r => JSON.parse(r.body));
  } catch (err) {
    if (fallbackRecords[kind]) {
      return Object.values(fallbackRecords[kind]);
    }
    return [];
  }
};

const putStatement = (db, kind, item) => db.prepare('INSERT INTO records VALUES (?,?,?) ON CONFLICT(kind,id) DO UPDATE SET body=excluded.body')
  .bind(kind, item.id, JSON.stringify(item));
const put = (db, kind, item) => putStatement(db, kind, item).run();

const del = async (db, kind, id) => {
  await db.prepare('DELETE FROM records WHERE kind=? AND id=?').bind(kind, id).run();
};

const normalize = value => String(value ?? '').toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/g, 'd').trim();
const slug = text => normalize(text).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const now = () => new Date().toISOString();
const clean = (value, max = 500) => String(value ?? '').trim().slice(0, max);
function fail(message, status = 400) { throw Object.assign(new Error(message), { status }); }

const isPublic = record => record && (record.visibility ?? 'published') === 'published';

function visibility(input, old) {
  const value = input.visibility ?? old?.visibility ?? 'published';
  if (!['draft', 'published', 'archived'].includes(value)) fail('Trạng thái hiển thị không hợp lệ.');
  return value;
}

function checkRevision(input, old) {
  if (input.revision !== undefined && input.revision !== (old?.revision ?? 0)) {
    fail('Dữ liệu vừa được thay đổi. Đóng biểu mẫu và tải lại danh sách trước khi sửa.', 409);
  }
}

function validDate(value) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value;
}

function needed(value, message) { if (!value) fail(message); return value; }
function requireAdmin(user) { if (user?.role !== 'admin') fail('Bạn cần đăng nhập với quyền quản trị.', 403); }

const templeFields = ['name', 'province', 'address', 'aliases', 'lat', 'lng', 'description', 'founded', 'hours', 'source', 'abbot', 'area', 'areaSource', 'features', 'verified'];
const suggestFields = templeFields.filter(f => !['verified', 'areaSource'].includes(f));
const contentFields = {
  events: ['temple', 'title', 'body', 'start', 'end', 'allDay', 'lunar', 'venue', 'timeNote', 'source'],
  posts: ['temple', 'title', 'body', 'category', 'speaker', 'date', 'image', 'source'],
  photos: ['temple', 'title', 'url', 'credit', 'source', 'license', 'cover'],
  stays: stayFields
};

function safeLink(value, local = false) {
  if (!value) return '';
  if (local && /^\/[\w-]+\.(?:jpe?g|png|webp)$/i.test(value)) return value;
  try { if (new URL(value).protocol === 'https:') return value; } catch {}
  fail('Đường dẫn phải bắt đầu bằng https://.');
}

function templeRecord(input, id) {
  const record = Object.fromEntries(templeFields.map(field => [field, clean(input[field], ['description', 'features'].includes(field) ? 8000 : 600)]));
  for (const [field, max] of [['lat', 90], ['lng', 180]]) {
    const n = record[field] === '' ? null : Number(record[field]);
    if (n !== null && (!Number.isFinite(n) || Math.abs(n) > max)) fail('Tọa độ không hợp lệ.');
    record[field] = n;
  }
  needed(record.name, 'Nhập tên chùa.');
  const locality = validateTempleLocality(record, input, normalize, fail);
  safeLink(record.source);
  safeLink(record.areaSource);
  if (record.verified && !validDate(record.verified)) fail('Ngày xác minh không hợp lệ.');
  if (record.verified && !record.source) fail('Cần ghi nguồn khi xác minh hồ sơ.');
  return { ...record, ...locality, id };
}

function prepareTemple(input, old, templesList) {
  if (input.id && !old) fail('Không tìm thấy hồ sơ.', 404);
  checkRevision(input, old);
  const item = { ...old, ...templeRecord(templeWithEditLocality(input, old, normalize), input.id) };
  const id = input.id || [slug(item.name).slice(0, 120) || 'chua', slug(item.province), item.wardCode].filter(Boolean).join('-');
  if (!/^[a-z0-9][a-z0-9-]{1,200}$/.test(id)) fail('Mã hồ sơ không hợp lệ.');
  item.visibility = visibility(input, old);
  item.revision = (old?.revision ?? 0) + 1;
  if (templesList.some(t => isDuplicateTemple(t, item, normalize))) fail('Hồ sơ chùa có cùng tên và địa bàn đã tồn tại. Kiểm tra hồ sơ trước khi lưu.', 409);
  item.id = !old && (templesList.some(t => t.id === id) || fallbackRecords.temples?.[id]) ? id + '-' + randomUUID().slice(0, 8) : id;
  return item;
}

const insertTemple = (db, item) => db.prepare("INSERT INTO records (kind,id,body) VALUES ('temples',?,?)")
  .bind(item.id, JSON.stringify(item));

const templeIndexReady = new WeakMap();
function ensureTempleIndex(db) {
  if (!templeIndexReady.has(db)) {
    templeIndexReady.set(db, Promise.resolve().then(() => db.prepare(templeLocalityIndex).run()).catch(error => {
      templeIndexReady.delete(db);
      throw error;
    }));
  }
  return templeIndexReady.get(db);
}

async function saveTemple(db, input) {
  const old = input.id && await get(db, 'temples', input.id);
  const item = prepareTemple(input, old, await all(db, 'temples'));
  await ensureTempleIndex(db);
  try {
    if (old) await put(db, 'temples', item);
    else await insertTemple(db, item).run();
  } catch (error) {
    if (/UNIQUE constraint failed/.test(error.message)) fail('Danh bạ vừa thay đổi hoặc đã có chùa cùng tên và địa bàn. Tải lại danh sách trước khi lưu.', 409);
    throw error;
  }
  return item;
}

const imageMime = bytes => {
  if (bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255 && bytes.at(-2) === 255 && bytes.at(-1) === 217) return 'image/jpeg';
  if (bytes.subarray(0, 8).toString('hex') === '89504e470d0a1a0a' && bytes.subarray(12, 16).toString() === 'IHDR') return 'image/png';
  if (bytes.subarray(0, 4).toString() === 'RIFF' && bytes.subarray(8, 12).toString() === 'WEBP') return 'image/webp';
  return null;
};

const imageId = url => /^\/anh\/([a-f0-9-]{36})$/.exec(url || '')?.[1];

async function saveImage(bucket, encoded, prefix = '') {
  if (typeof encoded !== 'string' || encoded.length > 5_592_408 || !/^[A-Za-z0-9+/]+={0,2}$/.test(encoded)) {
    fail('Ảnh tải lên phải nhỏ hơn hoặc bằng 4 MB.');
  }
  const bytes = Buffer.from(encoded, 'base64');
  const mime = imageMime(bytes);
  if (!mime || bytes.length > 4 * 1024 * 1024) fail('Chọn tệp JPG, PNG hoặc WebP hợp lệ, tối đa 4 MB.');
  const id = randomUUID();
  await bucket.put(prefix + id, bytes, {
    httpMetadata: { contentType: mime }
  });
  return (prefix ? '/anh-thong-tin/' : '/anh/') + id;
}

async function saveContent(db, bucket, kind, input) {
  const item = Object.fromEntries(contentFields[kind].map(f => [f, f === 'affiliateUrl' ? String(input[f] ?? '').trim() : clean(input[f], f === 'body' ? 14000 : 700)]));
  const old = input.id && await get(db, kind, input.id);
  if (input.id && !old) fail('Không tìm thấy nội dung.', 404);
  checkRevision(input, old);
  item.visibility = visibility(kind === 'stays' && !old ? { visibility: input.visibility ?? 'draft' } : input, old);
  item.revision = (old?.revision ?? 0) + 1;
  if (old && old.temple !== item.temple) fail('Nội dung đã tạo thuộc hồ sơ chùa ban đầu.');
  needed(await get(db, 'temples', item.temple), 'Chọn chùa.');
  needed(item.title, 'Nhập tiêu đề.');
  safeLink(item.source);

  if (kind === 'photos') {
    const previousImage = imageId(old?.url);
    if (input.upload) item.url = await saveImage(bucket, input.upload);
    else if (!previousImage || item.url !== old.url) needed(safeLink(item.url, true), 'Tải ảnh lên hoặc nhập URL ảnh.');
    safeLink(item.license);
    item.cover = item.cover === 'true';
  } else if (kind === 'stays') {
    validateStay(item, fail);
  } else {
    needed(item.body, 'Nhập nội dung.');
  }

  if (kind === 'events') {
    item.allDay = item.allDay === 'true';
    const valid = date => validDate(date.slice(0, 10)) && (item.allDay ? date.length === 10 : /T(?:[01]\d|2[0-3]):[0-5]\d$/.test(date.slice(10)) && date.length === 16);
    if (!valid(item.start) || (item.end && (!valid(item.end) || item.end < item.start))) fail('Kiểm tra thời gian bắt đầu và kết thúc.');
  }
  if (kind === 'posts' && item.date && !validDate(item.date)) fail('Ngày bài viết không hợp lệ.');
  if (kind === 'posts') safeLink(item.image, true);
  if (kind === 'posts' && item.category === 'Phát biểu của trụ trì') {
    needed(item.speaker, 'Nhập tên người phát biểu.');
    needed(item.date, 'Nhập ngày phát biểu.');
  }
  const id = old?.id || (kind === 'posts' ? ((slug(item.title).slice(0, 72).replace(/-$/, '') || 'bai-viet') + '-' + randomUUID().slice(0, 8)) : randomUUID());
  if (kind === 'posts') {
    item.publishedAt = old?.publishedAt || (!isPublic(old) && isPublic(item) ? now() : undefined);
    if (old) item.updatedAt = now();
  }
  const record = { ...item, id, created: old?.created || now() };
  if (kind === 'stays' && old) {
    const { meta } = await db.prepare(`UPDATE records SET body=? WHERE kind='stays' AND id=? AND json_extract(body,'$.revision')=?`)
      .bind(JSON.stringify(record), id, old.revision).run();
    if (!meta.changes) fail('Dữ liệu vừa được thay đổi. Đóng biểu mẫu và tải lại danh sách trước khi sửa.', 409);
  } else if (kind === 'photos' && item.cover && isPublic(item)) {
    await db.batch([db.prepare(clearTempleCovers).bind(item.temple, id), putStatement(db, kind, record)]);
  } else {
    await put(db, kind, record);
  }
  if (kind === 'photos' && imageId(old?.url) && old.url !== item.url) await bucket.delete(imageId(old.url));
  return { ...item, id };
}

const passwordHash = (password, salt) => scryptSync(password, salt, 64).toString('hex');
const hashToken = token => createHash('sha256').update(token).digest('hex');

async function session(request, db) {
  const cookie = request.headers.get('Cookie');
  const token = cookie?.match(/(?:^|; )pagoda=([a-f0-9]{64})(?:;|$)/)?.[1];
  if (!token) return {};
  const id = hashToken(token);
  const sess = await get(db, 'sessions', id);
  const user = sess?.expires > Date.now() ? await get(db, 'users', sess.user) : null;
  return { id, user };
}

async function startSession(user, db) {
  const token = randomBytes(32).toString('hex');
  await put(db, 'sessions', { id: hashToken(token), user: user.id, expires: Date.now() + 604800000 });
  const cookie = `pagoda=${token}; HttpOnly; SameSite=Lax; Path=/; Secure; Max-Age=604800`;
  return { user: publicUser(user), cookie };
}

const publicUser = user => user ? { name: user.name, role: user.role } : null;

async function readJSON(request, limit = 1_000_000) {
  const contentType = request.headers.get('content-type') || '';
  if (!contentType.startsWith('application/json')) fail('Định dạng yêu cầu không hợp lệ.', 415);
  const text = await request.text();
  if (text.length > limit) fail('Dữ liệu vượt giới hạn cho phép.', 413);
  try {
    const body = JSON.parse(text);
    if (!body || typeof body !== 'object' || Array.isArray(body)) throw Error();
    return body;
  } catch {
    fail('Dữ liệu JSON không hợp lệ.');
  }
}

const attempts = new Map();

async function account(request, db, action, input) {
  const clientIP = request.headers.get('cf-connecting-ip') || '127.0.0.1';
  const history = (attempts.get(clientIP) || []).filter(time => Date.now() - time < 600000);
  if (history.length >= 25) fail('Bạn thao tác quá nhiều. Hãy thử lại sau.', 429);
  attempts.set(clientIP, [...history, Date.now()]);

  const email = clean(input.email, 200).toLowerCase();
  const password = clean(input.password, 200);
  const existing = await get(db, 'users', email);

  if (action === 'login') {
    const salt = existing?.salt || 'dummy-salt';
    const valid = timingSafeEqual(Buffer.from(passwordHash(password, salt), 'hex'), Buffer.from(existing?.hash || '0'.repeat(128), 'hex'));
    if (!existing || !valid) fail('Email hoặc mật khẩu không đúng.', 401);
    return startSession(existing, db);
  }

  const allUsers = await all(db, 'users');
  const hasAdmin = allUsers.some(u => u.role === 'admin');
  const admin = action === 'setup';

  if (admin && hasAdmin) fail('Quản trị viên đã được thiết lập.', 403);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || password.length < 10) fail('Nhập email hợp lệ và mật khẩu từ 10 ký tự.');
  if (existing) fail('Email này đã có tài khoản.', 409);

  const salt = randomBytes(16).toString('hex');
  const user = { id: email, name: needed(clean(input.name, 80), 'Nhập tên hiển thị.'), salt, hash: passwordHash(password, salt), role: admin ? 'admin' : 'member' };
  await put(db, 'users', user);
  return startSession(user, db);
}

async function review(db, kind, input, user) {
  const item = await get(db, kind, input.id);
  if (!item || item.status !== 'pending') fail('Đề mục đã được xử lý.', 409);
  if (!['approved', 'rejected'].includes(input.status)) fail('Chọn kết quả phê duyệt.');
  const temple = await get(db, 'temples', item.temple);
  if (kind === 'suggestions' && input.status === 'approved') {
    if (temple[item.field] !== item.before && input.confirmCurrent !== temple[item.field]) {
      fail('Hồ sơ đã thay đổi. Tải lại và xác nhận giá trị hiện tại.', 409);
    }
    const changes = item.field === 'area' ? { area: item.value, areaSource: item.value ? item.source : '' } : { [item.field]: item.value };
    await saveTemple(db, { ...temple, ...changes, ...templeSuggestionLocality(temple, item.field, item.value, normalize) });
  }
  const updated = { ...item, status: input.status, note: clean(input.note, 600), reviewedAt: now(), reviewedBy: user.name, previousValue: kind === 'suggestions' ? temple[item.field] : undefined };
  if (kind === 'comments') {
    const result = await db.prepare("UPDATE records SET body=? WHERE kind='comments' AND id=? AND json_extract(body,'$.status')='pending'")
      .bind(JSON.stringify(updated), item.id).run();
    if (!result.meta.changes) fail('Đề mục đã được xử lý.', 409);
  } else {
    await put(db, kind, updated);
  }
  return updated;
}

// SSR & Metadata Helpers
function describePage(html, title, description) {
  return html.replace(/<title>.*?<\/title>/, () => '<title>' + escapeHTML(title) + ' | Chùa Việt</title>')
    .replace(/name="description" content="[^"]*"/, () => 'name="description" content="' + escapeHTML(description) + '"');
}

function replaceMain(html, content) {
  return html.replace(/(<main\b[^>]*>).*?(<\/main>)/s, (_, open, close) => open + content + close);
}

function articleHead({ title, description, canonical, image, schema }) {
  return '<meta property="og:type" content="article"><meta property="og:title" content="' + escapeHTML(title) + '"><meta property="og:description" content="' + escapeHTML(description) + '">' +
    (canonical ? '<link rel="canonical" href="' + escapeHTML(canonical) + '"><meta property="og:url" content="' + escapeHTML(canonical) + '">' : '') +
    (image ? '<meta property="og:image" content="' + escapeHTML(image) + '">' : '') +
    '<script type="application/ld+json">' + JSON.stringify(schema).replace(/</g, '\\u003c') + '</script>';
}

async function templePageData(db, temple) {
  const [content, guide] = await Promise.all([templeContent(db, temple.id), get(db, 'guides', temple.id)]);
  return { temple: { ...temple, ...templeLocality(temple, normalize) }, ...content, guide };
}

function renderGuidePage(html, data, origin) {
  const { temple, photos, posts, events, stays, comments } = data;
  const guide = renderTempleGuide(temple, '', photos, data.guide);
  const photo = selectTempleCover(photos);
  const sortedEvents = [...events].sort((a,b) => startOf(a)-startOf(b));
  const article = renderTempleDetail({
    temple, cover: photo, overview: renderTempleOverview(temple, guide, stays, photos, comments, data.guide), nextEvent: renderNextTempleEvent(sortedEvents),
    fallbackPosts: posts.length ? renderPostCards(temple, posts, comments) : ''
  });
  const custom = data.guide;
  const title = custom?.title || (temple.name + (temple.province ? ' (' + temple.province + ')' : '') + ' – Lịch sử, kiến trúc và cẩm nang đi lễ');
  const description = (custom?.description || temple.description || [temple.name, temple.address || temple.ward, temple.province].filter(Boolean).join(', ')).slice(0, 160);
  const modified = custom?.modified || temple.verified || undefined;
  const canonical = origin ? origin + '/chua/' + temple.id : undefined;
  const image = origin && photo ? new URL(photo.url, origin).href : undefined;
  const schema = {
    '@context': 'https://schema.org', '@type': 'BuddhistTemple', name: temple.name,
    alternateName: temple.aliases || undefined, description, url: canonical, image,
    address: temple.address || [temple.ward, temple.province].filter(Boolean).join(', ') || undefined,
    openingHours: temple.hours || undefined,
    geo: Number.isFinite(temple.lat) && Number.isFinite(temple.lng) ? { '@type': 'GeoCoordinates', latitude: temple.lat, longitude: temple.lng } : undefined,
    mainEntityOfPage: canonical, dateModified: modified
  };
  const head = articleHead({ title, description, canonical, image, schema });
  return replaceMain(describePage(html, title, description).replace('</head>', () => head + '</head>'), article);
}

async function renderArticlePage(html, temple, post, db, origin) {
  const href = postPath(temple.id, post.id);
  const canonical = origin ? origin + href : undefined;
  const image = post.image && (origin ? new URL(post.image, origin).href : post.image.startsWith('https://') ? post.image : undefined);
  const description = excerpt(post, 155);
  const schema = {
    '@context': 'https://schema.org', '@type': 'Article', headline: post.title, description, inLanguage: 'vi', image: image || undefined,
    author: { '@type': 'Organization', name: 'Chùa Việt', url: origin },
    datePublished: post.publishedAt || (!isHistorical(post) ? post.date || undefined : undefined),
    dateModified: post.updatedAt, mainEntityOfPage: canonical,
    about: { '@type': 'Place', name: temple.name, url: origin ? origin + '/chua/' + temple.id : undefined }
  };
  const { photos, posts, comments } = await templeContent(db, temple.id);
  const photo = post.image && photos.find(item => item.url === post.image);
  const article = renderPostArticle(temple, post, {
    related: posts.filter(item => item.id !== post.id), photo,
    comments: comments.filter(item => item.kind === 'posts' && item.target === post.id)
  });
  const head = articleHead({ title: post.title, description, canonical, image, schema });
  return replaceMain(describePage(html, post.title, description).replace('</head>', () => head + '</head>'), article)
    .replace(/<link rel="stylesheet" href="\/leaflet\.css">\s*|<script src="\/leaflet\.js" defer><\/script>\s*/g, '');
}

function renderLegalPage(html, page, email) {
  const contact = email && /^[\w.+-]+@[\w.-]+\.[a-z]+$/i.test(email)
    ? '<p>Liên hệ <a class="text-link" href="mailto:' + escapeHTML(email) + '">' + escapeHTML(email) + '</a>.</p>'
    : '<p>Trân trọng cảm ơn quý phật tử và bạn đọc đã đồng hành cùng Chùa Việt.</p>';
  const sections = page.sections.map(([heading, body]) => '<section><h2>' + escapeHTML(heading) + '</h2><p>' + escapeHTML(body) + '</p></section>').join('');
  const article = '<article class="wrap content legal-page"><h1>' + escapeHTML(page.title) + '</h1><p class="tag">Cập nhật ngày <time datetime="2026-11-23">23/11/2026</time></p>' + sections + '<section><h2>Liên hệ</h2>' + contact + '</section></article>';
  return describePage(html, page.title, page.description).replace(/(<main\b[^>]*>).*?(<\/main>)/s, (_, open, close) => open + article + close);
}

// API Handler
async function handleApi(request, env, url, ctx) {
  const route = url.pathname.split('/').slice(2).map(decodeURIComponent);
  const [section, id, action] = route;
  if (request.method === 'GET' && section === 'wards' && !id) return { wards: wardOptions(url.searchParams.get('province'), normalize) };
  if (request.method === 'GET' && section === 'temples' && !id) {
    const { temples, photos } = await publicCatalog(env.BUCKET);
    return directoryData(url.searchParams, temples, photos, normalize, isPublic);
  }
  if (request.method === 'GET' && section === 'temples' && id) {
    const temple = await get(env.DB, 'temples', id);
    if (!isPublic(temple)) fail('Không tìm thấy chùa.', 404);
    return templePageData(env.DB, temple);
  }
  const current = await session(request, env.DB);
  const user = current.user;

  if (request.method === 'GET') {
    if (section === 'session') {
      if (url.searchParams.get('public') === '1') return { user: publicUser(user) };
      const allUsers = await all(env.DB, 'users');
      return { user: publicUser(user), setup: !allUsers.some(u => u.role === 'admin') };
    }
    if (section === 'contributions') {
      if (!user) fail('Đăng nhập để xem đóng góp.', 401);
      const { results } = await env.DB.prepare(contributionsForUser).bind(user.id).all();
      return results.map(({ body, name, title }) => {
        const item = JSON.parse(body);
        return { kind: item.kind || 'suggestions', temple: item.temple, name: name ?? undefined,
          label: item.field || title || undefined,
          text: item.text ?? item.value, status: item.status, note: item.note, created: item.created };
      });
    }
    if (section === 'admin') {
      requireAdmin(user);
      if (id === 'email-template') return (await get(env.DB, 'settings', commentEmailTemplateId))?.template ?? defaultCommentEmail;
      if (id === 'information' && !action) {
        const { results } = await env.DB.prepare("SELECT body FROM records WHERE kind='information' ORDER BY rowid DESC").all();
        return informationEntries(results.map(row => JSON.parse(row.body)));
      }
      if (id === 'information' && action === 'media') {
        const [uploads, photos] = await Promise.all([
          env.DB.prepare(informationMediaSQL).all(), env.DB.prepare(informationPublicPhotosSQL).all(),
        ]);
        return informationMediaEntries(uploads.results,photos.results);
      }
      if (id === 'scriptures' && !action) {
        const { results } = await env.DB.prepare("SELECT body FROM records WHERE kind='scriptures' ORDER BY rowid").all();
        return scriptureEntries(results.map(row => JSON.parse(row.body)));
      }
      if (!['temples', 'suggestions', 'comments', ...Object.keys(contentFields)].includes(id)) fail('Không tìm thấy mục quản trị.', 404);
      const items = await all(env.DB, id);
      if (id === 'temples') return items.map(item => ({ ...item, ...templeLocality(item, normalize) }));
      if (id === 'suggestions') {
        const temples = await all(env.DB, 'temples');
        const templeMap = new Map(temples.map(t => [t.id, t]));
        return items.map(item => ({ ...item, userId: undefined, current: templeMap.get(item.temple)?.[item.field] }));
      }
      if (id === 'comments') {
        const [posts, photos] = await Promise.all([all(env.DB, 'posts'), all(env.DB, 'photos')]);
        const targetMap = new Map([...posts, ...photos].map(c => [c.id, c]));
        return items.map(item => ({ ...item, userId: undefined, targetTitle: targetMap.get(item.target)?.title }));
      }
      return items;
    }
  }

  if (request.method === 'POST') {
    const photoUpload = section === 'admin' && (id === 'photos' || (id === 'information' && action === 'image'));
    if (section === 'admin') requireAdmin(user);
    const input = await readJSON(request, photoUpload ? 6_000_000 : undefined);

    if (section === 'account') {
      if (id === 'logout') {
        if (current.id) await del(env.DB, 'sessions', current.id);
        return { data: {}, cookie: 'pagoda=; HttpOnly; SameSite=Lax; Path=/; Secure; Max-Age=0' };
      }
      if (['setup', 'login', 'register'].includes(id)) {
        const res = await account(request, env.DB, id, input);
        return { data: res.user, cookie: res.cookie };
      }
    }
    if (section === 'suggestions') {
      const temple = await get(env.DB, 'temples', input.temple);
      if (!isPublic(temple)) fail('Không tìm thấy chùa.', 404);
      if (!suggestFields.includes(input.field)) fail('Trường góp ý không hợp lệ.');
      const value = input.value ?? '';
      const proposed = templeRecord({ ...temple, [input.field]: value, ...templeSuggestionLocality(temple, input.field, value, normalize) }, temple.id)[input.field];
      if (proposed === temple[input.field]) fail('Giá trị đề xuất trùng với thông tin hiện tại.');
      const record = {
        id: randomUUID(), temple: temple.id, field: input.field, value: proposed,
        source: safeLink(clean(input.source)), before: temple[input.field],
        author: user?.name || 'Khách', userId: user?.id, status: 'pending', created: now()
      };
      await put(env.DB, 'suggestions', record);
      return { id: record.id, status: record.status };
    }
    if (section === 'comments') {
      if (!['temples', 'posts', 'photos'].includes(input.kind)) fail('Loại bình luận không hợp lệ.');
      const target = await get(env.DB, input.kind, input.target);
      const temple = input.kind === 'temples' ? target : target && await get(env.DB, 'temples', target.temple);
      if (!isPublic(target) || !isPublic(temple)) fail('Không tìm thấy nội dung.', 404);
      const { parentId } = input;
      if (parentId !== undefined) {
        const parent = typeof parentId === 'string' && await get(env.DB, 'comments', parentId);
        if (!canReplyToComment(parent, input.kind, target.id, temple.id)) fail('Không tìm thấy bình luận để trả lời.', 404);
      }
      const author = commentAuthor(input, user, fail);
      const text = needed(clean(input.text, 1800), 'Nhập bình luận.');
      if (!user) limitGuestComments(request.headers.get('CF-Connecting-IP'), fail);
      const record = {
        id: randomUUID(), temple: temple.id, kind: input.kind, target: target.id, parentId,
        text, ...author, status: 'pending', created: now()
      };
      await put(env.DB, 'comments', record);
      return { id: record.id, status: record.status };
    }
    if (section === 'admin') {
      async function updateCatalog() {
        const job = refreshPublicCatalog(env).catch(error => console.error('Catalog update failed after saving', error.message));
        if (ctx?.waitUntil) ctx.waitUntil(job);
        else await job;
      }
      if (id === 'information' && action === 'image') {
        const url = await saveImage(env.BUCKET, input.upload, informationImagePrefix);
        try {
          await put(env.DB, 'information-media', {id:url,url,name:clean(input.name,180)});
        } catch(error) {
          await env.BUCKET.delete(informationImagePrefix + informationImagePath.exec(url)[1]).catch(() => {});
          throw error;
        }
        return {url};
      }
      if (id === 'information' && !action) {
        const row = typeof input.id === 'string' && await env.DB.prepare("SELECT body FROM records WHERE kind='information' AND id=?").bind(input.id).first();
        const previous = row ? JSON.parse(row.body) : null;
        const item = prepareInformation(input, previous, fail);
        const saved = await env.DB.prepare(informationWriteSQL).bind(item.slug, item.id, JSON.stringify(item), previous?.revision ?? 0).run();
        if (!saved.meta.changes) fail('Đường dẫn đã được sử dụng hoặc bài viết vừa thay đổi. Hãy kiểm tra lại trước khi lưu.',409);
        await updateCatalog();
        return informationEntries([item])[0];
      }
      if (id === 'scriptures' && !action) {
        const row = typeof input.id === 'string' && await env.DB.prepare("SELECT body FROM records WHERE kind='scriptures' AND id=?").bind(input.id).first();
        const previous = row ? JSON.parse(row.body) : null;
        const item = prepareScripture(input, previous, slug, fail);
        const saved = await env.DB.prepare(scriptureWriteSQL).bind(item.id, JSON.stringify(item), previous?.revision ?? 0).run();
        if (!saved.meta.changes) fail('Bài kinh vừa được thay đổi. Hãy tải lại danh sách trước khi sửa.', 409);
        return scriptureEntries([item]).find(entry => entry.id === item.id);
      }
      if (id === 'email-template') {
        const template = validateCommentEmail(input, fail);
        await put(env.DB, 'settings', { id: commentEmailTemplateId, template });
        return template;
      }
      if (id === 'temples' && action === 'import') {
        if (!Array.isArray(input.rows) || !input.rows.length || input.rows.length > 500) fail('Mỗi lần nhập từ 1 đến 500 hồ sơ.');
        const existing = await all(env.DB, 'temples');
        const staged = input.rows.map((row, i) => {
          try {
            const item = prepareTemple({ ...row, id: undefined, revision: undefined, visibility: input.visibility ?? row.visibility }, undefined, existing);
            existing.push(item);
            return item;
          } catch (error) {
            fail('Dòng ' + (i + 2) + ' — ' + error.message, error.status);
          }
        });
        if (input.preview !== true) {
          await ensureTempleIndex(env.DB);
          try { await env.DB.batch(staged.map(item => insertTemple(env.DB, item))); }
          catch (error) {
            if (/UNIQUE constraint failed/.test(error.message)) fail('Danh bạ vừa thay đổi. Kiểm tra lại tệp trước khi nhập.', 409);
            throw error;
          }
        }
        if (input.preview !== true) await updateCatalog();
        return { count: staged.length };
      }
      if (id === 'temples' || Object.hasOwn(contentFields, id)) {
        const saved = id === 'temples' ? await saveTemple(env.DB, input) : await saveContent(env.DB, env.BUCKET, id, input);
        if (['temples', 'posts', 'photos'].includes(id)) await updateCatalog();
        return saved;
      }
      if (['suggestions', 'comments'].includes(id)) {
        const item = await review(env.DB, id, input, user);
        if (id === 'suggestions' && item.status === 'approved') await updateCatalog();
        if (id === 'comments' && item.status === 'approved' && item.email) {
          const [temple, target, settings] = await Promise.all([
            get(env.DB, 'temples', item.temple), get(env.DB, item.kind, item.target), get(env.DB, 'settings', commentEmailTemplateId)
          ]);
          item.emailStatus = await notifyCommentApproval(item, env, isPublic(temple) && isPublic(target), settings?.template);
          await put(env.DB, 'comments', item);
        }
        return item;
      }
    }
  }
  fail('Không tìm thấy đường dẫn.', 404);
}

// Main Fetch Handler
export default {
  async scheduled(_event, env) {
    await ensurePublicIndexes(env.DB);
    await refreshPublicCatalog(env);
  },
  async fetch(request, env, ctx) {
    try {
      const url = new URL(request.url);
      const origin = env.PAGODA_PUBLIC_ORIGIN || url.origin;
      const navigation = request.method === 'GET' || request.method === 'HEAD';
      const redirectPath = navigation ? publicRedirectPath(url.pathname) : undefined;
      if (url.protocol === 'http:' && origin === 'https://' + url.host) {
        const secure = new URL(origin);
        secure.pathname = redirectPath || url.pathname;
        secure.search = url.search;
        return Response.redirect(secure, navigation ? 301 : 308);
      }
      if (redirectPath) return Response.redirect(new URL(redirectPath + url.search, origin), 301);
      if (url.pathname === '/api/tu-tap/bai-tung' || url.pathname.startsWith('/tu-tap/am-thanh/')) {
        return await practiceResponse(request, env, url);
      }

      // 0. Robots.txt
      if (url.pathname === '/robots.txt') {
        const robots = `User-agent: *\nAllow: /\nDisallow: /quan-tri\nDisallow: /tai-khoan\nDisallow: /api/\n\nSitemap: ${origin}/sitemap.xml\n`;
        return new Response(robots, {
          status: 200,
          headers: {
            'Content-Type': 'text/plain; charset=utf-8',
            'Cache-Control': 'public, max-age=86400',
            'X-Content-Type-Options': 'nosniff'
          }
        });
      }

      // 0.1 Dynamic Sitemap.xml from D1
      if (url.pathname === '/sitemap.xml') {
        const { temples, posts, information } = await publicCatalog(env.BUCKET);
        const visibleTempleIds = new Set(temples.map(temple => temple.id));
        const today = new Date().toISOString().slice(0, 10);

        let xml = '<?xml version="1.0" encoding="UTF-8"?>\n';
        xml += '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n';
        xml += `  <url><loc>${origin}/</loc><lastmod>${today}</lastmod><changefreq>daily</changefreq><priority>1.0</priority></url>\n`;
        xml += `  <url><loc>${origin}/danh-sach</loc><lastmod>${today}</lastmod><changefreq>daily</changefreq><priority>0.9</priority></url>\n`;
        xml += `  <url><loc>${origin}/tu-tap/</loc></url>\n`;
        xml += `  <url><loc>${origin}${scriptureLibrary.path}</loc></url>\n`;
        xml += `  <url><loc>${origin}${greatCompassionArticle.path}</loc></url>\n`;
        for (const path of [informationPage.path, ...informationEntries(information).filter(item => item.visibility === 'published').map(item => item.href)]) {
          xml += `  <url><loc>${origin}${path}</loc></url>\n`;
        }
        xml += `  <url><loc>${origin}/dieu-khoan</loc><lastmod>2026-11-23</lastmod><changefreq>monthly</changefreq><priority>0.3</priority></url>\n`;
        xml += `  <url><loc>${origin}/chinh-sach</loc><lastmod>2026-11-23</lastmod><changefreq>monthly</changefreq><priority>0.3</priority></url>\n`;

        for (const t of temples) {
          xml += `  <url><loc>${origin}/chua/${encodeURIComponent(t.id)}</loc><changefreq>weekly</changefreq><priority>0.8</priority></url>\n`;
        }

        for (const p of posts) {
          if (!visibleTempleIds.has(p.temple)) continue;
          const mod = p.updatedAt ? p.updatedAt.slice(0, 10) : (p.date || today);
          xml += `  <url><loc>${origin}${postPath(p.temple, p.id)}</loc><lastmod>${mod}</lastmod><changefreq>monthly</changefreq><priority>0.7</priority></url>\n`;
        }

        xml += '</urlset>';

        return new Response(xml, {
          status: 200,
          headers: {
            'Content-Type': 'application/xml; charset=utf-8',
            'Cache-Control': 'public, max-age=30, must-revalidate',
            'X-Content-Type-Options': 'nosniff'
          }
        });
      }

      // 1. API Endpoints
      if (url.pathname.startsWith('/api/')) {
        const result = await handleApi(request, env, url, ctx);
        const headers = new Headers({
          'Content-Type': 'application/json; charset=utf-8',
          'Cache-Control': 'no-store',
          'X-Content-Type-Options': 'nosniff'
        });
        if (result?.cookie) headers.set('Set-Cookie', result.cookie);
        const body = result?.cookie ? result.data : result;
        return new Response(JSON.stringify(body), { status: 200, headers });
      }

      // 2. Dynamic Images from R2: /anh/:id
      const informationImage = informationImagePath.exec(url.pathname);
      if (informationImage) {
        if (!navigation) return new Response(null, { status: 405, headers: { Allow: 'GET, HEAD' } });
        const visible = await env.DB.prepare(informationImagePublishedSQL).bind(url.pathname).first();
        if (!visible && (await session(request, env.DB)).user?.role !== 'admin') fail('Không tìm thấy ảnh.', 404);
        const image = await (request.method === 'HEAD' ? env.BUCKET.head(informationImagePrefix + informationImage[1])
          : env.BUCKET.get(informationImagePrefix + informationImage[1]));
        if (!image) fail('Không tìm thấy ảnh.', 404);
        const headers = new Headers({ 'Cache-Control': visible ? 'no-cache' : 'private, no-store', 'X-Content-Type-Options': 'nosniff' });
        image.writeHttpMetadata(headers);
        return new Response(request.method === 'HEAD' ? null : image.body, { headers });
      }
      const asset = imageId(url.pathname);
      if (asset) {
        const photo = await photoAtPath(env.DB, url.pathname);
        let privatePhoto = false;
        if (photo) {
          const temple = await get(env.DB, 'temples', photo.temple);
          privatePhoto = !isPublic(photo) || !isPublic(temple);
          if (privatePhoto && (await session(request, env.DB)).user?.role !== 'admin') {
            return new Response(JSON.stringify({ error: 'Không tìm thấy ảnh.' }), { status: 404, headers: { 'Content-Type': 'application/json' } });
          }
        }
        const object = await env.BUCKET.get(asset);
        if (!object) {
          return new Response(JSON.stringify({ error: 'Không tìm thấy ảnh.' }), { status: 404, headers: { 'Content-Type': 'application/json' } });
        }
        const headers = new Headers();
        object.writeHttpMetadata(headers);
        headers.set('etag', object.httpEtag);
        headers.set('Cache-Control', privatePhoto ? 'private, no-store' : 'public, max-age=31536000, immutable');
        headers.set('X-Content-Type-Options', 'nosniff');
        return new Response(object.body, { headers });
      }

      // 3. SSR / SEO and HTML Pages
      const legal = Object.hasOwn(legalPages, url.pathname.replace(/\/$/, '')) && legalPages[url.pathname.replace(/\/$/, '')];
      const scripturePage = url.pathname.replace(/\/$/, '') === scriptureLibrary.path;
      const scriptureArticle = scriptureArticleRoute.exec(url.pathname);
      const information = informationRoute.exec(url.pathname);
      const articleRoute = /^\/chua\/([a-z0-9-]+)\/bai-viet\/([a-z0-9-]+)\/?$/.exec(url.pathname);
      const isTempleGuide = /^\/chua\/([a-z0-9-]+)\/?$/.exec(url.pathname);
      const isAdminPage = /^\/quan-tri\/?$/.test(url.pathname);
      const anonymousRead = navigation && !request.headers.has('Cookie') && !request.headers.has('Authorization');
      const pageCache = anonymousRead && !url.search && (articleRoute || isTempleGuide) && globalThis.caches?.default;
      const pageKey = pageCache && new Request(url.href);
      if (pageCache) {
        const cached = await pageCache.match(pageKey);
        if (cached) return request.method === 'HEAD' ? new Response(null, cached) : cached;
      }
      const isSpaPage = /^\/(?:$|danh-sach\/?$|quan-tri\/?$|tai-khoan\/?$)/.test(url.pathname);

      if (isAdminPage) {
        const { user } = await session(request, env.DB);
        if (!user) {
          return new Response(null, { status: 302, headers: {
            Location: '/tai-khoan?return=%2Fquan-tri',
            'Cache-Control': 'private, no-store',
            'X-Robots-Tag': 'noindex'
          } });
        }
        if (user.role !== 'admin') {
          const response = notFoundResponse(request.method);
          response.headers.set('Cache-Control', 'private, no-store');
          return response;
        }
      }

      if (legal || scripturePage || scriptureArticle || information || articleRoute || isTempleGuide || isSpaPage) {
        // Fetch base index.html from static assets
        const indexReq = new Request(new URL('/index.html', request.url));
        const indexRes = await env.ASSETS.fetch(indexReq);
        if (!indexRes.ok) return indexRes;
        let html = await indexRes.text();
        let canonicalPath;
        if (isAdminPage) html = withoutHeaderAccount(html);

        if (isDirectoryPath(url.pathname)) {
          html = renderDirectoryShell(html, url, normalize);
        } else if (information) {
          const [, id] = information;
          if (id) {
            let item;
            try {
              const row = await env.DB.prepare(informationArticleSQL).bind(id).first();
              item = row ? JSON.parse(row.body) : initialInformationArticle(id);
            } catch {
              const catalog = await publicCatalog(env.BUCKET);
              const cached = catalog.information?.find(entry => matchesInformationURL(entry,id));
              if (cached && cached.visibility !== 'published') return notFoundResponse(request.method);
              item = initialInformationArticle(id);
              if (cached || !item) fail('Bài viết tạm thời chưa tải được.', 503);
            }
            if (item?.visibility !== 'published') return notFoundResponse(request.method);
            const article = informationArticle(item);
            if (navigation && url.pathname !== article.path) return new Response(null, {status:301,headers:{
              Location:new URL(article.path + url.search, origin).href, 'Cache-Control':'no-store',
            }});
            html = replaceMain(describePage(html, article.title, article.description), article.content);
            html = html.replace('</head>', () => scriptureArticleMetadata(origin, article) + '</head>');
          } else {
            let records = [];
            try {
              const { results } = await env.DB.prepare(informationListingSQL).all();
              records = results.map(row => JSON.parse(row.body));
            } catch {
              const catalog = await publicCatalog(env.BUCKET);
              records = (catalog.information ?? []).slice().reverse();
            }
            const index = informationIndex(records, url.searchParams.get('trang'));
            if (!index) return notFoundResponse(request.method);
            canonicalPath = index.href;
            html = replaceMain(describePage(html, index.title, informationPage.description), index.content);
          }
          html = html.replace('<a href="/thong-tin">', '<a href="/thong-tin" aria-current="' + (id ? 'true' : 'page') + '">');
        } else if (scripturePage) {
          let records = [];
          try {
            const { results } = await env.DB.prepare(scriptureListingSQL).all();
            records = results.map(row => JSON.parse(row.body));
          } catch { /* The bundled editions remain available when D1 is unavailable. */ }
          html = replaceMain(describePage(html, scriptureLibrary.title, scriptureLibrary.description), renderScriptureLibrary(records));
        } else if (scriptureArticle) {
          const [, id] = scriptureArticle;
          if (url.pathname === greatCompassionArticle.path) {
            html = replaceMain(describePage(html, greatCompassionArticle.title, greatCompassionArticle.description), renderGreatCompassionArticle());
            html = html.replace('</head>', () => scriptureArticleMetadata(origin, greatCompassionArticle) + '</head>');
          } else {
            const item = await get(env.DB, 'scriptures', id);
            if (item?.visibility !== 'published' || !item.body) return notFoundResponse(request.method);
            const path = scriptureLibrary.path + '/' + item.id;
            if (navigation && url.pathname !== path) return Response.redirect(new URL(path + url.search, origin), 301);
            const description = item.summary || item.body.slice(0, 160).replace(/\s+/g, ' ');
            html = replaceMain(describePage(html, item.title, description), renderScriptureArticle(item));
            html = html.replace('</head>', () => scriptureArticleMetadata(origin, {...item, path, description}) + '</head>');
          }
        } else if (legal) {
          html = renderLegalPage(html, legal, env.PAGODA_CONTACT_EMAIL);
        } else if (articleRoute) {
          const [, requestedId, postId] = articleRoute;
          const templeId = canonicalTempleId(requestedId);
          const temple = await get(env.DB, 'temples', templeId);
          const post = await get(env.DB, 'posts', postId);
          if (!isPublic(temple) || !isPublic(post) || post.temple !== templeId) {
            return notFoundResponse(request.method);
          } else if (navigation && (requestedId !== templeId || url.pathname.endsWith('/'))) {
            return Response.redirect(new URL(postPath(templeId, postId) + url.search, origin), 301);
          } else {
            html = await renderArticlePage(html, temple, post, env.DB, origin);
          }
        } else if (isTempleGuide) {
          const requestedId = isTempleGuide[1];
          const templeId = canonicalTempleId(requestedId);
          const temple = await get(env.DB, 'temples', templeId);
          if (!isPublic(temple)) {
            return notFoundResponse(request.method);
          }
          if (navigation && (requestedId !== templeId || url.pathname.endsWith('/'))) {
            return Response.redirect(new URL('/chua/' + templeId + url.search, origin), 301);
          }
          const data = await templePageData(env.DB, temple);
          const initialData = JSON.stringify(data).replace(/</g, '\\u003c');
          html = renderGuidePage(html, data, origin).replace('</body>', () =>
            '<script type="application/json" id="temple-data">' + initialData + '</script></body>');
        }

        html = addPublicCanonical(html, url.pathname, origin, canonicalPath);
        const headers = new Headers({
          'Content-Type': 'text/html; charset=utf-8',
          'X-Content-Type-Options': 'nosniff',
          'Referrer-Policy': 'strict-origin-when-cross-origin',
          'X-Frame-Options': 'SAMEORIGIN'
        });
        if (/^\/(?:quan-tri|tai-khoan)/.test(url.pathname)) {
          headers.set('X-Robots-Tag', 'noindex');
          headers.set('Cache-Control', 'private, no-store');
        } else {
          html = html.replace('</head>', `<script async src="https://www.googletagmanager.com/gtm.js?id=GTM-54XPBKKT"></script>
<script>
  window.dataLayer = window.dataLayer || [];
  function gtag(){dataLayer.push(arguments);}
  gtag('js', new Date());
</script>
</head>`);
        }
        if (isDirectoryPath(url.pathname) || articleRoute || isTempleGuide) {
          headers.set('Cache-Control', anonymousRead ? 'public, max-age=0, s-maxage=60, must-revalidate' : 'private, no-store');
          headers.set('Vary', 'Cookie, Authorization');
        }
        if (scripturePage || scriptureArticle || information) headers.set('Cache-Control', 'no-cache');
        const response = new Response(request.method === 'HEAD' ? null : html, { status: 200, headers });
        if (pageCache && ctx && request.method === 'GET') {
          ctx.waitUntil(pageCache.put(pageKey, response.clone()).catch(error => console.warn('HTML cache write failed', error.message)));
        }
        return response;
      }

      // 4. Static Assets from ./public (CSS, JS, Static images)
      const assetRes = await env.ASSETS.fetch(request);
      if (assetRes.status !== 404) {
        return assetRes;
      }

      // Default fallback
      if (isPageNavigation(request.method, url.pathname, request.headers.get('Accept'))) {
        return notFoundResponse(request.method);
      }
      return new Response(JSON.stringify({ error: 'Không tìm thấy đường dẫn.' }), { status: 404, headers: { 'Content-Type': 'application/json' } });

    } catch (error) {
      const status = error.status || 500;
      return new Response(JSON.stringify({ error: error.message || 'Có lỗi khi xử lý yêu cầu.' }), {
        status,
        headers: { 'Content-Type': 'application/json; charset=utf-8' }
      });
    }
  }
};
