export const escapeHTML = value => String(value ?? '').replace(/[&<>"']/g, character => ({
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;'
}[character]));

export const withoutHeaderAccount = html => html.replace(/<a\b[^>]*\bid="account"[^>]*>[^<]*<\/a>/, '');
