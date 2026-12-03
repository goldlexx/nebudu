interface SupportSectionProps {
  onOpenSos: (trigger: HTMLElement) => void;
}

export function SupportSection({ onOpenSos }: SupportSectionProps) {
  return (
    <section className="section" id="support">
      <div className="container">
        <div className="sos-band">
          <div>
            <span className="badge sos-badge">
              <span className="stop sm" aria-hidden="true" />
              Всегда под рукой
            </span>
            <h2>
              Тяга сейчас?
              <br />
              Переждите <span className="nowrap">волну<i className="stop" aria-hidden="true" /></span>
            </h2>
            <p>
              Желание часто ослабевает через несколько минут. Не нужно решать всё навсегда —
              достаточно сделать спокойную паузу прямо сейчас: подышать, запустить таймер и
              перечитать свои причины.
            </p>
            <button
              type="button"
              className="btn btn-green"
              onClick={(e) => onOpenSos(e.currentTarget)}
            >
              Открыть помощь при тяге
            </button>
          </div>
          <button
            type="button"
            className="sos-dot"
            aria-label="Тяга сейчас. Пауза на 5 минут"
            onClick={(e) => onOpenSos(e.currentTarget)}
          >
            <span>Тяга<br />{' '}сейчас</span>{' '}
            <small>Пауза на 5 минут</small>
          </button>
        </div>
      </div>
    </section>
  );
}
