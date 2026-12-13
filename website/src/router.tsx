import type { ReactElement } from 'react';
import { App } from './App';
import { landingPageForPath } from './i18n/paths';
import { AndroidPage } from './pages/AndroidPage';
import { TrackLandingPage } from './pages/TrackLandingPage';
import { TyagaPage } from './pages/TyagaPage';

export function renderRouteElement(pathname: string): ReactElement {
  const page = landingPageForPath(pathname);
  if (page === 'smoke' || page === 'drink') return <TrackLandingPage track={page} />;
  if (page === 'tyaga') return <TyagaPage />;
  if (page === 'android') return <AndroidPage />;
  return <App />;
}
