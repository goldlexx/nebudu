import type { RefObject } from 'react';
import { TELEGRAM_DRINK_BOT } from '../content/siteContent';
import { t } from '../i18n/locale.ts';
import { AlcoholSafety } from './AlcoholSafety';
import { ExternalLink } from './ExternalLink';
import { TelegramIcon } from './TelegramIcon';

export function DrinkTelegramDialog({ dialogRef }: { dialogRef: RefObject<HTMLDialogElement | null> }) {
  return (
    <dialog
      ref={dialogRef}
      className="telegram-dialog"
      aria-labelledby="telegram-dialog-title"
      aria-describedby="telegram-dialog-warning"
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
        <h3 id="telegram-dialog-title">{t('App.alcoholTelegramTitle')}</h3>
      </div>
      <div className="d-body">
        <AlcoholSafety id="telegram-dialog-warning" />
        <form method="dialog" className="btns">
          <button type="submit" className="btn">{t('App.cancel')}</button>
          <ExternalLink
            className="btn btn-ink"
            href={TELEGRAM_DRINK_BOT.url}
            onClick={() => dialogRef.current?.close()}
          >
            <TelegramIcon />{t('App.alcoholTelegram')}
          </ExternalLink>
        </form>
      </div>
    </dialog>
  );
}
