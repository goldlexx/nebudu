import { getCurrentLanguage, t } from '../i18n/locale.ts';
import { localeHref, type LandingPageKey } from '../i18n/paths.ts';
import { metrica } from '../metrica.ts';

interface SectionStripProps {
  currentPage?: LandingPageKey;
  variant: 'home' | 'landing';
  workspaceHref?: string;
  onWorkspaceClick?: () => void;
}

const SECTION_LINKS = [
  { key: 'smoke', label: 'LandingLayout.smokeNav' },
  { key: 'drink', label: 'LandingLayout.drinkNav' },
  { key: 'tyaga', label: 'LandingLayout.craving' },
  { key: 'android', label: 'Header.android' },
] as const;

export function SectionStrip({
  currentPage,
  variant,
  workspaceHref,
  onWorkspaceClick,
}: SectionStripProps) {
  const language = getCurrentLanguage();
  const navClass = variant === 'home'
    ? 'section-strip section-strip--home'
    : 'section-strip section-strip--landing';

  return (
    <nav className={navClass} aria-label={t('Header.sectionsNav')}>
      <div className="container section-strip-inner">
        {SECTION_LINKS.map((item) => (
          <a
            key={item.key}
            className="section-strip-link"
            href={localeHref(language, item.key)}
            aria-current={item.key === currentPage ? 'page' : undefined}
          >
            {t(item.label)}
          </a>
        ))}
        {workspaceHref && (
          <a
            className="section-strip-link section-strip-workspace"
            href={workspaceHref}
            onClick={() => {
              onWorkspaceClick?.();
              metrica?.goal('start_on_site');
            }}
          >
            {t('Header.workspace')}
          </a>
        )}
      </div>
    </nav>
  );
}
