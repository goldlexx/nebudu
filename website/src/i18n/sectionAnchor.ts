import { useEffect, useState } from 'react';

export function detectVisibleSectionHash(sectionIds: readonly string[], currentHash: string): string {
  if (currentHash === '#workspace' || currentHash.startsWith('#workspace/')) {
    return currentHash;
  }
  if (typeof window === 'undefined') return currentHash;

  const headerBottom = document.querySelector('.site-header')?.getBoundingClientRect().bottom ?? 64;

  const hasExplicitHash = currentHash.startsWith('#') && currentHash.length > 1;
  if (hasExplicitHash) {
    const target = document.getElementById(currentHash.slice(1));
    if (target) {
      const rect = target.getBoundingClientRect();
      if (rect.bottom > headerBottom && rect.top < window.innerHeight * 0.75) {
        return currentHash;
      }
    }
    if (window.scrollY < 160) {
      return currentHash;
    }
  } else if (window.scrollY < 160) {
    return '';
  }

  let activeId = '';
  const threshold = headerBottom + 120;
  for (const id of sectionIds) {
    const el = document.getElementById(id);
    if (!el) continue;
    const rect = el.getBoundingClientRect();
    if (rect.top <= threshold && rect.bottom > headerBottom) {
      activeId = id;
    }
  }

  return activeId ? `#${activeId}` : (hasExplicitHash ? currentHash : '');
}

export function useSectionLanguageHash(sectionIds: readonly string[], currentHash: string): string {
  const [scrollState, setScrollState] = useState({ base: currentHash, detected: currentHash });
  const sectionKey = sectionIds.join(',');
  const isWorkspaceHash = currentHash === '#workspace' || currentHash.startsWith('#workspace/');

  useEffect(() => {
    setScrollState({ base: currentHash, detected: currentHash });
  }, [currentHash]);

  useEffect(() => {
    if (typeof window === 'undefined' || isWorkspaceHash) return;
    const ids = sectionKey ? sectionKey.split(',') : [];
    let raf = 0;

    const update = () => {
      raf = 0;
      const base = window.location.hash || currentHash;
      const next = detectVisibleSectionHash(ids, base);
      setScrollState((prev) => (prev.base === currentHash && prev.detected === next ? prev : { base: currentHash, detected: next }));
    };

    const onScroll = () => {
      if (raf) return;
      raf = window.requestAnimationFrame(update);
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      if (raf) window.cancelAnimationFrame(raf);
    };
  }, [sectionKey, currentHash, isWorkspaceHash]);

  if (isWorkspaceHash) return currentHash;
  return scrollState.base === currentHash ? scrollState.detected : currentHash;
}
