import { useEffect, useRef, useState } from 'react';
import { metrica, metricaConsentKey } from '../metrica';

export function AnalyticsConsent() {
  const counter = metrica;
  const triggerRef = useRef<HTMLAnchorElement>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [consent, setConsent] = useState<ReturnType<NonNullable<typeof metrica>['getConsent']>>(null);

  useEffect(() => {
    if (!counter) return;
    const update = () => setConsent(counter.getConsent());
    const openFromLink = () => {
      const dialog = dialogRef.current;
      if (window.location.hash === '#analytics-settings' && dialog && !dialog.open) {
        triggerRef.current?.focus();
        dialog.showModal();
      }
    };
    const onStorage = (event: StorageEvent) => {
      if (event.key === metricaConsentKey || event.key === null) update();
    };
    window.addEventListener('storage', onStorage);
    window.addEventListener('pageshow', update);
    window.addEventListener('hashchange', openFromLink);
    update();
    openFromLink();
    return () => {
      window.removeEventListener('storage', onStorage);
      window.removeEventListener('pageshow', update);
      window.removeEventListener('hashchange', openFromLink);
    };
  }, [counter]);

  return (
    <>
      <a
        ref={triggerRef}
        id="analytics-settings"
        className="privacy-link"
        href="/#analytics-settings"
        aria-haspopup="dialog"
        onClick={(event) => {
          if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
          event.preventDefault();
          dialogRef.current?.showModal();
        }}
      >
        Настройки конфиденциальности
      </a>
      <dialog ref={dialogRef} className="privacy-dialog" aria-labelledby="analytics-title">
        <div className="d-head">
          <h2 id="analytics-title">Настройки конфиденциальности</h2>
        </div>
        <div className="d-body">
          <p className="d-lead">
            С вашего разрешения Яндекс Метрика помогает нам понять, чем пользуются на публичной части сайта.
            Вы можете изменить выбор в любое время. <a href="/privacy/#analytics">Условия согласия</a>
          </p>
          <p role="status">{consent === 'allowed' ? 'Вы разрешили аналитику.' : 'Аналитика выключена.'}</p>
          <div className="btns">
            <button type="button" className="btn" onClick={() => counter && setConsent(counter.setConsent('allowed'))}>Разрешить аналитику</button>
            <button type="button" className="btn" onClick={() => counter && setConsent(counter.setConsent('denied'))}>
              {consent === 'allowed' ? 'Отозвать согласие' : 'Только необходимые'}
            </button>
          </div>
          <form method="dialog">
            <button type="submit" className="btn" autoFocus>Закрыть</button>
          </form>
        </div>
      </dialog>
    </>
  );
}
