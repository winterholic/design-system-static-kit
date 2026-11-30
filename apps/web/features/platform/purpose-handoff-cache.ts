export type HandoffResult = {
  allowed: boolean;
  handoff: {
    pagePurpose: {id: string; label: string; context?: string};
    href: string;
  } | null;
  handoffReason: string | null;
};

export const MAX_CACHE_ENTRIES = 20;

export type PurposeStudioHandoffCache = {
  get(key: string): HandoffResult | undefined;
  set(key: string, result: HandoffResult): void;
  has(key: string): boolean;
  delete(key: string): boolean;
  clear(): void;
  readonly size: number;
};

export function createHandoffCache(maxEntries = MAX_CACHE_ENTRIES): PurposeStudioHandoffCache {
  const map = new Map<string, HandoffResult>();
  return {
    get(key: string) {
      return map.get(key);
    },
    set(key: string, result: HandoffResult) {
      if (map.size >= maxEntries && !map.has(key)) {
        const oldestKey = map.keys().next().value;
        if (oldestKey !== undefined) {
          map.delete(oldestKey);
        }
      }
      map.set(key, result);
    },
    has(key: string) {
      return map.has(key);
    },
    delete(key: string) {
      return map.delete(key);
    },
    clear() {
      map.clear();
    },
    get size() {
      return map.size;
    },
  };
}
