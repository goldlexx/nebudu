import { getCurrentLanguage, t } from '../i18n/locale.ts';
import logoLight from '../assets/brand/logo-light.svg';
import logoDark from '../assets/brand/logo-dark.svg';
import type { ThemeChoice } from '../content/siteContent';

interface BrandMarkProps {
  theme?: ThemeChoice;
  className?: string;
}

export function BrandMark({ theme, className }: BrandMarkProps) {
  const english = getCurrentLanguage() === 'en';
  return (
    <picture>
      <source srcSet={english ? '/brand/logo-en-dark.svg' : logoDark} media={theme === 'dark' ? 'all' : theme === 'light' ? 'not all' : '(prefers-color-scheme: dark)'} />
      <img src={english ? '/brand/logo-en-light.svg' : logoLight} alt={t('BrandMark.name')} className={className} width={300} height={83} />
    </picture>
  );
}
