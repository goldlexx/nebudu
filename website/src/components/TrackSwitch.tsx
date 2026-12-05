import { t } from '../i18n/locale.ts';
import type { TrackId } from '../content/siteContent';

interface TrackSwitchProps {
  track: TrackId;
  onChange: (next: TrackId) => void;
  ariaLabel: string;
}

export function TrackSwitch({ track, onChange, ariaLabel }: TrackSwitchProps) {
  return (
    <div className="seg" role="group" aria-label={ariaLabel}>
      <button type="button" aria-pressed={track === 'smoke'} onClick={() => onChange('smoke')}>
        {t('siteContent.smoke')}
      </button>
      <button type="button" aria-pressed={track === 'drink'} onClick={() => onChange('drink')}>
        {t('siteContent.drink')}
      </button>
    </div>
  );
}
