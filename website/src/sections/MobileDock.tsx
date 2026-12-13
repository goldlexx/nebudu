import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { t } from '../i18n/locale.ts';
import { metrica } from '../metrica';
import { HOME_HREF, WORKSPACE_HREF } from '../navigation';

interface MobileDockProps {
  onOpenSos: (trigger: HTMLElement) => void;
  homeHref?: string;
  workspaceHref?: string;
  homeActive?: boolean;
  hideDuringDemo?: boolean;
  onOpenWorkspace?: () => void;
}

export function MobileDock({
  onOpenSos,
  homeHref = HOME_HREF,
  workspaceHref = WORKSPACE_HREF,
  homeActive = true,
  hideDuringDemo = false,
  onOpenWorkspace,
}: MobileDockProps) {
  const [keyboardOpen, setKeyboardOpen] = useState(false);
  const [demoVisible, setDemoVisible] = useState(hideDuringDemo);
  const dockRef = useRef<HTMLElement>(null);
  const focusAfterHide = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!hideDuringDemo) return;
    const demo = document.getElementById('tracker');
    if (!demo) return;

    const observer = new IntersectionObserver(([entry]) => {
      const visible = entry.isIntersecting;
      const active = document.activeElement;
      if (visible && active && dockRef.current?.contains(active)) {
        const target = active.matches('.go') ? '.btn-sos' : '.logo-link';
        focusAfterHide.current = document.querySelector<HTMLElement>(`.site-header ${target}`);
      }
      setDemoVisible(visible);
    });
    observer.observe(demo);
    return () => observer.disconnect();
  }, [hideDuringDemo]);

  useLayoutEffect(() => {
    if (!demoVisible) return;
    focusAfterHide.current?.focus({ preventScroll: true });
    focusAfterHide.current = null;
  }, [demoVisible]);

  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    let width = document.documentElement.clientWidth;
    let fullHeight = viewport.height;
    let frame = 0;

    const update = () => {
      const currentWidth = document.documentElement.clientWidth;
      if (currentWidth !== width) {
        width = currentWidth;
        fullHeight = viewport.height;
      }
      if (viewport.scale !== 1) return;
      fullHeight = Math.max(fullHeight, viewport.height);
      const editing = document.activeElement?.matches(
        'textarea, [contenteditable="true"], input:not([type]), input:is([type="number"], [type="text"], [type="search"], [type="tel"], [type="email"], [type="url"], [type="password"])',
      );
      // Browser toolbars can resize the viewport without opening the keyboard.
      setKeyboardOpen(Boolean(editing && fullHeight - viewport.height > 120));
    };
    const schedule = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(update);
    };
    viewport.addEventListener('resize', schedule);
    document.addEventListener('focusin', schedule);
    document.addEventListener('focusout', schedule);
    return () => {
      cancelAnimationFrame(frame);
      viewport.removeEventListener('resize', schedule);
      document.removeEventListener('focusin', schedule);
      document.removeEventListener('focusout', schedule);
    };
  }, []);

  return (
    <nav ref={dockRef} className="dock" hidden={keyboardOpen} data-demo-visible={demoVisible} aria-label={t('MobileDock.label')}>
      <a
        className="item"
        href={homeHref}
        aria-current={homeActive ? 'page' : undefined}
      >
        <span className="sd" aria-hidden="true" />
        {t('MobileDock.home')}
      </a>
      <button
        type="button"
        className="btn btn-green go"
        aria-haspopup="dialog"
        onClick={(e) => onOpenSos(e.currentTarget)}
      >
        <span className="stop sm" aria-hidden="true" />
        <span className="dock-label">{t('MobileDock.sos')}</span>
      </button>
      <a
        className="item"
        href={workspaceHref}
        onClick={() => {
          onOpenWorkspace?.();
          metrica?.goal('start_on_site');
        }}
      >
        <span className="sd" aria-hidden="true" />
        {t('MobileDock.progress')}
      </a>
    </nav>
  );
}
