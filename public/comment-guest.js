const storageKey = 'chuavn-comment-guest';

export function readCommentGuest() {
  try {
    const guest = JSON.parse(localStorage.getItem(storageKey));
    if (typeof guest?.name === 'string' && typeof guest.email === 'string') return guest;
  } catch {
    // Comments still work when this browser blocks local storage.
  }
  return null;
}

export function rememberCommentGuest(guest) {
  try {
    if (guest) {
      const { name, email } = guest;
      localStorage.setItem(storageKey, JSON.stringify({ name: name.trim(), email: email.trim() }));
    } else {
      localStorage.removeItem(storageKey);
    }
  } catch {
    // Saving guest details is optional.
  }
}
