import { metrica } from '../metrica.ts';
import { resetSharedTimer } from '../model/sosTimer.ts';
import { clearTrackIntents } from './trackIntent.ts';

export function clearLocalContext(): boolean {
  const tracks = clearTrackIntents();
  const timer = resetSharedTimer();
  metrica?.setConsent('denied');
  return tracks && timer && !metrica?.hasStorageWarning();
}
