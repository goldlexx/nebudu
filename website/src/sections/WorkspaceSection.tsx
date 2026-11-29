import { useEffect, useMemo, useRef, useState } from 'react';
import { TrackSwitch } from '../components/TrackSwitch';
import { MILESTONES, type TrackId } from '../content/siteContent';
import { DEMO_LIMITS, pluralizeDays } from '../model/demo';
import {
  JOURNAL_NOTE_MAX_LENGTH,
  buildExportPayload,
  computePersonalProgress,
  kopecksToInputRubles,
  parseLocalDateTimeToUtcIso,
  parseOptionalInt,
  parseOptionalRublesToKopecks,
  previewStartCorrection,
  toLocalDateKey,
  utcIsoToLocalParts,
  type DrinkTrackStateV1,
  type JournalEntryV1,
  type JournalMood,
  type PersonalSnapshotV1,
  type SmokeTrackStateV1,
  type StartCorrectionPreview,
} from '../model/personal';

export type WorkspaceStorageStatus = 'loading' | 'ready' | 'unavailable' | 'corrupt';

export interface JournalMutationResponse {
  status: 'saved' | 'conflict' | 'reset_conflict' | 'error';
  latestSnapshot?: PersonalSnapshotV1;
  error?: string;
}

interface JournalDraft {
  mood: JournalMood;
  note: string;
  baseEntry: JournalEntryV1 | undefined;
}

interface WorkspaceSectionProps {
  snapshot: PersonalSnapshotV1;
  nowMs: number;
  resetGeneration: number;
  storageStatus: WorkspaceStorageStatus;
  storageError: string | null;
  saveStatusMessage: string | null;
  hasCorruptBackup: boolean;
  onTrackChange: (track: TrackId) => void;
  onStartCounter: (
    track: TrackId,
    startedAtIso: string,
    base: {
      cigsPerDay?: number | null;
      packPriceKopecks?: number | null;
      weeklySpendKopecks?: number | null;
    },
  ) => Promise<boolean>;
  onUpdateBase: (
    track: TrackId,
    base: {
      cigsPerDay?: number | null;
      packPriceKopecks?: number | null;
      weeklySpendKopecks?: number | null;
    },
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

const WEEKDAYS = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'] as const;

type CounterActionPanel = 'none' | 'correct' | 'base' | 'restart';
type DataConfirmPanel = 'none' | 'delete_track' | 'delete_all' | 'reset_corrupt';

const MOOD_LABELS: Record<JournalMood, string> = {
  good: 'Спокойно',
  hard: 'Было трудно',
  slip: 'Срыв — часть пути',
};

function formatLocalDateTime(iso: string): string {
  return new Date(iso).toLocaleString('ru-RU', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatLocalDate(iso: string): string {
  return new Date(iso).toLocaleDateString('ru-RU', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function WorkspaceSection({
  snapshot,
  nowMs,
  resetGeneration,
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
}: WorkspaceSectionProps) {
  const track = snapshot.settings.activeTrack;
  const isSmoke = track === 'smoke';
  const trackState = isSmoke ? snapshot.tracks.smoke : snapshot.tracks.drink;
  const progress = useMemo(
    () => computePersonalProgress(track, trackState, nowMs),
    [track, trackState, nowMs],
  );

  const [activeTab, setActiveTab] = useState<'diary' | 'stats'>('diary');
  const todayKey = useMemo(() => toLocalDateKey(new Date(nowMs)), [nowMs]);
  const [selectedDateKey, setSelectedDateKey] = useState<string>(todayKey);
  const tabDiaryRef = useRef<HTMLButtonElement>(null);
  const tabStatsRef = useRef<HTMLButtonElement>(null);

  const nowParts = utcIsoToLocalParts(new Date(nowMs).toISOString());

  // Черновики дневника привязаны к направлению и дате (`${track}:${dateKey}`)
  const [drafts, setDrafts] = useState<Record<string, JournalDraft>>({});
  const [diaryMessage, setDiaryMessage] = useState<string | null>(null);
  const [diaryError, setDiaryError] = useState<string | null>(null);
  const [diaryConflictKey, setDiaryConflictKey] = useState<string | null>(null);

  // Черновик формы старта (только для ещё не запущенного направления)
  const [startDate, setStartDate] = useState(nowParts.dateYmd);
  const [startTime, setStartTime] = useState(nowParts.timeHm);
  const [cigsDraft, setCigsDraft] = useState('');
  const [packDraft, setPackDraft] = useState('');
  const [weeklyDraft, setWeeklyDraft] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  // Панели управления запущенным счётчиком и удалением данных
  const [actionPanel, setActionPanel] = useState<CounterActionPanel>('none');
  const [dataPanel, setDataPanel] = useState<DataConfirmPanel>('none');
  const [editDate, setEditDate] = useState(nowParts.dateYmd);
  const [editTime, setEditTime] = useState(nowParts.timeHm);
  const [correctionPreview, setCorrectionPreview] = useState<StartCorrectionPreview | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [dataStatus, setDataStatus] = useState<string | null>(null);

  // Полный сброс черновиков и UI-подпанелей при удалении всех данных (в этой или другой вкладке)
  useEffect(() => {
    if (resetGeneration === 0) return;
    setDrafts({});
    setDiaryMessage(null);
    setDiaryError(null);
    setDiaryConflictKey(null);
    setActionPanel('none');
    setDataPanel('none');
    setCorrectionPreview(null);
    setFormError(null);
    setActionError(null);
    setSelectedDateKey(toLocalDateKey(new Date()));
  }, [resetGeneration]);

  // Сброс открытой подпанели счётчика и статусов только при смене направления
  useEffect(() => {
    const curParts = utcIsoToLocalParts(new Date().toISOString());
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

  // Синхронизация черновиков параметров расчёта при переключении направления или сбросе счётчика
  useEffect(() => {
    if (isSmoke) {
      const c = (trackState as SmokeTrackStateV1).counter;
      setCigsDraft(c.cigarettesPerDay !== null ? String(c.cigarettesPerDay) : '');
      setPackDraft(kopecksToInputRubles(c.packPriceKopecks));
    } else {
      const c = (trackState as DrinkTrackStateV1).counter;
      setWeeklyDraft(kopecksToInputRubles(c.weeklySpendKopecks));
    }
  }, [track, isSmoke, progress.hasStarted, trackState]);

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
  const selectedLabel = selectedCell.date.toLocaleDateString('ru-RU', {
    day: 'numeric',
    month: 'long',
    weekday: 'short',
  });

  const draftKey = `${track}:${selectedDateKey}`;
  const savedEntry = trackState.journal[selectedDateKey];
  const activeDraft = drafts[draftKey];
  const currentMood: JournalMood = activeDraft ? activeDraft.mood : (savedEntry?.mood ?? 'good');
  const currentNote: string = activeDraft ? activeDraft.note : (savedEntry?.note ?? '');
  const isConflictOnSelected = diaryConflictKey === draftKey;

  const updateDraft = (nextMood: JournalMood, nextNote: string) => {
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

  const handleTabKeyDown = (tab: 'diary' | 'stats', key: string) => {
    if (key !== 'ArrowRight' && key !== 'ArrowLeft') return;
    const next = tab === 'diary' ? 'stats' : 'diary';
    setActiveTab(next);
    (next === 'diary' ? tabDiaryRef : tabStatsRef).current?.focus();
  };

  const handleDiarySubmit = async (e: React.FormEvent, forceOverwrite = false) => {
    e.preventDefault();
    setDiaryError(null);
    setDiaryMessage(null);

    if (storageStatus === 'unavailable' || storageStatus === 'corrupt') {
      setDiaryError(
        storageError ?? 'Локальное хранилище недоступно — сохранить запись сейчас нельзя.',
      );
      return;
    }

    const baseEntry = forceOverwrite
      ? savedEntry
      : activeDraft
        ? activeDraft.baseEntry
        : savedEntry;

    const res = await onSaveJournalEntry(
      track,
      selectedDateKey,
      currentMood,
      currentNote,
      baseEntry,
    );

    if (res.status === 'saved') {
      setDiaryConflictKey(null);
      setDrafts((prev) => {
        const next = { ...prev };
        delete next[draftKey];
        return next;
      });
      setDiaryMessage(
        currentMood === 'slip'
          ? 'Отмечено без осуждения. Счётчик не сброшен автоматически — весь ваш опыт остаётся с вами.'
          : 'Запись сохранена на этом устройстве.',
      );
    } else if (res.status === 'conflict') {
      setDiaryConflictKey(draftKey);
      setDiaryError(
        'Эта запись изменилась в другой вкладке. Ваш черновик сохранён — выберите, какую версию оставить.',
      );
    } else if (res.status === 'reset_conflict') {
      setDiaryConflictKey(null);
      setDiaryError(
        'Данные были удалены в другой вкладке. Сохранение отклонено, чтобы не восстановить удалённое состояние.',
      );
    } else {
      setDiaryError(res.error ?? 'Не удалось сохранить запись.');
    }
  };

  const handleDiaryDelete = async () => {
    setDiaryError(null);
    setDiaryMessage(null);
    if (!savedEntry) return;

    const baseEntry = activeDraft ? activeDraft.baseEntry : savedEntry;
    const res = await onDeleteJournalEntry(track, selectedDateKey, baseEntry);

    if (res.status === 'saved') {
      setDiaryConflictKey(null);
      setDrafts((prev) => {
        const next = { ...prev };
        delete next[draftKey];
        return next;
      });
      setDiaryMessage('Запись за выбранный день удалена.');
    } else if (res.status === 'conflict') {
      setDiaryConflictKey(draftKey);
      setDiaryError(
        'Эта запись уже изменилась в другой вкладке. Проверьте обновлённый вариант и выберите действие.',
      );
    } else if (res.status === 'reset_conflict') {
      setDiaryConflictKey(null);
      setDiaryError('Данные были удалены в другой вкладке.');
    } else {
      setDiaryError(res.error ?? 'Не удалось удалить запись.');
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
    setDiaryMessage('Принята актуальная версия из другой вкладки.');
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
    setDataStatus('Файл экспорта сформирован из сохранённых данных (без черновиков и демо).');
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
      setDataPanel('none');
      setDataStatus(`Данные направления «${isSmoke ? 'НЕ КУРЮ' : 'НЕ ПЬЮ'}» удалены.`);
    }
  };

  const handleConfirmDeleteAll = async () => {
    setDataStatus(null);
    const ok = await onDeleteAllData();
    if (ok) {
      setDataPanel('none');
      setDataStatus('Все локальные данные и настройки на этом устройстве удалены.');
    }
  };

  const parseBaseDraft = () => {
    if (isSmoke) {
      const cigsRes = parseOptionalInt(
        cigsDraft,
        DEMO_LIMITS.cigsPerDay.min,
        DEMO_LIMITS.cigsPerDay.max,
      );
      if (!cigsRes.ok) return { ok: false as const, error: `Сигареты в день: ${cigsRes.error}` };
      const packRes = parseOptionalRublesToKopecks(packDraft, DEMO_LIMITS.packPriceRub.max);
      if (!packRes.ok) return { ok: false as const, error: `Стоимость пачки сигарет: ${packRes.error}` };
      if ((cigsRes.value === null) !== (packRes.value === null)) {
        return {
          ok: false as const,
          error:
            'Для расчёта экономии заполните оба поля базы (сигареты и цену пачки) или оставьте оба пустыми.',
        };
      }
      return {
        ok: true as const,
        base: {
          cigsPerDay: cigsRes.value,
          packPriceKopecks: packRes.value,
        },
      };
    }

    const weeklyRes = parseOptionalRublesToKopecks(weeklyDraft, DEMO_LIMITS.weeklySpendRub.max);
    if (!weeklyRes.ok) {
      return { ok: false as const, error: `Расход в неделю: ${weeklyRes.error}` };
    }
    return {
      ok: true as const,
      base: { weeklySpendKopecks: weeklyRes.value },
    };
  };

  const handleStartSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (storageStatus === 'unavailable' || storageStatus === 'corrupt') {
      setFormError(
        storageError ??
          'Локальное хранилище недоступно — сохранить личный счётчик сейчас нельзя.',
      );
      return;
    }

    const parsedDt = parseLocalDateTimeToUtcIso(startDate, startTime, Date.now());
    if (!parsedDt.ok) {
      setFormError(parsedDt.error);
      return;
    }

    const baseRes = parseBaseDraft();
    if (!baseRes.ok) {
      setFormError(baseRes.error);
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
    if (isSmoke) {
      const c = (trackState as SmokeTrackStateV1).counter;
      setCigsDraft(c.cigarettesPerDay !== null ? String(c.cigarettesPerDay) : '');
      setPackDraft(kopecksToInputRubles(c.packPriceKopecks));
    } else {
      const c = (trackState as DrinkTrackStateV1).counter;
      setWeeklyDraft(kopecksToInputRubles(c.weeklySpendKopecks));
    }
    setActionPanel((prev) => (prev === 'base' ? 'none' : 'base'));
  };

  const openRestartPanel = () => {
    const parts = utcIsoToLocalParts(new Date().toISOString());
    setEditDate(parts.dateYmd);
    setEditTime(parts.timeHm);
    setActionError(null);
    setActionPanel((prev) => (prev === 'restart' ? 'none' : 'restart'));
  };

  const handlePreviewCorrection = () => {
    setActionError(null);
    const parsedDt = parseLocalDateTimeToUtcIso(editDate, editTime, Date.now());
    if (!parsedDt.ok) {
      setCorrectionPreview(null);
      setActionError(parsedDt.error);
      return;
    }
    if (parsedDt.iso === progress.startedAt) {
      setCorrectionPreview(null);
      setActionError('Выбранная дата совпадает с текущей датой старта.');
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

  const handleSaveBase = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionError(null);
    const baseRes = parseBaseDraft();
    if (!baseRes.ok) {
      setActionError(baseRes.error);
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
      setActionError(parsedDt.error);
      return;
    }
    if (progress.startedAt && Date.parse(parsedDt.iso) < Date.parse(progress.startedAt)) {
      setActionError('Дата перезапуска не может быть раньше начала текущей попытки.');
      return;
    }
    const ok = await onConfirmRestart(track, parsedDt.iso);
    if (ok) {
      setActionPanel('none');
    }
  };

  const writesDisabled = storageStatus === 'unavailable' || storageStatus === 'corrupt';

  return (
    <section className="section" id="workspace">
      <div className="container">
        <div className="ws-head">
          <div className="ws-head-copy">
            <span className="tag">Ваши данные на этом устройстве</span>
            <h2>
              Личное пространство<i className="stop" aria-hidden="true" />
            </h2>
            <p className="lead">
              Независимый личный прогресс и дневник для каждого направления. Данные не передаются в
              сеть, а демо-пример вверху не затрагивает ваши записи.
            </p>
            <TrackSwitch
              track={track}
              onChange={onTrackChange}
              ariaLabel="Направление личного пространства"
            />
          </div>

          <div className="tabs" role="tablist" aria-label="Разделы личного пространства">
            <button
              ref={tabDiaryRef}
              type="button"
              role="tab"
              id="tabDiary"
              aria-selected={activeTab === 'diary'}
              aria-controls="panelDiary"
              tabIndex={activeTab === 'diary' ? 0 : -1}
              onClick={() => setActiveTab('diary')}
              onKeyDown={(e) => handleTabKeyDown('diary', e.key)}
            >
              Дневник и календарь
            </button>
            <button
              ref={tabStatsRef}
              type="button"
              role="tab"
              id="tabStats"
              aria-selected={activeTab === 'stats'}
              aria-controls="panelStats"
              tabIndex={activeTab === 'stats' ? 0 : -1}
              onClick={() => setActiveTab('stats')}
              onKeyDown={(e) => handleTabKeyDown('stats', e.key)}
            >
              Отметки пути
            </button>
          </div>
        </div>

        <div className="panel personal-counter-panel" id="personalCounterCard">
          <div className="panel-top">
            <div>
              <h3>{isSmoke ? 'Личный счётчик: НЕ КУРЮ' : 'Личный счётчик: НЕ ПЬЮ'}</h3>
              <p className="note">
                Полные сутки (24 часа) считаются от выбранного момента старта и обновляются
                автоматически.
              </p>
            </div>
            <span className="tag">{isSmoke ? 'НЕ КУРЮ' : 'НЕ ПЬЮ'}</span>
          </div>

          {storageError && (
            <div className="status-err" id="storageWarning" role="alert">
              <strong>Внимание о хранении:</strong> {storageError}
              {storageStatus === 'corrupt' && (
                <div className="btns" style={{ marginTop: 10 }}>
                  {hasCorruptBackup && (
                    <button
                      type="button"
                      className="btn btn-compact"
                      id="downloadCorruptBackupBtn"
                      onClick={onDownloadCorruptBackup}
                    >
                      Скачать исходник JSON
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn btn-compact"
                    id="openCorruptResetBtn"
                    onClick={() => setDataPanel('reset_corrupt')}
                  >
                    Сбросить хранилище
                  </button>
                </div>
              )}
              {dataPanel === 'reset_corrupt' && (
                <div style={{ marginTop: 10 }}>
                  <p className="note" style={{ marginBottom: 8 }}>
                    Сброс удалит нечитаемую запись в этом браузере. Убедитесь, что при необходимости
                    скачали резервную копию.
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
                      Подтвердить сброс
                    </button>
                    <button
                      type="button"
                      className="btn btn-compact"
                      onClick={() => setDataPanel('none')}
                    >
                      Отмена
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {storageStatus === 'loading' ? (
            <p className="note">Загрузка локальных данных…</p>
          ) : !progress.hasStarted ? (
            <div className="personal-form" id="personalEmptyState">
              <div className="personal-readout">
                <div className="personal-dot is-empty" aria-hidden="true">
                  <span className="personal-dot-num">0</span>
                  <span className="personal-dot-word">не начат</span>
                </div>
                <div className="personal-meta">
                  <p className="personal-elapsed">Направление ещё не настроено</p>
                  <p className="note">
                    Укажите дату и время начала отказа. Базу расходов можно ввести сейчас или
                    позже — при незаданной базе экономия не вычисляется.
                  </p>
                </div>
              </div>

              <form className="personal-form" onSubmit={handleStartSubmit} id="personalStartForm">
                <div className="grid2">
                  <label className="field">
                    Дата старта
                    <input
                      id="personalStartDate"
                      type="date"
                      max={nowParts.dateYmd}
                      value={startDate}
                      onChange={(e) => setStartDate(e.target.value)}
                      required
                    />
                  </label>
                  <label className="field">
                    Время старта
                    <input
                      id="personalStartTime"
                      type="time"
                      value={startTime}
                      onChange={(e) => setStartTime(e.target.value)}
                      required
                    />
                  </label>
                </div>

                {isSmoke ? (
                  <div className="grid2">
                    <label className="field">
                      Сигарет в день (необязательно)
                      <input
                        id="personalCigsInput"
                        type="number"
                        min={DEMO_LIMITS.cigsPerDay.min}
                        max={DEMO_LIMITS.cigsPerDay.max}
                        value={cigsDraft}
                        placeholder="Не задано"
                        inputMode="numeric"
                        onChange={(e) => setCigsDraft(e.target.value)}
                      />
                    </label>
                    <label className="field">
                      Стоимость пачки сигарет, ₽
                      <input
                        id="personalPackInput"
                        aria-describedby="personalPackSize"
                        type="number"
                        min={0}
                        max={DEMO_LIMITS.packPriceRub.max}
                        step="0.01"
                        value={packDraft}
                        placeholder="Не задано"
                        inputMode="decimal"
                        onChange={(e) => setPackDraft(e.target.value)}
                      />
                    </label>
                    <p className="note pack-size" id="personalPackSize">Расчёт на 20 сигарет в пачке. Поле необязательное.</p>
                  </div>
                ) : (
                  <>
                    <div className="grid2">
                      <label className="field">
                        Расход в неделю, ₽ (необязательно)
                        <input
                          id="personalWeeklyInput"
                          type="number"
                          min={0}
                          max={DEMO_LIMITS.weeklySpendRub.max}
                          step="0.01"
                          value={weeklyDraft}
                          placeholder="Не задано"
                          inputMode="decimal"
                          onChange={(e) => setWeeklyDraft(e.target.value)}
                        />
                      </label>
                    </div>
                    <div className="warning">
                      <strong>Важно для безопасности:</strong> при физической зависимости резкий
                      самостоятельный отказ от алкоголя может быть опасен. Обсудите безопасный
                      план с врачом.
                    </div>
                  </>
                )}

                {formError && (
                  <p className="status-err" role="alert">
                    {formError}
                  </p>
                )}

                <div className="btns">
                  <button
                    type="submit"
                    className="btn btn-green"
                    id="startCounterBtn"
                    disabled={writesDisabled}
                  >
                    Запустить счётчик
                  </button>
                </div>
              </form>
            </div>
          ) : (
            <>
              <div className="personal-readout" id="personalActiveCounter">
                <div
                  className="personal-dot"
                  role="img"
                  aria-label={`Личный счётчик: ${progress.elapsed.fullDays} ${progress.daysWord}`}
                >
                  <span className="personal-dot-num tabular" id="personalDaysValue">
                    {progress.elapsed.fullDays}
                  </span>
                  <span className="personal-dot-word">{progress.daysWord}</span>
                </div>

                <div className="personal-meta">
                  <p className="personal-elapsed tabular" id="personalElapsedText">
                    {progress.elapsed.fullDays} {progress.daysWord} · {progress.elapsed.hours} ч{' '}
                    {progress.elapsed.minutes} мин
                  </p>
                  <p className="note" id="personalStartedAtText">
                    Старт: {formatLocalDateTime(progress.startedAt!)}
                  </p>
                  <p className="note" id="personalNextMilestoneText">
                    {progress.nextMilestone
                      ? `До отметки «${progress.nextMilestone.label}» — ${progress.remainingToNextDays} ${pluralizeDays(progress.remainingToNextDays)}`
                      : 'Год и дальше. Это ваш путь.'}
                  </p>
                </div>
              </div>

              <dl className="personal-stats">
                <div>
                  <dt>Примерная экономия</dt>
                  <dd className="tabular" id="personalSavedValue">
                    {progress.savedFormatted ?? '—'}
                  </dd>
                </div>
                <div>
                  <dt>{isSmoke ? 'Не выкурено' : 'Открыто отметок'}</dt>
                  <dd className="tabular" id="personalSecondValue">
                    {isSmoke
                      ? (progress.avoidedFormatted ?? '—')
                      : `${progress.unlockedCount} из ${MILESTONES.length}`}
                  </dd>
                </div>
              </dl>

              {!progress.hasBase && (
                <p className="note">
                  Параметры расхода пока не заданы — экономия не рассчитывается (в отличие от 0 ₽,
                  это пустое значение).
                </p>
              )}

              <div className="btns">
                <button
                  type="button"
                  className="btn btn-compact"
                  id="toggleCorrectStartBtn"
                  onClick={openCorrectionPanel}
                  disabled={writesDisabled}
                >
                  Исправить дату старта
                </button>
                <button
                  type="button"
                  className="btn btn-compact"
                  id="toggleEditBaseBtn"
                  onClick={openBasePanel}
                  disabled={writesDisabled}
                >
                  Параметры расчёта
                </button>
                <button
                  type="button"
                  className="btn btn-compact"
                  id="toggleRestartBtn"
                  onClick={openRestartPanel}
                  disabled={writesDisabled}
                >
                  Начать новую попытку
                </button>
              </div>

              {actionPanel === 'correct' && (
                <div className="personal-subpanel" id="correctStartPanel">
                  <h3>Исправление даты старта</h3>
                  <p className="note">
                    Исправление пересчитает показатели и отметки только текущей попытки. История
                    предыдущих попыток не изменится.
                  </p>
                  <div className="grid2">
                    <label className="field">
                      Новая дата старта
                      <input
                        id="correctStartDate"
                        type="date"
                        max={nowParts.dateYmd}
                        value={editDate}
                        onChange={(e) => {
                          setEditDate(e.target.value);
                          setCorrectionPreview(null);
                        }}
                      />
                    </label>
                    <label className="field">
                      Новое время старта
                      <input
                        id="correctStartTime"
                        type="time"
                        value={editTime}
                        onChange={(e) => {
                          setEditTime(e.target.value);
                          setCorrectionPreview(null);
                        }}
                      />
                    </label>
                  </div>
                  {actionError && (
                    <p className="status-err" role="alert">
                      {actionError}
                    </p>
                  )}
                  {correctionPreview && (
                    <div className="warning" id="correctionPreviewBox">
                      <strong>Предварительный расчёт:</strong> было {correctionPreview.previousDays}{' '}
                      {pluralizeDays(correctionPreview.previousDays)} (отметок:{' '}
                      {correctionPreview.previousUnlockedCount}) → станет{' '}
                      {correctionPreview.newDays} {pluralizeDays(correctionPreview.newDays)}{' '}
                      (отметок: {correctionPreview.newUnlockedCount}). История прошлых попыток
                      сохранится без изменений.
                    </div>
                  )}
                  <div className="btns">
                    <button
                      type="button"
                      className="btn btn-compact"
                      id="previewCorrectionBtn"
                      onClick={handlePreviewCorrection}
                    >
                      Показать пересчёт
                    </button>
                    {correctionPreview && (
                      <button
                        type="button"
                        className="btn btn-green btn-compact"
                        id="confirmCorrectionBtn"
                        onClick={handleConfirmCorrection}
                      >
                        Подтвердить пересчёт
                      </button>
                    )}
                    <button
                      type="button"
                      className="btn btn-compact"
                      onClick={() => setActionPanel('none')}
                    >
                      Отмена
                    </button>
                  </div>
                </div>
              )}

              {actionPanel === 'base' && (
                <form className="personal-subpanel" id="editBasePanel" onSubmit={handleSaveBase}>
                  <h3>Параметры расчёта экономии</h3>
                  {isSmoke ? (
                    <div className="grid2">
                      <label className="field">
                        Сигарет в день
                        <input
                          id="editCigsInput"
                          type="number"
                          min={DEMO_LIMITS.cigsPerDay.min}
                          max={DEMO_LIMITS.cigsPerDay.max}
                          value={cigsDraft}
                          placeholder="Не задано"
                          inputMode="numeric"
                          onChange={(e) => setCigsDraft(e.target.value)}
                        />
                      </label>
                      <label className="field">
                        Стоимость пачки сигарет, ₽
                        <input
                          id="editPackInput"
                          aria-describedby="editPackSize"
                          type="number"
                          min={0}
                          max={DEMO_LIMITS.packPriceRub.max}
                          step="0.01"
                          value={packDraft}
                          placeholder="Не задано"
                          inputMode="decimal"
                          onChange={(e) => setPackDraft(e.target.value)}
                        />
                      </label>
                      <p className="note pack-size" id="editPackSize">Расчёт на 20 сигарет в пачке.</p>
                    </div>
                  ) : (
                    <div className="grid2">
                      <label className="field">
                        Расход в неделю, ₽
                        <input
                          id="editWeeklyInput"
                          type="number"
                          min={0}
                          max={DEMO_LIMITS.weeklySpendRub.max}
                          step="0.01"
                          value={weeklyDraft}
                          placeholder="Не задано"
                          inputMode="decimal"
                          onChange={(e) => setWeeklyDraft(e.target.value)}
                        />
                      </label>
                    </div>
                  )}
                  {actionError && (
                    <p className="status-err" role="alert">
                      {actionError}
                    </p>
                  )}
                  <div className="btns">
                    <button type="submit" className="btn btn-green btn-compact" id="saveBaseBtn">
                      Сохранить параметры
                    </button>
                    <button
                      type="button"
                      className="btn btn-compact"
                      onClick={() => setActionPanel('none')}
                    >
                      Отмена
                    </button>
                  </div>
                </form>
              )}

              {actionPanel === 'restart' && (
                <form
                  className="personal-subpanel"
                  id="restartCounterPanel"
                  onSubmit={handleConfirmRestartSubmit}
                >
                  <h3>Начать новую попытку (подтверждение)</h3>
                  <p className="note">
                    Срыв не обнуляет ваш опыт: текущая попытка ({progress.elapsed.fullDays}{' '}
                    {progress.daysWord} и {progress.unlockedCount} открытых отметок) будет
                    сохранена в истории этого направления, а новый отсчёт начнётся с выбранного
                    момента.
                  </p>
                  <div className="grid2">
                    <label className="field">
                      Дата нового старта
                      <input
                        id="restartStartDate"
                        type="date"
                        min={
                          progress.startedAt
                            ? utcIsoToLocalParts(progress.startedAt).dateYmd
                            : undefined
                        }
                        max={nowParts.dateYmd}
                        value={editDate}
                        onChange={(e) => setEditDate(e.target.value)}
                      />
                    </label>
                    <label className="field">
                      Время нового старта
                      <input
                        id="restartStartTime"
                        type="time"
                        value={editTime}
                        onChange={(e) => setEditTime(e.target.value)}
                      />
                    </label>
                  </div>
                  {actionError && (
                    <p className="status-err" role="alert">
                      {actionError}
                    </p>
                  )}
                  <div className="btns">
                    <button
                      type="submit"
                      className="btn btn-ink btn-compact"
                      id="confirmRestartBtn"
                    >
                      Подтвердить перезапуск
                    </button>
                    <button
                      type="button"
                      className="btn btn-compact"
                      onClick={() => setActionPanel('none')}
                    >
                      Отмена
                    </button>
                  </div>
                </form>
              )}
            </>
          )}

          {saveStatusMessage && (
            <p className="status-ok" id="saveStatusMessage" role="status">
              {saveStatusMessage}
            </p>
          )}

          <p className="note">
            Данные хранятся локально в IndexedDB этого браузера и не отправляются на сервер.
            Очистка данных браузера или приватный режим могут привести к их потере.
          </p>
        </div>

        <div
          id="panelDiary"
          role="tabpanel"
          aria-labelledby="tabDiary"
          className={activeTab === 'diary' ? 'ws-grid' : 'ws-grid hidden'}
        >
          <form className="panel" id="diaryForm" onSubmit={(e) => handleDiarySubmit(e, false)}>
            <div>
              <h3 id="selectedDayTitle">{selectedLabel}</h3>
              <p className="note">
                {savedEntry
                  ? 'Выберите состояние и при необходимости обновите или удалите запись за этот день.'
                  : 'Выберите день в календаре, состояние и при желании добавьте короткую заметку.'}
              </p>
            </div>
            <div className="moods" role="group" aria-label="Как прошёл день">
              <button
                type="button"
                className="mood"
                data-mood="good"
                aria-pressed={currentMood === 'good'}
                onClick={() => updateDraft('good', currentNote)}
              >
                <span className="sd good" aria-hidden="true" />
                Всё спокойно
              </button>
              <button
                type="button"
                className="mood"
                data-mood="hard"
                aria-pressed={currentMood === 'hard'}
                onClick={() => updateDraft('hard', currentNote)}
              >
                <span className="sd hard" aria-hidden="true" />
                Было тяжело, но вы справились
              </button>
              <button
                type="button"
                className="mood"
                data-mood="slip"
                aria-pressed={currentMood === 'slip'}
                onClick={() => updateDraft('slip', currentNote)}
              >
                <span className="sd slip" aria-hidden="true" />
                Был срыв
              </button>
            </div>

            <label className="field">
              <span className="field-meta">
                <span>Что помогло или что вы заметили</span>
                <span className="tabular">
                  {currentNote.length} / {JOURNAL_NOTE_MAX_LENGTH}
                </span>
              </span>
              <textarea
                id="diaryNote"
                maxLength={JOURNAL_NOTE_MAX_LENGTH}
                value={currentNote}
                placeholder="Например: прогулялись после ужина, выпили воды"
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
                      onClick={(e) => handleDiarySubmit(e, true)}
                    >
                      Сохранить мою версию
                    </button>
                    <button
                      type="button"
                      className="btn btn-compact"
                      id="conflictUseRemoteBtn"
                      onClick={handleDiscardConflictDraft}
                    >
                      Оставить версию из другой вкладки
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
                disabled={writesDisabled}
              >
                {savedEntry ? 'Обновить запись' : 'Сохранить запись'}
              </button>
              {savedEntry && (
                <button
                  type="button"
                  className="btn"
                  id="deleteDiaryEntryBtn"
                  disabled={writesDisabled}
                  onClick={handleDiaryDelete}
                >
                  Удалить запись
                </button>
              )}
            </div>

            <p className="note" id="diaryStatus" role="status">
              {diaryMessage ??
                'Если случился срыв — это не обнуляет счётчик автоматически. Перезапуск возможен только по вашему явному подтверждению.'}
            </p>
          </form>

          <div className="panel">
            <div className="panel-top">
              <h3>Календарь за 5 недель</h3>
              <span className="tag" id="workspaceTrackTag">
                {isSmoke ? 'НЕ КУРЮ' : 'НЕ ПЬЮ'}
              </span>
            </div>
            <div className="cal" id="calendarGrid" role="group" aria-label="Календарь отметок">
              {WEEKDAYS.map((wd) => (
                <div key={wd} className="cal-wd">
                  {wd}
                </div>
              ))}
              {cells.map((cell) => {
                const entry = trackState.journal[cell.key];
                const dateHuman = cell.date.toLocaleDateString('ru-RU', {
                  day: 'numeric',
                  month: 'long',
                });
                const stateLabel = entry ? MOOD_LABELS[entry.mood] : 'Без записи';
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
                    aria-label={`${dateHuman}, ${stateLabel}`}
                    onClick={() => {
                      setSelectedDateKey(cell.key);
                      setDiaryError(null);
                      setDiaryMessage(null);
                    }}
                  >
                    {cell.date.getDate()}
                  </button>
                );
              })}
            </div>
            <div className="legend" aria-label="Обозначения календаря">
              <span>
                <i className="sd good" aria-hidden="true" />
                Спокойно
              </span>
              <span>
                <i className="sd hard" aria-hidden="true" />
                Было трудно
              </span>
              <span>
                <i className="sd slip" aria-hidden="true" />
                Срыв — часть пути
              </span>
              <span>
                <i className="sd" aria-hidden="true" />
                Без записи
              </span>
            </div>
          </div>
        </div>

        <div
          id="panelStats"
          role="tabpanel"
          aria-labelledby="tabStats"
          className={activeTab === 'stats' ? '' : 'hidden'}
        >
          <div className="panel">
            <div className="panel-top">
              <div>
                <h3>Отметки пути ({isSmoke ? 'НЕ КУРЮ' : 'НЕ ПЬЮ'})</h3>
                <p className="note">
                  {progress.hasStarted
                    ? 'Личные отметки текущей попытки по времени с даты старта.'
                    : 'Запустите личный счётчик выше, чтобы отслеживать свои отметки пути.'}
                </p>
              </div>
              <span className="tag tabular" id="unlockedSummary">
                Открыто: {progress.unlockedCount} из {progress.milestones.length}
              </span>
            </div>

            <ol className="path" id="achievementsPath" aria-label="Личные отметки пути">
              {progress.milestones.map((milestone) => {
                const itemClass = milestone.reached
                  ? 'reached'
                  : milestone.isNext
                    ? 'next'
                    : undefined;
                return (
                  <li key={milestone.id} className={itemClass}>
                    <span className="node" aria-hidden="true" />
                    <strong>{milestone.label}</strong>
                    <span className="meta">
                      {milestone.reached
                        ? milestone.unlockedAt
                          ? `Открыто: ${formatLocalDate(milestone.unlockedAt)}`
                          : 'Достигнуто'
                        : progress.hasStarted
                          ? `Ещё ${milestone.remainingDays} ${pluralizeDays(milestone.remainingDays)}`
                          : `Порог: ${milestone.days} сут.`}
                    </span>
                  </li>
                );
              })}
            </ol>

            {trackState.previousAttempts.length > 0 && (
              <div className="d-sec" id="previousAttemptsSection">
                <h3>Предыдущие попытки</h3>
                <p className="note">
                  Достижения прошлых попыток сохраняются в истории этого направления.
                </p>
                <ul className="attempts-list">
                  {trackState.previousAttempts.map((attempt) => {
                    const count = Object.keys(attempt.achievements).length;
                    return (
                      <li key={attempt.id} className="attempt-item">
                        <div className="attempt-head">
                          <span>
                            {formatLocalDate(attempt.startedAt)} — {formatLocalDate(attempt.endedAt)}
                          </span>
                          <span className="tabular">
                            {attempt.daysCompleted} {pluralizeDays(attempt.daysCompleted)}
                          </span>
                        </div>
                        <span className="note">
                          Сохранено отметок: {count} из {MILESTONES.length}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
          </div>
        </div>

        <div className="panel data-management-panel" id="dataManagementCard">
          <div className="panel-top">
            <div>
              <h3>Управление локальными данными</h3>
              <p className="note">
                Скачивание резервной копии и удаление записей выполняются только по вашему явному
                действию. Скачанными файлами и записями в Telegram-ботах вы управляете отдельно.
              </p>
            </div>
            <span className="tag">JSON v1</span>
          </div>

          <div className="data-actions-grid">
            <div className="data-action-card">
              <h3>Экспортировать</h3>
              <p className="note">
                Файл содержит сохранённые данные обоих направлений и настройки{' '}
                <strong>в открытом виде</strong> (без шифрования), без черновиков и демо.
              </p>
              <button
                type="button"
                className="btn btn-compact"
                id="exportJsonBtn"
                onClick={handleExportJson}
                disabled={writesDisabled || storageStatus === 'loading'}
              >
                Скачать JSON
              </button>
              {storageStatus === 'unavailable' && (
                <p className="note">Экспорт недоступен без локального хранилища IndexedDB.</p>
              )}
            </div>

            <div className="data-action-card">
              <h3>Удалить данные направления</h3>
              <p className="note">
                Очистит счётчик, записи дневника, достижения, историю и причины только для «
                {isSmoke ? 'НЕ КУРЮ' : 'НЕ ПЬЮ'}».
              </p>
              {dataPanel === 'delete_track' ? (
                <div className="btns" id="deleteTrackConfirmPanel">
                  <button
                    type="button"
                    className="btn btn-ink btn-compact"
                    id="confirmDeleteTrackBtn"
                    onClick={handleConfirmDeleteTrack}
                    disabled={writesDisabled}
                  >
                    Подтвердить удаление «{isSmoke ? 'НЕ КУРЮ' : 'НЕ ПЬЮ'}»
                  </button>
                  <button
                    type="button"
                    className="btn btn-compact"
                    onClick={() => setDataPanel('none')}
                  >
                    Отмена
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  className="btn btn-compact"
                  id="toggleDeleteTrackBtn"
                  onClick={() => setDataPanel('delete_track')}
                  disabled={writesDisabled}
                >
                  Удалить «{isSmoke ? 'НЕ КУРЮ' : 'НЕ ПЬЮ'}»
                </button>
              )}
            </div>

            <div className="data-action-card">
              <h3>Удалить все данные</h3>
              <p className="note">
                Полностью очистит оба направления, настройки и несохранённые черновики на этом
                устройстве во всех открытых вкладках.
              </p>
              {dataPanel === 'delete_all' ? (
                <div className="btns" id="deleteAllConfirmPanel">
                  <button
                    type="button"
                    className="btn btn-ink btn-compact"
                    id="confirmDeleteAllBtn"
                    onClick={handleConfirmDeleteAll}
                    disabled={storageStatus === 'unavailable'}
                  >
                    Подтвердить полное удаление
                  </button>
                  <button
                    type="button"
                    className="btn btn-compact"
                    onClick={() => setDataPanel('none')}
                  >
                    Отмена
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  className="btn btn-compact"
                  id="toggleDeleteAllBtn"
                  onClick={() => setDataPanel('delete_all')}
                  disabled={storageStatus === 'unavailable'}
                >
                  Удалить все данные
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
    </section>
  );
}
