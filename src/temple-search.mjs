export const searchWords = (text, normalize) => normalize(text).match(/[a-z0-9]+/g) ?? [];

// One insertion, deletion, replacement or adjacent transposition.
function oneEditAway(left, right) {
  if (Math.abs(left.length - right.length) > 1) return false;
  let index = 0;
  while (index < left.length && left[index] === right[index]) index++;
  if (left.length > right.length) return left.slice(index + 1) === right.slice(index);
  if (right.length > left.length) return left.slice(index) === right.slice(index + 1);
  return left.slice(index + 1) === right.slice(index + 1)
    || (left[index] === right[index + 1] && left[index + 1] === right[index]
      && left.slice(index + 2) === right.slice(index + 2));
}

const withoutChua = tokens => tokens[0] === 'chua' ? tokens.slice(1) : tokens;
const placePhrase = value => value.replace(/^(?:tp|tỉnh|tinh|thành phố|thanh pho)\s+/, '');
const accentedPhrase = value => (String(value ?? '').normalize('NFC').toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []).join(' ');
const matchesPhrase = (terms, tokens, start) => terms.every((term, index) => {
  const token = tokens[start + index];
  return index === terms.length - 1 ? token?.startsWith(term) : token === term;
});
const matchesPlace = (terms, place) => terms.every(term => place.some(word => word.startsWith(term)));

function nameScore(terms, title, allowTypo) {
  if (title.length === terms.length && terms.every((term, index) => term === title[index])) return 100;
  if (terms.length === 1 && title.length > 1 && title.join('') === terms[0].replace(/^chua/, '')) return 100;
  if (matchesPhrase(terms, title, 0)) return 90;
  if (title.some((_, index) => matchesPhrase(terms, title, index))) return 80;

  const matches = terms.map(term => {
    if (title.includes(term)) return 3;
    if (term.length >= 2 && title.some(word => word.startsWith(term))) return 2;
    if (allowTypo && title.some(word => (term.length >= 3 && word.length >= 3 && oneEditAway(term, word))
      || (terms.length > 1 && term.length === 2 && word === term[1] + term[0]))) return 1;
    return 0;
  });
  if (matches.includes(0)) return 0;
  if (!matches.includes(1)) return matches.includes(3) ? 65 : 0;
  const typoCount = matches.filter(score => score === 1).length;
  return typoCount === 1 && (matches.includes(3) || (terms.length === 1 && terms[0].length >= 4)) ? 20 : 0;
}

function combinedScore(terms, place, titles) {
  let best = 0;
  for (let index = 1; index < terms.length; index++) {
    const first = terms.slice(0, index);
    const last = terms.slice(index);
    for (const [name, location] of [[first, last], [last, first]]) {
      if (name.join('').length < 2 || location.join('').length < 2 || !matchesPlace(location, place)) continue;
      const score = Math.max(...titles.map(title => nameScore(name, title, false)));
      if (score) best = Math.max(best, 45 + score / 2);
    }
  }
  return best;
}

export function rankTemples(temples, keyword, normalize) {
  const keywordText = String(keyword ?? '').slice(0, 120);
  const query = withoutChua(searchWords(keywordText, normalize));
  if (query.join('').length < 2) return [];
  const phrase = placePhrase(query.join(' '));
  const originalPhrase = placePhrase(accentedPhrase(keywordText).replace(/^ch(?:ùa|ua) /, ''));

  return temples.map(({ id, name, province, ward, aliases, address }) => {
    const title = withoutChua(searchWords(name, normalize));
    const otherTitles = String(aliases ?? '').split(/[,;|\n]/)
      .map(value => withoutChua(searchWords(value, normalize))).filter(tokens => tokens.length);
    const primaryScore = nameScore(query, title, true);
    const aliasScore = Math.max(0, ...otherTitles.map(tokens => nameScore(query, tokens, false)));
    const place = searchWords([address, ward, province].join(' '), normalize);
    const exactProvince = placePhrase(searchWords(province, normalize).join(' ')) === phrase
      && (originalPhrase === phrase || originalPhrase === placePhrase(accentedPhrase(province)));
    // Prefer a full province name over a partial temple name, such as Huế vs Huệ Nghiêm.
    const placeScore = exactProvince ? 96 : matchesPlace(query, place) ? 30 : 0;
    const mixedScore = combinedScore(query, place, [title, ...otherTitles]);
    return { id, name, province, ward, address, score: Math.max(primaryScore >= 65 ? primaryScore + 5 : primaryScore, aliasScore, placeScore, mixedScore) };
  }).filter(item => item.score > 0).sort((left, right) => right.score - left.score
    || left.name.localeCompare(right.name, 'vi') || left.province.localeCompare(right.province, 'vi'));
}

export function templeSuggestions(ranked) {
  const best = ranked[0]?.score ?? 0;
  const minimum = best > 30 ? 31 : best;
  return ranked.filter(item => item.score >= minimum).slice(0, 3)
    .map(({ id, name, province, ward, address }) => ({ id, name, province, ward, address }));
}
