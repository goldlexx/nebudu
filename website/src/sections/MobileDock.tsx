import { t } from '../i18n/locale.ts';
import { HOME_HREF, WORKSPACE_HREF } from '../navigation';

interface MobileDockProps {
  onOpenSos: (trigger: HTMLElement) => void;
}

export function MobileDock({ onOpenSos }: MobileDockProps) {
  return (
    <nav className="dock" aria-label={t('MobileDock.label')}>
      <a
        className="item"
        href={HOME_HREF}
        aria-current="page"
      >
        <span className="sd" aria-hidden="true" />
        {t('MobileDock.home')}
      </a>
      <button
        type="button"
        className="btn btn-green go"
        onClick={(e) => onOpenSos(e.currentTarget)}
      >
        <span className="stop sm" aria-hidden="true" />
        {t('MobileDock.sos')}
      </button>
      <a
        className="item"
        href={WORKSPACE_HREF}
      >
        <span className="sd" aria-hidden="true" />
        {t('MobileDock.progress')}
      </a>
    </nav>
  );
}
