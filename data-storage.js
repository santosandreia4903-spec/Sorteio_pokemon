/**
 * Persistência unificada em JSON (localStorage + arquivo data.json)
 */
const SorteioData = (() => {
  const STORAGE_KEY = "sorteio-pokemon-data";
  const DATA_URL = "data.json";

  const LEGACY_KEYS = {
    names: "sorteio-pokemon-nomes",
    history: "sorteio-pokemon-historico",
    turmas: "sorteio-pokemon-turmas",
    settings: "sorteio-pokemon-settings",
  };

  const DEFAULT_DATA = {
    names: [],
    history: [],
    turmas: [],
    settings: { sound: true, vibrate: true },
  };

  let data = structuredClone(DEFAULT_DATA);
  let ready = false;

  function sanitizeNames(arr) {
    if (!Array.isArray(arr)) return [];
    return arr.filter((n) => typeof n === "string" && n.trim());
  }

  function sanitizeHistory(arr) {
    if (!Array.isArray(arr)) return [];
    return arr.filter(
      (h) => h && typeof h.name === "string" && typeof h.drawnAt === "string"
    );
  }

  function sanitizeTurmas(arr) {
    if (!Array.isArray(arr)) return [];
    return arr.filter(
      (t) => t && typeof t.id === "string" && typeof t.name === "string" && Array.isArray(t.members)
    );
  }

  function sanitizeSettings(obj) {
    const s = { ...DEFAULT_DATA.settings, ...(obj && typeof obj === "object" ? obj : {}) };
    return { sound: Boolean(s.sound), vibrate: Boolean(s.vibrate) };
  }

  function normalize(raw) {
    return {
      names: sanitizeNames(raw?.names),
      history: sanitizeHistory(raw?.history),
      turmas: sanitizeTurmas(raw?.turmas),
      settings: sanitizeSettings(raw?.settings),
    };
  }

  function loadFromLegacy() {
    try {
      const names = localStorage.getItem(LEGACY_KEYS.names);
      const history = localStorage.getItem(LEGACY_KEYS.history);
      const turmas = localStorage.getItem(LEGACY_KEYS.turmas);
      const settings = localStorage.getItem(LEGACY_KEYS.settings);
      if (!names && !history && !turmas && !settings) return null;
      return normalize({
        names: names ? JSON.parse(names) : [],
        history: history ? JSON.parse(history) : [],
        turmas: turmas ? JSON.parse(turmas) : [],
        settings: settings ? JSON.parse(settings) : DEFAULT_DATA.settings,
      });
    } catch {
      return null;
    }
  }

  function loadFromStorage() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      return normalize(JSON.parse(raw));
    } catch {
      return null;
    }
  }

  async function loadFromFile() {
    try {
      const res = await fetch(DATA_URL, { cache: "no-store" });
      if (!res.ok) return null;
      return normalize(await res.json());
    } catch {
      return null;
    }
  }

  async function init() {
    data =
      loadFromStorage() ||
      loadFromLegacy() ||
      (await loadFromFile()) ||
      structuredClone(DEFAULT_DATA);
    save();
    ready = true;
    return data;
  }

  function save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data, null, 2));
    } catch (err) {
      console.warn("Falha ao salvar dados:", err);
      alert("Armazenamento cheio! Exporte seus dados em JSON e limpe o histórico.");
    }
  }

  function exportToFile() {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    const date = new Date().toISOString().slice(0, 10);
    a.href = url;
    a.download = `sorteio-pokemon-${date}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function importFromFile(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        try {
          data = normalize(JSON.parse(reader.result));
          save();
          resolve(data);
        } catch {
          reject(new Error("Arquivo JSON inválido."));
        }
      };
      reader.onerror = () => reject(new Error("Não foi possível ler o arquivo."));
      reader.readAsText(file);
    });
  }

  function isReady() {
    return ready;
  }

  function getData() {
    return data;
  }

  function setNames(names) {
    data.names = sanitizeNames(names);
    save();
  }

  function setHistory(history) {
    data.history = sanitizeHistory(history);
    save();
  }

  function setTurmas(turmas) {
    data.turmas = sanitizeTurmas(turmas);
    save();
  }

  function setSettings(settings) {
    data.settings = sanitizeSettings(settings);
    save();
  }

  function getSettings() {
    return data.settings;
  }

  return {
    init,
    save,
    isReady,
    getData,
    setNames,
    setHistory,
    setTurmas,
    setSettings,
    getSettings,
    exportToFile,
    importFromFile,
  };
})();
