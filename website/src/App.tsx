import { t } from './i18n/locale.ts';
import { metrica } from './metrica';
import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { ThemeChoice, TrackId } from './content/siteContent';
import {
  localizedDemoInput,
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
  getCounterExpense,
  restartTrackCounter,
  syncAllTrackAchievements,
  toLocalDateKey,
  updatePersonalReason,
  upsertJournalEntry,
  type CounterBaseInput,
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
import { clearLocalContext } from './storage/localReset';
import { useSectionLanguageHash } from './i18n/sectionAnchor';
import { SectionStrip } from './components/SectionStrip';
import {
  consumeDemoTrackIntent,
  consumePendingWorkspaceTrack,
  setContextTrack,
  setDemoTrackIntent,
  setPendingWorkspaceTrack,
} from './storage/trackIntent';
import { AndroidSection } from './sections/AndroidSection';
import { DrinkTelegramDialog } from './components/DrinkTelegramDialog';
import { DirectionsSection } from './sections/DirectionsSection';
import { FaqSection } from './sections/FaqSection';
import { Footer } from './sections/Footer';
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
  const [demoInput, setDemoInput] = useState<DemoInput>(localizedDemoInput);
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
  const isWorkspaceRef = useRef(isWorkspace);
  isWorkspaceRef.current = isWorkspace;
  const previousPageRef = useRef<boolean | null>(null);
  const hasExplicitDemoTrackRef = useRef(false);
  const pendingWorkspaceTrackRef = useRef<TrackId | null>(null);
  const languageHash = useSectionLanguageHash(['directions', 'support', 'recovery', 'android', 'faq'], hash);
  const drinkTelegramRef = useRef<HTMLDialogElement>(null);
  const openDrinkTelegram = (trigger: HTMLButtonElement) => {
    trigger.focus({ preventScroll: true });
    drinkTelegramRef.current?.showModal();
  };

  const senderIdRef = useRef<string>(createSenderId());
  const tabSyncRef = useRef<ReturnType<typeof subscribeTabSync> | null>(null);

  const effectiveTheme = resolveTheme(personalSnapshot.settings.theme, systemTheme);

  const resolvePendingTrack = useCallback((): TrackId | null => {
    if (!pendingWorkspaceTrackRef.current) {
      pendingWorkspaceTrackRef.current = consumePendingWorkspaceTrack();
    }
    return pendingWorkspaceTrackRef.current;
  }, []);

  const resetTabState = useCallback(() => {
    pendingWorkspaceTrackRef.current = null;
    hasExplicitDemoTrackRef.current = false;
    setDemoInput(localizedDemoInput());
    setJournalDrafts({});
    return clearLocalContext();
  }, []);

  const reloadFromStorage = useCallback(async () => {
    const seq = ++loadSeqRef.current;
    const now = Date.now();
    const result = await loadPersonalSnapshot(now);

    // Отбрасываем устаревший ответ, если за время ожидания началась более новая загрузка или мутация.
    if (seq !== loadSeqRef.current) return;

    const wasInitialized = hasInitializedStorageRef.current;
    hasInitializedStorageRef.current = true;

    if (result.status === 'ready') {
      const prevEpoch = storageMetaRef.current.resetEpoch;
      const pendingTrack = isWorkspaceRef.current ? resolvePendingTrack() : null;
      let nextSnapshot = result.snapshot;
      let nextMeta = result.meta;

      if (pendingTrack && result.snapshot.settings.activeTrack !== pendingTrack) {
        nextSnapshot = {
          ...result.snapshot,
          settings: { ...result.snapshot.settings, activeTrack: pendingTrack },
        };
        acceptStoredSnapshot(nextSnapshot, nextMeta);
        const saved = await mutatePersonalSnapshot(
          (cur) => ({ ...cur, settings: { ...cur.settings, activeTrack: pendingTrack } }),
          Date.now(),
          { expectedResetEpoch: result.meta.resetEpoch },
        );
        if (seq !== loadSeqRef.current) return;
        if (saved.status === 'reset_conflict') {
          nextSnapshot = saved.latestSnapshot;
          nextMeta = saved.latestMeta;
        } else if (saved.status === 'saved') {
          nextSnapshot = saved.snapshot;
          nextMeta = saved.meta;
          tabSyncRef.current?.publish('updated', saved.meta.resetEpoch, saved.meta.revision);
        }
      }

      if (isWorkspaceRef.current) {
        pendingWorkspaceTrackRef.current = null;
      }

      acceptStoredSnapshot(nextSnapshot, nextMeta);
      setCorruptRawData(undefined);
      setStorageStatus('ready');

      const isCrossTabReset = wasInitialized && prevEpoch !== nextMeta.resetEpoch;

      if (isCrossTabReset) {
        setResetGeneration((g) => g + 1);
        setSaveStatusMessage(null);
        setStorageError(
          t('App.resetInOtherTab'),
        );
      } else {
        setStorageError(null);
      }
    } else if (result.status === 'unavailable') {
      setStorageStatus('unavailable');
      setStorageError(
        t('App.storageLimited', { reason: result.reason }),
      );
    } else {
      setCorruptRawData(result.rawData);
      setStorageStatus('corrupt');
      setStorageError(result.reason);
    }
  }, [acceptStoredSnapshot, resolvePendingTrack]);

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

  useEffect(() => {
    const restoredTrack = consumeDemoTrackIntent();
    if (restoredTrack) {
      hasExplicitDemoTrackRef.current = true;
      setDemoInput((prev) => normalizeDemoInput({ ...prev, track: restoredTrack }));
    }
  }, []);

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
      if (event.type === 'reset_all') resetTabState();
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
  }, [reloadFromStorage, resetTabState]);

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

    document.title = isWorkspace ? t('App.workspaceTitle') : t('App.homeTitle');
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
          t('App.trackChanged'),
        );
        return false;
      }

      if (res.status === 'reset_conflict') {
        acceptStoredSnapshot(res.latestSnapshot, res.latestMeta);
        setResetGeneration((g) => g + 1);
        setStorageError(
          t('App.staleWrite'),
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

  const handlePersonalTrackChange = useCallback(async (nextTrack: TrackId) => {
    pendingWorkspaceTrackRef.current = null;
    setContextTrack(nextTrack);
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
  }, [commitPersonalMutation, storageStatus]);

  useLayoutEffect(() => {
    if (!isWorkspace) return;
    const pendingTrack = resolvePendingTrack();
    if (!pendingTrack) return;
    if (personalSnapshot.settings.activeTrack !== pendingTrack) {
      setPersonalState((cur) => ({
        ...cur,
        snapshot: {
          ...cur.snapshot,
          settings: { ...cur.snapshot.settings, activeTrack: pendingTrack },
        },
      }));
    }
    if (storageStatus === 'ready') {
      pendingWorkspaceTrackRef.current = null;
      if (personalSnapshot.settings.activeTrack !== pendingTrack) {
        void commitPersonalMutation((cur) => ({
          ...cur,
          settings: { ...cur.settings, activeTrack: pendingTrack },
        }));
      }
    }
  }, [commitPersonalMutation, isWorkspace, personalSnapshot.settings.activeTrack, resolvePendingTrack, storageStatus]);

  const handleStartCounter = async (
    track: TrackId,
    startedAtIso: string,
    base: CounterBaseInput,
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
                  foreignExpense: base.foreignExpense,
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
                foreignExpense: base.foreignExpense,
              },
            },
          },
        };
      },
      t('App.counterStarted'),
      (cur) => cur.tracks[track].counter.startedAt === null,
    );
  };

  const handleUpdateBase = async (
    track: TrackId,
    base: CounterBaseInput,
  ) => {
    const expectedCounter = personalSnapshot.tracks[track].counter;
    const expectedExpense = getCounterExpense(expectedCounter);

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
                  foreignExpense: base.foreignExpense,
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
                foreignExpense: base.foreignExpense,
              },
            },
          },
        };
      },
      t('App.expensesSaved'),
      (cur) => {
        const counter = cur.tracks[track].counter;
        const expense = getCounterExpense(counter);
        return counter.startedAt === expectedCounter.startedAt &&
          expense.currency === expectedExpense.currency && expense.hundredths === expectedExpense.hundredths &&
          (!('cigarettesPerDay' in counter) || ('cigarettesPerDay' in expectedCounter &&
            counter.cigarettesPerDay === expectedCounter.cigarettesPerDay));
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
      t('App.startCorrected'),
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
      t('App.attemptRestarted'),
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
      return { ok: false, error: storageError ?? t('App.storageUnavailable') };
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
        error: t('App.reasonsChanged'),
      };
    }

    if (res.status === 'reset_conflict') {
      acceptStoredSnapshot(res.latestSnapshot, res.latestMeta);
      setResetGeneration((g) => g + 1);
      setStorageError(t('App.removedInOtherTab'));
      return { ok: false, error: t('App.removedInOtherTab') };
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
      return { status: 'error', error: storageError ?? t('App.exportUnavailable') };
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
      setStorageError(t('App.removedInOtherTab'));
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
      return { status: 'error', error: storageError ?? t('App.exportUnavailable') };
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
      setStorageError(t('App.removedInOtherTab'));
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
      setStorageError(t('App.alreadyRemoved'));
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
      const cleared = resetTabState();
      setStorageError(cleared ? null : t('App.partialLocalReset'));
      setResetGeneration((g) => g + 1);
      tabSyncRef.current?.publish('reset_all', res.meta.resetEpoch, res.meta.revision);
      return cleared;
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
    if (patch.track) {
      hasExplicitDemoTrackRef.current = true;
      setContextTrack(patch.track);
    }
    setDemoInput((prev) => normalizeDemoInput({ ...prev, ...patch }));
  };

  const handleDemoTrackChange = (track: TrackId) => {
    updateDemoInput({ track });
  };

  const prepareWorkspaceEntry = () => {
    if (!hasExplicitDemoTrackRef.current) return;
    const intended = demoInput.track;
    pendingWorkspaceTrackRef.current = intended;
    setPendingWorkspaceTrack(intended);
    setContextTrack(intended);
  };

  const handleLanguageSwitch = () => {
    if (isWorkspace) {
      setPendingWorkspaceTrack(activeTrack);
      setContextTrack(activeTrack);
    } else if (hasExplicitDemoTrackRef.current) {
      setDemoTrackIntent(demoInput.track);
      setContextTrack(demoInput.track);
    }
  };

  const handleOpenSos = (trigger: HTMLElement) => {
    trigger.focus({ preventScroll: true });
    if (!isWorkspace) metrica?.goal('sos_open');
    setSosOpen(true);
  };

  const handleCloseSos = () => {
    setSosOpen(false);
  };

  const sosReasons = personalSnapshot.tracks[activeTrack].reasons;

  return (
    <>
      <SkipLink target="top" />
      <Header
        theme={effectiveTheme}
        isWorkspace={isWorkspace}
        hash={languageHash}
        hasDiaryDraft={Object.keys(journalDrafts).length > 0}
        onToggleTheme={handleToggleTheme}
        onOpenSos={handleOpenSos}
        onOpenWorkspace={prepareWorkspaceEntry}
        onLanguageSwitch={handleLanguageSwitch}
      />
      <div className={isWorkspace ? 'site-scroll workspace-scroll' : 'site-scroll'} id="siteScroll">
        {!isWorkspace && <SectionStrip variant="home" />}
        <main id="top" tabIndex={-1}>
          {isWorkspace ? (
            <Suspense fallback={<p className="container" role="status">{t('App.workspaceLoading')}</p>}>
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
                onOpenWorkspace={prepareWorkspaceEntry}
              />
              <ManifestSection />
              <DirectionsSection onOpenDrinkTelegram={openDrinkTelegram} />
              <SupportSection onOpenSos={handleOpenSos} />
              <RecoverySection
                track={demoInput.track}
                onTrackChange={handleDemoTrackChange}
              />
              <AndroidSection track={demoInput.track} calc={demoCalc} onOpenSos={handleOpenSos} />
              <FaqSection onOpenDrinkTelegram={openDrinkTelegram} />
            </>
          )}
        </main>
        <Footer
          theme={effectiveTheme}
          isWorkspace={isWorkspace}
          onOpenDrinkTelegram={openDrinkTelegram}
          onOpenWorkspace={prepareWorkspaceEntry}
        />
      </div>
      {!isWorkspace && (
        <MobileDock
          onOpenSos={handleOpenSos}
          hideDuringDemo
          onOpenWorkspace={prepareWorkspaceEntry}
        />
      )}
      {!isWorkspace && <DrinkTelegramDialog dialogRef={drinkTelegramRef} />}
      <SosDialog
        open={sosOpen}
        onClose={handleCloseSos}
        personalReasons={isWorkspace ? sosReasons : undefined}
      />
    </>
  );
}
export default App;
