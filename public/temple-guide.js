// Editorial compatibility for batch scripts that render directly from the authoring source.
import { templeGuidesData } from './temple-guides-data.js';
import { getTempleGuideMeta as metadata, renderTempleGuide as render } from './temple-guide-renderer.js';
export { escapeHTML } from './temple-guide-renderer.js';

export const thienMuGuide = templeGuidesData['thien-mu'];
export function getTempleGuideMeta(temple) {
  return metadata(temple, templeGuidesData[temple?.id]);
}
export function renderTempleGuide(temple, inlineStays='', photos=[]) {
  return render(temple, inlineStays, photos, templeGuidesData[temple?.id]);
}
