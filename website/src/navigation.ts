import { t } from './i18n/locale.ts';
import { useSyncExternalStore } from 'react';

export const HOME_HREF = '#top';
export const WORKSPACE_HREF = '#workspace';

export const WORKSPACE_TABS = [
  { id: 'counter', label: t('navigation.counter') },
  { id: 'diary', label: t('navigation.diary') },
  { id: 'achievements', label: t('navigation.achievements') },
  { id: 'settings', label: t('navigation.settings') },
] as const;

export type WorkspaceTab = (typeof WORKSPACE_TABS)[number]['id'];

export function workspaceTabHref(tab: WorkspaceTab): string {
  return tab === 'counter' ? WORKSPACE_HREF : `${WORKSPACE_HREF}/${tab}`;
}

const hashListeners = new Set<() => void>();

export function navigateToHash(nextHash: string) {
  if (window.location.hash === nextHash) return;
  window.location.hash = nextHash;
  for (const listener of hashListeners) listener();
}

function subscribe(onChange: () => void) {
  hashListeners.add(onChange);
  window.addEventListener('hashchange', onChange);
  return () => {
    hashListeners.delete(onChange);
    window.removeEventListener('hashchange', onChange);
  };
}

function getHash() {
  return window.location.hash;
}

export function useSiteRoute() {
  const hash = useSyncExternalStore(subscribe, getHash, () => '');
  const isWorkspace = hash === WORKSPACE_HREF || hash.startsWith(`${WORKSPACE_HREF}/`);
  const tab = WORKSPACE_TABS.find(({ id }) => workspaceTabHref(id) === hash)?.id ?? 'counter';
  return { hash, isWorkspace, tab };
}
