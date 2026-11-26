import { matchProvince } from '../provinces.mjs';
import { provinceRows, wardRowsByProvince } from './administrative-data.mjs';

const provincesByCode = new Map(provinceRows);
const codesByProvince = new Map(provinceRows.map(([code, name]) => [name, code]));
const wardsByCode = new Map();
const wardsByProvince = new Map();
for (const [provinceCode, rows] of Object.entries(wardRowsByProvince)) {
  const wards = rows.map(([code, name]) => ({ code, name }));
  wardsByProvince.set(provinceCode, wards.sort((a, b) => a.name.localeCompare(b.name, 'vi')));
  for (const ward of wards) wardsByCode.set(ward.code, { ...ward, provinceCode });
}

export function findProvince(value, normalize) {
  const input = String(value ?? '').trim();
  const name = provincesByCode.get(input) ?? matchProvince(input, normalize);
  return name && { code: codesByProvince.get(name), name };
}

export function wardOptions(value, normalize) {
  const province = findProvince(value, normalize);
  return wardsByProvince.get(province?.code) ?? [];
}

export function findWard(code, provinceCode) {
  const ward = wardsByCode.get(String(code ?? '').trim());
  return ward?.provinceCode === provinceCode ? ward : undefined;
}

export function templeLocality(record, normalize) {
  const province = findProvince(record.provinceCode || record.province, normalize);
  const ward = findWard(record.wardCode, province?.code);
  return { province: province?.name ?? record.province, provinceCode: province?.code, ward: ward?.name, wardCode: ward?.code };
}

export function validateTempleLocality(record, input, normalize, fail) {
  const named = findProvince(record.province, normalize);
  const explicitCode = String(input.provinceCode ?? '').trim();
  const province = explicitCode ? findProvince(explicitCode, normalize) : named;
  if (!province || (explicitCode && province.code !== explicitCode) || (record.province && named?.code !== province.code)) {
    fail('Tỉnh/thành không hợp lệ. Chọn một tỉnh/thành của Việt Nam.');
  }
  const wardCode = String(input.wardCode ?? '').trim();
  if (wardCode && !findWard(wardCode, province.code)) fail('Xã/phường không thuộc tỉnh/thành đã chọn.');
  const localityKey = wardCode ? `${province.code}:${wardCode}:${nameKey(record.name)}` : undefined;
  return { province: province.name, provinceCode: province.code, wardCode, localityKey };
}

const nameKey = value => String(value ?? '').normalize('NFC').trim().replace(/\s+/g, ' ').toLocaleLowerCase('vi');

export const templeLocalityIndex = `CREATE UNIQUE INDEX IF NOT EXISTS records_temple_locality
  ON records (json_extract(body,'$.localityKey'))
  WHERE kind='temples' AND json_extract(body,'$.localityKey') IS NOT NULL`;

export function isDuplicateTemple(candidate, current, normalize) {
  if (candidate.id === current.id || nameKey(candidate.name) !== nameKey(current.name)) return false;
  const left = templeLocality(candidate, normalize);
  const right = templeLocality(current, normalize);
  if (left.provinceCode !== right.provinceCode) return false;
  if (left.wardCode || right.wardCode) return Boolean(left.wardCode && left.wardCode === right.wardCode);
  const address = normalize(candidate.address);
  return Boolean(address && address === normalize(current.address));
}

export function templeWithEditLocality(input, old, normalize) {
  const previous = old && templeLocality(old, normalize);
  const next = findProvince(input.provinceCode || input.province, normalize);
  if (input.wardCode !== undefined || !previous?.wardCode || next?.code !== previous.provinceCode) return input;
  return { ...input, wardCode: previous.wardCode };
}

export function templeSuggestionLocality(temple, field, value, normalize) {
  if (field !== 'province') return {};
  const next = findProvince(value, normalize);
  const previous = templeLocality(temple, normalize);
  return { provinceCode: undefined, wardCode: next?.code === previous.provinceCode ? previous.wardCode : undefined };
}
