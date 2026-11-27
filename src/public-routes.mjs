import { escapeHTML } from '../public/html.js';
import { greatCompassionArticle, scriptureLibrary } from './scripture-library.mjs';
import { informationPage } from './information.mjs';

const staticPages = new Set(['/', '/danh-sach', '/dieu-khoan', '/chinh-sach', scriptureLibrary.path, informationPage.path]);
const shortTemplePaths = new Set([
  'binh-lam-ha-giang', 'dong-thuyen-hue', 'long-an-sa-dec', 'muc-dong', 'thanh-tien-phu-yen',
]);
const legacyTempleIds = new Map([
  ['phuoc-long', 'chua-ba-chau-doc-3'],
  ['thien-hau-binh-duong', 'mieu-ba-thien-hau-binh-duong'],
]);

export function canonicalTempleId(id) {
  return legacyTempleIds.get(id) || id;
}

export function publicRedirectPath(path) {
  if (path === '/tu-tap') return '/tu-tap/';
  const short = path.replace(/\/$/, '');
  if (short !== path && (staticPages.has(short) || short === greatCompassionArticle.path)) return short;
  if (shortTemplePaths.has(short.slice(1))) return '/chua' + short;
}

export function addPublicCanonical(html, path, origin, canonicalPath = path) {
  if (!origin || !staticPages.has(path)) return html;
  const href = escapeHTML(new URL(canonicalPath, origin).href);
  return html.replace('</head>', () => `<link rel="canonical" href="${href}">\n</head>`);
}
