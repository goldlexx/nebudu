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
        НЕ КУРЮ
      </button>
      <button type="button" aria-pressed={track === 'drink'} onClick={() => onChange('drink')}>
        НЕ ПЬЮ
      </button>
    </div>
  );
}
