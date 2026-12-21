// IndexedDBラッパー。全データは端末内のみに保存され、外部には一切送信されない。
// v1: 1日1件、日付(YYYY-MM-DD)をキーに「走行前の距離」「走行後の距離」だけを持つ最小構成。
// v2: アプリ設定(プライベート申請モードのON/OFFなど)を保存するsettingsストアを追加。
const DB_NAME = "mileageTrackerDB";
const DB_VERSION = 2;
const STORE_ENTRIES = "entries";
const STORE_SETTINGS = "settings";

let dbPromise = null;

function openDB() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_ENTRIES)) {
        db.createObjectStore(STORE_ENTRIES, { keyPath: "date" });
      }
      if (!db.objectStoreNames.contains(STORE_SETTINGS)) {
        db.createObjectStore(STORE_SETTINGS, { keyPath: "key" });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbPromise;
}

function tx(mode, storeName = STORE_ENTRIES) {
  return openDB().then((db) => db.transaction(storeName, mode).objectStore(storeName));
}

function wrapRequest(req) {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

const DB = {
  // entry: { date: "YYYY-MM-DD", before: number, after: number }
  async setEntry(entry) {
    const store = await tx("readwrite");
    return wrapRequest(store.put(entry));
  },
  async deleteEntry(date) {
    const store = await tx("readwrite");
    return wrapRequest(store.delete(date));
  },
  async getEntry(date) {
    const store = await tx("readonly");
    return wrapRequest(store.get(date));
  },
  async getAllEntries() {
    const store = await tx("readonly");
    const entries = await wrapRequest(store.getAll());
    return entries.sort((a, b) => a.date.localeCompare(b.date));
  },
  // 指定日の「走行前の距離」自動入力用に、自分の車の直近の走行後距離を返す。
  // レンタカーの記録（usage: "rental"）は自分の車を動かしていないため、
  // その間は各レンタカー記録が保持する homeCarryBefore（レンタカーに切り替える前に
  // 入っていた走行前距離）を使って自分の車の距離を引き継ぐ。
  async getHomeCarryBefore(date) {
    const all = await this.getAllEntries();
    let carry = null;
    for (const e of all) {
      if (e.date >= date) break;
      if (e.usage === "rental") {
        if (e.homeCarryBefore != null) carry = e.homeCarryBefore;
      } else {
        carry = e.after;
      }
    }
    return carry;
  },
  // アプリ設定の取得・保存（未保存時はdefaultValueを返す）
  async getSetting(key, defaultValue) {
    const store = await tx("readonly", STORE_SETTINGS);
    const row = await wrapRequest(store.get(key));
    return row ? row.value : defaultValue;
  },
  async setSetting(key, value) {
    const store = await tx("readwrite", STORE_SETTINGS);
    return wrapRequest(store.put({ key, value }));
  },
};

window.DB = DB;
