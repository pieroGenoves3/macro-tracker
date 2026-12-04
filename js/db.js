/*
 * Armazenamento local (IndexedDB). Tudo fica só no aparelho.
 *
 * Stores:
 *  - foods    { id, nome, marca, porcao, unidade, kcal, prot, carb, gord, usos, criadoEm, atualizadoEm }
 *             macros valem para "porcao" na "unidade" (ex.: 100 g, 1 un).
 *  - entries  { id, data:"AAAA-MM-DD", refeicao, foodId, food:{...cópia}, qtd, criadoEm }
 *             guarda uma cópia do alimento para o histórico não mudar se o alimento for editado.
 *  - weights  { data:"AAAA-MM-DD", kg }
 *  - settings { key, value }
 */
(function () {
  "use strict";

  const DB_NAME = "macro-tracker";
  const DB_VERSION = 1;
  let dbPromise = null;

  function open() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains("foods")) {
          db.createObjectStore("foods", { keyPath: "id" });
        }
        if (!db.objectStoreNames.contains("entries")) {
          const s = db.createObjectStore("entries", { keyPath: "id" });
          s.createIndex("data", "data");
        }
        if (!db.objectStoreNames.contains("weights")) {
          db.createObjectStore("weights", { keyPath: "data" });
        }
        if (!db.objectStoreNames.contains("settings")) {
          db.createObjectStore("settings", { keyPath: "key" });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    // Pede ao navegador para não apagar os dados sozinho
    if (navigator.storage && navigator.storage.persist) {
      navigator.storage.persist().catch(() => {});
    }
    return dbPromise;
  }

  function reqToPromise(req) {
    return new Promise((resolve, reject) => {
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  async function tx(store, mode, fn) {
    const db = await open();
    return new Promise((resolve, reject) => {
      const t = db.transaction(store, mode);
      let result;
      Promise.resolve(fn(t.objectStore(store), t)).then((r) => { result = r; });
      t.oncomplete = () => resolve(result);
      t.onerror = () => reject(t.error);
      t.onabort = () => reject(t.error);
    });
  }

  const getAll = (store) => tx(store, "readonly", (s) => reqToPromise(s.getAll()));
  const get = (store, key) => tx(store, "readonly", (s) => reqToPromise(s.get(key)));
  const put = (store, value) => tx(store, "readwrite", (s) => { s.put(value); return value; });
  const del = (store, key) => tx(store, "readwrite", (s) => { s.delete(key); });

  function uid() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  }

  const DEFAULT_GOALS = { kcal: 2000, prot: 150, carb: 200, gord: 65 };

  window.DB = {
    uid,

    /* Alimentos */
    listFoods: () => getAll("foods"),
    getFood: (id) => get("foods", id),
    async saveFood(food) {
      const now = Date.now();
      const f = Object.assign({ usos: 0, criadoEm: now }, food, { atualizadoEm: now });
      if (!f.id) f.id = uid();
      return put("foods", f);
    },
    deleteFood: (id) => del("foods", id),

    /* Registros do diário */
    entriesByDate: (data) =>
      tx("entries", "readonly", (s) => reqToPromise(s.index("data").getAll(data))),
    allEntries: () => getAll("entries"),
    async addEntry(entry) {
      const e = Object.assign({ id: uid(), criadoEm: Date.now() }, entry);
      await put("entries", e);
      // conta o uso para ordenar "mais usados"
      const food = await get("foods", e.foodId);
      if (food) { food.usos = (food.usos || 0) + 1; await put("foods", food); }
      return e;
    },
    updateEntry: (entry) => put("entries", entry),
    deleteEntry: (id) => del("entries", id),

    /* Peso */
    listWeights: async () => (await getAll("weights")).sort((a, b) => a.data.localeCompare(b.data)),
    saveWeight: (data, kg) => put("weights", { data, kg }),
    deleteWeight: (data) => del("weights", data),

    /* Ajustes */
    async getGoals() {
      const row = await get("settings", "metas");
      return Object.assign({}, DEFAULT_GOALS, row ? row.value : {});
    },
    saveGoals: (value) => put("settings", { key: "metas", value }),

    /* Backup */
    async exportAll() {
      return {
        app: "macro-tracker",
        versao: 1,
        exportadoEm: new Date().toISOString(),
        foods: await getAll("foods"),
        entries: await getAll("entries"),
        weights: await getAll("weights"),
        settings: await getAll("settings"),
      };
    },
    async importAll(data) {
      if (!data || data.app !== "macro-tracker") throw new Error("Arquivo não é um backup deste app.");
      const db = await open();
      const stores = ["foods", "entries", "weights", "settings"];
      return new Promise((resolve, reject) => {
        const t = db.transaction(stores, "readwrite");
        stores.forEach((name) => {
          const s = t.objectStore(name);
          s.clear();
          (data[name] || []).forEach((row) => s.put(row));
        });
        t.oncomplete = () => resolve();
        t.onerror = () => reject(t.error);
      });
    },
  };
})();
