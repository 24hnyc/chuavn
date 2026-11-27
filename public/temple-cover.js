import { escapeHTML } from './html.js';
import { renderSourceLink } from './source-links.js';
import { templeImageVariants } from './temple-image-variants.js';

export function selectTempleCover(photos) {
  return photos.find(photo => photo.cover) ?? photos[0];
}

export function renderPhotoCredit(photo) {
  return renderSourceLink(photo.source, photo.credit || 'Nguồn ảnh', false);
}

export function templeThumbnailUrl(photo) {
  return templeImageVariants[photo.url]?.thumbnail ?? photo.url;
}

export function featuredImage(url) {
  const variants = templeImageVariants[url];
  const card = variants?.card;
  if (!card) return `<img src="${escapeHTML(variants?.cover?.[0]?.url ?? url)}" width="480" height="240" loading="lazy" decoding="async" alt="">`;
  const image = `<img src="${escapeHTML(card)}" width="480" height="240" loading="lazy" decoding="async" alt="">`;
  if (!variants.cardMobile) return image;
  return `<picture style="display:contents"><source media="(max-width: 640px)" srcset="${escapeHTML(variants.thumbnail)} 144w, ${escapeHTML(variants.cardMobile)} 276w" sizes="90px">${image}</picture>`;
}

export function renderTempleCover(photo) {
  if (!photo) return '';
  const variants = templeImageVariants[photo.url]?.cover;
  const source = variants?.at(-1).url ?? photo.url;
  const responsive = variants ? ` srcset="${variants.map(({ url, width }) => `${url} ${width}w`).join(', ')}" sizes="(max-width: 780px) calc(100vw - 30px), (max-width: 1122px) calc(100vw - 72px), 1050px"` : '';
  return `<div class="cover"><img src="${escapeHTML(source)}"${responsive} alt="${escapeHTML(photo.title)}" fetchpriority="high"><div class="credit">${renderPhotoCredit(photo)}</div></div>`;
}
