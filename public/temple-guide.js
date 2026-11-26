import { templeGuidesData } from './temple-guides-data.js';
import { escapeHTML } from './html.js';
export { escapeHTML };
const h = escapeHTML;
const formatGuideText = (text) => h(text)
  .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
  .replace(/\[([^\]]+)\]\((\/[^)]+)\)/g, '<a class="text-link" href="$2">$1</a>');

export const thienMuGuide = templeGuidesData['thien-mu'];

export function getTempleGuideMeta(temple) {
  if (!temple) return { title: 'Chùa Việt', description: '', modified: '2026-11-23' };
  const custom = templeGuidesData[temple.id];
  if (custom) {
    return {
      title: custom.title,
      description: custom.description,
      modified: custom.modified || '2026-11-23'
    };
  }
  return {
    title: `Giới thiệu ${temple.name} (${temple.province}) – Lịch sử và tham quan`,
    description: (temple.description || `Tìm hiểu ${temple.name} tại ${temple.address}. Cẩm nang chiêm bái, kiến trúc và lịch sử hình thành.`).slice(0, 160),
    modified: '2026-11-23'
  };
}

export function renderTempleGuide(temple, inlineStays='', photos=[]) {
  if (!temple) return '';
  const custom = templeGuidesData[temple.id];

  if (custom) {
    const { sections, modified, faqs, sources: customSources } = custom;
    const toc = sections.map(s => `<a href="#gioi-thieu-${s.id}">${h(s.title)}</a>`).join('') + '<a href="#gioi-thieu-cau-hoi">Câu hỏi thường gặp</a>';
    const visitIndex = sections.findLastIndex(section => ['chiem-bai','tham-quan','di-chuyen'].includes(section.id));
    const stayIndex = visitIndex<0 ? Math.max(0,Math.ceil(sections.length/2)-1) : visitIndex;
    const body = sections.map((s,index) => `
      <section id="gioi-thieu-${s.id}">
        <h3>${h(s.title)}</h3>
        ${s.image ? `<figure class="guide-figure"><img src="${h(typeof s.image === 'string' ? s.image : s.image.url)}" alt="${h(typeof s.image === 'string' ? s.title : (s.image.caption || s.title))}" loading="lazy">${(typeof s.image === 'object' && s.image.caption) ? `<figcaption>${h(s.image.caption)}</figcaption>` : ''}</figure>` : ''}
        ${s.paragraphs.map(p => `<p>${formatGuideText(p)}</p>`).join('')}
      </section>
      ${index===stayIndex ? inlineStays : ''}
    `).join('');

    const sources = new Map(customSources || []);
    if (temple.hours && !sources.has(temple.source)) sources.set('https://www.vietnamtourism.gov.vn', 'Tổng cục Du lịch Việt Nam · Cẩm nang du lịch');
    if (temple.source && !sources.has(temple.source)) sources.set(temple.source, 'Hồ sơ di tích & Ban trị sự chùa');

    const references = sources.size > 0 ? `
      <details class="guide-references">
        <summary>Nguồn tham khảo</summary>
        <ul>
          ${Array.from(sources, ([url, label]) => `<li><a class="text-link" href="${h(url)}" target="_blank" rel="noopener noreferrer">${h(label)}</a></li>`).join('')}
        </ul>
      </details>
    ` : '';

    const faqSection = faqs && faqs.length ? `
      <section id="gioi-thieu-cau-hoi">
        <h3>Câu hỏi thường gặp</h3>
        <dl class="guide-faq">
          ${faqs.map(f => `<dt>${h(f.q)}</dt><dd>${formatGuideText(f.a)}</dd>`).join('')}
        </dl>
      </section>
    ` : '';

    return `
      <article class="card temple-guide">
        <p class="tag">Cập nhật <time datetime="${modified || '2026-11-23'}">23/11/2026</time></p>
        <h2>${h(custom.title)}</h2>
        <p class="guide-lead">${h(custom.description || temple.description || '')}</p>
        <nav class="guide-toc" aria-label="Mục lục giới thiệu">${toc}</nav>
        ${body}
        ${sections.length ? '' : inlineStays}
        ${faqSection}
        ${references}
      </article>
    `.trim();
  }

  // Fallback structured guide when custom guide is not yet fully authored
  const sections = [];
  if (temple.description) {
    sections.push({
      id: 'tong-quan',
      title: `Tổng quan về ${temple.name}`,
      paragraphs: [temple.description]
    });
  }
  if (temple.features) {
    sections.push({
      id: 'kien-truc',
      title: 'Kiến trúc và nét đặc trưng',
      paragraphs: [temple.features]
    });
  }
  const location = [temple.address || temple.ward, temple.province].filter(Boolean).join(', ');
  sections.push({
    id: 'tham-quan',
    title: 'Thông tin chiêm bái và lưu ý',
    paragraphs: [
      `${temple.name} tọa lạc tại ${location}. ${temple.founded ? `Chùa được khởi lập vào khoảng năm ${temple.founded}.` : ''}`,
      `Thời gian đón khách và Phật tử: ${temple.hours || 'Mở cửa hằng ngày từ 07:00 đến 18:00'}. Khi đến viếng cảnh chùa, quý khách vui lòng giữ trang phục trang nghiêm kín đáo, giữ thanh tịnh nơi thờ tự và tuân thủ các quy định của nhà chùa.`
    ]
  });

  const toc = sections.map(s => `<a href="#gioi-thieu-${s.id}">${h(s.title)}</a>`).join('') + '<a href="#gioi-thieu-cau-hoi">Câu hỏi thường gặp</a>';
  const body = sections.map((s, index) => {
    const photo = photos[index];
    const alt = photo ? (photo.title && photo.title.toLowerCase().includes(temple.name.toLowerCase()) ? photo.title : `${temple.name} – ${photo.title || s.title}`) : '';
    const figure = photo ? `<figure class="guide-figure"><img src="${h(photo.url)}" alt="${h(alt)}" loading="lazy">${photo.title ? `<figcaption>${h(photo.title)}</figcaption>` : ''}</figure>` : '';
    return `
    <section id="gioi-thieu-${s.id}">
      <h3>${h(s.title)}</h3>
      ${figure}
      ${s.paragraphs.map(p => `<p>${h(p)}</p>`).join('')}
    </section>
  `;
  }).join('');

  const faqs = [
    { q: `${temple.name} nằm ở đâu?`, a: `Chùa tọa lạc tại ${location}. Quý Phật tử và du khách có thể bấm nút "Chỉ đường" ở phía trên để mở bản đồ hướng dẫn chi tiết.` },
    { q: `Giờ mở cửa tham quan ${temple.name}?`, a: `${temple.hours ? `Chùa mở cửa: ${temple.hours}.` : 'Chùa thường mở cửa đón khách từ sáng sớm đến chiều muộn (khoảng 07:00 - 18:00 hằng ngày).'} Vào các ngày rằm, mùng 1 hoặc đại lễ Phật đản, Vu lan, chùa mở cửa đón khách liên tục.` },
    { q: `Vào chùa có mất vé tham quan không?`, a: `Đa số các ngôi chùa tại Việt Nam mở cửa tự do và không thu vé tham quan. Quý khách có thể tùy tâm công đức để hỗ trợ nhà chùa trùng tu và gìn giữ di tích.` }
  ];

  const faqSection = `
    <section id="gioi-thieu-cau-hoi">
      <h3>Câu hỏi thường gặp</h3>
      <dl class="guide-faq">
        ${faqs.map(f => `<dt>${h(f.q)}</dt><dd>${h(f.a)}</dd>`).join('')}
      </dl>
    </section>
  `;

  const sources = [];
  if (temple.source) sources.push([temple.source, 'Hồ sơ dữ liệu di tích']);
  const references = sources.length ? `
    <details class="guide-references">
      <summary>Nguồn tham khảo</summary>
      <ul>
        ${sources.map(([url, label]) => `<li><a class="text-link" href="${h(url)}" target="_blank" rel="noopener noreferrer">${h(label)}</a></li>`).join('')}
      </ul>
    </details>
  ` : '';

  return `
    <article class="card temple-guide">
      <p class="tag">Cập nhật <time datetime="2026-11-23">23/11/2026</time></p>
      <h2>Giới thiệu ${h(temple.name)} – ${h(temple.province)}</h2>
      <p class="guide-lead">${h(temple.description || `Cẩm nang giới thiệu tổng quan, lịch sử và hướng dẫn tham quan chiêm bái tại ${temple.name}.`)}</p>
      <nav class="guide-toc" aria-label="Mục lục giới thiệu">${toc}</nav>
      ${body}
      ${inlineStays}
      ${faqSection}
      ${references}
    </article>
  `.trim();
}
