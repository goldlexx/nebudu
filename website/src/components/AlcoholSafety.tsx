import { ALCOHOL_WARNING, EMERGENCY_HELP, EMERGENCY_DETAILS } from '../content/siteContent';

export function AlcoholSafety({ details = false }: { details?: boolean }) {
  return (
    <div className="alcohol-safety">
      <p className="warning">{ALCOHOL_WARNING}</p>
      {details && (
        <>
          <p className="note">{EMERGENCY_HELP}</p>
          <details className="tune">
            <summary>Важная информация</summary>
            <p className="note">{EMERGENCY_DETAILS}</p>
          </details>
        </>
      )}
    </div>
  );
}
