export type TabSyncMessageType = 'updated' | 'track_cleared' | 'reset_all';

export interface TabSyncEvent {
  type: TabSyncMessageType;
  resetEpoch: string;
  revision: number;
  senderId: string;
  ts: number;
}

const CHANNEL_NAME = 'nebudu-local-sync-v1';
const STORAGE_PING_KEY = 'nebudu:sync-ping';

export function createSenderId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

/**
 * Уведомляет другие открытые вкладки того же origin об изменении или полном удалении данных.
 * Использует BroadcastChannel и безопасный резервный сигнал через localStorage (без личных данных).
 */
export function subscribeTabSync(
  senderId: string,
  onEvent: (event: TabSyncEvent) => void,
): {
  publish: (type: TabSyncMessageType, resetEpoch: string, revision: number) => void;
  close: () => void;
} {
  let channel: BroadcastChannel | null = null;
  let lastFullResetEpoch: string | undefined;
  const receive = (event: TabSyncEvent) => {
    if (event.type === 'reset_all') {
      if (lastFullResetEpoch === event.resetEpoch) return;
      lastFullResetEpoch = event.resetEpoch;
    }
    onEvent(event);
  };

  const isValidEvent = (data: unknown): data is TabSyncEvent => {
    if (!data || typeof data !== 'object') return false;
    const ev = data as Record<string, unknown>;
    return (
      (ev.type === 'updated' || ev.type === 'track_cleared' || ev.type === 'reset_all') &&
      typeof ev.resetEpoch === 'string' &&
      typeof ev.revision === 'number' &&
      typeof ev.senderId === 'string' &&
      ev.senderId !== senderId
    );
  };

  if (typeof BroadcastChannel !== 'undefined') {
    try {
      channel = new BroadcastChannel(CHANNEL_NAME);
      channel.onmessage = (msg) => {
        if (isValidEvent(msg.data)) {
          receive(msg.data);
        }
      };
    } catch {
      channel = null;
    }
  }

  const onStorage = (e: StorageEvent) => {
    if (e.key !== STORAGE_PING_KEY || !e.newValue) return;
    try {
      const parsed: unknown = JSON.parse(e.newValue);
      if (isValidEvent(parsed)) {
        receive(parsed);
      }
    } catch {
      // Игнорируем некорректный JSON в служебном сигнале.
    }
  };

  if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
    window.addEventListener('storage', onStorage);
  }

  const publish = (type: TabSyncMessageType, resetEpoch: string, revision: number) => {
    const payload: TabSyncEvent = {
      type,
      resetEpoch,
      revision,
      senderId,
      ts: Date.now(),
    };
    if (channel) {
      try {
        channel.postMessage(payload);
      } catch {
        // Игнорируем ошибку канала.
      }
    }
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(STORAGE_PING_KEY, JSON.stringify(payload));
      }
    } catch {
      // Резервный канал может быть недоступен в строгом приватном режиме.
    }
  };

  const close = () => {
    if (channel) {
      try {
        channel.close();
      } catch {
        // ignore
      }
      channel = null;
    }
    if (typeof window !== 'undefined' && typeof window.removeEventListener === 'function') {
      window.removeEventListener('storage', onStorage);
    }
  };

  return { publish, close };
}
