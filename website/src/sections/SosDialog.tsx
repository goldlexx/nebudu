import { useEffect, useRef } from 'react';
import { DEFAULT_REASONS } from '../content/siteContent';

interface SosDialogProps {
  open: boolean;
  onClose: () => void;
}

export function SosDialog({ open, onClose }: SosDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  return (
    <dialog
      ref={dialogRef}
      id="sosDialog"
      aria-labelledby="sosTitle"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        const dialog = dialogRef.current;
        if (!dialog) return;
        const rect = dialog.getBoundingClientRect();
        const outside =
          e.clientX < rect.left ||
          e.clientX > rect.right ||
          e.clientY < rect.top ||
          e.clientY > rect.bottom;
        if (outside) onClose();
      }}
    >
      <div className="d-head">
        <h3 id="sosTitle">
          Один момент за раз<i className="stop" aria-hidden="true" />
        </h3>
        <button
          type="button"
          className="btn btn-round"
          aria-label="Закрыть окно"
          onClick={onClose}
        >
          ×
        </button>
      </div>
      <div className="d-body">
        <p className="d-lead">
          Попробуйте мягкий вдох на 4 секунды и спокойный выдох на 6 секунд. Не задерживайте
          дыхание; остановитесь, если почувствуете головокружение.
        </p>
        <div className="breath">
          <div className="breath-dot" aria-live="polite">
            Готовы?
          </div>
        </div>
        <div className="btns">
          <button type="button" className="btn btn-green" disabled>
            Начать дыхание
          </button>
          <button type="button" className="btn" disabled>
            Пауза
          </button>
        </div>

        <div className="d-sec">
          <div className="note">Таймер отсрочки, 5 минут</div>
          <div className="timer tabular">05:00</div>
          <div className="btns">
            <button type="button" className="btn btn-ink" disabled>
              Запустить 5 минут
            </button>
            <button type="button" className="btn" disabled>
              Сбросить
            </button>
          </div>
        </div>

        <div className="d-sec">
          <h3 className="d-subhead">Ваши причины</h3>
          <ul className="reasons">
            {DEFAULT_REASONS.map((reason) => (
              <li key={reason}>{reason}</li>
            ))}
          </ul>
          <form className="reason-form" onSubmit={(e) => e.preventDefault()}>
            <label className="sr-only" htmlFor="reasonInput">
              Добавить свою причину
            </label>
            <input
              id="reasonInput"
              type="text"
              maxLength={80}
              placeholder="Добавить свою причину"
              readOnly
            />
            <button type="submit" className="btn btn-compact" disabled>
              Добавить
            </button>
          </form>
          <p className="note">
            Таймер и сохранение личных причин подключаются на пятом этапе.
          </p>
        </div>

        <div className="warning">
          При судорогах, галлюцинациях, сильной спутанности сознания или угрозе жизни немедленно
          обратитесь за экстренной медицинской помощью (112).
        </div>
      </div>
    </dialog>
  );
}
