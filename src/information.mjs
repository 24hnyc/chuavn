import { randomUUID } from 'node:crypto';
import { escapeHTML as h } from '../public/html.js';
import { informationCategories, informationSlug } from '../public/information-categories.js';
import { normalizeRichDocument, renderRichDocument, richDocumentToPlainText } from './rich-text.mjs';

export const informationPage = {
  path: '/thong-tin',
  title: 'Thông tin Phật giáo',
  description: 'Tìm hiểu kiến thức Phật giáo, cách đi chùa, các ngày lễ và những hành trình chiêm bái tại Việt Nam.',
};
export const informationRoute = /^\/thong-tin(?:\/([a-z0-9-]+))?\/?$/;
export const informationListingSQL = "SELECT json_remove(body,'$.body','$.sources','$.document') AS body FROM records WHERE kind='information' ORDER BY rowid DESC";
export const informationImagePrefix = 'information-images/';
export const informationImagePublishedSQL = `SELECT 1 FROM records
  WHERE kind='information' AND json_extract(body,'$.visibility')='published'
  AND (json_extract(body,'$.image')=?1 OR EXISTS (SELECT 1 FROM json_each(records.body,'$.document.blocks') AS block
    WHERE json_extract(block.value,'$.type')='image' AND json_extract(block.value,'$.src')=?1))
  LIMIT 1`;
export const informationMediaSQL = `
  SELECT json_extract(body,'$.url') AS url, json_extract(body,'$.name') AS name
  FROM records WHERE kind='information-media' ORDER BY rowid DESC`;
export const informationPublicPhotosSQL = `
  SELECT json_extract(photo.body,'$.url') AS url,
    COALESCE(NULLIF(json_extract(photo.body,'$.title'),''),json_extract(temple.body,'$.name')) AS name
  FROM records AS photo
  JOIN records AS temple ON temple.kind='temples' AND temple.id=json_extract(photo.body,'$.temple')
  WHERE photo.kind='photos' AND COALESCE(json_extract(photo.body,'$.visibility'),'published')='published'
    AND COALESCE(json_extract(temple.body,'$.visibility'),'published')='published'
  ORDER BY photo.rowid DESC`;
const informationURLMatch = `(id=?1 OR json_extract(body,'$.slug')=?1 OR EXISTS (
  SELECT 1 FROM json_each(records.body,'$.previousSlugs') WHERE value=?1))`;
export const informationArticleSQL = `SELECT body FROM records WHERE kind='information' AND ${informationURLMatch} LIMIT 1`;
export const informationWriteSQL = `INSERT INTO records
  SELECT 'information', ?2, ?3 WHERE NOT EXISTS (
    SELECT 1 FROM records WHERE kind='information' AND id<>?2 AND ${informationURLMatch}
  )
  ON CONFLICT(kind,id) DO UPDATE SET body=excluded.body
  WHERE COALESCE(json_extract(records.body,'$.revision'),0)=?4`;

const initialArticles = [{
  id: 'lan-dau-di-chua',
  title: 'Lần đầu đi chùa cần biết gì?',
  category: 'di-chua',
  summary: 'Cách chọn trang phục, ứng xử trong chính điện và chuẩn bị cho buổi đi chùa đầu tiên.',
  image: '/thong-tin-lan-dau-di-chua.webp',
  sources: 'https://phatgiao.org.vn/tam-dieu-can-biet-cua-nguoi-phat-tu-d100108.html',
  body: `Nếu lần đầu đến chùa, bạn có thể bắt đầu bằng việc tìm hiểu giờ mở cửa, chọn trang phục kín đáo và dành ít phút quan sát cách mọi người sinh hoạt. Mỗi chùa có nội quy và thời khóa riêng.

## Đi chùa nên mặc gì?

Chọn áo che vai, quần hoặc váy qua gối và giày dép dễ tháo. Khi vào chính điện, hãy xem biển hướng dẫn hoặc hỏi người phụ trách về chỗ để giày dép. Nếu đi bộ nhiều hoặc phải leo bậc, ưu tiên đôi giày có đế bám tốt.

## Nên làm gì khi vào chính điện?

Giữ giọng nói nhỏ, đặt điện thoại ở chế độ im lặng và tránh đứng chắn lối. Nếu đang có khóa lễ, bạn có thể đứng hoặc ngồi ở chỗ được hướng dẫn. Hỏi trước khi chụp ảnh trong điện, nhất là khi có người đang hành lễ.

## Có cần mang lễ vật hoặc thắp hương?

Bạn có thể đến chùa để chiêm bái hoặc ngồi yên trong sân chùa. Nếu muốn dâng hoa hay cúng dường, hãy xem hướng dẫn của chùa về nơi tiếp nhận. Chỉ thắp hương ở nơi được phép và theo số lượng chùa hướng dẫn.

## Chuẩn bị trước khi đi

Tra địa chỉ, lối vào và giờ mở cửa của chùa. Nếu muốn dự một khóa lễ, hãy hỏi chùa về thời gian và cách tham gia. Vào ngày lễ đông người, nên đến sớm để có thời gian xem hướng dẫn tại chỗ.`,
}, {
  id: 'nam-tong-va-bac-tong',
  title: 'Nam tông và Bắc tông khác nhau thế nào?',
  category: 'kien-thuc',
  summary: 'Tìm hiểu cách gọi Nam tông, Bắc tông và cách nhận biết truyền thống của từng bản kinh.',
  image: '/thong-tin-nam-tong-va-bac-tong.webp',
  sources: 'https://phatgiao.org.vn/htthich-bao-nghiem-chia-se-phat-phap-tai-vov-d11020.html\nhttps://suttacentral.net/general-guide-sujato?lang=en\nhttps://suttacentral.net/methodology?lang=en\nhttps://phatgiao.org.vn/tai-sao-truoc-khi-vao-chinh-kinh-phai-doc-chon-ngon-le-phat-chu-dai-bi-d105527.html',
  body: `Nam tông và Bắc tông là hai cách gọi quen thuộc khi tìm hiểu Phật giáo ở Việt Nam. Khi tra cứu kinh sách, sự khác biệt dễ thấy nhất nằm ở nguồn văn bản, bản dịch và nghi thức của cộng đồng sử dụng.

## Nam tông và kinh điển Pāli

Nam tông thường chỉ truyền thống Theravāda. Các bộ kinh Nikāya trong Tam tạng Pāli là nguồn văn bản quan trọng của truyền thống này. Trong thư viện Chùa Việt, các bản Kinh Chuyển Pháp Luân, Kinh Niệm Xứ và Kinh Đại Bát-niết-bàn của Hòa thượng Thích Minh Châu được xếp vào Nam tông theo nguồn Pāli.

## Bắc tông và các bản kinh lưu truyền qua Hán văn

Ở Việt Nam, Bắc tông thường gắn với Phật giáo Đại thừa Đông Á. Nhiều văn bản được lưu truyền qua Hán văn và có bản dịch hoặc bản tụng tiếng Việt. Chú Đại Bi là ví dụ về một bài đà-la-ni được sử dụng trong nghi thức Bắc truyền.

## Cách chọn bản để đọc hoặc tụng

Hãy xem tên bộ kinh, dịch giả và nguồn của từng bản. Một số bài kinh có văn bản tương ứng trong cả các bộ Nikāya Pāli và A-hàm Hán dịch. Khi dự khóa lễ tại chùa, hãy theo sách tụng và hướng dẫn của đạo tràng. Khi đọc để tìm hiểu, bạn có thể đối chiếu các bản có nguồn rõ ràng.`,
}].map(item => ({ ...item, author: 'Chùa Việt', visibility: 'published', revision: 0 }));

const originals = new Map(initialArticles.map(item => [item.id, item]));
const localCover = /^\/(?:[\w.-]+\.(?:jpe?g|png|webp)|(?:anh|anh-thong-tin)\/[a-f0-9-]{36})$/i;
const https = url => typeof url === 'string' && URL.canParse(url) && new URL(url).protocol === 'https:';
export function informationMediaEntries(uploads, photos) {
  const images = new Map();
  for (const {url,name} of [...uploads, ...initialArticles.map(item => ({url:item.image,name:item.title})), ...photos]) {
    if ((localCover.test(url ?? '') || https(url)) && !images.has(url)) {
      images.set(url, {url, name:name || 'Ảnh trong thư viện'});
    }
  }
  return [...images.values()];
}
const sourceTitles = new Map([
  ['https://84000.co/translation/toh113', 'Kinh Pháp Hoa – Bản dịch 84000'],
  ['https://84000.co/translation/toh116', 'Kinh Kāraṇḍavyūha – Bản dịch 84000'],
  ['https://phatgiao.org.vn/quan-am-thi-kinh-va-quan-am-dieu-thien-la-ai-d76854.html', 'Quan Âm Thị Kính và Quan Âm Diệu Thiện là ai?'],
  ['https://phatgiao.org.vn/vi-sao-quan-the-am-bo-tat-co-ba-ngay-via-d105937.html', 'Vì sao Quán Thế Âm Bồ-tát có ba ngày vía?'],
  ['https://phatgiao.org.vn/tam-dieu-can-biet-cua-nguoi-phat-tu-d100108.html', 'Tám điều cần biết của người Phật tử'],
  ['https://phatgiao.org.vn/htthich-bao-nghiem-chia-se-phat-phap-tai-vov-d11020.html', 'Hòa thượng Thích Bảo Nghiêm chia sẻ Phật pháp tại VOV'],
  ['https://suttacentral.net/general-guide-sujato?lang=en', 'SuttaCentral – Hướng dẫn đọc kinh Pāli'],
  ['https://suttacentral.net/methodology?lang=en', 'SuttaCentral – Phương pháp đối chiếu kinh văn'],
  ['https://phatgiao.org.vn/tai-sao-truoc-khi-vao-chinh-kinh-phai-doc-chon-ngon-le-phat-chu-dai-bi-d105527.html', 'Các nghi thức trước khi đọc chính kinh'],
]);
const pathFor = id => informationPage.path + '/' + encodeURIComponent(id);
const withPath = item => ({ ...item, slug:item.slug ?? item.id, href:pathFor(item.slug ?? item.id) });
export const initialInformationArticle = id => originals.get(id);
export const matchesInformationURL = (item, slug) => item.id === slug || item.slug === slug || item.previousSlugs?.includes(slug);

export function informationEntries(records = []) {
  const entries = new Map(records.map(item => [item.id, item]));
  for (const item of initialArticles) {
    if (!entries.has(item.id)) entries.set(item.id, item);
  }
  return Array.from(entries.values(), withPath);
}

export function prepareInformation(input, stored, fail) {
  const previous = stored ?? originals.get(input.id);
  if (input.id !== undefined && !previous) fail('Không tìm thấy bài viết.', 404);
  const revision = previous?.revision ?? 0;
  if (previous && input.revision !== revision) fail('Bài viết vừa được thay đổi. Hãy tải lại danh sách trước khi sửa.', 409);
  const text = (name, max) => {
    const value = input[name] ?? previous?.[name] ?? '';
    if (typeof value !== 'string' || value.length > max) fail('Kiểm tra độ dài và định dạng các trường trong bài viết.');
    return value.trim();
  };
  const title = text('title', 180);
  let body = text('body', 80000);
  let document;
  const rawDocument = input.document === undefined && (input.body === undefined || body === previous?.body)
    ? previous?.document : input.document;
  if (rawDocument !== undefined) {
    try {
      document = normalizeRichDocument(rawDocument);
      body = richDocumentToPlainText(document).trim();
    } catch (error) { fail(error.message); }
    if (body.length > 80000) fail('Nội dung vượt giới hạn 80.000 ký tự.');
  }
  const category = text('category', 30);
  const visibility = text('visibility', 15) || 'draft';
  const image = text('image', 600);
  const sources = text('sources', 4000);
  if (!title) fail('Nhập tiêu đề bài viết.');
  if (!Object.hasOwn(informationCategories, category)) fail('Chọn chủ đề bài viết.');
  if (!['draft', 'published', 'archived'].includes(visibility)) fail('Trạng thái hiển thị không hợp lệ.');
  if (visibility === 'published' && !body) fail('Nhập nội dung trước khi đăng bài.');
  if (image && !localCover.test(image) && !https(image)) fail('Ảnh bìa không hợp lệ.');
  if (sources.split(/\r?\n/).some(line => line.trim() && !https(line.trim()))) fail('Mỗi nguồn cần một đường dẫn HTTPS trên một dòng.');
  const previousSlug = previous?.slug ?? previous?.id;
  const slug = input.slug ?? previousSlug ?? (informationSlug(title) || 'bai-viet');
  if (typeof slug !== 'string' || slug.length > 80 || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) {
    fail('Đường dẫn chỉ gồm chữ thường không dấu, số và dấu gạch ngang.');
  }
  if (originals.has(slug) && previous?.id !== slug) fail('Đường dẫn này đã được sử dụng. Hãy chọn đường dẫn khác.',409);
  const previousSlugs = [...new Set([...(previous?.previousSlugs ?? []), previousSlug])]
    .filter(value => value && value !== slug && value !== previous?.id);
  return {
    id: previous?.id ?? randomUUID(),
    slug, previousSlugs,
    title, body, category, visibility, image, sources,
    imageAlt: text('imageAlt',300), imageTitle: text('imageTitle',180), imageCaption: text('imageCaption',500),
    ...(document ? { document } : {}),
    summary: text('summary', 500), author: text('author', 100),
    revision: revision + 1,
  };
}

export function informationIndex(records, requestedPage) {
  const articles = informationEntries(records).filter(item => item.visibility === 'published');
  const pageSize = 12;
  const page = /^[1-9]\d*$/.test(requestedPage ?? '') ? Number(requestedPage) : 1;
  const pageCount = Math.max(1, Math.ceil(articles.length / pageSize));
  if (page > pageCount) return null;
  const href = number => informationPage.path + (number > 1 ? '?trang=' + number : '');
  const visible = articles.slice((page - 1) * pageSize, page * pageSize);
  const pager = pageCount > 1 ? `<nav class="information-pagination" aria-label="Phân trang bài thông tin">
    ${page > 1 ? `<a class="quiet" href="${href(page - 1)}" rel="prev">Trang trước</a>` : ''}
    <span aria-current="page">Trang ${page} / ${pageCount}</span>
    ${page < pageCount ? `<a class="quiet" href="${href(page + 1)}" rel="next">Trang sau</a>` : ''}
  </nav>` : '';
  const content = `<div class="wrap content information-page">
    <header class="information-head">
      <h1>${informationPage.title}</h1>
      <p>${informationPage.description}</p>
    </header>
    ${visible.length ? `<ul class="information-list" role="list">${visible.map((item, index) => `<li>
      <a class="information-card" href="${h(item.href)}">
        ${item.image ? `<img src="${h(item.image)}" width="960" height="480" alt=""${index >= 3 ? ' loading="lazy"' : ''}>` : ''}
        <div class="information-card-copy">
          <p class="information-category">${h(informationCategories[item.category])}</p>
          <h2>${h(item.title)}</h2>
          ${item.summary ? `<p class="information-card-summary">${h(item.summary)}</p>` : ''}
        </div>
      </a>
    </li>`).join('')}</ul>` : '<p class="information-list muted">Chưa có bài viết.</p>'}
    ${pager}
  </div>`;
  return { content, title: informationPage.title + (page > 1 ? ' – Trang ' + page : ''), href: href(page) };
}

export function informationArticle(item) {
  const body = item.document ? renderRichDocument(item.document, h) : item.body.split(/\r?\n[ \t]*\r?\n/).map(block => {
    const value = block.trim();
    const heading = /^(#{2,3}) ([^\r\n]+)$/.exec(value);
    return heading ? `<h${heading[1].length}>${h(heading[2])}</h${heading[1].length}>` : `<p>${h(value)}</p>`;
  }).join('');
  const sources = item.sources.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
  const related = item.category === 'kien-thuc'
    ? '<a class="text-link" href="/kinh-phat">Mở thư viện Kinh Phật</a>'
    : '<a class="text-link" href="/danh-sach">Tra cứu chùa Việt Nam</a>';
  return {
    title: item.title,
    description: item.summary || item.body.replace(/(^|\n)#{2,3} +/g, '$1').replace(/\s+/g, ' ').trim().slice(0, 160),
    path: pathFor(item.slug ?? item.id),
    content: `<article class="wrap content information-page information-article">
      <nav aria-label="Đường dẫn"><a class="scripture-back" href="/thong-tin"><span aria-hidden="true">←</span> Thông tin Phật giáo</a></nav>
      <header class="information-article-head">
        <p class="information-category">${h(informationCategories[item.category])}</p>
        <h1>${h(item.title)}</h1>
        ${item.summary ? `<p class="information-intro">${h(item.summary)}</p>` : ''}
        ${item.author ? `<p class="tag">${h(item.author)}</p>` : ''}
      </header>
      ${item.image ? `<figure class="information-cover-frame">
        <img class="information-cover" src="${h(item.image)}" width="960" height="540" alt="${h(item.imageAlt)}"${item.imageTitle ? ` title="${h(item.imageTitle)}"` : ''}>
        ${item.imageCaption ? `<figcaption>${h(item.imageCaption)}</figcaption>` : ''}
      </figure>` : ''}
      <div class="information-body">${body}
        ${sources.length ? `<section class="information-references"><h2>Nguồn tham khảo</h2><ul>${sources.map(source =>
          `<li><a class="text-link" href="${h(source)}">${h(sourceTitles.get(source) ?? new URL(source).hostname)}</a></li>`).join('')}</ul></section>` : ''}
        <p class="information-related">${related}</p>
      </div>
    </article>`,
  };
}
