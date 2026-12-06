const STORAGE_KEY = "gagan-events:client-id";

function generateId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
}

let memoryId: string | null = null;

/**
 * Anonymous identifier for this browser, used so a visitor can update their
 * own rating instead of adding duplicates. It is not an account or login.
 */
export function getClientId(): string {
  try {
    const existing = window.localStorage.getItem(STORAGE_KEY);
    if (existing && /^[A-Za-z0-9_-]{8,64}$/.test(existing)) return existing;
    const id = generateId();
    window.localStorage.setItem(STORAGE_KEY, id);
    return id;
  } catch {
    // Storage blocked (private mode etc.): keep a per-tab id instead.
    memoryId ??= generateId();
    return memoryId;
  }
}
