type Store = 'local' | 'session';

const memory = new Map<string, string>();
const k = (store: Store, key: string) => `${store}:${key}`;

function backing(store: Store): Storage | undefined {
  try {
    return store === 'local' ? globalThis.localStorage : globalThis.sessionStorage;
  } catch {
    return undefined;
  }
}

/** Read a value; never throws. Falls back to an in-memory map when storage is blocked. */
export function safeGet(store: Store, key: string): string | null {
  try {
    const v = backing(store)?.getItem(key);
    if (v != null) return v;
  } catch {
    /* storage blocked */
  }
  return memory.get(k(store, key)) ?? null;
}

/** Write a value; never throws. Always mirrors into memory so the visit stays consistent. */
export function safeSet(store: Store, key: string, value: string): void {
  memory.set(k(store, key), value);
  try {
    backing(store)?.setItem(key, value);
  } catch {
    /* storage blocked */
  }
}
