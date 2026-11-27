export const informationCategories = Object.freeze({
  'di-chua': 'Hướng dẫn đi chùa',
  'kien-thuc': 'Kiến thức Phật giáo',
  'ngay-le': 'Ngày lễ Phật giáo',
  'hanh-huong': 'Hành hương',
});

export function informationSlug(title) {
  return title.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replace(/đ/g,'d')
    .replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,80).replace(/-$/,'');
}
