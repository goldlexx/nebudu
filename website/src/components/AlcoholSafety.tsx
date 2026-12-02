import { ALCOHOL_WARNING } from '../content/siteContent';

export function AlcoholSafety({ id }: { id?: string }) {
  return <p id={id} className="note alcohol-safety">{ALCOHOL_WARNING}</p>;
}
