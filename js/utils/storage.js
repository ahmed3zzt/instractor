/* ============================================================
   Persistence layer — IndexedDB with localStorage fallback.

   Primary store: IndexedDB database "codix-ds" → object store
   "state" → single record keyed "main" holding the same shape
   as before:

     { version, completedTaskIds: string[], topicNotes: {id: string} }

   On first run we migrate any legacy localStorage payload from
   the previous key ("codix-ds-checklist") into IndexedDB, then
   remove the legacy key. If IndexedDB is unavailable (rare
   hardened/private modes), we transparently fall back to
   localStorage so progress is never silently lost.

   The public API is async. Callers must await load/save.
   ============================================================ */

const DB_NAME = "codix-ds";
const DB_VERSION = 1;
const STORE = "state";
const RECORD_KEY = "main";

const LEGACY_KEY = "codix-ds-checklist"; // localStorage key used previously
const FALLBACK_KEY = "codix-ds-checklist"; // reuse same key for fallback
const SCHEMA_VERSION = 1;

/* ---------- Defaults & sanitizing ---------- */

const DEFAULT_STATE = () => ({
  version: SCHEMA_VERSION,
  completedTaskIds: [],
  topicNotes: {},
});

function sanitize(raw) {
  const out = DEFAULT_STATE();
  if (!raw || typeof raw !== "object") return out;

  if (Array.isArray(raw.completedTaskIds)) {
    out.completedTaskIds = [...new Set(
      raw.completedTaskIds.filter((id) => typeof id === "string" && id.length > 0)
    )];
  }

  if (raw.topicNotes && typeof raw.topicNotes === "object" && !Array.isArray(raw.topicNotes)) {
    for (const [k, v] of Object.entries(raw.topicNotes)) {
      if (typeof k === "string" && typeof v === "string" && v.trim()) {
        out.topicNotes[k] = v;
      }
    }
  }

  out.version = SCHEMA_VERSION;
  return out;
}

/* ---------- IndexedDB helpers ---------- */

let dbPromise = null;
let backend = "indexeddb"; // "indexeddb" | "localstorage"

function openDB() {
  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve, reject) => {
    if (!("indexedDB" in window)) {
      reject(new Error("IndexedDB unavailable"));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);

    req.onupgradeneeded = (event) => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) {
        db.createObjectStore(STORE); // keyed by RECORD_KEY
      }
    };

    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error("IndexedDB open failed"));
    req.onblocked = () => reject(new Error("IndexedDB blocked"));
  });

  return dbPromise;
}

function idbGet(key) {
  return openDB().then((db) => new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, "readonly");
    const req = tx.objectStore(STORE).get(key);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  }));
}

function idbPut(key, value) {
  return openDB().then((db) => new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).put(value, key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  }));
}

function idbDelete(key) {
  return openDB().then((db) => new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, "readwrite");
    tx.objectStore(STORE).delete(key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  }));
}

/* ---------- localStorage fallback ---------- */

function lsRead() {
  try {
    const raw = localStorage.getItem(FALLBACK_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch (err) {
    console.warn("[storage] localStorage read failed.", err);
    return null;
  }
}

function lsWrite(state) {
  try {
    localStorage.setItem(FALLBACK_KEY, JSON.stringify(sanitize(state)));
    return true;
  } catch (err) {
    console.warn("[storage] localStorage write failed.", err);
    return false;
  }
}

function lsClear() {
  try { localStorage.removeItem(FALLBACK_KEY); } catch { /* ignore */ }
}

/* ---------- Legacy migration ---------- */

async function migrateLegacyIfPresent() {
  // If IndexedDB already has a record, nothing to migrate.
  const existing = await idbGet(RECORD_KEY);
  if (existing) {
    // Legacy key can be safely removed once IDB has the data.
    lsClear();
    return;
  }

  // Otherwise, look for legacy data and copy it across.
  try {
    const raw = localStorage.getItem(LEGACY_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw);
    const clean = sanitize(parsed);
    await idbPut(RECORD_KEY, clean);
    lsClear();
    console.info("[storage] Migrated legacy localStorage state into IndexedDB.");
  } catch (err) {
    console.warn("[storage] Legacy migration skipped (unreadable).", err);
  }
}

/* ---------- Public API ---------- */

export function getBackend() {
  return backend;
}

export async function loadState() {
  // Try IndexedDB first.
  try {
    await openDB();
    await migrateLegacyIfPresent();
    const record = await idbGet(RECORD_KEY);
    return sanitize(record);
  } catch (err) {
    console.warn("[storage] IndexedDB unavailable — falling back to localStorage.", err);
    backend = "localstorage";
    return sanitize(lsRead());
  }
}

export async function saveState(state) {
  const clean = sanitize(state);
  if (backend === "localstorage") {
    const ok = lsWrite(clean);
    if (!ok) throw new Error("localStorage write failed");
    return;
  }
  try {
    await idbPut(RECORD_KEY, clean);
  } catch (err) {
    console.warn("[storage] IndexedDB write failed — switching to localStorage.", err);
    backend = "localstorage";
    const ok = lsWrite(clean);
    if (!ok) throw new Error("Persistence failed on both backends");
  }
}

export async function clearState() {
  if (backend === "localstorage") {
    lsClear();
    return;
  }
  try {
    await idbDelete(RECORD_KEY);
  } catch (err) {
    console.warn("[storage] IndexedDB delete failed — clearing localStorage too.", err);
  }
  // Always also clear any legacy/fallback leftovers.
  lsClear();
}