import type { ReactElement } from 'react';
import { App } from './App';
import { ruLandingPages } from './i18n/paths';
import { AndroidPage } from './pages/AndroidPage';
import { TrackLandingPage } from './pages/TrackLandingPage';
import { TyagaPage } from './pages/TyagaPage';

function normalizePathname(pathname: string): string {
  if (!pathname || pathname === '/') return '/';
  return pathname.endsWith('/') ? pathname : `${pathname}/`;
}

export function renderRouteElement(pathname: string): ReactElement {
  const normalized = normalizePathname(pathname);
  if (normalized === ruLandingPages.smoke) return <TrackLandingPage track="smoke" />;
  if (normalized === ruLandingPages.drink) return <TrackLandingPage track="drink" />;
  if (normalized === ruLandingPages.tyaga) return <TyagaPage />;
  if (normalized === ruLandingPages.android) return <AndroidPage />;
  return <App />;
}
