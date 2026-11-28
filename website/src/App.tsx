import { useEffect, useMemo, useRef, useState } from 'react';
import type { ThemeChoice, TrackId } from './content/siteContent';
import {
  DEFAULT_DEMO_INPUT,
  calculateDemoProgress,
  normalizeDemoInput,
  type DemoInput,
} from './model/demo';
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
import { WorkspaceSection } from './sections/WorkspaceSection';

function getSystemTheme(): ThemeChoice {
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export function App() {
  const [theme, setTheme] = useState<ThemeChoice>(getSystemTheme);
  // Демонстрационное состояние хранится только в памяти и сбрасывается при перезагрузке.
  const [demoInput, setDemoInput] = useState<DemoInput>(DEFAULT_DEMO_INPUT);
  const [sosOpen, setSosOpen] = useState(false);
  const [dockSection, setDockSection] = useState<DockSectionId>('tracker');
  const lastTriggerRef = useRef<HTMLElement | null>(null);

  const demoCalc = useMemo(() => calculateDemoProgress(demoInput), [demoInput]);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  useEffect(() => {
    document.documentElement.dataset.track = demoInput.track;
  }, [demoInput.track]);

  useEffect(() => {
    if (!('IntersectionObserver' in window)) return;
    const targets: DockSectionId[] = ['tracker', 'workspace'];
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting && (entry.target.id === 'tracker' || entry.target.id === 'workspace')) {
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

  const updateDemoInput = (patch: Partial<DemoInput>) => {
    setDemoInput((prev) => normalizeDemoInput({ ...prev, ...patch }));
  };

  const handleTrackChange = (track: TrackId) => {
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
        theme={theme}
        onToggleTheme={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
        onOpenSos={handleOpenSos}
      />
      <main id="top">
        <HeroSection input={demoInput} calc={demoCalc} onUpdateInput={updateDemoInput} />
        <ManifestSection />
        <DirectionsSection />
        <WorkspaceSection
          track={demoInput.track}
          onTrackChange={handleTrackChange}
          demoCalc={demoCalc}
        />
        <SupportSection onOpenSos={handleOpenSos} />
        <RecoverySection
          track={demoInput.track}
          onTrackChange={handleTrackChange}
          days={demoCalc.days}
        />
        <AndroidSection track={demoInput.track} calc={demoCalc} onOpenSos={handleOpenSos} />
        <FaqSection />
      </main>
      <Footer theme={theme} />
      <MobileDock activeSection={dockSection} onOpenSos={handleOpenSos} />
      <SosDialog open={sosOpen} onClose={handleCloseSos} />
    </>
  );
}
export default App;
