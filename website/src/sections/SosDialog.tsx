import { t } from '../i18n/locale.ts';
import { useEffect, useRef } from 'react';
import { EMERGENCY_HELP } from '../content/siteContent';
import { SosExercise } from '../components/SosExercise';

interface SosDialogProps {
  open: boolean;
  onClose: () => void;
  personalReasons?: readonly string[];
  workspaceBasePath?: string;
  onNavigateWorkspace?: () => void;
}

export function SosDialog({
  open,
  onClose,
  personalReasons,
  workspaceBasePath = '',
  onNavigateWorkspace,
}: SosDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.showModal();
      if (bodyRef.current) bodyRef.current.scrollTop = 0;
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
        if (!dialog || e.target !== dialog) return;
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
          {t('SosDialog.title')}<span>{t('SosDialog.titleEnd')}<i className="stop" aria-hidden="true" /></span>
        </h3>
        <button
          type="button"
          className="btn btn-round"
          id="closeSos"
          aria-label={t('SosDialog.close')}
          onClick={onClose}
        >
          ×
        </button>
      </div>
      <div className="d-body" ref={bodyRef}>
        <SosExercise
          active={open}
          personalReasons={personalReasons}
          workspaceBasePath={workspaceBasePath}
          onNavigateWorkspace={() => {
            onNavigateWorkspace?.();
            onClose();
          }}
        />
      </div>
      <p className="note d-emergency">{EMERGENCY_HELP}</p>
    </dialog>
  );
}
