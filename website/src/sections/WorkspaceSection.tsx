import { format } from '../i18n/format';
import { getCurrentLanguage, messageParts, t } from '../i18n/locale.ts';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type Dispatch, type KeyboardEvent, type SetStateAction } from 'react';
import { HOME_HREF, WORKSPACE_TABS, navigateToHash, workspaceTabHref, type WorkspaceTab } from '../navigation';
import { PersonalReasons, type PersonalReasonActions } from './PersonalReasons';
import type { StorageMeta } from '../storage/personalDb';
import { CurrencyField } from '../components/CurrencyField';
import { expenseCurrencyLabel, expenseLimits, type Currency } from '../model/currency';
import { TrackSwitch } from '../components/TrackSwitch';
import { AlcoholSafety } from '../components/AlcoholSafety';
import { MILESTONES, WEB_EXPORT_NOTICE, type TrackId } from '../content/siteContent';
import { pluralizeDays } from '../model/demo';
import {
  JOURNAL_NOTE_MAX_LENGTH,
  PERSONAL_CIGARETTES_LIMITS,
  buildExportPayload,
  computePersonalProgress,
  getCounterExpense,
  kopecksToInputRubles,
  parseLocalDateTimeToUtcIso,
  parseOptionalInt,
  parseOptionalRublesToKopecks,
  previewStartCorrection,
  toLocalDateKey,
  utcIsoToLocalParts,
  type CounterBaseInput,
  type JournalEntryV1,
  type JournalMood,
  type PersonalSnapshotV1,
  type StartCorrectionPreview,
} from '../model/personal';

export type WorkspaceStorageStatus = 'loading' | 'ready' | 'unavailable' | 'corrupt';

export interface JournalMutationResponse {
  status: 'saved' | 'conflict' | 'reset_conflict' | 'error';
  latestSnapshot?: PersonalSnapshotV1;
  error?: string;
}

interface JournalDraft {
  mood: JournalMood | null;
  note: string;
  baseEntry: JournalEntryV1 | undefined;
}

export type JournalDrafts = Record<string, JournalDraft>;

interface WorkspaceSectionProps extends PersonalReasonActions {
  activeTab: WorkspaceTab;
  snapshot: PersonalSnapshotV1;
  storageMeta: StorageMeta;
  nowMs: number;
  resetGeneration: number;
  drafts: JournalDrafts;
  setDrafts: Dispatch<SetStateAction<JournalDrafts>>;
  storageStatus: WorkspaceStorageStatus;
  storageError: string | null;
  saveStatusMessage: string | null;
  hasCorruptBackup: boolean;
  onTrackChange: (track: TrackId) => void;
  onStartCounter: (
    track: TrackId,
    startedAtIso: string,
    base: CounterBaseInput,
  ) => Promise<boolean>;
  onUpdateBase: (
    track: TrackId,
    base: CounterBaseInput,
  ) => Promise<boolean>;
  onConfirmStartCorrection: (track: TrackId, newStartedAtIso: string) => Promise<boolean>;
  onConfirmRestart: (track: TrackId, restartAtIso: string) => Promise<boolean>;
  onSaveJournalEntry: (
    track: TrackId,
    dateKey: string,
    mood: JournalMood,
    note: string,
    baseEntry: JournalEntryV1 | undefined,
  ) => Promise<JournalMutationResponse>;
  onDeleteJournalEntry: (
    track: TrackId,
    dateKey: string,
    baseEntry: JournalEntryV1 | undefined,
  ) => Promise<JournalMutationResponse>;
  onDeleteTrackData: (track: TrackId) => Promise<boolean>;
  onDeleteAllData: () => Promise<boolean>;
  onDownloadCorruptBackup: () => void;
  onResetCorruptStorage: () => Promise<boolean>;
}

const WEEKDAYS = [t('WorkspaceSection.mon'), t('WorkspaceSection.tue'), t('WorkspaceSection.wed'), t('WorkspaceSection.thu'), t('WorkspaceSection.fri'), t('WorkspaceSection.sat'), t('WorkspaceSection.sun')] as const;

type CounterActionPanel = 'none' | 'correct' | 'base' | 'restart';
type DataConfirmPanel = 'none' | 'delete_track' | 'delete_all' | 'reset_corrupt';
type CounterField = 'date' | 'time' | 'cigs' | 'pack' | 'weekly';
type CounterError = { error: string; fields: CounterField[] };

function fieldFeedback(error: CounterError | null, field: CounterField, errorId: string, hintId?: string) {
  const invalid = error?.fields.includes(field);
  return {
    'aria-invalid': invalid || undefined,
    'aria-describedby': [hintId, invalid ? errorId : undefined].filter(Boolean).join(' ') || undefined,
  };
}

function startDateError(date: string, time: string, error: string): CounterError {
  return { error, fields: !date ? ['date'] : !time ? ['time'] : ['date', 'time'] };
}

const MOOD_LABELS: Record<JournalMood, string> = {
  good: t('WorkspaceSection.calm'),
  hard: t('WorkspaceSection.difficult'),
  slip: t('WorkspaceSection.relapse'),
};

function formatLocalDateTime(iso: string): string {
  return format.date(iso, {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatLocalDate(iso: string): string {
  return format.date(iso, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function StartDateFields({
  prefix, date, time, maxDate, minDate, error, onDate, onTime,
}: {
  prefix: string;
  date: string;
  time: string;
  maxDate: string;
  minDate?: string;
  error: CounterError | null;
  onDate: (value: string) => void;
  onTime: (value: string) => void;
}) {
  const chosen = parseLocalDateTimeToUtcIso(date, time, Infinity);
  const formatId = `${prefix}StartFormat`;
  const errorId = `${prefix}StartError`;
  return (
    <div className="grid2">
      <label className="field">
        {t('WorkspaceSection.date')}
        <input
          id={`${prefix}StartDate`}
          type="date"
          min={minDate}
          max={maxDate}
          value={date}
          onChange={(event) => onDate(event.target.value)}
          {...fieldFeedback(error, 'date', errorId, formatId)}
          required
        />
      </label>
      <label className="field">
        {t('WorkspaceSection.time')}
        <input
          id={`${prefix}StartTime`}
          type="time"
          value={time}
          onChange={(event) => onTime(event.target.value)}
          {...fieldFeedback(error, 'time', errorId, formatId)}
          required
        />
      </label>
      <p className="note pack-size" id={formatId}>
        {chosen.ok ? t('WorkspaceSection.selectedDate', { date: formatLocalDateTime(chosen.iso) }) : t('WorkspaceSection.localTime')}
      </p>
    </div>
  );
}

export default function WorkspaceSection({
  activeTab,
  snapshot,
  storageMeta,
  nowMs,
  resetGeneration,
  drafts,
  setDrafts,
  storageStatus,
  storageError,
  saveStatusMessage,
  hasCorruptBackup,
  onTrackChange,
  onStartCounter,
  onUpdateBase,
  onConfirmStartCorrection,
  onConfirmRestart,
  onSaveJournalEntry,
  onDeleteJournalEntry,
  onDeleteTrackData,
  onDeleteAllData,
  onDownloadCorruptBackup,
  onResetCorruptStorage,
  onAddReason,
  onUpdateReason,
  onDeleteReason,
}: WorkspaceSectionProps) {
  const track = snapshot.settings.activeTrack;
  const isSmoke = track === 'smoke';
  const trackLabel = isSmoke ? t('siteContent.smoke') : t('siteContent.drink');
  const trackState = isSmoke ? snapshot.tracks.smoke : snapshot.tracks.drink;
  const progress = useMemo(
    () => computePersonalProgress(track, trackState, nowMs),
    [track, trackState, nowMs],
  );

  const todayKey = useMemo(() => toLocalDateKey(new Date(nowMs)), [nowMs]);
  const [selectedDateKey, setSelectedDateKey] = useState<string>(todayKey);
  const tabsRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);

  useLayoutEffect(() => {
    titleRef.current?.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    const viewport = window.visualViewport;
    const scroller = document.getElementById('siteScroll');
    if (!viewport || !scroller) return;

    let revealTimer: number | undefined;
    const revealFocusedField = () => {
      const field = document.activeElement;
      if (!(field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement) ||
          !field.closest('#workspace')) return;

      const nested = getComputedStyle(scroller).overflowY === 'auto';
      const scrollBox = scroller.getBoundingClientRect();
      const tabs = tabsRef.current?.parentElement;
      const tabsBottom = tabs && getComputedStyle(tabs).position === 'sticky'
        ? tabs.getBoundingClientRect().bottom : 0;
      const top = Math.max(nested ? scrollBox.top : 0, tabsBottom, viewport.offsetTop) + 4;
      const bottom = Math.min(nested ? scrollBox.bottom : Infinity, viewport.offsetTop + viewport.height) - 4;
      const fieldBox = field.getBoundingClientRect();
      const submit = field.form?.querySelector('button[type="submit"]')?.getBoundingClientRect();
      const end = submit && submit.bottom - fieldBox.top <= bottom - top
        ? Math.max(fieldBox.bottom, submit.bottom)
        : fieldBox.bottom;
      const delta = end > bottom ? Math.min(end - bottom, Math.max(0, fieldBox.top - top)) : Math.min(0, fieldBox.top - top);
      if (delta) (nested ? scroller : window).scrollBy({ top: delta, behavior: 'instant' });
    };

    const fitVisualViewport = () => {
      const field = document.activeElement;
      const editing = (field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement)
        && scroller.contains(field);
      const mobile = window.matchMedia('(max-width: 920px)').matches;
      const fit = mobile && editing && viewport.scale === 1;
      scroller.classList.toggle('workspace-short', fit && viewport.height <= 500);
      scroller.classList.toggle('workspace-tight', fit && viewport.height <= 160);
      window.clearTimeout(revealTimer);
      if (fit) {
        revealTimer = window.setTimeout(revealFocusedField, 120);
      }
    };
    viewport.addEventListener('resize', fitVisualViewport);
    scroller.addEventListener('focusin', fitVisualViewport);
    return () => {
      viewport.removeEventListener('resize', fitVisualViewport);
      scroller.removeEventListener('focusin', fitVisualViewport);
      scroller.classList.remove('workspace-short', 'workspace-tight');
      window.clearTimeout(revealTimer);
    };
  }, []);

  const nowParts = utcIsoToLocalParts(new Date(nowMs).toISOString());

  const [diaryMessage, setDiaryMessage] = useState<string | null>(null);
  const [diaryError, setDiaryError] = useState<string | null>(null);
  const [diaryConflictKey, setDiaryConflictKey] = useState<string | null>(null);
  const [diaryDeleteTarget, setDiaryDeleteTarget] = useState<{ key: string; entry: JournalEntryV1 } | null>(null);
  const diarySavePendingRef = useRef(false);
  const [isDiarySaving, setIsDiarySaving] = useState(false);

  // Черновик формы старта (только для ещё не запущенного направления)
  const [startDate, setStartDate] = useState(nowParts.dateYmd);
  const [startTime, setStartTime] = useState(nowParts.timeHm);
  const [cigsDraft, setCigsDraft] = useState('');
  const defaultCurrency = getCurrentLanguage() === 'en' ? 'USD' : 'RUB';
  const [currencyDraft, setCurrencyDraft] = useState<Currency>(defaultCurrency);
  const currency = expenseCurrencyLabel(currencyDraft);
  const limits = expenseLimits(currencyDraft, 'personal');
  const [packDraft, setPackDraft] = useState('');
  const [weeklyDraft, setWeeklyDraft] = useState('');
  const [formError, setFormError] = useState<CounterError | null>(null);

  // Панели управления запущенным счётчиком и удалением данных
  const [actionPanel, setActionPanel] = useState<CounterActionPanel>('none');
  const [dataPanel, setDataPanel] = useState<DataConfirmPanel>('none');
  const [editDate, setEditDate] = useState(nowParts.dateYmd);
  const [editTime, setEditTime] = useState(nowParts.timeHm);
  const [correctionPreview, setCorrectionPreview] = useState<StartCorrectionPreview | null>(null);
  const [actionError, setActionError] = useState<CounterError | null>(null);
  const [dataStatus, setDataStatus] = useState<string | null>(null);
  const [reasonFormGeneration, setReasonFormGeneration] = useState(0);

  // Полный сброс черновиков и UI-подпанелей при удалении всех данных (в этой или другой вкладке)
  useEffect(() => {
    if (resetGeneration === 0) return;
    setDiaryMessage(null);
    setDiaryError(null);
    setDiaryConflictKey(null);
    setDiaryDeleteTarget(null);
    setActionPanel('none');
    setDataPanel('none');
    setCorrectionPreview(null);
    setFormError(null);
    setActionError(null);
    const now = utcIsoToLocalParts(new Date().toISOString());
    setSelectedDateKey(now.dateYmd);
    setStartDate(now.dateYmd);
    setStartTime(now.timeHm);
  }, [resetGeneration]);

  // Сброс открытой подпанели счётчика и статусов только при смене направления
  useEffect(() => {
    const curParts = utcIsoToLocalParts(new Date().toISOString());
    setDiaryDeleteTarget(null);
    setActionPanel('none');
    setDataPanel('none');
    setCorrectionPreview(null);
    setFormError(null);
    setActionError(null);
    setDiaryMessage(null);
    setDiaryError(null);
    setStartDate(curParts.dateYmd);
    setStartTime(curParts.timeHm);
  }, [track]);

  useEffect(() => {
    if (activeTab !== 'diary') setDiaryDeleteTarget(null);
    if (activeTab === 'settings') return;
    setDataPanel('none');
    setActionPanel((panel) => panel === 'restart' ? 'none' : panel);
  }, [activeTab]);

  const syncExpenseDraft = useCallback(() => {
    const { counter } = trackState;
    const expense = getCounterExpense(counter);
    setCurrencyDraft(counter.startedAt !== null || expense.hundredths !== null || counter.foreignExpense
      ? expense.currency : defaultCurrency);
    if ('cigarettesPerDay' in counter) {
      setCigsDraft(counter.cigarettesPerDay === null ? '' : String(counter.cigarettesPerDay));
      setPackDraft(kopecksToInputRubles(expense.hundredths));
    } else {
      setWeeklyDraft(kopecksToInputRubles(expense.hundredths));
    }
  }, [trackState, defaultCurrency]);

  useEffect(syncExpenseDraft, [syncExpenseDraft, resetGeneration]);

  const changeCurrency = (next: Currency) => {
    setCurrencyDraft(next);
    setPackDraft('');
    setWeeklyDraft('');
    setFormError(null);
    setActionError(null);
  };

  const cells = useMemo(() => {
    const today = new Date(nowMs);
    today.setHours(0, 0, 0, 0);
    const monOffset = (today.getDay() + 6) % 7;
    const start = new Date(today);
    start.setDate(today.getDate() - monOffset - 28);
    return Array.from({ length: 35 }, (_, i) => {
      const date = new Date(start);
      date.setDate(start.getDate() + i);
      const key = toLocalDateKey(date);
      return { date, key, isToday: key === todayKey, isFuture: key > todayKey };
    });
  }, [nowMs, todayKey]);

  // Если выбранный день вышел за окно 5 недель (после полуночи) или стал будущим — переходим на сегодня
  useEffect(() => {
    const found = cells.find((c) => c.key === selectedDateKey);
    if (!found || found.isFuture) {
      setSelectedDateKey(todayKey);
    }
  }, [cells, selectedDateKey, todayKey]);

  const selectedCell = cells.find((c) => c.key === selectedDateKey) ?? cells.find((c) => c.isToday) ?? cells[0];
  const selectedLabel = format.date(selectedCell.date, {
    day: 'numeric',
    month: 'long',
    weekday: 'short',
  });

  const draftKey = `${track}:${selectedDateKey}`;
  const savedEntry = trackState.journal[selectedDateKey];
  const activeDraft = drafts[draftKey];
  const currentMood = activeDraft ? activeDraft.mood : (savedEntry?.mood ?? null);
  const currentNote: string = activeDraft ? activeDraft.note : (savedEntry?.note ?? '');
  const isConflictOnSelected = diaryConflictKey === draftKey;

  const updateDraft = (nextMood: JournalMood | null, nextNote: string) => {
    setDiaryDeleteTarget(null);
    setDiaryError(null);
    setDiaryMessage(null);
    setDrafts((prev) => {
      const existing = prev[draftKey];
      return {
        ...prev,
        [draftKey]: {
          mood: nextMood,
          note: nextNote,
          baseEntry: existing ? existing.baseEntry : savedEntry,
        },
      };
    });
  };

  const handleTabKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const last = WORKSPACE_TABS.length - 1;
    const nextIndex = {
      ArrowLeft: index === 0 ? last : index - 1,
      ArrowRight: index === last ? 0 : index + 1,
      Home: 0,
      End: last,
    }[event.key];
    if (nextIndex === undefined) return;

    event.preventDefault();
    const next = WORKSPACE_TABS[nextIndex].id;
    navigateToHash(workspaceTabHref(next));
    tabsRef.current?.querySelector<HTMLButtonElement>(`#tab-${next}`)?.focus();
  };

  const handleDiarySubmit = async (e: React.FormEvent, forceOverwrite = false) => {
    e.preventDefault();
    if (!currentMood || diarySavePendingRef.current) return;
    setDiaryDeleteTarget(null);
    setDiaryError(null);
    setDiaryMessage(null);

    if (storageStatus === 'unavailable' || storageStatus === 'corrupt') {
      setDiaryError(
        storageError ?? t('WorkspaceSection.journalUnavailable'),
      );
      return;
    }

    const baseEntry = forceOverwrite
      ? savedEntry
      : activeDraft
        ? activeDraft.baseEntry
        : savedEntry;

    diarySavePendingRef.current = true;
    setIsDiarySaving(true);
    let res: JournalMutationResponse;
    try {
      res = await onSaveJournalEntry(track, selectedDateKey, currentMood, currentNote, baseEntry);
    } catch {
      setDiaryError(t('WorkspaceSection.journalSaveFailed'));
      return;
    } finally {
      diarySavePendingRef.current = false;
      setIsDiarySaving(false);
    }

    if (res.status === 'saved') {
      setDiaryConflictKey(null);
      const storedEntry = res.latestSnapshot?.tracks[track].journal[selectedDateKey];
      setDrafts((prev) => {
        const newerDraft = prev[draftKey];
        if (newerDraft && newerDraft !== activeDraft) {
          return { ...prev, [draftKey]: { ...newerDraft, baseEntry: storedEntry } };
        }
        const next = { ...prev };
        delete next[draftKey];
        return next;
      });
      setDiaryMessage(
        currentMood === 'slip'
          ? t('WorkspaceSection.relapseSaved')
          : t('WorkspaceSection.journalSaved'),
      );
    } else if (res.status === 'conflict') {
      setDiaryConflictKey(draftKey);
      setDiaryError(
        t('WorkspaceSection.diaryConflict'),
      );
    } else if (res.status === 'reset_conflict') {
      setDiaryConflictKey(null);
      setDiaryError(
        t('WorkspaceSection.diaryStaleSave'),
      );
    } else {
      setDiaryError(res.error ?? t('WorkspaceSection.journalSaveFailed'));
    }
  };

  const handleDiaryDelete = async () => {
    if (!diaryDeleteTarget || diaryDeleteTarget.key !== draftKey || diarySavePendingRef.current) return;
    setDiaryDeleteTarget(null);
    setDiaryError(null);
    setDiaryMessage(null);
    diarySavePendingRef.current = true;
    setIsDiarySaving(true);
    let res: JournalMutationResponse;
    try {
      res = await onDeleteJournalEntry(track, selectedDateKey, diaryDeleteTarget.entry);
    } catch {
      setDiaryError(t('WorkspaceSection.diaryDeleteFailed'));
      return;
    } finally {
      diarySavePendingRef.current = false;
      setIsDiarySaving(false);
    }

    if (res.status === 'saved') {
      setDiaryConflictKey(null);
      setDrafts((prev) => {
        const next = { ...prev };
        delete next[draftKey];
        return next;
      });
      setDiaryMessage(t('WorkspaceSection.diaryDeleted'));
    } else if (res.status === 'conflict') {
      setDiaryConflictKey(draftKey);
      setDiaryError(
        t('WorkspaceSection.diaryDeleteConflict'),
      );
    } else if (res.status === 'reset_conflict') {
      setDiaryConflictKey(null);
      setDiaryError(t('WorkspaceSection.removedInOtherTab'));
    } else {
      setDiaryError(res.error ?? t('WorkspaceSection.diaryDeleteFailed'));
    }
  };

  const handleDiscardConflictDraft = () => {
    setDrafts((prev) => {
      const next = { ...prev };
      delete next[draftKey];
      return next;
    });
    setDiaryConflictKey(null);
    setDiaryError(null);
    setDiaryMessage(t('WorkspaceSection.useOtherVersion'));
  };

  const handleExportJson = () => {
    setDataStatus(null);
    if (storageStatus === 'corrupt') {
      onDownloadCorruptBackup();
      return;
    }
    const payload = buildExportPayload(snapshot, Date.now());
    const json = JSON.stringify(payload, null, 2);
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `nebudu-export-${todayKey}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    setDataStatus(t('WorkspaceSection.exportReady'));
  };

  const handleConfirmDeleteTrack = async () => {
    setDataStatus(null);
    const ok = await onDeleteTrackData(track);
    if (ok) {
      setDrafts((prev) => {
        const next: Record<string, JournalDraft> = {};
        for (const [k, v] of Object.entries(prev)) {
          if (!k.startsWith(`${track}:`)) next[k] = v;
        }
        return next;
      });
      setDiaryConflictKey(null);
      setDiaryMessage(null);
      setDiaryError(null);
      setActionPanel('none');
      setDataPanel('none');
      setReasonFormGeneration((generation) => generation + 1);
      setDataStatus(t('WorkspaceSection.trackDeleted', { value: isSmoke ? t('siteContent.smoke') : t('siteContent.drink') }));
    }
  };

  const handleConfirmDeleteAll = async () => {
    setDataStatus(null);
    const ok = await onDeleteAllData();
    if (ok) {
      setDataPanel('none');
      setDataStatus(t('WorkspaceSection.allDeleted'));
    }
  };

  const parseBaseDraft = (form: HTMLFormElement) => {
    const invalidBase = (field: CounterField, error: string) =>
      ({ ok: false as const, error, fields: [field] });
    for (const field of ['cigs', 'pack', 'weekly'] as const) {
      const input = form.elements.namedItem(field);
      if (input instanceof HTMLInputElement && input.validity.badInput) {
        return invalidBase(field, field === 'cigs' ? t('WorkspaceSection.integerRequired') : t('WorkspaceSection.moneyRequired'));
      }
    }
    const saved = getCounterExpense(trackState.counter);
    const savedHundredths = saved.currency === currencyDraft ? saved.hundredths : null;
    const raw = isSmoke ? packDraft : weeklyDraft;
    if (saved.hundredths !== null && saved.currency !== currencyDraft && !raw.trim()) {
      return invalidBase(isSmoke ? 'pack' : 'weekly', t('currency.newAmount'));
    }
    const foreignExpense = (hundredths: number | null): CounterBaseInput['foreignExpense'] =>
      currencyDraft === 'RUB' ? undefined : { currency: currencyDraft, hundredths };
    if (isSmoke) {
      const cigsRes = parseOptionalInt(
        cigsDraft,
        PERSONAL_CIGARETTES_LIMITS.min,
        PERSONAL_CIGARETTES_LIMITS.max,
      );
      if (!cigsRes.ok) return invalidBase('cigs', t('WorkspaceSection.cigarettesError', { error: cigsRes.error }));
      const packRes = parseOptionalRublesToKopecks(packDraft, limits.pack, currencyDraft, savedHundredths);
      if (!packRes.ok) return invalidBase('pack', t('WorkspaceSection.packError', { error: packRes.error }));
      if ((cigsRes.value === null) !== (packRes.value === null)) {
        return {
          ok: false as const,
          error:
            t('WorkspaceSection.incompleteExpenses'),
          fields: [cigsRes.value === null ? 'cigs' : 'pack'] satisfies CounterField[],
        };
      }
      return {
        ok: true as const,
        base: {
          cigsPerDay: cigsRes.value,
          packPriceKopecks: currencyDraft === 'RUB' ? packRes.value : null,
          foreignExpense: foreignExpense(packRes.value),
        },
      };
    }

    const weeklyRes = parseOptionalRublesToKopecks(weeklyDraft, limits.weekly, currencyDraft, savedHundredths);
    if (!weeklyRes.ok) {
      return invalidBase('weekly', t('WorkspaceSection.weeklyError', { error: weeklyRes.error }));
    }
    return {
      ok: true as const,
      base: {
        weeklySpendKopecks: currencyDraft === 'RUB' ? weeklyRes.value : null,
        foreignExpense: foreignExpense(weeklyRes.value),
      },
    };
  };

  const handleStartSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setFormError(null);

    if (storageStatus === 'unavailable' || storageStatus === 'corrupt') {
      setFormError({
        error: storageError ?? t('WorkspaceSection.counterUnavailable'),
        fields: [],
      });
      return;
    }

    const parsedDt = parseLocalDateTimeToUtcIso(startDate, startTime, Date.now());
    if (!parsedDt.ok) {
      setFormError(startDateError(startDate, startTime, parsedDt.error));
      return;
    }

    const baseRes = parseBaseDraft(e.currentTarget);
    if (!baseRes.ok) {
      setFormError(baseRes);
      return;
    }

    await onStartCounter(track, parsedDt.iso, baseRes.base);
  };

  const openCorrectionPanel = () => {
    const parts = progress.startedAt
      ? utcIsoToLocalParts(progress.startedAt)
      : utcIsoToLocalParts(new Date().toISOString());
    setEditDate(parts.dateYmd);
    setEditTime(parts.timeHm);
    setCorrectionPreview(null);
    setActionError(null);
    setActionPanel((prev) => (prev === 'correct' ? 'none' : 'correct'));
  };

  const openBasePanel = () => {
    setActionError(null);
    syncExpenseDraft();
    setActionPanel((prev) => (prev === 'base' ? 'none' : 'base'));
  };

  const openRestartPanel = () => {
    const parts = utcIsoToLocalParts(new Date().toISOString());
    setEditDate(parts.dateYmd);
    setEditTime(parts.timeHm);
    setActionError(null);
    setActionPanel((prev) => (prev === 'restart' ? 'none' : 'restart'));
  };

  const handlePreviewCorrection = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setActionError(null);
    const parsedDt = parseLocalDateTimeToUtcIso(editDate, editTime, Date.now());
    if (!parsedDt.ok) {
      setCorrectionPreview(null);
      setActionError(startDateError(editDate, editTime, parsedDt.error));
      return;
    }
    if (parsedDt.iso === progress.startedAt) {
      setCorrectionPreview(null);
      setActionError({ error: t('WorkspaceSection.sameStart'), fields: ['date', 'time'] });
      return;
    }
    setCorrectionPreview(previewStartCorrection(trackState, parsedDt.iso, Date.now()));
  };

  const handleConfirmCorrection = async () => {
    if (!correctionPreview) return;
    setActionError(null);
    const ok = await onConfirmStartCorrection(track, correctionPreview.newStartedAt);
    if (ok) {
      setActionPanel('none');
      setCorrectionPreview(null);
    }
  };

  const handleSaveBase = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setActionError(null);
    const baseRes = parseBaseDraft(e.currentTarget);
    if (!baseRes.ok) {
      setActionError(baseRes);
      return;
    }
    const ok = await onUpdateBase(track, baseRes.base);
    if (ok) {
      setActionPanel('none');
    }
  };

  const handleConfirmRestartSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionError(null);
    const parsedDt = parseLocalDateTimeToUtcIso(editDate, editTime, Date.now());
    if (!parsedDt.ok) {
      setActionError(startDateError(editDate, editTime, parsedDt.error));
      return;
    }
    if (progress.startedAt && Date.parse(parsedDt.iso) < Date.parse(progress.startedAt)) {
      setActionError({ error: t('WorkspaceSection.restartBeforeStart'), fields: ['date', 'time'] });
      return;
    }
    const ok = await onConfirmRestart(track, parsedDt.iso);
    if (ok) {
      setActionPanel('none');
    }
  };

  const writesDisabled = storageStatus !== 'ready';
  const updateEditDate = (value: string) => {
    setEditDate(value);
    setActionError(null);
    setCorrectionPreview(null);
  };
  const updateEditTime = (value: string) => {
    setEditTime(value);
    setActionError(null);
    setCorrectionPreview(null);
  };

  return (
    <section className="section" id="workspace">
      <div className="container">
        <div className="ws-head">
          <a className="note workspace-home" href={HOME_HREF}>{t('WorkspaceSection.back')}</a>
          <h1 id="workspaceTitle" tabIndex={-1} ref={titleRef}>
            {t('WorkspaceSection.workspaceTitle')}<span className="nowrap">{t('WorkspaceSection.workspaceTitleEnd')}<i className="stop" aria-hidden="true" /></span>
          </h1>
          <p className="lead">{t('WorkspaceSection.lead')}</p>
          <TrackSwitch
            track={track}
            onChange={onTrackChange}
            ariaLabel={t('WorkspaceSection.direction')}
          />
        </div>

        <div className="workspace-tabs-bar" id="workspaceTabs">
          <div className="tabs" role="tablist" aria-label={t('WorkspaceSection.tabList')} ref={tabsRef}>
            {WORKSPACE_TABS.map(({ id, label }, index) => (
              <button
                key={id}
                type="button"
                role="tab"
                id={`tab-${id}`}
                aria-selected={activeTab === id}
                aria-controls={`panel-${id}`}
                tabIndex={activeTab === id ? 0 : -1}
                onClick={() => { navigateToHash(workspaceTabHref(id)); }}
                onKeyDown={(event) => handleTabKeyDown(event, index)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {storageError && (
          <p className="status-err workspace-status" role="alert">
            {storageError}
            {storageStatus === 'corrupt' && activeTab !== 'settings' && (
              <> <a href={workspaceTabHref('settings')}>{t('WorkspaceSection.openSettings')}</a></>
            )}
          </p>
        )}
        {saveStatusMessage && (
          <p className="status-ok workspace-status" id="saveStatusMessage" role="status">
            {saveStatusMessage}
          </p>
        )}

        <div
          className="panel"
          id="panel-counter"
          role="tabpanel"
          aria-labelledby="tab-counter"
          tabIndex={0}
          hidden={activeTab !== 'counter'}
        >
          <h2 className="panel-heading">{t('WorkspaceSection.counterTitle')}</h2>

          {storageStatus === 'loading' ? (
            <p className="note">{t('WorkspaceSection.loading')}</p>
          ) : !progress.hasStarted ? (
            <div className="personal-form" id="personalEmptyState">
              <div className="personal-readout">
                <div className="personal-dot is-empty" aria-hidden="true">
                  <span className="personal-dot-num">0</span>
                  <span className="personal-dot-word">{t('WorkspaceSection.notStarted')}</span>
                </div>
                <div className="personal-meta">
                  <p className="personal-elapsed">{t('WorkspaceSection.badgeNotStarted')}</p>
                  <p className="note">
                    {t('WorkspaceSection.startInstructions')}
                  </p>
                </div>
              </div>

              <form className="personal-form" noValidate onSubmit={handleStartSubmit} id="personalStartForm">
                <StartDateFields
                  prefix="personal" date={startDate} time={startTime} maxDate={nowParts.dateYmd}
                  error={formError}
                  onDate={(value) => { setStartDate(value); setFormError(null); }}
                  onTime={(value) => { setStartTime(value); setFormError(null); }}
                />

                <CurrencyField value={currencyDraft} onChange={changeCurrency} />
                <p className="note">{t('currency.hint')}</p>

                {isSmoke ? (
                  <div className="grid2">
                    <label className="field">
                      {t('WorkspaceSection.optionalCigarettes')}
                      <input
                        id="personalCigsInput"
                        name="cigs"
                        {...fieldFeedback(formError, 'cigs', 'personalStartError')}
                        type="number"
                        min={PERSONAL_CIGARETTES_LIMITS.min}
                        max={PERSONAL_CIGARETTES_LIMITS.max}
                        value={cigsDraft}
                        placeholder={t('WorkspaceSection.notSet')}
                        inputMode="numeric"
                        onChange={(e) => { setCigsDraft(e.target.value); setFormError(null); }}
                      />
                    </label>
                    <label className="field">
                      {t('WorkspaceSection.packPrice', { currency })}
                      <input
                        id="personalPackInput"
                        name="pack"
                        {...fieldFeedback(formError, 'pack', 'personalStartError', 'personalPackSize')}
                        type="number"
                        min={0}
                        max={limits.pack}
                        step="0.01"
                        value={packDraft}
                        placeholder={t('WorkspaceSection.notSet')}
                        inputMode="decimal"
                        onChange={(e) => { setPackDraft(e.target.value); setFormError(null); }}
                      />
                    </label>
                    <p className="note pack-size" id="personalPackSize">{t('WorkspaceSection.optionalPackSize')}</p>
                  </div>
                ) : (
                  <div className="grid2">
                    <label className="field">
                      {t('WorkspaceSection.optionalWeekly', { currency })}
                      <input
                        id="personalWeeklyInput"
                        name="weekly"
                        {...fieldFeedback(formError, 'weekly', 'personalStartError')}
                        type="number"
                        min={0}
                        max={limits.weekly}
                        step="0.01"
                        value={weeklyDraft}
                        placeholder={t('WorkspaceSection.notSet')}
                        inputMode="decimal"
                        onChange={(e) => { setWeeklyDraft(e.target.value); setFormError(null); }}
                      />
                    </label>
                  </div>
                )}

                {formError && (
                  <p className="status-err" id="personalStartError" role="alert">
                    {formError.error}
                  </p>
                )}

                {!isSmoke && <AlcoholSafety id="personalStartWarning" />}
                <div className="btns">
                  <button
                    type="submit"
                    className="btn btn-green"
                    id="startCounterBtn"
                    aria-describedby={isSmoke ? undefined : 'personalStartWarning'}
                    disabled={writesDisabled}
                  >
                    {t('WorkspaceSection.startCounter')}
                  </button>
                </div>
              </form>
            </div>
          ) : (
            <>
              <div className="personal-overview" id="personalActiveCounter">
                <div className="personal-readout">
                  <div
                    className="personal-dot"
                    role="img"
                    aria-label={t('WorkspaceSection.counterLabel', { fullDays: progress.elapsed.fullDays, daysWord: progress.daysWord, value: isSmoke ? t('WorkspaceSection.smokeSubtitle') : t('WorkspaceSection.drinkSubtitle') })}
                  >
                    <span className="personal-dot-num tabular" id="personalDaysValue">
                      {format.count(progress.elapsed.fullDays)}
                    </span>
                    <span className="personal-dot-word">{progress.daysWord}</span>
                  </div>

                  <div className="personal-meta">
                    <p className="personal-elapsed tabular" id="personalElapsedText">
                      {format.elapsed(progress.elapsed.fullDays, progress.daysWord, progress.elapsed.hours, progress.elapsed.minutes)}
                    </p>
                    <p className="note" id="personalStartedAtText">
                      {t('WorkspaceSection.startLabel', { date: formatLocalDateTime(progress.startedAt!) })}
                    </p>
                    <p className="note" id="personalNextMilestoneText">
                      {progress.nextMilestone
                        ? t('WorkspaceSection.nextMilestone', { label: progress.nextMilestone.label, remainingToNextDays: progress.remainingToNextDays, daysWord: pluralizeDays(progress.remainingToNextDays) })
                        : t('WorkspaceSection.afterYear')}
                    </p>
                  </div>
                </div>

                <dl className="personal-stats">
                  <div>
                    <dt>{t('WorkspaceSection.savings')}</dt>
                    <dd className="tabular money-value" data-long={(progress.savedFormatted?.length ?? 0) > 9} data-wide={(progress.savedFormatted?.length ?? 0) > 12} id="personalSavedValue">
                      {progress.savedFormatted ?? '—'}
                    </dd>
                  </div>
                  <div>
                    <dt>{isSmoke ? t('WorkspaceSection.avoided') : t('WorkspaceSection.unlockedMilestones')}</dt>
                    <dd className="tabular" id="personalSecondValue">
                      {isSmoke
                        ? (progress.avoidedFormatted ?? '—')
                        : t('WorkspaceSection.countOf', { count: progress.unlockedCount, total: MILESTONES.length })}
                    </dd>
                  </div>
                </dl>
              </div>

              {!progress.hasBase && (
                <p className="note">
                  {messageParts('WorkspaceSection.addExpensesText', {
                    link: <a key="settings" href={workspaceTabHref('settings')}>{t('WorkspaceSection.addExpenses')}</a>,
                  })}
                </p>
              )}

              <a className="btn btn-compact" href={workspaceTabHref('settings')}>
                {t('WorkspaceSection.configureCounter')}
              </a>
            </>
          )}
        </div>

        <div
          id="panel-diary"
          role="tabpanel"
          aria-labelledby="tab-diary"
          className="ws-grid"
          tabIndex={0}
          hidden={activeTab !== 'diary'}
        >
          <form className="panel" id="diaryForm" onSubmit={(e) => handleDiarySubmit(e, false)}>
            <div>
              <h2 className="panel-heading" id="selectedDayTitle">{selectedLabel}</h2>
              <p className="note">
                {savedEntry
                  ? t('WorkspaceSection.editDiary')
                  : t('WorkspaceSection.newDiary')}
              </p>
            </div>
            <div className="moods" role="group" aria-label={t('WorkspaceSection.moodLabel')}>
              <button
                type="button"
                className="mood"
                data-mood="good"
                aria-pressed={currentMood === 'good'}
                onClick={() => updateDraft('good', currentNote)}
              >
                <span className="sd good" aria-hidden="true" />
                {t('WorkspaceSection.calmChoice')}
              </button>
              <button
                type="button"
                className="mood"
                data-mood="hard"
                aria-pressed={currentMood === 'hard'}
                onClick={() => updateDraft('hard', currentNote)}
              >
                <span className="sd hard" aria-hidden="true" />
                {t('WorkspaceSection.difficultChoice')}
              </button>
              <button
                type="button"
                className="mood"
                data-mood="slip"
                aria-pressed={currentMood === 'slip'}
                onClick={() => updateDraft('slip', currentNote)}
              >
                <span className="sd slip" aria-hidden="true" />
                {t('WorkspaceSection.relapseChoice')}
              </button>
            </div>

            <label className="field">
              <span className="field-meta">
                <span>{t('WorkspaceSection.noteLabel')}</span>
                <span className="tabular">
                  {currentNote.length} / {JOURNAL_NOTE_MAX_LENGTH}
                </span>
              </span>
              <textarea
                id="diaryNote"
                maxLength={JOURNAL_NOTE_MAX_LENGTH}
                value={currentNote}
                placeholder={t('WorkspaceSection.notePlaceholder')}
                onChange={(e) => updateDraft(currentMood, e.target.value)}
              />
            </label>

            {diaryError && (
              <div className="status-err" id="diaryError" role="alert">
                <p>{diaryError}</p>
                {isConflictOnSelected && (
                  <div className="btns" style={{ marginTop: 10 }}>
                    <button
                      type="button"
                      className="btn btn-ink btn-compact"
                      id="conflictSaveMineBtn"
                      disabled={writesDisabled || isDiarySaving || !currentMood}
                      onClick={(e) => handleDiarySubmit(e, true)}
                    >
                      {t('WorkspaceSection.keepMine')}
                    </button>
                    <button
                      type="button"
                      className="btn btn-compact"
                      id="conflictUseRemoteBtn"
                      onClick={handleDiscardConflictDraft}
                    >
                      {t('WorkspaceSection.keepOther')}
                    </button>
                  </div>
                )}
              </div>
            )}

            <div className="btns">
              <button
                type="submit"
                className="btn btn-ink"
                id="saveDiaryBtn"
                disabled={writesDisabled || isDiarySaving || !currentMood}
              >
                {savedEntry ? t('WorkspaceSection.updateEntry') : t('WorkspaceSection.saveEntry')}
              </button>
              {savedEntry && diaryDeleteTarget?.key !== draftKey && (
                <button
                  type="button"
                  className="btn btn-delete"
                  id="deleteDiaryEntryBtn"
                  disabled={writesDisabled || isDiarySaving}
                  onClick={() => setDiaryDeleteTarget({ key: draftKey, entry: savedEntry })}
                >
                  {t('WorkspaceSection.deleteEntry')}
                </button>
              )}
            </div>

            {diaryDeleteTarget?.key === draftKey && (
              <div className="delete-confirm" role="group" aria-label={t('WorkspaceSection.confirmDeleteEntryGroup')}>
                <p className="warning">{t('WorkspaceSection.deleteEntryQuestion')}</p>
                <div className="btns">
                  <button type="button" className="btn btn-compact" autoFocus onClick={() => setDiaryDeleteTarget(null)}>
                    {t('WorkspaceSection.cancel')}
                  </button>
                  <button type="button" className="btn btn-delete btn-compact" disabled={writesDisabled || isDiarySaving} onClick={handleDiaryDelete}>
                    {t('WorkspaceSection.confirmDeleteEntry')}
                  </button>
                </div>
              </div>
            )}

            <p className="note" id="diaryStatus" role="status">
              {diaryMessage ??
                t('WorkspaceSection.relapseNote')}
            </p>
          </form>

          <div className="panel">
            <div className="panel-top">
              <h2 className="panel-heading">{t('WorkspaceSection.calendar')}</h2>
              <span className="tag" id="workspaceTrackTag">
                {isSmoke ? t('siteContent.smoke') : t('siteContent.drink')}
              </span>
            </div>
            <div className="cal" id="calendarGrid" role="group" aria-label={t('WorkspaceSection.calendarGroup')}>
              {WEEKDAYS.map((wd) => (
                <div key={wd} className="cal-wd">
                  {wd}
                </div>
              ))}
              {cells.map((cell) => {
                const entry = trackState.journal[cell.key];
                const dateHuman = format.date(cell.date, {
                  day: 'numeric',
                  month: 'long',
                });
                const stateLabel = entry ? MOOD_LABELS[entry.mood] : t('WorkspaceSection.noEntry');
                return (
                  <button
                    key={cell.key}
                    type="button"
                    className="cal-day"
                    data-date={cell.key}
                    data-state={entry ? entry.mood : ''}
                    aria-pressed={selectedDateKey === cell.key}
                    aria-current={cell.isToday ? 'date' : undefined}
                    disabled={cell.isFuture}
                    aria-label={t('WorkspaceSection.calendarDateLabel', { date: dateHuman, state: stateLabel })}
                    onClick={() => {
                      setDiaryDeleteTarget(null);
                      setSelectedDateKey(cell.key);
                      setDiaryError(null);
                      setDiaryMessage(null);
                    }}
                  >
                    {format.count(cell.date.getDate())}
                  </button>
                );
              })}
            </div>
            <div className="legend" aria-label={t('WorkspaceSection.calendarLegend')}>
              <span>
                <i className="sd good" aria-hidden="true" />
                {t('WorkspaceSection.calm')}
              </span>
              <span>
                <i className="sd hard" aria-hidden="true" />
                {t('WorkspaceSection.difficult')}
              </span>
              <span>
                <i className="sd slip" aria-hidden="true" />
                {t('WorkspaceSection.relapse')}
              </span>
              <span>
                <i className="sd" aria-hidden="true" />
                {t('WorkspaceSection.noEntry')}
              </span>
            </div>
          </div>
        </div>

        <div
          id="panel-achievements"
          role="tabpanel"
          aria-labelledby="tab-achievements"
          tabIndex={0}
          hidden={activeTab !== 'achievements'}
        >
          <div className="panel">
            <div className="panel-top">
              <div>
                <h2 className="panel-heading">{t('WorkspaceSection.achievementsTitle', { track: trackLabel })}</h2>
                <p className="note">
                  {progress.hasStarted
                    ? t('WorkspaceSection.achievementsLead')
                    : t('WorkspaceSection.achievementsEmpty')}
                </p>
              </div>
              <span className="tag tabular" id="unlockedSummary">
                {t('WorkspaceSection.unlocked', { count: t('WorkspaceSection.countOf', { count: progress.unlockedCount, total: progress.milestones.length }) })}
              </span>
            </div>

            {progress.hasStarted && progress.nextMilestone && (
              <p className="note next-achievement">
                {messageParts('WorkspaceSection.nextGoal', {
                  milestone: <strong key="milestone">{progress.nextMilestone.label}</strong>,
                  days: progress.remainingToNextDays,
                  daysWord: pluralizeDays(progress.remainingToNextDays),
                })}
              </p>
            )}

            <ol className="path path--achievements" id="achievementsPath" aria-label={t('WorkspaceSection.path')}>
              {progress.milestones.map((milestone) => {
                const itemClass = milestone.reached
                  ? 'reached'
                  : milestone.isNext
                    ? 'next'
                    : undefined;
                return (
                  <li key={milestone.id} className={itemClass} aria-current={milestone.isNext ? 'step' : undefined}>
                    <span className="node" aria-hidden="true" />
                    <strong>{milestone.label}</strong>
                    <span className="meta">
                      {milestone.reachedAt ? (
                        messageParts('WorkspaceSection.achieved', {
                          date: <time key="date" dateTime={milestone.reachedAt}>{formatLocalDate(milestone.reachedAt)}</time>,
                        })
                      ) : progress.hasStarted
                        ? t('WorkspaceSection.remainingDays', { remainingDays: milestone.remainingDays, daysWord: pluralizeDays(milestone.remainingDays) })
                        : t('WorkspaceSection.threshold', { days: milestone.days })}
                    </span>
                  </li>
                );
              })}
            </ol>

            {trackState.previousAttempts.length > 0 && (
              <div className="d-sec" id="previousAttemptsSection">
                <h3>{t('WorkspaceSection.history')}</h3>
                <p className="note">
                  {t('WorkspaceSection.historyDescription')}
                </p>
                <ul className="attempts-list">
                  {trackState.previousAttempts.map((attempt) => {
                    const count = Object.keys(attempt.achievements).length;
                    return (
                      <li key={attempt.id} className="attempt-item">
                        <div className="attempt-head">
                          <span>
                            {t('WorkspaceSection.attemptRange', {
                              started: formatLocalDate(attempt.startedAt), ended: formatLocalDate(attempt.endedAt),
                            })}
                          </span>
                          <span className="tabular">
                            {t('format.days', { days: attempt.daysCompleted, daysWord: pluralizeDays(attempt.daysCompleted) })}
                          </span>
                        </div>
                        <span className="note">
                          {t('WorkspaceSection.savedMilestones', { count: t('WorkspaceSection.countOf', { count, total: MILESTONES.length }) })}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
          </div>
        </div>

        <div
          className="workspace-settings"
          id="panel-settings"
          role="tabpanel"
          aria-labelledby="tab-settings"
          tabIndex={0}
          hidden={activeTab !== 'settings'}
        >
          {progress.hasStarted && (
            <section className="panel">
              <h2 className="panel-heading">{t('WorkspaceSection.settings')}</h2>
              <div className="btns">
                <button
                  type="button"
                  className="btn btn-compact"
                  id="toggleCorrectStartBtn"
                  onClick={openCorrectionPanel}
                  disabled={writesDisabled}
                >
                  {t('WorkspaceSection.correctDate')}
                </button>
                <button
                  type="button"
                  className="btn btn-compact"
                  id="toggleEditBaseBtn"
                  onClick={openBasePanel}
                  disabled={writesDisabled}
                >
                  {t('WorkspaceSection.budget')}
                </button>
                <button
                  type="button"
                  className="btn btn-compact"
                  id="toggleRestartBtn"
                  onClick={openRestartPanel}
                  disabled={writesDisabled}
                >
                  {t('WorkspaceSection.restart')}
                </button>
              </div>

              {actionPanel === 'correct' && (
                <form className="personal-subpanel" id="correctStartPanel" noValidate onSubmit={handlePreviewCorrection}>
                  <h3>{t('WorkspaceSection.correctionTitle')}</h3>
                  <p className="note">
                    {t('WorkspaceSection.correctionDescription')}
                  </p>
                  <StartDateFields
                    prefix="correct" date={editDate} time={editTime} maxDate={nowParts.dateYmd}
                    error={actionError} onDate={updateEditDate} onTime={updateEditTime}
                  />
                  {actionError && (
                    <p className="status-err" id="correctStartError" role="alert">
                      {actionError.error}
                    </p>
                  )}
                  {correctionPreview && (
                    <div className="warning" id="correctionPreviewBox">
                      {messageParts('WorkspaceSection.estimateText', {
                        heading: <strong key="heading">{t('WorkspaceSection.estimate')}</strong>,
                        previousDays: correctionPreview.previousDays,
                        previousDaysWord: pluralizeDays(correctionPreview.previousDays),
                        previousCount: correctionPreview.previousUnlockedCount,
                        newDays: correctionPreview.newDays,
                        newDaysWord: pluralizeDays(correctionPreview.newDays),
                        newCount: correctionPreview.newUnlockedCount,
                      })}
                    </div>
                  )}
                  <div className="btns">
                    <button
                      type="submit"
                      className="btn btn-compact"
                      id="previewCorrectionBtn"
                    >
                      {t('WorkspaceSection.calculateCorrection')}
                    </button>
                    {correctionPreview && (
                      <button
                        type="button"
                        className="btn btn-green btn-compact"
                        id="confirmCorrectionBtn"
                        onClick={handleConfirmCorrection}
                      >
                        {t('WorkspaceSection.confirmCorrection')}
                      </button>
                    )}
                    <button
                      type="button"
                      className="btn btn-compact"
                      onClick={() => setActionPanel('none')}
                    >
                      {t('WorkspaceSection.cancel')}
                    </button>
                  </div>
                </form>
              )}

              {actionPanel === 'base' && (
                <form className="personal-subpanel" id="editBasePanel" noValidate onSubmit={handleSaveBase}>
                  <h3>{t('WorkspaceSection.budgetTitle')}</h3>
                  <CurrencyField value={currencyDraft} onChange={changeCurrency} />
                  <p className="note">{t('currency.hint')}</p>
                  {isSmoke ? (
                    <div className="grid2">
                      <label className="field">
                        {t('WorkspaceSection.cigarettes')}
                        <input
                          id="editCigsInput"
                          name="cigs"
                          {...fieldFeedback(actionError, 'cigs', 'editBaseError')}
                          type="number"
                          min={PERSONAL_CIGARETTES_LIMITS.min}
                          max={PERSONAL_CIGARETTES_LIMITS.max}
                          value={cigsDraft}
                          placeholder={t('WorkspaceSection.notSet')}
                          inputMode="numeric"
                          onChange={(e) => { setCigsDraft(e.target.value); setActionError(null); }}
                        />
                      </label>
                      <label className="field">
                        {t('WorkspaceSection.packPrice', { currency })}
                        <input
                          id="editPackInput"
                          name="pack"
                          {...fieldFeedback(actionError, 'pack', 'editBaseError', 'editPackSize')}
                          type="number"
                          min={0}
                          max={limits.pack}
                          step="0.01"
                          value={packDraft}
                          placeholder={t('WorkspaceSection.notSet')}
                          inputMode="decimal"
                          onChange={(e) => { setPackDraft(e.target.value); setActionError(null); }}
                        />
                      </label>
                      <p className="note pack-size" id="editPackSize">{t('WorkspaceSection.packSize')}</p>
                    </div>
                  ) : (
                    <div className="grid2">
                      <label className="field">
                        {t('WorkspaceSection.weekly', { currency })}
                        <input
                          id="editWeeklyInput"
                          name="weekly"
                          {...fieldFeedback(actionError, 'weekly', 'editBaseError')}
                          type="number"
                          min={0}
                          max={limits.weekly}
                          step="0.01"
                          value={weeklyDraft}
                          placeholder={t('WorkspaceSection.notSet')}
                          inputMode="decimal"
                          onChange={(e) => { setWeeklyDraft(e.target.value); setActionError(null); }}
                        />
                      </label>
                    </div>
                  )}
                  {actionError && (
                    <p className="status-err" id="editBaseError" role="alert">
                      {actionError.error}
                    </p>
                  )}
                  <div className="btns">
                    <button type="submit" className="btn btn-green btn-compact" id="saveBaseBtn">
                      {t('WorkspaceSection.saveBudget')}
                    </button>
                    <button
                      type="button"
                      className="btn btn-compact"
                      onClick={() => setActionPanel('none')}
                    >
                      {t('WorkspaceSection.cancel')}
                    </button>
                  </div>
                </form>
              )}

              {actionPanel === 'restart' && (
                <form
                  className="personal-subpanel"
                  id="restartCounterPanel"
                  noValidate
                  onSubmit={handleConfirmRestartSubmit}
                >
                  <h3>{t('WorkspaceSection.confirmRestartTitle')}</h3>
                  <p className="note">
                    {t('WorkspaceSection.restartDescription', {
                      days: progress.elapsed.fullDays,
                      daysWord: progress.daysWord,
                      count: progress.unlockedCount,
                    })}
                  </p>
                  <StartDateFields
                    prefix="restart" date={editDate} time={editTime} maxDate={nowParts.dateYmd}
                    minDate={progress.startedAt ? utcIsoToLocalParts(progress.startedAt).dateYmd : undefined}
                    error={actionError} onDate={updateEditDate} onTime={updateEditTime}
                  />
                  {actionError && (
                    <p className="status-err" id="restartStartError" role="alert">
                      {actionError.error}
                    </p>
                  )}
                  {!isSmoke && <AlcoholSafety id="restartStartWarning" />}
                  <div className="btns">
                    <button
                      type="submit"
                      className="btn btn-ink btn-compact"
                      id="confirmRestartBtn"
                      aria-describedby={isSmoke ? undefined : 'restartStartWarning'}
                    >
                      {t('WorkspaceSection.confirmRestart')}
                    </button>
                    <button
                      type="button"
                      className="btn btn-compact"
                      onClick={() => setActionPanel('none')}
                    >
                      {t('WorkspaceSection.cancel')}
                    </button>
                  </div>
                </form>
              )}
            </section>
          )}
          <PersonalReasons
            key={`${track}:${resetGeneration}:${reasonFormGeneration}`}
            track={track}
            reasons={trackState.reasons}
            storageMeta={storageMeta}
            storageBlocked={writesDisabled}
            onAddReason={onAddReason}
            onUpdateReason={onUpdateReason}
            onDeleteReason={onDeleteReason}
          />
          <div className="panel" id="dataManagementCard">
            <div className="panel-top">
              <div>
                <h2 className="panel-heading">{t('WorkspaceSection.localData')}</h2>
                <p className="note">
                  {t('WorkspaceSection.localDataDescription')}
                </p>
              </div>
            </div>

            {storageStatus === 'corrupt' && (
              <div className="btns" style={{ marginTop: 10 }}>
                {hasCorruptBackup && (
                  <button
                    type="button"
                    className="btn btn-compact"
                    id="downloadCorruptBackupBtn"
                    onClick={onDownloadCorruptBackup}
                  >
                    {t('WorkspaceSection.downloadRaw')}
                  </button>
                )}
                <button
                  type="button"
                  className="btn btn-compact"
                  id="openCorruptResetBtn"
                  onClick={() => setDataPanel('reset_corrupt')}
                >
                  {t('WorkspaceSection.resetStorage')}
                </button>
              </div>
            )}
            {dataPanel === 'reset_corrupt' && (
              <div style={{ marginTop: 10 }}>
                <p className="note" style={{ marginBottom: 8 }}>
                  {t('WorkspaceSection.resetStorageDescription')}
                </p>
                <div className="btns">
                  <button
                    type="button"
                    className="btn btn-ink btn-compact"
                    id="confirmCorruptResetBtn"
                    onClick={async () => {
                      const ok = await onResetCorruptStorage();
                      if (ok) setDataPanel('none');
                    }}
                  >
                    {t('WorkspaceSection.confirmReset')}
                  </button>
                  <button
                    type="button"
                    className="btn btn-compact"
                    onClick={() => setDataPanel('none')}
                  >
                    {t('WorkspaceSection.cancel')}
                  </button>
                </div>
              </div>
            )}

            <div className="data-actions-grid">
              <div className="data-action-card">
                <h3>{t('WorkspaceSection.export')}</h3>
                <p className="note">
                  {t('WorkspaceSection.exportDescription', { notice: WEB_EXPORT_NOTICE })}
                </p>
                {storageStatus === 'unavailable' && (
                  <p className="note">{t('WorkspaceSection.exportUnavailable')}</p>
                )}
                <button
                  type="button"
                  className="btn btn-compact"
                  id="exportJsonBtn"
                  onClick={handleExportJson}
                  disabled={writesDisabled}
                >
                  {t('WorkspaceSection.downloadJson')}
                </button>
              </div>

              <div className="data-action-card">
                <h3>{t('WorkspaceSection.deleteTrack')}</h3>
                <p className="note">
                  {t('WorkspaceSection.deleteTrackDescription', { track: trackLabel })}
                </p>
                {dataPanel === 'delete_track' ? (
                  <div className="delete-confirm" id="deleteTrackConfirmPanel" role="group" aria-label={t('WorkspaceSection.deleteTrackGroup')}>
                    <p className="warning">{t('WorkspaceSection.deleteTrackWarning')}</p>
                    <div className="btns">
                      <button
                        type="button"
                        className="btn btn-compact"
                        autoFocus
                        onClick={() => setDataPanel('none')}
                      >
                        {t('WorkspaceSection.cancel')}
                      </button>
                      <button
                        type="button"
                        className="btn btn-delete btn-compact"
                        id="confirmDeleteTrackBtn"
                        onClick={handleConfirmDeleteTrack}
                        disabled={writesDisabled}
                      >
                        {t('WorkspaceSection.confirmDeleteTrack', { track: trackLabel })}
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    className="btn btn-delete btn-compact"
                    id="toggleDeleteTrackBtn"
                    onClick={() => setDataPanel('delete_track')}
                    disabled={writesDisabled}
                  >
                    {t('WorkspaceSection.deleteTrackButton', { track: trackLabel })}
                  </button>
                )}
              </div>

              <div className="data-action-card">
                <h3>{t('WorkspaceSection.deleteAll')}</h3>
                <p className="note">
                  {t('WorkspaceSection.deleteAllDescription')}
                </p>
                {dataPanel === 'delete_all' ? (
                  <div className="delete-confirm" id="deleteAllConfirmPanel" role="group" aria-label={t('WorkspaceSection.deleteAllGroup')}>
                    <p className="warning">{t('WorkspaceSection.deleteAllWarning')}</p>
                    <div className="btns">
                      <button
                        type="button"
                        className="btn btn-compact"
                        autoFocus
                        onClick={() => setDataPanel('none')}
                      >
                        {t('WorkspaceSection.cancel')}
                      </button>
                      <button
                        type="button"
                        className="btn btn-delete btn-compact"
                        id="confirmDeleteAllBtn"
                        onClick={handleConfirmDeleteAll}
                        disabled={storageStatus === 'unavailable'}
                      >
                        {t('WorkspaceSection.confirmDeleteAll')}
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    type="button"
                    className="btn btn-delete btn-compact"
                    id="toggleDeleteAllBtn"
                    onClick={() => setDataPanel('delete_all')}
                    disabled={storageStatus === 'unavailable'}
                  >
                    {t('WorkspaceSection.deleteAll')}
                  </button>
                )}
              </div>
            </div>

            {dataStatus && (
              <p className="status-ok" id="dataStatusMessage" role="status">
                {dataStatus}
              </p>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
