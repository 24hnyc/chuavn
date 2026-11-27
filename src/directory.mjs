import { provinces } from '../provinces.mjs';
import { escapeHTML } from '../public/html.js';
import { rankTemples, searchWords, templeSuggestions } from './temple-search.mjs';
import { scriptureLibrary } from './scripture-library.mjs';
import { findProvince, templeLocality, wardOptions } from './administrative-areas.mjs';

const mobileBanner = '/home-banner/banner-forest-mobile-v2.avif';
const desktopBanner = '/home-banner/banner-forest-860-v2.avif 860w, /home-banner/banner-forest-1280-v2.avif 1280w, /home-banner/banner-forest-v2.avif 1671w';
const bannerSizes = '(max-width: 1292px) calc(100vw - 72px), 1220px';
const banner = `<section class="hero home-banner" data-home-banner>
  <picture>
    <source media="(max-width: 640px)" type="image/avif" srcset="${mobileBanner}">
    <source media="(max-width: 640px)" srcset="/home-banner/banner-forest-mobile-v1.webp">
    <source type="image/avif" srcset="${desktopBanner}" sizes="${bannerSizes}">
    <img class="home-banner-forest" src="/home-banner/banner-forest-1280-v1.webp" srcset="/home-banner/banner-forest-860-v1.webp 860w, /home-banner/banner-forest-1280-v1.webp 1280w, /home-banner/banner-forest.webp 1671w" sizes="${bannerSizes}" width="1671" height="941" fetchpriority="high" alt="">
  </picture>
  <div class="home-banner-art" aria-hidden="true">
    <img class="home-banner-statue" src="/home-banner/banner-statue.webp" srcset="/home-banner/banner-statue-270-v1.webp 270w, /home-banner/banner-statue-405-v1.webp 405w, /home-banner/banner-statue.webp 525w" sizes="(max-width: 640px) 240px, 365px" width="525" height="505" alt="">
  </div>
  <div class="hero-inner"><p class="eyebrow">Danh bạ chùa Việt Nam</p><h1>Tìm chùa<br class="home-banner-break"> Việt Nam</h1><p>Tra cứu địa chỉ và tìm hiểu về từng ngôi chùa.</p></div>
  <button class="home-banner-motion" type="button" hidden>Tạm dừng hiệu ứng</button>
</section>`;

export const isDirectoryPath = path => /^\/(?:danh-sach\/?)?$/.test(path);

export function renderDirectoryShell(html, url, normalize) {
  const home = url.pathname === '/';
  const selected = findProvince(url.searchParams.get('province'), normalize)?.name;
  const ward = url.searchParams.get('ward');
  const options = provinces.map(province => `<option${province === selected ? ' selected' : ''}>${escapeHTML(province)}</option>`).join('');
  const wards = wardOptions(selected, normalize).map(({ code, name }) =>
    `<option value="${code}"${code === ward ? ' selected' : ''}>${escapeHTML(name)}</option>`).join('');
  const content = `<div class="wrap">
    ${home ? banner : '<div class="page-title"><h2>Tất cả chùa</h2></div>'}
    <form class="searchbar" action="/danh-sach" method="get">
      <label class="search-field"><span aria-hidden="true">⌕</span><input name="q" type="search" autocomplete="off" enterkeyhint="search" aria-label="Tên chùa hoặc địa danh" placeholder="Tên chùa, địa danh" value="${escapeHTML(url.searchParams.get('q'))}"></label>
      <nav class="search-suggestions" id="search-suggestions" aria-label="Gợi ý tìm chùa" hidden></nav>
      <select name="province" aria-label="Tỉnh hoặc thành phố"><option value="">Tất cả tỉnh/thành</option>${options}</select>
      <select name="ward" aria-label="Xã, phường hoặc đặc khu"${selected ? '' : ' disabled'}><option value="">Tất cả xã/phường</option>${wards}</select>
      <button class="primary" type="submit">Tìm chùa</button><span class="search-suggestion-status" id="search-suggestion-status" role="status"></span>
    </form>
    ${home ? `<section class="directory-summary" aria-label="Tổng quan danh bạ">
      <div class="directory-summary-item"><strong data-directory-count="total">—</strong><span>Chùa và cơ sở</span></div>
      <div class="directory-summary-item"><strong data-directory-count="retreats">—</strong><span>Tịnh thất</span></div>
      <a class="directory-summary-item directory-summary-link" href="${scriptureLibrary.path}"><strong>Kinh Phật</strong><span>Đọc kinh <span aria-hidden="true">›</span></span></a>
    </section>` : ''}
    <section class="content" id="directory-results" aria-busy="true"><p class="empty" role="status">Đang tải danh sách chùa…</p></section>
    <noscript><p class="empty">Bật JavaScript để hiển thị kết quả tra cứu.</p></noscript>
  </div>`;
  return html
    .replace(/<link rel="stylesheet" href="\/leaflet\.css">\s*|<script src="\/leaflet\.js" defer><\/script>\s*/g, '')
    .replace('<link rel="stylesheet" href="/style.css">', home ?
      `<link rel="stylesheet" href="/style.css">
<link rel="preload" as="image" type="image/avif" href="${mobileBanner}" media="(max-width: 640px)" fetchpriority="high">
<link rel="preload" as="image" type="image/avif" imagesrcset="${desktopBanner}" imagesizes="${bannerSizes}" media="(width > 640px)" fetchpriority="high">` : '$&')
    .replace('</head>', home ? '<script type="module" src="/home-banner.js"></script>\n</head>' : '</head>')
    .replace(/(<main\b[^>]*>).*?(<\/main>)/s, (_, open, close) => open + content + close);
}

export function directoryData(params, records, photos, normalize, isPublic) {
  const keyword = params.get('q');
  const terms = searchWords(keyword, normalize);
  const rawProvince = params.get('province');
  const province = findProvince(rawProvince, normalize)?.name ?? rawProvince;
  const ward = params.get('ward');
  const published = records.filter(isPublic);
  const available = published.map(t => ({ ...t, ...templeLocality(t, normalize) }))
    .filter(t => (!province || t.province === province) && (!ward || t.wardCode === ward));
  const ranked = rankTemples(available, keyword, normalize);
  if (params.get('suggest') === '1') return { suggestions: templeSuggestions(ranked) };

  const scores = new Map(ranked.map(({ id, score }) => [id, score]));
  const scoreOf = temple => scores.get(temple.id) ?? 0;
  const matches = terms.length ? available.filter(t => {
    if (scoreOf(t) > 30) return true;
    const words = searchWords([t.name, t.aliases, t.address, t.ward, t.province].join(' '), normalize);
    return terms.every(term => words.some(word => word.startsWith(term)));
  }).sort((left, right) => scoreOf(right) - scoreOf(left)) : available;
  const approximate = matches.length === 0 && ranked.length === 1 && ranked[0].score === 20;
  if (approximate) matches.push(available.find(t => t.id === ranked[0].id));
  const view = params.get('view');
  const paginated = view === 'list' || view === 'home';
  const requestedOffset = Number(params.get('offset'));
  const offset = Number.isSafeInteger(requestedOffset) && requestedOffset > 0 ? requestedOffset : 0;
  const page = paginated ? matches.slice(offset, offset + 10) : matches;
  const pageIds = new Set(page.map(t => t.id));
  const featured = [];
  if (view === 'home' && offset === 0) {
    const pool = matches.slice();
    const limit = Math.min(pool.length, 18);
    for (let i = 0; i < limit; i++) {
      const draw = i + Math.floor(Math.random() * (pool.length - i));
      [pool[i], pool[draw]] = [pool[draw], pool[i]];
      featured.push(pool[i]);
      pageIds.add(pool[i].id);
    }
  }
  const covers = new Map();
  for (const photo of photos) {
    if (pageIds.has(photo.temple) && isPublic(photo) && (!covers.has(photo.temple) || photo.cover)) {
      covers.set(photo.temple, photo);
    }
  }
  const suggestions = matches.length ? [] : templeSuggestions(ranked);
  if (paginated || view === 'map') {
    const temples = page.map(({ id, name, province, provinceCode, ward, wardCode, address, lat, lng }) => {
      const url = covers.get(id)?.url;
      return { id, name, province, provinceCode, ward, wardCode, address, lat, lng, cover: url ? { url } : undefined };
    });
    const total = matches.length;
    const response = { province, suggestions, temples, total, approximate, nextOffset: paginated && offset + page.length < total ? offset + page.length : null };
    if (view === 'home' && offset === 0) {
      response.featured = featured.map(({ id, name, province, ward }) => ({ id, name, province, ward, image: covers.get(id)?.url }));
    }
    if (view === 'map' || (view === 'home' && offset === 0)) {
      const retreats = published.filter(temple => /^tinh\s+that\b/.test(normalize(temple.name))).length;
      response.directoryCounts = { total: published.length, retreats };
    }
    return response;
  }
  return { provinces, province, suggestions, approximate, temples: page.map(t => ({ ...t, cover: covers.get(t.id) })) };
}
