export const prefix = 'chuavn:practice:v1:';
const memory = new Map();
let unavailable = false;

function useStorage(action, fallback) {
  if (!unavailable) {
    try { return action(localStorage); } catch {
      document.getElementById('storage-warning').hidden = false;
      // Keep all readable records if the device only failed on a write.
      try {
        for (const key of Object.keys(localStorage)) {
          if (key.startsWith(prefix) && !memory.has(key)) memory.set(key, localStorage.getItem(key));
        }
      } catch { /* storage access can be blocked outright */ }
      unavailable = true;
    }
  }
  return fallback();
}

export function read(key, initial) {
  const fullKey = prefix + key;
  const raw = useStorage(storage => storage.getItem(fullKey), () => memory.get(fullKey));
  try {
    const value = JSON.parse(raw);
    if (value != null) return value;
  } catch { /* restore the default for invalid JSON */ }
  return structuredClone(initial);
}

export function write(key, value) {
  const fullKey = prefix + key;
  const raw = JSON.stringify(value);
  memory.set(fullKey, raw);
  useStorage(storage => storage.setItem(fullKey, raw), () => {});
}

export function record(type, data, id = crypto.randomUUID(), at = Date.now()) {
  const key = 'entry:' + id;
  if (!read(key, null)) {
    const iso = new Date(at).toISOString();
    write(key, { id, type, createdAt: iso, updatedAt: iso, ...data });
  }
  return id;
}

export function history() {
  const keys = useStorage(storage => Object.keys(storage), () => [...memory.keys()]);
  return keys.filter(key => key.startsWith(prefix + 'entry:'))
    .map(key => read(key.slice(prefix.length), null))
    .filter(entry => entry && typeof entry.createdAt === 'string')
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function deleteEntry(id) {
  const key = 'entry:' + id;
  const entry = read(key, null);
  if (entry) {
    const now = new Date().toISOString();
    write(key, { id, type: entry.type, createdAt: entry.createdAt, updatedAt: now, deletedAt: now });
  }
}
