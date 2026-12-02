import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { TELEGRAM_DRINK_BOT, type ThemeChoice, type TrackId } from './content/siteContent';
import {
  DEFAULT_DEMO_INPUT,
  calculateDemoProgress,
  normalizeDemoInput,
  type DemoInput,
} from './model/demo';
import {
  addPersonalReason,
  applyStartCorrection,
  areJournalEntriesEqual,
  areReasonsEqual,
  createEmptySnapshot,
  deleteJournalEntry,
  deletePersonalReason,
  restartTrackCounter,
  syncAllTrackAchievements,
  toLocalDateKey,
  updatePersonalReason,
  upsertJournalEntry,
  type JournalEntryV1,
  type JournalMood,
  type PersonalSnapshotV1,
  type ThemePreference,
} from './model/personal';
import {
  INITIAL_RESET_EPOCH,
  deleteAllPersonalData,
  deleteTrackPersonalData,
  loadPersonalSnapshot,
  mutatePersonalSnapshot,
  type StorageMeta,
} from './storage/personalDb';
import { createSenderId, subscribeTabSync } from './storage/tabSync';
import { AndroidSection } from './sections/AndroidSection';
import { AlcoholSafety } from './components/AlcoholSafety';
import { ExternalLink } from './components/ExternalLink';
import { DirectionsSection } from './sections/DirectionsSection';
import { FaqSection } from './sections/FaqSection';
import { Footer } from './sections/Footer';
import { AnalyticsConsent } from './components/AnalyticsConsent';
import { Header } from './sections/Header';
import { SkipLink } from './components/SkipLink';
import { applyTheme, getSystemTheme } from './theme';
import { HeroSection } from './sections/HeroSection';
import { ManifestSection } from './sections/ManifestSection';
import { MobileDock } from './sections/MobileDock';
import { RecoverySection } from './sections/RecoverySection';
import { SosDialog } from './sections/SosDialog';
import type { ReasonActionResult, ReasonTarget } from './sections/PersonalReasons';
import { useSiteRoute } from './navigation';
import { SupportSection } from './sections/SupportSection';
import type {
  JournalDrafts,
  JournalMutationResponse,
  WorkspaceStorageStatus,
} from './sections/WorkspaceSection';

const WorkspaceSection = lazy(() => import('./sections/WorkspaceSection'));

function resolveTheme(pref: ThemePreference, systemTheme: ThemeChoice | undefined) {
  return pref === 'system' ? systemTheme : pref;
}

export function App() {
  const [systemTheme, setSystemTheme] = useState<ThemeChoice>();

  // Демонстрационное состояние хранится только в памяти и сбрасывается при перезагрузке.
  const [demoInput, setDemoInput] = useState<DemoInput>(DEFAULT_DEMO_INPUT);
  const demoCalc = useMemo(() => calculateDemoProgress(demoInput), [demoInput]);

  // Личное состояние загружается из IndexedDB и строго отделено от демонстрации.
  const storageMetaRef = useRef<StorageMeta>({ resetEpoch: INITIAL_RESET_EPOCH, revision: 0 });
  const [{ snapshot: personalSnapshot, meta: storageMeta }, setPersonalState] = useState(() => ({
    snapshot: createEmptySnapshot(),
    meta: storageMetaRef.current,
  }));
  const acceptStoredSnapshot = useCallback((snapshot: PersonalSnapshotV1, meta: StorageMeta) => {
    storageMetaRef.current = meta;
    setPersonalState({ snapshot, meta });
  }, []);
  const hasInitializedStorageRef = useRef(false);
  const loadSeqRef = useRef(0);

  const [resetGeneration, setResetGeneration] = useState(0);
  const [journalDrafts, setJournalDrafts] = useState<JournalDrafts>({});
  const [corruptRawData, setCorruptRawData] = useState<unknown>(undefined);

  const [storageStatus, setStorageStatus] = useState<WorkspaceStorageStatus>('loading');
  const [storageError, setStorageError] = useState<string | null>(null);
  const [saveStatusMessage, setSaveStatusMessage] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  const [sosOpen, setSosOpen] = useState(false);
  const { hash, isWorkspace, tab } = useSiteRoute();
  const previousPageRef = useRef<boolean | null>(null);
  const lastTriggerRef = useRef<HTMLElement | null>(null);
  const drinkTelegramRef = useRef<HTMLDialogElement>(null);
  const openDrinkTelegram = () => drinkTelegramRef.current?.showModal();

  const senderIdRef = useRef<string>(createSenderId());
  const tabSyncRef = useRef<ReturnType<typeof subscribeTabSync> | null>(null);

  const effectiveTheme = resolveTheme(personalSnapshot.settings.theme, systemTheme);

  const reloadFromStorage = useCallback(async () => {
    const seq = ++loadSeqRef.current;
    const t = Date.now();
    const result = await loadPersonalSnapshot(t);

    // Отбрасываем устаревший ответ, если за время ожидания началась более новая загрузка или мутация.
    if (seq !== loadSeqRef.current) return;

    const wasInitialized = hasInitializedStorageRef.current;
    hasInitializedStorageRef.current = true;

    if (result.status === 'ready') {
      const prevEpoch = storageMetaRef.current.resetEpoch;
      acceptStoredSnapshot(result.snapshot, result.meta);
      setCorruptRawData(undefined);
      setStorageStatus('ready');

      const isCrossTabReset = wasInitialized && prevEpoch !== result.meta.resetEpoch;

      if (isCrossTabReset) {
        setResetGeneration((g) => g + 1);
        setSaveStatusMessage(null);
        setStorageError(
          'Локальные данные были удалены в другой вкладке. Несохранённые изменения сброшены.',
        );
      } else {
        setStorageError(null);
      }
    } else if (result.status === 'unavailable') {
      setStorageStatus('unavailable');
      setStorageError(
        `${result.reason} Личные данные не сохраняются в этом режиме браузера — демонстрация продолжает работать.`,
      );
    } else {
      setCorruptRawData(result.rawData);
      setStorageStatus('corrupt');
      setStorageError(result.reason);
    }
  }, [acceptStoredSnapshot]);

  // Отслеживание системной темы
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => setSystemTheme(mq.matches ? 'dark' : 'light');
    onChange();
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  useLayoutEffect(() => {
    if (effectiveTheme) applyTheme(effectiveTheme);
  }, [effectiveTheme]);

  const activeTrack = personalSnapshot.settings.activeTrack;
  useEffect(() => {
    document.documentElement.dataset.track = isWorkspace ? activeTrack : demoInput.track;
  }, [activeTrack, demoInput.track, isWorkspace]);

  useEffect(() => {
    if (resetGeneration > 0) setJournalDrafts({});
  }, [resetGeneration]);

  // Первичная загрузка личного пространства из IndexedDB и подписка на события других вкладок
  useEffect(() => {
    void reloadFromStorage();

    const sync = subscribeTabSync(senderIdRef.current, (event) => {
      if (
        event.resetEpoch !== storageMetaRef.current.resetEpoch ||
        event.revision > storageMetaRef.current.revision
      ) {
        void reloadFromStorage();
      }
    });
    tabSyncRef.current = sync;

    return () => {
      sync.close();
      tabSyncRef.current = null;
    };
  }, [reloadFromStorage]);

  // Обновление времени счётчика и синхронизация с другими вкладками при возврате на вкладку
  useEffect(() => {
    const refreshNow = () => setNowMs(Date.now());
    const onResume = () => {
      refreshNow();
      void reloadFromStorage();
    };
    const onVisibility = () => {
      if (document.visibilityState === 'visible') onResume();
    };
    const interval = window.setInterval(refreshNow, 15_000);
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('focus', onResume);
    window.addEventListener('pageshow', onResume);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('focus', onResume);
      window.removeEventListener('pageshow', onResume);
    };
  }, [reloadFromStorage]);

  // Фиксация новых достигнутых отметок при смене суток или возврате на вкладку
  useEffect(() => {
    if (storageStatus !== 'ready') return;
    const synced = syncAllTrackAchievements(personalSnapshot, nowMs);
    if (synced === personalSnapshot) return;

    let cancelled = false;
    loadSeqRef.current += 1;
    mutatePersonalSnapshot((cur) => syncAllTrackAchievements(cur, nowMs), nowMs, {
      expectedResetEpoch: storageMetaRef.current.resetEpoch,
    }).then((res) => {
      if (cancelled) return;
      if (res.status === 'saved') {
        acceptStoredSnapshot(res.snapshot, res.meta);
        tabSyncRef.current?.publish('updated', res.meta.resetEpoch, res.meta.revision);
      } else if (res.status === 'reset_conflict') {
        acceptStoredSnapshot(res.latestSnapshot, res.latestMeta);
        setResetGeneration((g) => g + 1);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [acceptStoredSnapshot, nowMs, personalSnapshot, storageStatus]);

  useLayoutEffect(() => {
    const previousPage = previousPageRef.current;
    previousPageRef.current = isWorkspace;
    const pageChanged = previousPage !== null && previousPage !== isWorkspace;

    document.title = isWorkspace ? 'Личное пространство — Не буду.' : 'Счётчик дней без сигарет и алкоголя — Не буду.';
    if (pageChanged) {
      // При навигации через историю кнопка, открывшая диалог, может исчезнуть.
      document.querySelector<HTMLDialogElement>('#sosDialog')?.close();
      setSosOpen(false);
    }
    const scrollToTop = () => {
      document.getElementById('siteScroll')?.scrollTo({ top: 0, behavior: 'instant' });
      window.scrollTo({ top: 0, behavior: 'instant' });
    };

    if (isWorkspace) {
      scrollToTop();
      if (previousPage !== true) {
        if (pageChanged) document.getElementById('workspaceTitle')?.focus({ preventScroll: true });
      } else {
        const tablist = document.getElementById('workspaceTabs');
        if (!tablist?.contains(document.activeElement) ||
          document.activeElement?.id !== `tab-${tab}`) {
          document.getElementById(`tab-${tab}`)?.focus({ preventScroll: true });
        }
      }
      return;
    }

    const anchor = document.getElementById(hash.slice(1));
    if (pageChanged) {
      const heading = anchor?.querySelector<HTMLElement>('h1, h2') ??
        document.getElementById('homeTitle');
      if (heading && !heading.hasAttribute('tabindex')) heading.tabIndex = -1;
      heading?.focus({ preventScroll: true });
    }
    if (anchor && (pageChanged || previousPage === null)) {
      anchor.scrollIntoView({ behavior: 'instant' });
    } else if (pageChanged) {
      scrollToTop();
    }
  }, [hash, isWorkspace, tab]);

  const commitPersonalMutation = useCallback(
    async (
      updater: (current: PersonalSnapshotV1) => PersonalSnapshotV1,
      successNote?: string,
      isConsistentWithCurrent?: (current: PersonalSnapshotV1) => boolean,
    ): Promise<boolean> => {
      const currentNow = Date.now();
      setNowMs(currentNow);
      setSaveStatusMessage(null);
      loadSeqRef.current += 1;

      if (storageStatus === 'unavailable' || storageStatus === 'corrupt') {
        return false;
      }

      const res = await mutatePersonalSnapshot(updater, currentNow, {
        expectedResetEpoch: storageMetaRef.current.resetEpoch,
        isConsistentWithCurrent,
      });

      if (res.status === 'saved') {
        acceptStoredSnapshot(res.snapshot, res.meta);
        setStorageStatus('ready');
        setStorageError(null);
        if (successNote) setSaveStatusMessage(successNote);
        tabSyncRef.current?.publish('updated', res.meta.resetEpoch, res.meta.revision);
        return true;
      }

      if (res.status === 'conflict') {
        acceptStoredSnapshot(res.latestSnapshot, res.latestMeta);
        setStorageError(
          'Состояние этого направления уже изменилось в другой вкладке. Экран обновлён — проверьте данные и при необходимости повторите действие.',
        );
        return false;
      }

      if (res.status === 'reset_conflict') {
        acceptStoredSnapshot(res.latestSnapshot, res.latestMeta);
        setResetGeneration((g) => g + 1);
        setStorageError(
          'Данные были удалены в другой вкладке. Изменения из старого состояния отклонены.',
        );
        return false;
      }

      if (res.status === 'error') {
        setStorageError(res.reason);
      }
      return false;
    },
    [acceptStoredSnapshot, storageStatus],
  );

  const handleToggleTheme = async () => {
    const nextTheme: ThemeChoice = (effectiveTheme ?? getSystemTheme()) === 'dark' ? 'light' : 'dark';
    if (storageStatus === 'ready') {
      await commitPersonalMutation((cur) => ({
        ...cur,
        settings: { ...cur.settings, theme: nextTheme },
      }));
    } else {
      setPersonalState((cur) => ({
        ...cur,
        snapshot: {
          ...cur.snapshot,
          settings: { ...cur.snapshot.settings, theme: nextTheme },
        },
      }));
    }
  };

  const handlePersonalTrackChange = async (nextTrack: TrackId) => {
    setSaveStatusMessage(null);
    if (storageStatus === 'ready') {
      await commitPersonalMutation((cur) => ({
        ...cur,
        settings: { ...cur.settings, activeTrack: nextTrack },
      }));
    } else {
      setPersonalState((cur) => ({
        ...cur,
        snapshot: {
          ...cur.snapshot,
          settings: { ...cur.snapshot.settings, activeTrack: nextTrack },
        },
      }));
    }
  };

  const handleStartCounter = async (
    track: TrackId,
    startedAtIso: string,
    base: {
      cigsPerDay?: number | null;
      packPriceKopecks?: number | null;
      weeklySpendKopecks?: number | null;
    },
  ) => {
    return commitPersonalMutation(
      (cur) => {
        if (track === 'smoke') {
          return {
            ...cur,
            tracks: {
              ...cur.tracks,
              smoke: {
                ...cur.tracks.smoke,
                counter: {
                  startedAt: startedAtIso,
                  cigarettesPerDay: base.cigsPerDay ?? null,
                  packPriceKopecks: base.packPriceKopecks ?? null,
                },
              },
            },
          };
        }
        return {
          ...cur,
          tracks: {
            ...cur.tracks,
            drink: {
              ...cur.tracks.drink,
              counter: {
                startedAt: startedAtIso,
                weeklySpendKopecks: base.weeklySpendKopecks ?? null,
              },
            },
          },
        };
      },
      'Счётчик запущен и сохранён на этом устройстве.',
      (cur) => cur.tracks[track].counter.startedAt === null,
    );
  };

  const handleUpdateBase = async (
    track: TrackId,
    base: {
      cigsPerDay?: number | null;
      packPriceKopecks?: number | null;
      weeklySpendKopecks?: number | null;
    },
  ) => {
    const expectedSmoke = personalSnapshot.tracks.smoke.counter;
    const expectedDrink = personalSnapshot.tracks.drink.counter;

    return commitPersonalMutation(
      (cur) => {
        if (track === 'smoke') {
          return {
            ...cur,
            tracks: {
              ...cur.tracks,
              smoke: {
                ...cur.tracks.smoke,
                counter: {
                  ...cur.tracks.smoke.counter,
                  cigarettesPerDay: base.cigsPerDay ?? null,
                  packPriceKopecks: base.packPriceKopecks ?? null,
                },
              },
            },
          };
        }
        return {
          ...cur,
          tracks: {
            ...cur.tracks,
            drink: {
              ...cur.tracks.drink,
              counter: {
                ...cur.tracks.drink.counter,
                weeklySpendKopecks: base.weeklySpendKopecks ?? null,
              },
            },
          },
        };
      },
      'Параметры расчёта сохранены на этом устройстве.',
      (cur) => {
        if (track === 'smoke') {
          return (
            cur.tracks.smoke.counter.cigarettesPerDay === expectedSmoke.cigarettesPerDay &&
            cur.tracks.smoke.counter.packPriceKopecks === expectedSmoke.packPriceKopecks
          );
        }
        return cur.tracks.drink.counter.weeklySpendKopecks === expectedDrink.weeklySpendKopecks;
      },
    );
  };

  const handleConfirmStartCorrection = async (track: TrackId, newStartedAtIso: string) => {
    const expectedStartedAt = personalSnapshot.tracks[track].counter.startedAt;
    return commitPersonalMutation(
      (cur) => {
        const t = Date.now();
        return {
          ...cur,
          tracks: {
            ...cur.tracks,
            [track]: applyStartCorrection(cur.tracks[track], newStartedAtIso, t),
          },
        };
      },
      'Дата старта обновлена, показатели и отметки текущей попытки пересчитаны.',
      (cur) => cur.tracks[track].counter.startedAt === expectedStartedAt,
    );
  };

  const handleConfirmRestart = async (track: TrackId, restartAtIso: string) => {
    const expectedStartedAt = personalSnapshot.tracks[track].counter.startedAt;
    return commitPersonalMutation(
      (cur) => {
        const t = Date.now();
        return {
          ...cur,
          tracks: {
            ...cur.tracks,
            [track]: restartTrackCounter(cur.tracks[track], restartAtIso, t),
          },
        };
      },
      'Новая попытка начата. Предыдущая попытка и её отметки сохранены в истории.',
      (cur) => cur.tracks[track].counter.startedAt === expectedStartedAt,
    );
  };

  const mutateReasons = async (
    track: TrackId,
    expectedReasons: readonly string[],
    transform: (cur: PersonalSnapshotV1) => PersonalSnapshotV1,
    expectedMeta?: StorageMeta,
  ): Promise<ReasonActionResult> => {
    const currentNow = Date.now();
    setNowMs(currentNow);
    loadSeqRef.current += 1;

    if (storageStatus === 'unavailable' || storageStatus === 'corrupt') {
      return { ok: false, error: storageError ?? 'Локальное хранилище недоступно.' };
    }

    const res = await mutatePersonalSnapshot(transform, currentNow, {
      expectedResetEpoch: (expectedMeta ?? storageMetaRef.current).resetEpoch,
      // Сравнение по тексту пропустит удаление и повторное добавление той же причины.
      expectedRevision: expectedMeta?.revision,
      isConsistentWithCurrent: (cur) =>
        areReasonsEqual(cur.tracks[track].reasons, expectedReasons),
    });

    if (res.status === 'saved') {
      acceptStoredSnapshot(res.snapshot, res.meta);
      setStorageError(null);
      tabSyncRef.current?.publish('updated', res.meta.resetEpoch, res.meta.revision);
      return { ok: true };
    }

    if (res.status === 'conflict') {
      acceptStoredSnapshot(res.latestSnapshot, res.latestMeta);
      return {
        ok: false,
        conflict: true,
        error: 'Локальные данные изменились. Проверьте список причин и повторите действие.',
      };
    }

    if (res.status === 'reset_conflict') {
      acceptStoredSnapshot(res.latestSnapshot, res.latestMeta);
      setResetGeneration((g) => g + 1);
      setStorageError('Данные были удалены в другой вкладке.');
      return { ok: false, error: 'Данные были удалены в другой вкладке.' };
    }

    return { ok: false, error: res.reason };
  };

  const handleAddReason = async (track: TrackId, text: string): Promise<ReasonActionResult> => {
    const expectedReasons = personalSnapshot.tracks[track].reasons;
    return mutateReasons(track, expectedReasons, (cur) => ({
      ...cur,
      tracks: {
        ...cur.tracks,
        [track]: addPersonalReason(cur.tracks[track], text),
      },
    }));
  };

  const handleUpdateReason = async (
    track: TrackId,
    target: ReasonTarget,
    text: string,
  ): Promise<ReasonActionResult> => {
    return mutateReasons(
      track,
      target.reasons,
      (cur) => ({
        ...cur,
        tracks: {
          ...cur.tracks,
          [track]: updatePersonalReason(cur.tracks[track], target.index, text),
        },
      }),
      target.meta,
    );
  };

  const handleDeleteReason = async (
    track: TrackId,
    target: ReasonTarget,
  ): Promise<ReasonActionResult> => {
    return mutateReasons(
      track,
      target.reasons,
      (cur) => ({
        ...cur,
        tracks: {
          ...cur.tracks,
          [track]: deletePersonalReason(cur.tracks[track], target.index),
        },
      }),
      target.meta,
    );
  };

  const handleSaveJournalEntry = async (
    track: TrackId,
    dateKey: string,
    mood: JournalMood,
    note: string,
    baseEntry: JournalEntryV1 | undefined,
  ): Promise<JournalMutationResponse> => {
    const currentNow = Date.now();
    setNowMs(currentNow);
    setSaveStatusMessage(null);
    loadSeqRef.current += 1;

    if (storageStatus === 'unavailable' || storageStatus === 'corrupt') {
      return { status: 'error', error: storageError ?? 'Хранилище недоступно.' };
    }

    const res = await mutatePersonalSnapshot(
      (cur) => ({
        ...cur,
        tracks: {
          ...cur.tracks,
          [track]: upsertJournalEntry(cur.tracks[track], dateKey, mood, note, currentNow),
        },
      }),
      currentNow,
      {
        expectedResetEpoch: storageMetaRef.current.resetEpoch,
        isConsistentWithCurrent: (cur) =>
          areJournalEntriesEqual(cur.tracks[track].journal[dateKey], baseEntry),
      },
    );

    if (res.status === 'saved') {
      acceptStoredSnapshot(res.snapshot, res.meta);
      setStorageError(null);
      tabSyncRef.current?.publish('updated', res.meta.resetEpoch, res.meta.revision);
      return { status: 'saved', latestSnapshot: res.snapshot };
    }

    if (res.status === 'conflict') {
      acceptStoredSnapshot(res.latestSnapshot, res.latestMeta);
      return { status: 'conflict', latestSnapshot: res.latestSnapshot };
    }

    if (res.status === 'reset_conflict') {
      acceptStoredSnapshot(res.latestSnapshot, res.latestMeta);
      setResetGeneration((g) => g + 1);
      setStorageError('Данные были удалены в другой вкладке.');
      return { status: 'reset_conflict', latestSnapshot: res.latestSnapshot };
    }

    return { status: 'error', error: res.reason };
  };

  const handleDeleteJournalEntry = async (
    track: TrackId,
    dateKey: string,
    baseEntry: JournalEntryV1 | undefined,
  ): Promise<JournalMutationResponse> => {
    const currentNow = Date.now();
    setNowMs(currentNow);
    setSaveStatusMessage(null);
    loadSeqRef.current += 1;

    if (storageStatus === 'unavailable' || storageStatus === 'corrupt') {
      return { status: 'error', error: storageError ?? 'Хранилище недоступно.' };
    }

    const res = await mutatePersonalSnapshot(
      (cur) => ({
        ...cur,
        tracks: {
          ...cur.tracks,
          [track]: deleteJournalEntry(cur.tracks[track], dateKey),
        },
      }),
      currentNow,
      {
        expectedResetEpoch: storageMetaRef.current.resetEpoch,
        isConsistentWithCurrent: (cur) =>
          areJournalEntriesEqual(cur.tracks[track].journal[dateKey], baseEntry),
      },
    );

    if (res.status === 'saved') {
      acceptStoredSnapshot(res.snapshot, res.meta);
      setStorageError(null);
      tabSyncRef.current?.publish('updated', res.meta.resetEpoch, res.meta.revision);
      return { status: 'saved', latestSnapshot: res.snapshot };
    }

    if (res.status === 'conflict') {
      acceptStoredSnapshot(res.latestSnapshot, res.latestMeta);
      return { status: 'conflict', latestSnapshot: res.latestSnapshot };
    }

    if (res.status === 'reset_conflict') {
      acceptStoredSnapshot(res.latestSnapshot, res.latestMeta);
      setResetGeneration((g) => g + 1);
      setStorageError('Данные были удалены в другой вкладке.');
      return { status: 'reset_conflict', latestSnapshot: res.latestSnapshot };
    }

    return { status: 'error', error: res.reason };
  };

  const handleDeleteTrackData = async (track: TrackId): Promise<boolean> => {
    const currentNow = Date.now();
    setNowMs(currentNow);
    setSaveStatusMessage(null);
    loadSeqRef.current += 1;

    if (storageStatus === 'unavailable' || storageStatus === 'corrupt') return false;

    const res = await deleteTrackPersonalData(
      track,
      storageMetaRef.current.resetEpoch,
      currentNow,
    );
    if (res.status === 'saved') {
      acceptStoredSnapshot(res.snapshot, res.meta);
      setStorageError(null);
      tabSyncRef.current?.publish('track_cleared', res.meta.resetEpoch, res.meta.revision);
      return true;
    }
    if (res.status === 'reset_conflict') {
      acceptStoredSnapshot(res.latestSnapshot, res.latestMeta);
      setResetGeneration((g) => g + 1);
      setStorageError('Данные уже были удалены в другой вкладке.');
      return false;
    }
    if (res.status === 'error') {
      setStorageError(res.reason);
    }
    return false;
  };

  const handleDeleteAllData = async (): Promise<boolean> => {
    setSaveStatusMessage(null);
    loadSeqRef.current += 1;
    const res = await deleteAllPersonalData();
    if (res.status === 'deleted') {
      acceptStoredSnapshot(res.snapshot, res.meta);
      setCorruptRawData(undefined);
      setStorageStatus('ready');
      setStorageError(null);
      setResetGeneration((g) => g + 1);
      tabSyncRef.current?.publish('reset_all', res.meta.resetEpoch, res.meta.revision);
      return true;
    }
    setStorageError(res.reason);
    return false;
  };

  const handleDownloadCorruptBackup = () => {
    if (corruptRawData === undefined) return;
    let serialized: string;
    try {
      serialized = JSON.stringify(corruptRawData, null, 2);
    } catch {
      serialized = String(corruptRawData);
    }
    const blob = new Blob([serialized], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `nebudu-raw-backup-${toLocalDateKey(new Date())}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const updateDemoInput = (patch: Partial<DemoInput>) => {
    setDemoInput((prev) => normalizeDemoInput({ ...prev, ...patch }));
  };

  const handleDemoTrackChange = (track: TrackId) => {
    updateDemoInput({ track });
  };

  const handleOpenSos = (trigger: HTMLElement) => {
    lastTriggerRef.current = trigger;
    setSosOpen(true);
  };

  const handleCloseSos = () => {
    setSosOpen(false);
    lastTriggerRef.current?.focus();
  };

  const sosReasons = personalSnapshot.tracks[activeTrack].reasons;

  return (
    <>
      <SkipLink target="top" />
      <Header
        theme={effectiveTheme}
        isWorkspace={isWorkspace}
        onToggleTheme={handleToggleTheme}
        onOpenSos={handleOpenSos}
      />
      <div className={isWorkspace ? 'site-scroll workspace-scroll' : 'site-scroll'} id="siteScroll">
        <main id="top" tabIndex={-1}>
          {isWorkspace ? (
            <Suspense fallback={<p className="container" role="status">Загружается личное пространство…</p>}>
              <WorkspaceSection
                activeTab={tab}
                snapshot={personalSnapshot}
                storageMeta={storageMeta}
                nowMs={nowMs}
                resetGeneration={resetGeneration}
                drafts={journalDrafts}
                setDrafts={setJournalDrafts}
                storageStatus={storageStatus}
                storageError={storageError}
                saveStatusMessage={saveStatusMessage}
                hasCorruptBackup={corruptRawData !== undefined}
                onTrackChange={handlePersonalTrackChange}
                onStartCounter={handleStartCounter}
                onUpdateBase={handleUpdateBase}
                onConfirmStartCorrection={handleConfirmStartCorrection}
                onConfirmRestart={handleConfirmRestart}
                onSaveJournalEntry={handleSaveJournalEntry}
                onDeleteJournalEntry={handleDeleteJournalEntry}
                onDeleteTrackData={handleDeleteTrackData}
                onDeleteAllData={handleDeleteAllData}
                onDownloadCorruptBackup={handleDownloadCorruptBackup}
                onResetCorruptStorage={handleDeleteAllData}
                onAddReason={handleAddReason}
                onUpdateReason={handleUpdateReason}
                onDeleteReason={handleDeleteReason}
              />
            </Suspense>
          ) : (
            <>
              <HeroSection
                input={demoInput}
                calc={demoCalc}
                onUpdateInput={updateDemoInput}
                onOpenDrinkTelegram={openDrinkTelegram}
              />
              <ManifestSection />
              <DirectionsSection onOpenDrinkTelegram={openDrinkTelegram} />
              <SupportSection onOpenSos={handleOpenSos} />
              <RecoverySection
                track={demoInput.track}
                onTrackChange={handleDemoTrackChange}
              />
              <AndroidSection track={demoInput.track} calc={demoCalc} onOpenSos={handleOpenSos} />
              <FaqSection />
              <AnalyticsConsent />
            </>
          )}
        </main>
        <Footer theme={effectiveTheme} isWorkspace={isWorkspace} />
      </div>
      {!isWorkspace && <MobileDock onOpenSos={handleOpenSos} />}
      {!isWorkspace && (
        <dialog
          ref={drinkTelegramRef}
          className="telegram-dialog"
          aria-labelledby="telegram-dialog-title"
          aria-describedby="telegram-dialog-warning"
        >
          <div className="d-head">
            <h3 id="telegram-dialog-title">«НЕ ПЬЮ» в Telegram</h3>
          </div>
          <div className="d-body">
            <AlcoholSafety id="telegram-dialog-warning" />
            <form method="dialog" className="btns">
              <button type="submit" className="btn">Отмена</button>
              <ExternalLink
                className="btn btn-ink"
                href={TELEGRAM_DRINK_BOT.url}
                onClick={() => drinkTelegramRef.current?.close()}
              >
                Открыть в Telegram
              </ExternalLink>
            </form>
          </div>
        </dialog>
      )}
      <SosDialog
        open={sosOpen}
        onClose={handleCloseSos}
        personalReasons={isWorkspace ? sosReasons : undefined}
      />
    </>
  );
}
export default App;
