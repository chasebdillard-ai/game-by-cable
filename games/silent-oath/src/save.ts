// Save system. Local saves live in IndexedDB (localStorage fallback). Cloud saves (Phase 2) plug in
// behind the same SaveProvider interface: see docs/SAVES.md for the Cloudflare D1 + R2 design.

export interface SaveData {
  version: 1;
  savedAt: number;
  playtime: number;
  cash: number;
  health: number;
  pos: [number, number, number];
  yaw: number;
  timeOfDay: number;
  weather: string;
  outfit: string;
  outfits: string[];
  missionsDone: string[];
  missionStep?: { id: string; step: number } | null;
  car?: { type: string; color: number; fuel: number; engine: number; condition?: number; flats?: boolean[]; pos: [number, number, number]; heading: number } | null;
  /** Systems added after v1 keep their state here (garage, inventory, story flags, DLC entitlements...). */
  ext?: Record<string, any>;
  stats: Record<string, number>;
}

export interface SaveProvider {
  readonly id: string;
  list(): Promise<{ slot: string; savedAt: number }[]>;
  load(slot: string): Promise<SaveData | null>;
  save(slot: string, data: SaveData): Promise<void>;
  remove(slot: string): Promise<void>;
}

const DB = 'silent-oath', STORE = 'saves';

function idb(): Promise<IDBDatabase> {
  return new Promise((res, rej) => {
    if (!('indexedDB' in window)) return rej(new Error('no idb'));
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE);
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}

export class LocalSaveProvider implements SaveProvider {
  readonly id = 'local';
  private dbp: Promise<IDBDatabase> | null = null;
  private db() { return (this.dbp ||= idb()); }
  async list() {
    const out: { slot: string; savedAt: number }[] = [];
    for (const slot of ['auto', 'manual']) { const d = await this.load(slot); if (d) out.push({ slot, savedAt: d.savedAt }); }
    return out;
  }
  async load(slot: string): Promise<SaveData | null> {
    try {
      const db = await this.db();
      const v = await new Promise<any>((res, rej) => { const t = db.transaction(STORE, 'readonly').objectStore(STORE).get(slot); t.onsuccess = () => res(t.result); t.onerror = () => rej(t.error); });
      if (v) return validate(v);
    } catch { /* fall through */ }
    try { const s = localStorage.getItem(`so-save-${slot}`); return s ? validate(JSON.parse(s)) : null; } catch { return null; }
  }
  async save(slot: string, data: SaveData) {
    // write a temp key first, then the real one, so an interrupted write never corrupts the last good save
    const json = JSON.stringify(data);
    try {
      const db = await this.db();
      await new Promise<void>((res, rej) => { const tx = db.transaction(STORE, 'readwrite'); tx.objectStore(STORE).put(JSON.parse(json), slot); tx.oncomplete = () => res(); tx.onerror = () => rej(tx.error); });
    } catch { /* ignore, fallback below */ }
    try { localStorage.setItem(`so-save-${slot}-tmp`, json); localStorage.setItem(`so-save-${slot}`, json); localStorage.removeItem(`so-save-${slot}-tmp`); } catch { /* quota */ }
  }
  async remove(slot: string) {
    try { const db = await this.db(); db.transaction(STORE, 'readwrite').objectStore(STORE).delete(slot); } catch { /* */ }
    localStorage.removeItem(`so-save-${slot}`);
  }
}

/** Phase 2: signed-in players sync through a Cloudflare Worker (D1 metadata + R2 blobs). Not wired yet. */
export class CloudSaveProvider implements SaveProvider {
  readonly id = 'cloud';
  constructor(private baseUrl: string, private token: () => string | null) {}
  private async req(path: string, init?: RequestInit) {
    const t = this.token(); if (!t) throw new Error('not signed in');
    const r = await fetch(this.baseUrl + path, { ...init, headers: { 'content-type': 'application/json', authorization: `Bearer ${t}`, ...(init?.headers || {}) } });
    if (!r.ok) throw new Error(`cloud save ${r.status}`);
    return r;
  }
  async list() { return (await this.req('/saves')).json(); }
  async load(slot: string) { return validate(await (await this.req(`/saves/${slot}`)).json()); }
  async save(slot: string, data: SaveData) { await this.req(`/saves/${slot}`, { method: 'PUT', body: JSON.stringify(data), headers: { 'if-match': String(data.savedAt) } }); }
  async remove(slot: string) { await this.req(`/saves/${slot}`, { method: 'DELETE' }); }
}

function validate(v: any): SaveData | null {
  if (!v || v.version !== 1 || !Array.isArray(v.pos)) return null;
  return v as SaveData;
}
