import { HOME_HREF, WORKSPACE_HREF } from '../navigation';

interface MobileDockProps {
  isWorkspace: boolean;
  onOpenSos: (trigger: HTMLElement) => void;
}

export function MobileDock({ isWorkspace, onOpenSos }: MobileDockProps) {
  return (
    <nav className="dock" aria-label="Быстрые действия">
      <a
        className="item"
        href={HOME_HREF}
        aria-current={isWorkspace ? undefined : 'page'}
      >
        <span className="sd" aria-hidden="true" />
        Главная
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
        href={WORKSPACE_HREF}
        aria-current={isWorkspace ? 'page' : undefined}
      >
        <span className="sd" aria-hidden="true" />
        Мой прогресс
      </a>
    </nav>
  );
}
