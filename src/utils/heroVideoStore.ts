const DB_NAME = 'naile_atelier_media';
const DB_VERSION = 1;
const STORE_NAME = 'hero_videos';
const HERO_KEY = 'home_hero_video';

export interface HeroVideoRecord {
  blob: Blob;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  updatedAt: string;
}

export interface HeroVideoMeta {
  fileName: string;
  sizeBytes: number;
  updatedAt: string;
}

function openMediaDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !('indexedDB' in window)) {
      reject(new Error('IndexedDB is unavailable in this browser.'));
      return;
    }

    const request = window.indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(request.error ?? new Error('Unable to open local media store.'));
  });
}

export async function saveHeroVideo(file: File): Promise<HeroVideoMeta> {
  const db = await openMediaDb();
  const record: HeroVideoRecord = {
    blob: file,
    fileName: file.name,
    mimeType: file.type || 'video/mp4',
    sizeBytes: file.size,
    updatedAt: new Date().toISOString(),
  };

  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const req = store.put(record, HERO_KEY);

    req.onerror = () => {
      db.close();
      reject(req.error ?? new Error('Unable to save video locally.'));
    };

    tx.oncomplete = () => {
      db.close();
      resolve({
        fileName: record.fileName,
        sizeBytes: record.sizeBytes,
        updatedAt: record.updatedAt,
      });
    };

    tx.onerror = () => {
      db.close();
      reject(tx.error ?? new Error('Transaction failed while saving video.'));
    };
  });
}

export async function loadHeroVideo(): Promise<{
  url: string;
  meta: HeroVideoMeta;
} | null> {
  try {
    const db = await openMediaDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(HERO_KEY);

      req.onsuccess = () => {
        db.close();
        const record = req.result as HeroVideoRecord | undefined;
        if (!record || !(record.blob instanceof Blob)) {
          resolve(null);
          return;
        }
        const url = URL.createObjectURL(record.blob);
        resolve({
          url,
          meta: {
            fileName: record.fileName,
            sizeBytes: record.sizeBytes,
            updatedAt: record.updatedAt,
          },
        });
      };

      req.onerror = () => {
        db.close();
        reject(req.error ?? new Error('Failed to load hero video.'));
      };
    });
  } catch {
    return null;
  }
}

export async function clearHeroVideo(): Promise<void> {
  try {
    const db = await openMediaDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.delete(HERO_KEY);

      req.onerror = () => {
        db.close();
        reject(req.error ?? new Error('Failed to remove hero video.'));
      };
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
    });
  } catch {
    // Ignore cleanup errors when browser storage is restricted
  }
}
