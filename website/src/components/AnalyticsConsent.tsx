import { localeHref } from '../i18n/paths';
import { getCurrentLanguage, messageParts, t } from '../i18n/locale.ts';
import { useEffect, useRef, useState } from 'react';
import { metrica, metricaConsentKey } from '../metrica';

export function AnalyticsConsent() {
  const counter = metrica;
  const triggerRef = useRef<HTMLAnchorElement>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [consent, setConsent] = useState<ReturnType<NonNullable<typeof metrica>['getConsent']>>(null);

  const [storageWarning, setStorageWarning] = useState(false);

  useEffect(() => {
    if (!counter) return;
    const update = () => {
      setConsent(counter.getConsent());
      setStorageWarning(counter.hasStorageWarning());
    };
    const unsubscribe = counter.subscribe(update);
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
      unsubscribe();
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
        href={localeHref(getCurrentLanguage(), 'home', '#analytics-settings')}
        aria-haspopup="dialog"
        onClick={(event) => {
          if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
          event.preventDefault();
          dialogRef.current?.showModal();
        }}
      >
        {t('AnalyticsConsent.title')}
      </a>
      <dialog
        ref={dialogRef}
        className="privacy-dialog"
        aria-labelledby="analytics-title"
        onClick={(e) => {
          const dialog = dialogRef.current;
          if (!dialog || e.target !== dialog) return;
          const rect = dialog.getBoundingClientRect();
          const outside =
            e.clientX < rect.left ||
            e.clientX > rect.right ||
            e.clientY < rect.top ||
            e.clientY > rect.bottom;
          if (outside) dialog.close();
        }}
      >
        <div className="d-head">
          <h2 id="analytics-title">{t('AnalyticsConsent.title')}</h2>
        </div>
        <div className="d-body">
          <p className="d-lead">
            {messageParts('AnalyticsConsent.description', {
              terms: <a key="terms" href={localeHref(getCurrentLanguage(), 'privacy', '#analytics')}>{t('AnalyticsConsent.terms')}</a>,
            })}
          </p>
          <p role="status">{storageWarning ? t('AnalyticsConsent.storageWarning') : consent === 'allowed' ? t('AnalyticsConsent.enabled') : t('AnalyticsConsent.disabled')}</p>
          <div className="btns">
            <button type="button" className="btn" onClick={() => counter && setConsent(counter.setConsent('allowed'))}>{t('AnalyticsConsent.allow')}</button>
            <button type="button" className="btn" onClick={() => counter && setConsent(counter.setConsent('denied'))}>
              {consent === 'allowed' ? t('AnalyticsConsent.withdraw') : t('AnalyticsConsent.necessary')}
            </button>
          </div>
          <form method="dialog">
            <button type="submit" className="btn" autoFocus>{t('AnalyticsConsent.close')}</button>
          </form>
        </div>
      </dialog>
    </>
  );
}
