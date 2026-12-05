import { t } from '../i18n/locale.ts';
import type { ComponentPropsWithoutRef } from 'react';
import { TELEGRAM_DRINK_BOT, TELEGRAM_SMOKE_BOT } from '../content/siteContent';
import { metrica } from '../metrica';

export function ExternalLink({ children, onClick, ...props }: ComponentPropsWithoutRef<'a'>) {
  return (
    <a {...props} target="_blank" rel="noopener noreferrer" onClick={(event) => {
      onClick?.(event);
      if (!event.defaultPrevented && (props.href === TELEGRAM_SMOKE_BOT.url || props.href === TELEGRAM_DRINK_BOT.url)) {
        metrica?.goal('telegram_open');
      }
    }}>
      {children}<span className="sr-only">{t('ExternalLink.newTab')}</span>
    </a>
  );
}
