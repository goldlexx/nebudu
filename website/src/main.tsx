import { StrictMode } from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';
import { renderRouteElement } from './router';
import { metrica, metricaConsentKey } from './metrica';
import { t } from './i18n/locale';

const root = document.getElementById('root')!;

// Pages cannot configure frame-ancestors. Do not mount the interactive app,
// open its local database or start analytics inside an embedded document.
if (window.self !== window.top) {
  const link = document.createElement('a');
  link.href = window.location.pathname;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  link.className = 'btn btn-ink';
  link.textContent = t('HeroSection.start');
  root.replaceChildren(link);
} else {
  if (metrica) {
    const syncMetrica = metrica.sync;
    window.addEventListener('hashchange', syncMetrica);
    window.addEventListener('pageshow', syncMetrica);
    window.addEventListener('storage', (event) => {
      if (event.key === metricaConsentKey || event.key === null) syncMetrica();
    });
    syncMetrica();
  }

  const app = (
    <StrictMode>
      {renderRouteElement(window.location.pathname)}
    </StrictMode>
  );

  if (root.hasChildNodes()) {
    hydrateRoot(root, app);
  } else {
    createRoot(root).render(app);
  }
}
