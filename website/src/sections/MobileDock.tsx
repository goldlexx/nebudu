export type DockSectionId = 'tracker' | 'workspace';

interface MobileDockProps {
  activeSection: DockSectionId;
  onOpenSos: (trigger: HTMLElement) => void;
}

export function MobileDock({ activeSection, onOpenSos }: MobileDockProps) {
  return (
    <nav className="dock" aria-label="Быстрые действия">
      <a
        className="item"
        href="#tracker"
        aria-current={activeSection === 'tracker' ? 'true' : undefined}
      >
        <span className="sd" aria-hidden="true" />
        Путь
      </a>
      <button
        type="button"
        className="btn btn-green go"
        onClick={(e) => onOpenSos(e.currentTarget)}
      >
        <span className="stop sm" aria-hidden="true" />
        Тяга сейчас
      </button>
      <a
        className="item"
        href="#workspace"
        aria-current={activeSection === 'workspace' ? 'true' : undefined}
      >
        <span className="sd" aria-hidden="true" />
        Дневник
      </a>
    </nav>
  );
}
