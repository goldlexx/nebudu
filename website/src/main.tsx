import { StrictMode } from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';
import { App } from './App';
import { metrica, metricaConsentKey } from './metrica';

if (metrica) {
  const syncMetrica = metrica.sync;
  window.addEventListener('hashchange', syncMetrica);
  window.addEventListener('pageshow', syncMetrica);
  window.addEventListener('storage', (event) => {
    if (event.key === metricaConsentKey || event.key === null) syncMetrica();
  });
  syncMetrica();
}

const root = document.getElementById('root')!;
const app = (
  <StrictMode>
    <App />
  </StrictMode>
);

if (root.hasChildNodes()) {
  hydrateRoot(root, app);
} else {
  createRoot(root).render(app);
}
