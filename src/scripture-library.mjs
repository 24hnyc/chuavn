import { randomUUID } from 'node:crypto';
import { escapeHTML } from '../public/html.js';
import { scriptureTraditions } from '../public/scripture-traditions.js';

export const scriptureLibrary = {
  path: '/kinh-phat',
  title: 'Kinh Phật',
  description: 'Đọc kinh Phật bằng tiếng Việt, có ghi bộ kinh, dịch giả và nguồn bản dịch.',
};

export const greatCompassionArticle = {
  path: '/kinh-phat/chu-dai-bi',
  title: 'Chú Đại Bi 84 câu – Nguồn gốc, ý nghĩa và cách trì tụng',
  description: 'Đọc trọn Chú Đại Bi 84 câu theo âm tụng Việt Nam, tìm hiểu nguồn gốc trong Kinh Đại Bi Tâm Đà-la-ni và cách trì tụng tại nhà.',
};

export const chantSource = 'https://phatgiaophutho.com/vi/kinhsach/Sutra-Mantra/Dai-Bi-Thap-chu-17/Chu-dai-bi-tieng-Viet-124.html';
const sutraSource = 'https://cbetaonline.dila.edu.tw/zh/T1060';

export const greatCompassionVerses = `Nam mô hắc ra đát na đa ra dạ da
Nam mô a rị da
Bà lô yết đế thước bát ra da
Bồ đề tát đỏa bà da
Ma ha tát đỏa bà da
Ma ha ca lô ni ca da
Án
Tát bàn ra phạt duệ
Số đát na đát tỏa
Nam mô tất kiết lật đỏa y mông a rị da
Bà lô yết đế thất Phật ra lăng đà bà
Nam mô na ra cẩn trì
Hê rị ma ha bàn đa sa mế
Tát bà a tha đậu du bằng
A thệ dựng
Tát bà tát đa na ma bà già
Ma phạt đạt đậu
Đát điệt tha
Án a bà lô hê
Lô ca đế
Ca ra đế
Di hê rị
Ma ha bồ đề tát đỏa
Tát bà tát bà
Ma ra ma ra
Ma hê ma hê rị đà dựng
Cu lô cu lô yết mông
Độ lô độ lô phạt xà da đế
Ma ha phạt xà da đế
Đà ra đà ra
Địa rị ni
Thất Phật ra da
Giá ra giá ra
Mạ mạ phạt ma ra
Mục đế lệ
Y hê y hê
Thất na thất na
A ra sâm Phật ra xá lợi
Phạt sa phạt sâm
Phật ra xá da
Hô lô hô lô ma ra
Hô lô hô lô hê rị
Ta ra ta ra
Tất rị tất rị
Tô rô tô rô
Bồ đề dạ bồ đề dạ
Bồ đà dạ bồ đà dạ
Di đế rị dạ
Na ra cẩn trì
Địa rị sắc ni na
Ba dạ ma na
Ta bà ha
Tất đà dạ
Ta bà ha
Ma ha tất đà dạ
Ta bà ha
Tất đà du nghệ
Thất bàn ra dạ
Ta bà ha
Na ra cẩn trì
Ta bà ha
Ma ra na ra
Ta bà ha
Tất ra tăng a mục khê da
Ta bà ha
Ta bà ma ha a tất đà dạ
Ta bà ha
Giả kiết ra a tất đà dạ
Ta bà ha
Ba đà ma yết tất đà dạ
Ta bà ha
Na ra cẩn trì bàn đà ra dạ
Ta bà ha
Ma bà lợi thắng yết ra dạ
Ta bà ha
Nam mô hắc ra đát na đa ra dạ da
Nam mô a rị da
Bà lô yết đế
Thước bàn ra dạ
Ta bà ha
Án tất điện đô
Mạn đà ra
Bạt đà dạ
Ta bà ha`.split('\n');

export function renderGreatCompassionArticle() {
  return `<article class="wrap content scripture-page">
    <nav aria-label="Đường dẫn"><a class="scripture-back" href="${scriptureLibrary.path}"><span aria-hidden="true">←</span> Kinh Phật</a></nav>
    <header class="scripture-article-head">
      <p class="scripture-kicker">Đà-la-ni <span aria-hidden="true">·</span> Đại Chánh Tạng T1060</p>
      <h1>Chú Đại Bi 84 câu và cách trì tụng</h1>
      <p><strong>Chú Đại Bi</strong> là bài đà-la-ni gắn với Bồ-tát Quán Thế Âm, được trì tụng trong Phật giáo Đại thừa. Một bản phiên âm quen dùng trong nghi thức tụng niệm Việt Nam chia bài chú thành <strong>84 câu</strong> để dễ theo dõi. Đọc trọn bài một lần gọi là <strong>một biến Chú Đại Bi</strong>.</p>
    </header>

    <div class="scripture-reading-layout">
      <nav class="scripture-toc" aria-label="Mục lục">
        <p>Mục lục</p>
        <ul>
          <li><a href="#ban-tung">Bản tụng 84 câu</a></li>
          <li><a href="#nguon-goc">Nguồn gốc</a></li>
          <li><a href="#y-nghia">Ý nghĩa trì tụng</a></li>
          <li><a href="#cach-tung">Cách tụng tại nhà</a></li>
          <li><a href="#cau-va-bien">84 câu và 84 biến</a></li>
        </ul>
      </nav>
      <div class="scripture-article">
        <section class="scripture-chant" aria-labelledby="ban-tung">
          <h2 id="ban-tung" tabindex="-1">Bản Chú Đại Bi 84 câu theo âm tụng Việt Nam</h2>
          <p>Nam mô Đại Bi Hội Thượng Phật Bồ-tát (3 lần).<br>
          Thiên thủ thiên nhãn vô ngại Đại Bi Tâm Đà-la-ni.</p>
          <ol class="scripture-verses">${greatCompassionVerses.map(verse => `<li>${escapeHTML(verse)}</li>`).join('')}</ol>
          <p>Giữa các sách nghi thức có thể gặp khác biệt nhỏ về cách ghi âm hoặc ngắt câu. Khi tụng cùng đại chúng, hãy theo bản kinh và nhịp tụng của đạo tràng.</p>
          <p><a class="text-link" href="${chantSource}">Đối chiếu bản tụng và nghe thầy Thích Trí Thoát</a> · Phật giáo Phú Thọ</p>
        </section>

        <h2 id="nguon-goc" tabindex="-1">Chú Đại Bi nằm trong kinh nào?</h2>
        <p>Bài chú được ghi trong <em>Kinh Thiên Thủ Thiên Nhãn Quán Thế Âm Bồ-tát Quảng Đại Viên Mãn Vô Ngại Đại Bi Tâm Đà-la-ni</em>, thường gọi gọn là <em>Kinh Đại Bi Tâm Đà-la-ni</em>. Bản Hán dịch đề tên ngài Già-phạm-đạt-ma và được lưu trong <em>Đại Chánh Tân Tu Đại Tạng Kinh</em> với mã <strong>T1060</strong>. Theo lời kinh, Bồ-tát Quán Thế Âm tuyên thuyết bài đà-la-ni trước Đức Phật và đại chúng. Cụm từ “Kinh Chú Đại Bi” thường được dùng để tìm bài tụng. Khi tra cứu kinh điển, tên kinh và mã T1060 giúp tìm đúng văn bản chứa bài chú.</p>
        <p><a class="text-link" href="${sutraSource}">Kinh T1060 trong Đại Chánh Tạng</a> · CBETA</p>

        <h2 id="y-nghia" tabindex="-1">Ý nghĩa của việc trì tụng Chú Đại Bi</h2>
        <p>“Đại bi” là lòng thương rộng lớn và nguyện giúp chúng sinh vơi khổ. Trong kinh, Bồ-tát Quán Thế Âm gắn việc thọ trì đà-la-ni với tâm đại từ bi và tâm bình đẳng. Người trì tụng có thể đem tinh thần ấy vào những việc cụ thể như lắng nghe người đang gặp khó khăn, nói lời hòa nhã và giúp đỡ người khác trong khả năng của mình.</p>

        <h2 id="cach-tung" tabindex="-1">Cách tụng Chú Đại Bi tại nhà cho người mới</h2>
        <ol>
          <li><strong>Chọn một bản tụng có nguồn rõ ràng.</strong> Nếu đã theo thời khóa của một chùa, hãy dùng bản nghi thức của chùa đó để quen cách đọc.</li>
          <li><strong>Đọc chậm theo từng dòng.</strong> Bạn có thể mở bản chữ để theo dõi và nghe bản tụng cùng phiên âm khi gặp câu khó đọc.</li>
          <li><strong>Bắt đầu với một biến.</strong> Đọc trọn bài từ đầu đến cuối với tâm thành kính. Nếu đang theo một thời khóa cụ thể, hãy thực hành số biến và phần hồi hướng theo nghi thức của thời khóa ấy.</li>
        </ol>
        <p><a class="text-link" href="https://phatgiao.org.vn/nghi-thuc-tri-tung-chu-dai-bi-d43354.html">Nghi thức trì tụng Chú Đại Bi</a> · Cổng thông tin Phật giáo Việt Nam</p>

        <h2 id="cau-va-bien" tabindex="-1">Chú Đại Bi 84 câu và 84 biến khác nhau thế nào?</h2>
        <p><strong>84 câu</strong> là cách chia một bản tụng thành từng dòng. <strong>84 biến</strong> là tụng trọn bài 84 lần. Tương tự, một bản ghi âm ghi “Chú Đại Bi 7 biến” nghĩa là toàn bài được tụng bảy lần.</p>
      </div>
    </div>
  </article>`;
}

export function scriptureArticleMetadata(origin, { path, title, description }) {
  const url = origin ? new URL(path, origin).href : '';
  return `<meta property="og:type" content="article">
    <meta property="og:title" content="${escapeHTML(title)}">
    <meta property="og:description" content="${escapeHTML(description)}">
    ${url ? `<link rel="canonical" href="${escapeHTML(url)}"><meta property="og:url" content="${escapeHTML(url)}">` : ''}`;
}

const readings = [
  { id: 'chuyen-phap-luan', reference: 'sn56.11', code: 'SN 56.11', collection: 'Tương Ưng Bộ', title: 'Kinh Chuyển Pháp Luân', summary: 'Bài kinh trình bày con đường Trung đạo, Bát Chánh Đạo và Bốn Thánh đế.' },
  { id: 'niem-xu', reference: 'mn10', code: 'MN 10', collection: 'Trung Bộ', title: 'Kinh Niệm Xứ', summary: 'Bài kinh về bốn nền tảng chánh niệm gồm thân, thọ, tâm và pháp.' },
  { id: 'dai-bat-niet-ban', reference: 'dn16', code: 'DN 16', collection: 'Trường Bộ', title: 'Kinh Đại Bát-niết-bàn', summary: 'Những lời dạy và sự kiện trong hành trình cuối đời của Đức Phật.' },
  { id: 'chu-dai-bi', code: 'T1060', collection: 'Đà-la-ni', title: 'Chú Đại Bi', summary: 'Bản tụng 84 câu, nguồn gốc và cách trì tụng tại nhà.' },
].map(({ reference, ...reading }) => ({
  ...reading,
  tradition: reference ? 'nam-tong' : 'bac-tong',
  image: '/kinh-phat-' + reading.id + '.webp',
  href: reference ? 'https://suttacentral.net/' + reference + '/vi/minh_chau' : greatCompassionArticle.path,
  translator: reference ? 'Thích Minh Châu' : '',
  publisher: reference ? 'SuttaCentral' : '',
  visibility: 'published',
  builtin: true,
  revision: 0,
}));
const originals = new Map(readings.map(item => [item.id, item]));
export const scriptureArticleRoute = /^\/kinh-phat\/([a-z0-9-]+)\/?$/;
export const scriptureListingSQL = "SELECT json_remove(body,'$.body','$.source') AS body FROM records WHERE kind='scriptures' ORDER BY rowid";
export const scriptureWriteSQL = `INSERT INTO records VALUES ('scriptures', ?, ?)
  ON CONFLICT(kind,id) DO UPDATE SET body=excluded.body
  WHERE COALESCE(json_extract(records.body,'$.revision'),0)=?`;

export function scriptureEntries(records) {
  const edits = new Map(records.map(item => [item.id, item]));
  return [
    ...readings.map(item => ({ ...item, ...edits.get(item.id) })),
    ...records.filter(item => !originals.has(item.id)).map(item => ({
      ...item, href: scriptureLibrary.path + '/' + item.id,
    })),
  ];
}

export function prepareScripture(input, stored, slug, fail) {
  const original = originals.get(input.id);
  const old = stored ?? original;
  if (input.id !== undefined && !old) fail('Không tìm thấy bài kinh.', 404);
  const revision = old?.revision ?? 0;
  if (old && input.revision !== revision) fail('Bài kinh vừa được thay đổi. Hãy tải lại danh sách trước khi sửa.', 409);
  const text = (key, max) => {
    const value = input[key] ?? old?.[key] ?? '';
    if (typeof value !== 'string' || value.length > max) fail('Kiểm tra độ dài và định dạng các trường trong bài kinh.');
    return value.trim();
  };
  const title = text('title', 180);
  const tradition = input.tradition ?? old?.tradition;
  const visibility = input.visibility ?? old?.visibility ?? 'draft';
  if (!title) fail('Nhập tiêu đề bài kinh.');
  if (typeof tradition !== 'string' || !Object.hasOwn(scriptureTraditions, tradition)) fail('Chọn Nam tông hoặc Bắc tông.');
  if (!['draft', 'published', 'archived'].includes(visibility)) fail('Trạng thái hiển thị không hợp lệ.');
  const image = text('image', 600);
  const source = original ? '' : text('source', 600);
  const body = original ? '' : text('body', 80000);
  const isHTTPS = value => URL.canParse(value) && new URL(value).protocol === 'https:';
  if (image && !/^\/[\w-]+\.(?:jpe?g|png|webp)$/i.test(image) && !isHTTPS(image)) fail('Ảnh bìa cần đường dẫn ảnh HTTPS hoặc ảnh trên website.');
  if (source && !isHTTPS(source)) fail('Đường dẫn nguồn cần bắt đầu bằng https://.');
  if (!original && visibility === 'published' && !body) fail('Nhập nội dung trước khi đăng bài.');
  return {
    id: old?.id ?? ((slug(title).slice(0, 70).replace(/-$/, '') || 'bai-kinh') + '-' + randomUUID().slice(0, 8)),
    title, tradition, visibility, image, source, body,
    summary: text('summary', 500), collection: text('collection', 100), code: text('code', 60),
    translator: text('translator', 100), revision: revision + 1,
  };
}

export function renderScriptureLibrary(records = []) {
  const entries = scriptureEntries(records).filter(item => item.visibility === 'published');
  return `<div class="wrap content scripture-page scripture-library">
    <header class="scripture-library-head">
      <h1>${scriptureLibrary.title}</h1>
      <select class="scripture-filter" aria-label="Truyền thống" hidden>
        <option value="">Tất cả</option>
        ${Object.entries(scriptureTraditions).map(([id, label]) => `<option value="${id}">${label}</option>`).join('')}
      </select>
      <label class="scripture-search" hidden>
        <span class="scripture-search-icon" aria-hidden="true"></span>
        <input type="search" aria-label="Tìm kiếm bài kinh" placeholder="Tìm kiếm bài kinh" autocomplete="off">
      </label>
    </header>
    <p class="scripture-search-status" role="status"></p>
    <ul class="scripture-list" role="list">
      ${entries.map(({ id, href, code, collection, title, summary, image, tradition, translator, publisher }) => `<li data-tradition="${escapeHTML(tradition)}">
        <a class="scripture-entry" href="${escapeHTML(href)}" aria-labelledby="scripture-${escapeHTML(id)}">
          <img class="scripture-cover" src="${escapeHTML(image || '/kinh-phat-niem-xu.webp')}" width="560" height="420" alt="">
          <div class="scripture-entry-copy">
            <p class="scripture-entry-meta">${[scriptureTraditions[tradition], collection, code].filter(Boolean).map(escapeHTML).join(' · ')}</p>
            <h2 id="scripture-${escapeHTML(id)}">${escapeHTML(title)}</h2>
            ${summary ? `<p class="scripture-entry-summary">${escapeHTML(summary)}</p>` : ''}
            ${translator || publisher ? `<p class="scripture-entry-source">${[translator && translator + ' dịch', publisher].filter(Boolean).map(escapeHTML).join(' · ')}</p>` : ''}
          </div>
          <span class="scripture-entry-arrow" aria-hidden="true">›</span>
        </a>
      </li>`).join('')}
    </ul>
  </div>`;
}

export function renderScriptureArticle(item) {
  const body = item.body.split(/\r?\n[ \t]*\r?\n/).map(paragraph => `<p>${escapeHTML(paragraph.trim())}</p>`).join('');
  return `<article class="wrap content scripture-page">
    <nav aria-label="Đường dẫn"><a class="scripture-back" href="${scriptureLibrary.path}"><span aria-hidden="true">←</span> Kinh Phật</a></nav>
    <header class="scripture-article-head">
      <p class="scripture-kicker">${[scriptureTraditions[item.tradition], item.collection, item.code].filter(Boolean).map(escapeHTML).join(' · ')}</p>
      <h1>${escapeHTML(item.title)}</h1>
      ${item.summary ? `<p>${escapeHTML(item.summary)}</p>` : ''}
    </header>
    <div class="scripture-article scripture-published-body">
      ${item.image ? `<img class="scripture-article-cover" src="${escapeHTML(item.image)}" alt="">` : ''}
      ${item.translator ? `<p class="tag">${escapeHTML(item.translator)} dịch</p>` : ''}
      <div class="prose">${body}</div>
      ${item.source ? `<p><a class="text-link" href="${escapeHTML(item.source)}">Xem nguồn bản kinh</a></p>` : ''}
    </div>
  </article>`;
}
