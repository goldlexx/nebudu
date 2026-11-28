import {
  createEmptySnapshot,
  syncAllTrackAchievements,
  validateSnapshot,
  type PersonalSnapshotV1,
} from '../model/personal.ts';

export const DB_NAME = 'nebudu-local-db';
export const DB_VERSION = 1;
export const STORE_NAME = 'snapshots';
export const SNAPSHOT_KEY = 'main';

export type StorageLoadResult =
  | { status: 'ready'; snapshot: PersonalSnapshotV1; isEmpty: boolean }
  | { status: 'unavailable'; reason: string }
  | { status: 'corrupt'; reason: string };

export type StorageSaveResult =
  | { status: 'saved'; snapshot: PersonalSnapshotV1 }
  | { status: 'error'; reason: string };

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !('indexedDB' in window) || !window.indexedDB) {
      reject(new Error('IndexedDB недоступна в этом браузере или режиме просмотра.'));
      return;
    }

    let request: IDBOpenDBRequest;
    try {
      request = window.indexedDB.open(DB_NAME, DB_VERSION);
    } catch (err) {
      reject(err instanceof Error ? err : new Error('Не удалось открыть IndexedDB.'));
      return;
    }

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(request.error ?? new Error('Не удалось открыть локальное хранилище.'));
    request.onblocked = () =>
      reject(new Error('База данных занята другой вкладкой. Попробуйте обновить страницу.'));
  });
}

export async function loadPersonalSnapshot(nowMs: number = Date.now()): Promise<StorageLoadResult> {
  let db: IDBDatabase;
  try {
    db = await openDatabase();
  } catch (err) {
    return {
      status: 'unavailable',
      reason:
        err instanceof Error
          ? err.message
          : 'Локальное хранилище IndexedDB недоступно.',
    };
  }

  try {
    const raw = await new Promise<unknown>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(SNAPSHOT_KEY);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error ?? new Error('Ошибка чтения локальных данных.'));
    });

    if (raw === undefined) {
      return {
        status: 'ready',
        snapshot: createEmptySnapshot(),
        isEmpty: true,
      };
    }

    const validated = validateSnapshot(raw);
    if (!validated.ok) {
      return {
        status: 'corrupt',
        reason:
          validated.reason === 'unknown_version'
            ? 'Обнаружена неподдерживаемая версия сохранённых данных. Перезапись приостановлена, чтобы не потерять записи.'
            : 'Сохранённые данные повреждены. Перезапись приостановлена, чтобы не потерять записи.',
      };
    }

    const synced = syncAllTrackAchievements(validated.snapshot, nowMs);
    if (synced !== validated.snapshot) {
      // Синхронизируем актуальный снимок внутри транзакции записи, чтобы не затереть изменения из другой вкладки.
      const writeRes = await mutatePersonalSnapshot(
        (current) => syncAllTrackAchievements(current, nowMs),
        nowMs,
      );
      if (writeRes.status === 'saved') {
        return { status: 'ready', snapshot: writeRes.snapshot, isEmpty: false };
      }
      return { status: 'ready', snapshot: synced, isEmpty: false };
    }

    return { status: 'ready', snapshot: synced, isEmpty: false };
  } catch (err) {
    return {
      status: 'unavailable',
      reason:
        err instanceof Error
          ? err.message
          : 'Не удалось прочитать данные из локального хранилища.',
    };
  } finally {
    db.close();
  }
}

export async function mutatePersonalSnapshot(
  updater: (current: PersonalSnapshotV1) => PersonalSnapshotV1,
  nowMs: number = Date.now(),
): Promise<StorageSaveResult> {
  let db: IDBDatabase;
  try {
    db = await openDatabase();
  } catch (err) {
    return {
      status: 'error',
      reason:
        err instanceof Error
          ? err.message
          : 'Локальное хранилище IndexedDB недоступно — данные не сохранены.',
    };
  }

  try {
    const saved = await new Promise<PersonalSnapshotV1>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const getReq = store.get(SNAPSHOT_KEY);

      let nextToCommit: PersonalSnapshotV1 | null = null;

      getReq.onerror = () => reject(getReq.error ?? new Error('Ошибка чтения перед записью.'));
      getReq.onsuccess = () => {
        const raw = getReq.result;
        let current: PersonalSnapshotV1;

        if (raw === undefined) {
          current = createEmptySnapshot();
        } else {
          const validated = validateSnapshot(raw);
          if (!validated.ok) {
            tx.abort();
            reject(
              new Error(
                'Сохранённые данные повреждены или имеют другую версию. Запись приостановлена.',
              ),
            );
            return;
          }
          current = validated.snapshot;
        }

        const updated = syncAllTrackAchievements(updater(current), nowMs);
        const revalidated = validateSnapshot(updated);
        if (!revalidated.ok) {
          tx.abort();
          reject(new Error('Некорректные данные для сохранения.'));
          return;
        }

        nextToCommit = revalidated.snapshot;
        const putReq = store.put(nextToCommit, SNAPSHOT_KEY);
        putReq.onerror = () => reject(putReq.error ?? new Error('Ошибка записи в IndexedDB.'));
      };

      tx.oncomplete = () => {
        if (nextToCommit) resolve(nextToCommit);
      };
      tx.onabort = () => reject(tx.error ?? new Error('Транзакция записи отменена.'));
      tx.onerror = () => reject(tx.error ?? new Error('Ошибка транзакции IndexedDB.'));
    });

    return { status: 'saved', snapshot: saved };
  } catch (err) {
    return {
      status: 'error',
      reason:
        err instanceof Error
          ? err.message
          : 'Не удалось сохранить данные в локальное хранилище.',
    };
  } finally {
    db.close();
  }
}
