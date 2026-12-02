import { useEffect, useState } from 'react';
import { metrica, metricaConsentKey } from '../metrica';

export function AnalyticsConsent() {
  const counter = metrica;
  const [available, setAvailable] = useState(false);
  const [consent, setConsent] = useState<ReturnType<NonNullable<typeof metrica>['getConsent']>>(null);

  useEffect(() => {
    if (!counter) return;
    setAvailable(true);
    const update = () => setConsent(counter.getConsent());
    const onStorage = (event: StorageEvent) => {
      if (event.key === metricaConsentKey || event.key === null) update();
    };
    window.addEventListener('storage', onStorage);
    window.addEventListener('pageshow', update);
    update();
    return () => {
      window.removeEventListener('storage', onStorage);
      window.removeEventListener('pageshow', update);
    };
  }, [counter]);

  if (!available || !counter) return null;

  return (
    <section className="container analytics-consent" id="analytics-settings" aria-labelledby="analytics-title">
      <h2 id="analytics-title">Необязательная аналитика</h2>
      <p>
        С вашего разрешения Яндекс Метрика помогает нам понять, чем пользуются на публичной части сайта.
        Оператор — Юлдашев Руслан Хамзаевич. Для обращений — <a href="https://t.me/goldlexx" rel="noreferrer">@goldlexx</a>.
        Вы можете изменить выбор здесь в любое время. <a href="/privacy/#analytics">Условия согласия</a>
      </p>
      <p role="status">{consent === 'allowed' ? 'Вы разрешили аналитику.' : consent === 'denied' ? 'Выбраны только необходимые функции.' : ''}</p>
      <div className="analytics-consent-actions">
        <button type="button" className="btn" onClick={() => setConsent(counter.setConsent('allowed'))}>Разрешить аналитику</button>
        <button type="button" className="btn" onClick={() => setConsent(counter.setConsent('denied'))}>Только необходимые</button>
      </div>
    </section>
  );
}
