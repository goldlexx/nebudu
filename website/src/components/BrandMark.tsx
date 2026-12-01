import logoLight from '../assets/brand/logo-light.svg';
import logoDark from '../assets/brand/logo-dark.svg';
import type { ThemeChoice } from '../content/siteContent';

interface BrandMarkProps {
  theme: ThemeChoice;
  className?: string;
}

export function BrandMark({ theme, className }: BrandMarkProps) {
  return <img src={theme === 'dark' ? logoDark : logoLight} alt="Не буду." className={className} />;
}
