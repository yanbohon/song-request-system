const STORAGE_KEY = "karaoke-live-room-state";
const STORAGE_VERSION = 1;

export function loadState() {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return null;
    }

    const parsed = JSON.parse(raw);
    if (parsed.version !== STORAGE_VERSION || typeof parsed.data !== "object") {
      return null;
    }

    return parsed.data;
  } catch (error) {
    console.warn("[storage] Failed to load state from localStorage:", error);
    return null;
  }
}

export function saveState(state) {
  try {
    const payload = JSON.stringify({
      version: STORAGE_VERSION,
      data: state
    });
    window.localStorage.setItem(STORAGE_KEY, payload);
  } catch (error) {
    console.warn("[storage] Failed to persist state:", error);
  }
}

export function clearState() {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch (error) {
    console.warn("[storage] Failed to clear state:", error);
  }
}
