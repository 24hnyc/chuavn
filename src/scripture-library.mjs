import { escapeHTML } from '../public/html.js';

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

const chantSource = 'https://phatgiaophutho.com/vi/kinhsach/Sutra-Mantra/Dai-Bi-Thap-chu-17/Chu-dai-bi-tieng-Viet-124.html';
const sutraSource = 'https://cbetaonline.dila.edu.tw/zh/T1060';

const greatCompassionVerses = `Nam mô hắc ra đát na đa ra dạ da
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
  return `<article class="wrap content scripture-library scripture-article">
    <nav aria-label="Đường dẫn"><a class="text-link" href="${scriptureLibrary.path}">Kinh Phật</a></nav>
    <h1>Chú Đại Bi 84 câu và cách trì tụng</h1>
    <p><strong>Chú Đại Bi</strong> là bài đà-la-ni gắn với Bồ-tát Quán Thế Âm, được trì tụng trong Phật giáo Đại thừa. Một bản phiên âm quen dùng trong nghi thức tụng niệm Việt Nam chia bài chú thành <strong>84 câu</strong> để dễ theo dõi. Đọc trọn bài một lần gọi là <strong>một biến Chú Đại Bi</strong>.</p>

    <h2 id="ban-tung">Bản Chú Đại Bi 84 câu theo âm tụng Việt Nam</h2>
    <p>Nam mô Đại Bi Hội Thượng Phật Bồ-tát (3 lần).<br>
    Thiên thủ thiên nhãn vô ngại Đại Bi Tâm Đà-la-ni.</p>
    <ol class="scripture-verses">${greatCompassionVerses.map(verse => `<li>${escapeHTML(verse)}</li>`).join('')}</ol>
    <p>Giữa các sách nghi thức có thể gặp khác biệt nhỏ về cách ghi âm hoặc ngắt câu. Khi tụng cùng đại chúng, hãy theo bản kinh và nhịp tụng của đạo tràng.</p>
    <p><a class="text-link" href="${chantSource}">Đối chiếu bản tụng và nghe thầy Thích Trí Thoát</a> · Phật giáo Phú Thọ</p>

    <h2>Chú Đại Bi nằm trong kinh nào?</h2>
    <p>Bài chú được ghi trong <em>Kinh Thiên Thủ Thiên Nhãn Quán Thế Âm Bồ-tát Quảng Đại Viên Mãn Vô Ngại Đại Bi Tâm Đà-la-ni</em>, thường gọi gọn là <em>Kinh Đại Bi Tâm Đà-la-ni</em>. Bản Hán dịch đề tên ngài Già-phạm-đạt-ma và được lưu trong <em>Đại Chánh Tân Tu Đại Tạng Kinh</em> với mã <strong>T1060</strong>. Theo lời kinh, Bồ-tát Quán Thế Âm tuyên thuyết bài đà-la-ni trước Đức Phật và đại chúng. Cụm từ “Kinh Chú Đại Bi” thường được dùng để tìm bài tụng. Khi tra cứu kinh điển, tên kinh và mã T1060 giúp tìm đúng văn bản chứa bài chú.</p>
    <p><a class="text-link" href="${sutraSource}">Kinh T1060 trong Đại Chánh Tạng</a> · CBETA</p>

    <h2>Ý nghĩa của việc trì tụng Chú Đại Bi</h2>
    <p>“Đại bi” là lòng thương rộng lớn và nguyện giúp chúng sinh vơi khổ. Trong kinh, Bồ-tát Quán Thế Âm gắn việc thọ trì đà-la-ni với tâm đại từ bi và tâm bình đẳng. Người trì tụng có thể đem tinh thần ấy vào những việc cụ thể như lắng nghe người đang gặp khó khăn, nói lời hòa nhã và giúp đỡ người khác trong khả năng của mình.</p>

    <h2>Cách tụng Chú Đại Bi tại nhà cho người mới</h2>
    <ol>
      <li><strong>Chọn một bản tụng có nguồn rõ ràng.</strong> Nếu đã theo thời khóa của một chùa, hãy dùng bản nghi thức của chùa đó để quen cách đọc.</li>
      <li><strong>Đọc chậm theo từng dòng.</strong> Bạn có thể mở bản chữ để theo dõi và nghe bản tụng cùng phiên âm khi gặp câu khó đọc.</li>
      <li><strong>Bắt đầu với một biến.</strong> Đọc trọn bài từ đầu đến cuối với tâm thành kính. Nếu đang theo một thời khóa cụ thể, hãy thực hành số biến và phần hồi hướng theo nghi thức của thời khóa ấy.</li>
    </ol>
    <p><a class="text-link" href="https://phatgiao.org.vn/nghi-thuc-tri-tung-chu-dai-bi-d43354.html">Nghi thức trì tụng Chú Đại Bi</a> · Cổng thông tin Phật giáo Việt Nam</p>

    <h2>Chú Đại Bi 84 câu và 84 biến khác nhau thế nào?</h2>
    <p><strong>84 câu</strong> là cách chia một bản tụng thành từng dòng. <strong>84 biến</strong> là tụng trọn bài 84 lần. Tương tự, một bản ghi âm ghi “Chú Đại Bi 7 biến” nghĩa là toàn bài được tụng bảy lần.</p>
  </article>`;
}

export function greatCompassionMetadata(origin) {
  const { path, title, description } = greatCompassionArticle;
  const url = origin ? new URL(path, origin).href : '';
  return `<meta property="og:type" content="article">
    <meta property="og:title" content="${escapeHTML(title)}">
    <meta property="og:description" content="${escapeHTML(description)}">
    ${url ? `<link rel="canonical" href="${escapeHTML(url)}"><meta property="og:url" content="${escapeHTML(url)}">` : ''}`;
}

const readings = [
  { id: 'sn56.11', code: 'SN 56.11', collection: 'Tương Ưng Bộ', title: 'Kinh Chuyển Pháp Luân', summary: 'Bài kinh trình bày con đường Trung đạo, Bát Chánh Đạo và Bốn Thánh đế.' },
  { id: 'mn10', code: 'MN 10', collection: 'Trung Bộ', title: 'Kinh Niệm Xứ', summary: 'Bài kinh về bốn nền tảng chánh niệm gồm thân, thọ, tâm và pháp.' },
  { id: 'dn16', code: 'DN 16', collection: 'Trường Bộ', title: 'Kinh Đại Bát-niết-bàn', summary: 'Những lời dạy và sự kiện trong hành trình cuối đời của Đức Phật.' },
];

export function renderScriptureLibrary() {
  return `<section class="wrap content scripture-library">
    <div class="page-title"><h1>${scriptureLibrary.title}</h1><p>${scriptureLibrary.description}</p></div>
    <ul class="scripture-list">
      <li class="card scripture-entry">
        <p class="tag">Đà-la-ni · Đại Chánh Tạng T1060</p>
        <h2><a class="text-link" href="${greatCompassionArticle.path}">Chú Đại Bi</a></h2>
        <p>${escapeHTML(greatCompassionArticle.description)}</p>
      </li>
      ${readings.map(({ id, code, collection, title, summary }) => `<li class="card scripture-entry">
      <p class="tag">${escapeHTML(collection)} · ${escapeHTML(code)}</p>
      <h2><a class="text-link" href="https://suttacentral.net/${id}/vi/minh_chau">${escapeHTML(title)}</a></h2>
      <p>${escapeHTML(summary)}</p>
      <p class="tag">Thích Minh Châu dịch · SuttaCentral</p>
    </li>`).join('')}</ul>
  </section>`;
}
