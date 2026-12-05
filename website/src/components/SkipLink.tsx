import { t } from '../i18n/locale.ts';
import type { MouseEvent } from 'react';

export function SkipLink({ target }: { target: string }) {
  const skip = (event: MouseEvent<HTMLAnchorElement>) => {
    const main = document.getElementById(target);
    if (!main) return;
    event.preventDefault();
    main.focus({ preventScroll: true });
    main.scrollIntoView({ block: 'start', behavior: 'instant' });
  };

  return <a className="skip-link btn btn-ink" href={`#${target}`} onClick={skip}>{t('SkipLink.skip')}</a>;
}
