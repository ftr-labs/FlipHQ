import AsyncStorage from '@react-native-async-storage/async-storage';
import { migrateItems, newItem } from './items';

const STORAGE_KEYS = {
  INVENTORY: 'loggedItems',
  LEADS: 'savedSpots',
  SEARCH_CACHE: 'searchCache',
  CHAT: 'flipbotChat',
  SETTINGS: 'settings',
};

const MAX_SPOTS = 100;

// Every write goes through here so a failure reaches the screen instead of vanishing.
const writeJson = async (key, value) => {
  await AsyncStorage.setItem(key, JSON.stringify(value));
};

// Unreadable data is copied to a backup key before anything can overwrite it.
const readJson = async (key, fallback) => {
  const raw = await AsyncStorage.getItem(key);
  if (!raw) return fallback;
  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch (e) {
    parsed = undefined;
  }
  if (parsed === undefined || (Array.isArray(fallback) && !Array.isArray(parsed))) {
    await AsyncStorage.setItem(`${key}_backup_${Date.now()}`, raw);
    await AsyncStorage.removeItem(key);
    console.error(`Unreadable storage for ${key}; backed it up before resetting.`);
    return fallback;
  }
  return parsed;
};

// Inventory changes run one at a time so two quick saves can't overwrite each other.
let inventoryQueue = Promise.resolve();
const serialized = (fn) => {
  const run = inventoryQueue.then(fn, fn);
  inventoryQueue = run.catch(() => {});
  return run;
};

// --- Inventory ---

// Each photo has its own key: Android can't read back a single value over 2 MB.
const PHOTO_PREFIX = 'photo:';

const readInventory = async () => {
  const items = migrateItems(await readJson(STORAGE_KEYS.INVENTORY, []));
  const keys = items.filter((i) => i.hasPhoto).map((i) => PHOTO_PREFIX + i.id);
  const photos = new Map(keys.length ? await AsyncStorage.multiGet(keys) : []);
  return items.map(({ hasPhoto, ...item }) => (hasPhoto ? { ...item, photo: photos.get(PHOTO_PREFIX + item.id) ?? null } : item));
};

// `changed` is the one item whose photo may need writing; inline photos from older saves move out too.
const writeInventory = async (items, changed) => {
  const stored = await readJson(STORAGE_KEYS.INVENTORY, []);
  const inline = new Set(stored.filter((i) => i?.photo).map((i) => String(i.id)));
  const photos = items.filter((i) => i.photo && (i.id === changed || inline.has(i.id))).map((i) => [PHOTO_PREFIX + i.id, i.photo]);
  if (photos.length) await AsyncStorage.multiSet(photos);
  await writeJson(STORAGE_KEYS.INVENTORY, items.map(({ photo, ...item }) => (photo ? { ...item, hasPhoto: true } : item)));
};

// Throws on storage failure; callers show the error. Waits for saves already under way.
export const getLoggedItems = async () => {
  await inventoryQueue;
  return readInventory();
};

export const getItem = async (itemId) => (await getLoggedItems()).find((i) => i.id === itemId) ?? null;

export const saveLoggedItem = (fields) => serialized(async () => {
  const items = await readInventory();
  const item = newItem(fields);
  await writeInventory([item, ...items], item.id);
  return item;
});

export const updateItem = (itemId, changes) => serialized(async () => {
  const items = await readInventory();
  let updated = null;
  const next = items.map((item) => {
    if (item.id !== itemId) return item;
    updated = { ...item, ...changes, updatedAt: new Date().toISOString() };
    return updated;
  });
  if (!updated) throw new Error('Item not found');
  await writeInventory(next, itemId);
  return updated;
});

export const deleteItem = (itemId) => serialized(async () => {
  const items = await readInventory();
  await writeInventory(items.filter((item) => item.id !== itemId));
  await AsyncStorage.removeItem(PHOTO_PREFIX + itemId);
});

// --- Saved spots ---

export const saveSavedSpot = async (spot) => {
  const spots = await getSavedSpots();
  if (spots.some((s) => s.id === spot.id)) return;
  await writeJson(STORAGE_KEYS.LEADS, [{ ...spot, savedAt: Date.now() }, ...spots].slice(0, MAX_SPOTS));
};

export const getSavedSpots = async () => {
  try {
    return await readJson(STORAGE_KEYS.LEADS, []);
  } catch (e) {
    if (__DEV__) console.error('Failed to fetch spots:', e);
    return [];
  }
};

export const removeSavedSpot = async (spotId) => {
  const spots = await getSavedSpots();
  await writeJson(STORAGE_KEYS.LEADS, spots.filter((s) => s.id !== spotId));
};

// --- Search cache (24 hours) ---

export const saveSearchCache = async (results) => {
  try {
    await writeJson(STORAGE_KEYS.SEARCH_CACHE, { timestamp: Date.now(), results });
  } catch (e) {
    if (__DEV__) console.error('Failed to cache search:', e);
  }
};

export const getSearchCache = async () => {
  try {
    const cache = await readJson(STORAGE_KEYS.SEARCH_CACHE, null);
    if (!cache) return null;
    const isExpired = Date.now() - cache.timestamp > 24 * 60 * 60 * 1000;
    return isExpired ? null : cache;
  } catch (e) {
    if (__DEV__) console.error('Failed to fetch search cache:', e);
    return null;
  }
};

// --- FlipBot chat ---

const MAX_CHAT = 60;

export const getChat = async () => {
  try {
    return await readJson(STORAGE_KEYS.CHAT, []);
  } catch {
    return [];
  }
};

export const saveChat = async (messages) => {
  try {
    await writeJson(STORAGE_KEYS.CHAT, messages.filter((m) => !m.isError).slice(-MAX_CHAT));
  } catch (e) {
    if (__DEV__) console.error('Failed to save chat:', e);
  }
};

// --- Settings ---

export const DEFAULT_SETTINGS = {
  platform: 'auto',
  minProfit: 10,
  aiConsent: false,
};

export const getSettings = async () => {
  try {
    return { ...DEFAULT_SETTINGS, ...(await readJson(STORAGE_KEYS.SETTINGS, {})) };
  } catch {
    return DEFAULT_SETTINGS;
  }
};

export const saveSettings = async (changes) => {
  const next = { ...(await getSettings()), ...changes };
  await writeJson(STORAGE_KEYS.SETTINGS, next);
  return next;
};

// --- Everything ---

export const clearAllData = async () => {
  try {
    const extra = (await AsyncStorage.getAllKeys()).filter((k) => k.includes('_backup_') || k.startsWith(PHOTO_PREFIX));
    await AsyncStorage.multiRemove([...Object.values(STORAGE_KEYS), ...extra]);
    return true;
  } catch (e) {
    if (__DEV__) console.error('Failed to clear all data:', e);
    return false;
  }
};
