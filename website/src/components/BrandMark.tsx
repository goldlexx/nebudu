import logoLight from '../assets/brand/logo-light.svg';
import logoDark from '../assets/brand/logo-dark.svg';
import logoTaglineLight from '../assets/brand/logo-tagline-light.svg';
import logoTaglineDark from '../assets/brand/logo-tagline-dark.svg';
import type { ThemeChoice } from '../content/siteContent';

interface BrandMarkProps {
  theme: ThemeChoice;
  withTagline?: boolean;
  className?: string;
}

export function BrandMark({ theme, withTagline = false, className }: BrandMarkProps) {
  const src = withTagline
    ? theme === 'dark'
      ? logoTaglineDark
      : logoTaglineLight
    : theme === 'dark'
      ? logoDark
      : logoLight;

  const alt = withTagline ? 'Не буду. Моя жизнь. Мой выбор.' : 'Не буду.';

  return <img src={src} alt={alt} className={className} />;
}
