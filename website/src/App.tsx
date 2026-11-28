import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ThemeChoice, TrackId } from './content/siteContent';
import {
  DEFAULT_DEMO_INPUT,
  calculateDemoProgress,
  normalizeDemoInput,
  type DemoInput,
} from './model/demo';
import {
  applyStartCorrection,
  createEmptySnapshot,
  restartTrackCounter,
  syncAllTrackAchievements,
  type PersonalSnapshotV1,
  type ThemePreference,
} from './model/personal';
import { loadPersonalSnapshot, mutatePersonalSnapshot } from './storage/personalDb';
import { AndroidSection } from './sections/AndroidSection';
import { DirectionsSection } from './sections/DirectionsSection';
import { FaqSection } from './sections/FaqSection';
import { Footer } from './sections/Footer';
import { Header } from './sections/Header';
import { HeroSection } from './sections/HeroSection';
import { ManifestSection } from './sections/ManifestSection';
import { MobileDock, type DockSectionId } from './sections/MobileDock';
import { RecoverySection } from './sections/RecoverySection';
import { SosDialog } from './sections/SosDialog';
import { SupportSection } from './sections/SupportSection';
import { WorkspaceSection, type WorkspaceStorageStatus } from './sections/WorkspaceSection';

function getSystemTheme(): ThemeChoice {
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function resolveTheme(pref: ThemePreference, systemTheme: ThemeChoice): ThemeChoice {
  return pref === 'system' ? systemTheme : pref;
}

export function App() {
  const [systemTheme, setSystemTheme] = useState<ThemeChoice>(getSystemTheme);

  // Демонстрационное состояние хранится только в памяти и сбрасывается при перезагрузке.
  const [demoInput, setDemoInput] = useState<DemoInput>(DEFAULT_DEMO_INPUT);
  const demoCalc = useMemo(() => calculateDemoProgress(demoInput), [demoInput]);

  // Личное состояние загружается из IndexedDB и строго отделено от демонстрации.
  const [personalSnapshot, setPersonalSnapshot] = useState<PersonalSnapshotV1>(createEmptySnapshot);
  const [storageStatus, setStorageStatus] = useState<WorkspaceStorageStatus>('loading');
  const [storageError, setStorageError] = useState<string | null>(null);
  const [saveStatusMessage, setSaveStatusMessage] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  const [sosOpen, setSosOpen] = useState(false);
  const [dockSection, setDockSection] = useState<DockSectionId>('tracker');
  const lastTriggerRef = useRef<HTMLElement | null>(null);

  const effectiveTheme = resolveTheme(personalSnapshot.settings.theme, systemTheme);

  // Отслеживание системной темы
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => setSystemTheme(mq.matches ? 'dark' : 'light');
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    document.documentElement.dataset.theme = effectiveTheme;
  }, [effectiveTheme]);

  useEffect(() => {
    document.documentElement.dataset.track = demoInput.track;
  }, [demoInput.track]);

  // Первичная загрузка личного пространства из IndexedDB
  useEffect(() => {
    let cancelled = false;
    loadPersonalSnapshot(Date.now()).then((result) => {
      if (cancelled) return;
      if (result.status === 'ready') {
        setPersonalSnapshot(result.snapshot);
        setStorageStatus('ready');
        setStorageError(null);
      } else if (result.status === 'unavailable') {
        setStorageStatus('unavailable');
        setStorageError(
          `${result.reason} Личные данные не сохраняются в этом режиме браузера — демонстрация продолжает работать.`,
        );
      } else {
        setStorageStatus('corrupt');
        setStorageError(result.reason);
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // Обновление времени счётчика при загрузке, периодически и при возврате на вкладку
  useEffect(() => {
    const refreshNow = () => setNowMs(Date.now());
    const onVisibility = () => {
      if (document.visibilityState === 'visible') refreshNow();
    };
    const interval = window.setInterval(refreshNow, 15_000);
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('focus', refreshNow);
    window.addEventListener('pageshow', refreshNow);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('focus', refreshNow);
      window.removeEventListener('pageshow', refreshNow);
    };
  }, []);

  // Фиксация новых достигнутых отметок при смене суток или возврате на вкладку
  useEffect(() => {
    if (storageStatus !== 'ready') return;
    const synced = syncAllTrackAchievements(personalSnapshot, nowMs);
    if (synced === personalSnapshot) return;

    let cancelled = false;
    mutatePersonalSnapshot((cur) => syncAllTrackAchievements(cur, nowMs), nowMs).then((res) => {
      if (cancelled) return;
      if (res.status === 'saved') {
        setPersonalSnapshot(res.snapshot);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [nowMs, personalSnapshot, storageStatus]);

  useEffect(() => {
    if (!('IntersectionObserver' in window)) return;
    const targets: DockSectionId[] = ['tracker', 'workspace'];
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (
            entry.isIntersecting &&
            (entry.target.id === 'tracker' || entry.target.id === 'workspace')
          ) {
            setDockSection(entry.target.id);
          }
        }
      },
      { rootMargin: '-35% 0px -55% 0px' },
    );

    for (const id of targets) {
      const el = document.getElementById(id);
      if (el) observer.observe(el);
    }

    return () => observer.disconnect();
  }, []);

  const commitPersonalMutation = useCallback(
    async (
      updater: (current: PersonalSnapshotV1) => PersonalSnapshotV1,
      successNote?: string,
    ): Promise<boolean> => {
      const currentNow = Date.now();
      setNowMs(currentNow);
      setSaveStatusMessage(null);

      if (storageStatus === 'unavailable' || storageStatus === 'corrupt') {
        return false;
      }

      const res = await mutatePersonalSnapshot(updater, currentNow);
      if (res.status === 'saved') {
        setPersonalSnapshot(res.snapshot);
        setStorageStatus('ready');
        setStorageError(null);
        if (successNote) setSaveStatusMessage(successNote);
        return true;
      }

      setStorageError(res.reason);
      return false;
    },
    [storageStatus],
  );

  const handleToggleTheme = async () => {
    const nextTheme: ThemeChoice = effectiveTheme === 'dark' ? 'light' : 'dark';
    if (storageStatus === 'ready') {
      await commitPersonalMutation((cur) => ({
        ...cur,
        settings: { ...cur.settings, theme: nextTheme },
      }));
    } else {
      // Если IndexedDB недоступна/повреждена, переключение темы работает локально в памяти без записи.
      setPersonalSnapshot((cur) => ({
        ...cur,
        settings: { ...cur.settings, theme: nextTheme },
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
      setPersonalSnapshot((cur) => ({
        ...cur,
        settings: { ...cur.settings, activeTrack: nextTrack },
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
    return commitPersonalMutation((cur) => {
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
    }, 'Счётчик запущен и сохранён на этом устройстве.');
  };

  const handleUpdateBase = async (
    track: TrackId,
    base: {
      cigsPerDay?: number | null;
      packPriceKopecks?: number | null;
      weeklySpendKopecks?: number | null;
    },
  ) => {
    return commitPersonalMutation((cur) => {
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
    }, 'Параметры расчёта сохранены на этом устройстве.');
  };

  const handleConfirmStartCorrection = async (track: TrackId, newStartedAtIso: string) => {
    return commitPersonalMutation((cur) => {
      const t = Date.now();
      return {
        ...cur,
        tracks: {
          ...cur.tracks,
          [track]: applyStartCorrection(cur.tracks[track], newStartedAtIso, t),
        },
      };
    }, 'Дата старта обновлена, показатели и отметки текущей попытки пересчитаны.');
  };

  const handleConfirmRestart = async (track: TrackId, restartAtIso: string) => {
    return commitPersonalMutation((cur) => {
      const t = Date.now();
      return {
        ...cur,
        tracks: {
          ...cur.tracks,
          [track]: restartTrackCounter(cur.tracks[track], restartAtIso, t),
        },
      };
    }, 'Новая попытка начата. Предыдущая попытка и её отметки сохранены в истории.');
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

  return (
    <>
      <Header
        theme={effectiveTheme}
        onToggleTheme={handleToggleTheme}
        onOpenSos={handleOpenSos}
      />
      <main id="top">
        <HeroSection input={demoInput} calc={demoCalc} onUpdateInput={updateDemoInput} />
        <ManifestSection />
        <DirectionsSection />
        <WorkspaceSection
          snapshot={personalSnapshot}
          nowMs={nowMs}
          storageStatus={storageStatus}
          storageError={storageError}
          saveStatusMessage={saveStatusMessage}
          onTrackChange={handlePersonalTrackChange}
          onStartCounter={handleStartCounter}
          onUpdateBase={handleUpdateBase}
          onConfirmStartCorrection={handleConfirmStartCorrection}
          onConfirmRestart={handleConfirmRestart}
        />
        <SupportSection onOpenSos={handleOpenSos} />
        <RecoverySection
          track={demoInput.track}
          onTrackChange={handleDemoTrackChange}
          days={demoCalc.days}
        />
        <AndroidSection track={demoInput.track} calc={demoCalc} onOpenSos={handleOpenSos} />
        <FaqSection />
      </main>
      <Footer theme={effectiveTheme} />
      <MobileDock activeSection={dockSection} onOpenSos={handleOpenSos} />
      <SosDialog open={sosOpen} onClose={handleCloseSos} />
    </>
  );
}
export default App;
