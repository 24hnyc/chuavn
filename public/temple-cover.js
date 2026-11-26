import { escapeHTML } from './html.js';
import { templeImageVariants } from './temple-image-variants.js';

export function selectTempleCover(photos) {
  return photos.find(photo => photo.cover) ?? photos[0];
}

export function renderPhotoCredit(photo) {
  return photo.source ? `<a class="text-link" target="_blank" rel="noopener noreferrer" href="${escapeHTML(photo.source)}">${escapeHTML(photo.credit)}</a>` : '';
}

export function templeThumbnailUrl(photo) {
  return templeImageVariants[photo.url]?.thumbnail ?? photo.url;
}

export function renderTempleCover(photo) {
  if (!photo) return '';
  const variants = templeImageVariants[photo.url]?.cover;
  const source = variants?.at(-1).url ?? photo.url;
  const responsive = variants ? ` srcset="${variants.map(({ url, width }) => `${url} ${width}w`).join(', ')}" sizes="(max-width: 780px) calc(100vw - 30px), (max-width: 1122px) calc(100vw - 72px), 1050px"` : '';
  return `<div class="cover"><img src="${escapeHTML(source)}"${responsive} alt="${escapeHTML(photo.title)}" fetchpriority="high"><div class="credit">${renderPhotoCredit(photo)}</div></div>`;
}
