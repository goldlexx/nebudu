import {
  clearTrackData,
  createEmptySnapshot,
  migrateAndValidateSnapshot,
  syncAllTrackAchievements,
  validateSnapshot,
  type PersonalSnapshotV1,
} from '../model/personal.ts';
import type { TrackId } from '../content/siteContent.ts';

export const DB_NAME = 'nebudu-local-db';
export const DB_VERSION = 1;
export const STORE_NAME = 'snapshots';
export const SNAPSHOT_KEY = 'main';
export const META_KEY = 'meta';

export interface StorageMeta {
  resetEpoch: string;
  revision: number;
}

export const INITIAL_RESET_EPOCH = 'epoch-0';

export type StorageLoadResult =
  | { status: 'ready'; snapshot: PersonalSnapshotV1; meta: StorageMeta; isEmpty: boolean }
  | { status: 'unavailable'; reason: string }
  | { status: 'corrupt'; reason: string; rawData: unknown };

export type StorageSaveResult =
  | { status: 'saved'; snapshot: PersonalSnapshotV1; meta: StorageMeta }
  | { status: 'conflict'; latestSnapshot: PersonalSnapshotV1; latestMeta: StorageMeta }
  | { status: 'reset_conflict'; latestSnapshot: PersonalSnapshotV1; latestMeta: StorageMeta }
  | { status: 'error'; reason: string };

export type StorageDeleteAllResult =
  | { status: 'deleted'; snapshot: PersonalSnapshotV1; meta: StorageMeta }
  | { status: 'error'; reason: string };

export interface MutationOptions {
  expectedResetEpoch?: string;
  expectedRevision?: number;
  rotateResetEpoch?: boolean;
  isConsistentWithCurrent?: (current: PersonalSnapshotV1) => boolean;
}

function generateResetEpoch(): string {
  return `epoch-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function normalizeMeta(raw: unknown): StorageMeta {
  if (
    raw &&
    typeof raw === 'object' &&
    !Array.isArray(raw) &&
    typeof (raw as Record<string, unknown>).resetEpoch === 'string' &&
    typeof (raw as Record<string, unknown>).revision === 'number' &&
    Number.isInteger((raw as Record<string, unknown>).revision) &&
    ((raw as Record<string, unknown>).revision as number) >= 0
  ) {
    return {
      resetEpoch: (raw as Record<string, unknown>).resetEpoch as string,
      revision: (raw as Record<string, unknown>).revision as number,
    };
  }
  return { resetEpoch: INITIAL_RESET_EPOCH, revision: 0 };
}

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

export async function loadPersonalSnapshot(
  nowMs: number = Date.now(),
  options?: { readOnly: boolean },
): Promise<StorageLoadResult> {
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
    const { raw, rawMeta } = await new Promise<{ raw: unknown; rawMeta: unknown }>(
      (resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const store = tx.objectStore(STORE_NAME);
        let snapRes: unknown;
        let metaRes: unknown;
        const reqSnap = store.get(SNAPSHOT_KEY);
        const reqMeta = store.get(META_KEY);

        reqSnap.onsuccess = () => {
          snapRes = reqSnap.result;
        };
        reqMeta.onsuccess = () => {
          metaRes = reqMeta.result;
        };
        reqSnap.onerror = () =>
          reject(reqSnap.error ?? new Error('Ошибка чтения локальных данных.'));
        reqMeta.onerror = () =>
          reject(reqMeta.error ?? new Error('Ошибка чтения метаданных хранилища.'));
        tx.oncomplete = () => resolve({ raw: snapRes, rawMeta: metaRes });
        tx.onerror = () => reject(tx.error ?? new Error('Ошибка чтения из IndexedDB.'));
      },
    );

    const meta = normalizeMeta(rawMeta);

    if (raw === undefined) {
      return {
        status: 'ready',
        snapshot: createEmptySnapshot(),
        meta,
        isEmpty: true,
      };
    }

    const migrated = migrateAndValidateSnapshot(raw);
    if (!migrated.ok) {
      return {
        status: 'corrupt',
        rawData: raw,
        reason:
          migrated.reason === 'unknown_version'
            ? 'Обнаружена неподдерживаемая версия сохранённых данных. Перезапись приостановлена, чтобы не потерять записи.'
            : 'Сохранённые данные повреждены. Перезапись приостановлена, чтобы не потерять записи.',
      };
    }

    if (options?.readOnly) {
      return { status: 'ready', snapshot: migrated.snapshot, meta, isEmpty: false };
    }

    const synced = syncAllTrackAchievements(migrated.snapshot, nowMs);
    if (migrated.migrated || synced !== migrated.snapshot) {
      // Атомарная миграция/синхронизация внутри readwrite-транзакции по актуальному состоянию.
      const writeRes = await mutatePersonalSnapshot(
        (current) => syncAllTrackAchievements(current, nowMs),
        nowMs,
        { expectedResetEpoch: meta.resetEpoch },
      );
      if (writeRes.status === 'saved') {
        return {
          status: 'ready',
          snapshot: writeRes.snapshot,
          meta: writeRes.meta,
          isEmpty: false,
        };
      }
      if (writeRes.status === 'reset_conflict') {
        return {
          status: 'ready',
          snapshot: writeRes.latestSnapshot,
          meta: writeRes.latestMeta,
          isEmpty: true,
        };
      }
      return { status: 'ready', snapshot: synced, meta, isEmpty: false };
    }

    return { status: 'ready', snapshot: synced, meta, isEmpty: false };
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
  options?: MutationOptions,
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
    return await new Promise<StorageSaveResult>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const getSnapReq = store.get(SNAPSHOT_KEY);
      const getMetaReq = store.get(META_KEY);

      let rawSnap: unknown;
      let rawMeta: unknown;
      let gotSnap = false;
      let gotMeta = false;
      let outcome: StorageSaveResult | null = null;

      const tryCommit = () => {
        if (!gotSnap || !gotMeta) return;
        try {
          const currentMeta = normalizeMeta(rawMeta);

          let current: PersonalSnapshotV1;
          if (rawSnap === undefined) {
            current = createEmptySnapshot();
          } else {
            const migrated = migrateAndValidateSnapshot(rawSnap);
            if (!migrated.ok) {
              outcome = {
                status: 'error',
                reason:
                  'Сохранённые данные повреждены или имеют другую версию. Запись приостановлена.',
              };
              tx.abort();
              return;
            }
            current = migrated.snapshot;
          }

          // Отклоняем изменения из устаревшего снимка после удаления в другой вкладке.
          if (
            options?.expectedResetEpoch !== undefined &&
            rawMeta !== undefined &&
            currentMeta.resetEpoch !== options.expectedResetEpoch
          ) {
            outcome = {
              status: 'reset_conflict',
              latestSnapshot: current,
              latestMeta: currentMeta,
            };
            tx.abort();
            return;
          }

          if (
            (options?.expectedRevision !== undefined && currentMeta.revision !== options.expectedRevision) ||
            (options?.isConsistentWithCurrent && !options.isConsistentWithCurrent(current))
          ) {
            outcome = {
              status: 'conflict',
              latestSnapshot: current,
              latestMeta: currentMeta,
            };
            tx.abort();
            return;
          }

          const updated = syncAllTrackAchievements(updater(current), nowMs);
          const revalidated = validateSnapshot(updated);
          if (!revalidated.ok) {
            outcome = {
              status: 'error',
              reason: 'Некорректные данные для сохранения.',
            };
            tx.abort();
            return;
          }

          const nextMeta: StorageMeta = {
            resetEpoch: options?.rotateResetEpoch ? generateResetEpoch() : currentMeta.resetEpoch,
            revision: currentMeta.revision + 1,
          };
          outcome = {
            status: 'saved',
            snapshot: revalidated.snapshot,
            meta: nextMeta,
          };

          const putSnap = store.put(revalidated.snapshot, SNAPSHOT_KEY);
          const putMeta = store.put(nextMeta, META_KEY);
          putSnap.onerror = () => reject(putSnap.error ?? new Error('Ошибка записи в IndexedDB.'));
          putMeta.onerror = () => reject(putMeta.error ?? new Error('Ошибка записи метаданных.'));
        } catch (err) {
          outcome = {
            status: 'error',
            reason:
              err instanceof Error ? err.message : 'Ошибка валидации данных перед сохранением.',
          };
          tx.abort();
        }
      };

      getSnapReq.onerror = () =>
        reject(getSnapReq.error ?? new Error('Ошибка чтения перед записью.'));
      getMetaReq.onerror = () =>
        reject(getMetaReq.error ?? new Error('Ошибка чтения метаданных перед записью.'));

      getSnapReq.onsuccess = () => {
        rawSnap = getSnapReq.result;
        gotSnap = true;
        tryCommit();
      };
      getMetaReq.onsuccess = () => {
        rawMeta = getMetaReq.result;
        gotMeta = true;
        tryCommit();
      };

      tx.oncomplete = () => {
        if (outcome) resolve(outcome);
      };
      tx.onabort = () => {
        if (outcome) {
          resolve(outcome);
          return;
        }
        reject(tx.error ?? new Error('Транзакция записи отменена.'));
      };
      tx.onerror = () => reject(tx.error ?? new Error('Ошибка транзакции IndexedDB.'));
    });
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

export async function deleteTrackPersonalData(
  track: TrackId,
  expectedResetEpoch: string,
  nowMs: number = Date.now(),
): Promise<StorageSaveResult> {
  return mutatePersonalSnapshot((current) => clearTrackData(current, track), nowMs, {
    expectedResetEpoch,
    rotateResetEpoch: true,
  });
}

export async function deleteAllPersonalData(): Promise<StorageDeleteAllResult> {
  let db: IDBDatabase;
  try {
    db = await openDatabase();
  } catch (err) {
    return {
      status: 'error',
      reason:
        err instanceof Error
          ? err.message
          : 'Локальное хранилище IndexedDB недоступно — удаление не выполнено.',
    };
  }

  try {
    const nextMeta: StorageMeta = {
      resetEpoch: generateResetEpoch(),
      revision: 0,
    };

    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const delReq = store.delete(SNAPSHOT_KEY);
      const putMeta = store.put(nextMeta, META_KEY);
      delReq.onerror = () => reject(delReq.error ?? new Error('Ошибка удаления данных.'));
      putMeta.onerror = () => reject(putMeta.error ?? new Error('Ошибка обновления эпохи сброса.'));
      tx.oncomplete = () => resolve();
      tx.onabort = () => reject(tx.error ?? new Error('Транзакция удаления отменена.'));
      tx.onerror = () => reject(tx.error ?? new Error('Ошибка транзакции удаления.'));
    });

    return {
      status: 'deleted',
      snapshot: createEmptySnapshot(),
      meta: nextMeta,
    };
  } catch (err) {
    return {
      status: 'error',
      reason:
        err instanceof Error ? err.message : 'Не удалось удалить локальные данные.',
    };
  } finally {
    db.close();
  }
}
