import { useEffect, useMemo, useRef, useState } from 'react';
import { TrackSwitch } from '../components/TrackSwitch';
import { MILESTONES, type TrackId } from '../content/siteContent';
import { DEMO_LIMITS, pluralizeDays } from '../model/demo';
import {
  computePersonalProgress,
  kopecksToInputRubles,
  parseLocalDateTimeToUtcIso,
  parseOptionalInt,
  parseOptionalRublesToKopecks,
  previewStartCorrection,
  toLocalDateKey,
  utcIsoToLocalParts,
  type DrinkTrackStateV1,
  type PersonalSnapshotV1,
  type SmokeTrackStateV1,
  type StartCorrectionPreview,
} from '../model/personal';

export type WorkspaceStorageStatus = 'loading' | 'ready' | 'unavailable' | 'corrupt';

interface WorkspaceSectionProps {
  snapshot: PersonalSnapshotV1;
  nowMs: number;
  storageStatus: WorkspaceStorageStatus;
  storageError: string | null;
  saveStatusMessage: string | null;
  onTrackChange: (track: TrackId) => void;
  onStartCounter: (
    track: TrackId,
    startedAtIso: string,
    base: { cigsPerDay?: number | null; packPriceKopecks?: number | null; weeklySpendKopecks?: number | null },
  ) => Promise<boolean>;
  onUpdateBase: (
    track: TrackId,
    base: { cigsPerDay?: number | null; packPriceKopecks?: number | null; weeklySpendKopecks?: number | null },
  ) => Promise<boolean>;
  onConfirmStartCorrection: (track: TrackId, newStartedAtIso: string) => Promise<boolean>;
  onConfirmRestart: (track: TrackId, restartAtIso: string) => Promise<boolean>;
}

const WEEKDAYS = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс'] as const;

type CounterActionPanel = 'none' | 'correct' | 'base' | 'restart';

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
  storageStatus,
  storageError,
  saveStatusMessage,
  onTrackChange,
  onStartCounter,
  onUpdateBase,
  onConfirmStartCorrection,
  onConfirmRestart,
}: WorkspaceSectionProps) {
  const track = snapshot.settings.activeTrack;
  const isSmoke = track === 'smoke';
  const trackState = isSmoke ? snapshot.tracks.smoke : snapshot.tracks.drink;
  const progress = useMemo(
    () => computePersonalProgress(track, trackState, nowMs),
    [track, trackState, nowMs],
  );

  const [activeTab, setActiveTab] = useState<'diary' | 'stats'>('diary');
  const [selectedAgo, setSelectedAgo] = useState(0);
  const [mood, setMood] = useState<'good' | 'hard' | 'slip'>('good');
  const tabDiaryRef = useRef<HTMLButtonElement>(null);
  const tabStatsRef = useRef<HTMLButtonElement>(null);

  const nowParts = utcIsoToLocalParts(new Date(nowMs).toISOString());

  // Черновик формы старта (только для ещё не запущенного направления)
  const [startDate, setStartDate] = useState(nowParts.dateYmd);
  const [startTime, setStartTime] = useState(nowParts.timeHm);
  const [cigsDraft, setCigsDraft] = useState('');
  const [packDraft, setPackDraft] = useState('');
  const [weeklyDraft, setWeeklyDraft] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  // Панели управления запущенным счётчиком
  const [actionPanel, setActionPanel] = useState<CounterActionPanel>('none');
  const [editDate, setEditDate] = useState(nowParts.dateYmd);
  const [editTime, setEditTime] = useState(nowParts.timeHm);
  const [correctionPreview, setCorrectionPreview] = useState<StartCorrectionPreview | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  // Сброс открытой подпанели и черновиков при переключении направления
  useEffect(() => {
    const curParts = utcIsoToLocalParts(new Date().toISOString());
    setActionPanel('none');
    setCorrectionPreview(null);
    setFormError(null);
    setActionError(null);
    setStartDate(curParts.dateYmd);
    setStartTime(curParts.timeHm);
    if (isSmoke) {
      const c = (trackState as SmokeTrackStateV1).counter;
      setCigsDraft(c.cigarettesPerDay !== null ? String(c.cigarettesPerDay) : '');
      setPackDraft(kopecksToInputRubles(c.packPriceKopecks));
    } else {
      const c = (trackState as DrinkTrackStateV1).counter;
      setWeeklyDraft(kopecksToInputRubles(c.weeklySpendKopecks));
    }
  }, [track, isSmoke, trackState]);

  const cells = useMemo(() => {
    const today = new Date(nowMs);
    today.setHours(0, 0, 0, 0);
    const monOffset = (today.getDay() + 6) % 7;
    const start = new Date(today);
    start.setDate(today.getDate() - monOffset - 28);
    return Array.from({ length: 35 }, (_, i) => {
      const date = new Date(start);
      date.setDate(start.getDate() + i);
      const ago = Math.round((today.getTime() - date.getTime()) / 864e5);
      return { date, ago, key: toLocalDateKey(date) };
    });
  }, [nowMs]);

  const selectedDate = cells.find((c) => c.ago === selectedAgo)?.date ?? cells[0].date;
  const selectedLabel = selectedDate.toLocaleDateString('ru-RU', {
    day: 'numeric',
    month: 'long',
    weekday: 'short',
  });

  const handleTabKeyDown = (tab: 'diary' | 'stats', key: string) => {
    if (key !== 'ArrowRight' && key !== 'ArrowLeft') return;
    const next = tab === 'diary' ? 'stats' : 'diary';
    setActiveTab(next);
    (next === 'diary' ? tabDiaryRef : tabStatsRef).current?.focus();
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
      if (!packRes.ok) return { ok: false as const, error: `Цена пачки: ${packRes.error}` };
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
              Независимый личный прогресс для каждого направления. Данные не передаются в сеть, а
              демо-пример вверху не затрагивает ваши записи.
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
                      Цена пачки 20 шт., ₽ (необязательно)
                      <input
                        id="personalPackInput"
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
                        Цена пачки (20 шт.), ₽
                        <input
                          id="editPackInput"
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
          <form className="panel" onSubmit={(e) => e.preventDefault()}>
            <div>
              <h3>{selectedLabel}</h3>
              <p className="note">
                Редактирование записей дневника, экспорт JSON и удаление данных будут подключены на
                следующем этапе (этап 4).
              </p>
            </div>
            <div className="moods" role="group" aria-label="Как прошёл день">
              <button
                type="button"
                className="mood"
                aria-pressed={mood === 'good'}
                onClick={() => setMood('good')}
              >
                <span className="sd good" aria-hidden="true" />
                Всё спокойно
              </button>
              <button
                type="button"
                className="mood"
                aria-pressed={mood === 'hard'}
                onClick={() => setMood('hard')}
              >
                <span className="sd hard" aria-hidden="true" />
                Было тяжело, но вы справились
              </button>
              <button
                type="button"
                className="mood"
                aria-pressed={mood === 'slip'}
                onClick={() => setMood('slip')}
              >
                <span className="sd slip" aria-hidden="true" />
                Был срыв
              </button>
            </div>
            <label className="field">
              Что помогло или что вы заметили
              <textarea
                maxLength={240}
                placeholder="Например: прогулялись после ужина, выпили воды"
                readOnly
              />
            </label>
            <button type="submit" className="btn btn-ink" disabled>
              Сохранение дневника появится на этапе 4
            </button>
            <p className="note" role="status">
              Если случился срыв — это не обнуляет счётчик автоматически. Перезапуск возможен
              только по вашему явному подтверждению.
            </p>
          </form>

          <div className="panel">
            <div className="panel-top">
              <h3>Календарь за 5 недель</h3>
              <span className="tag" id="workspaceTrackTag">
                {isSmoke ? 'НЕ КУРЮ' : 'НЕ ПЬЮ'}
              </span>
            </div>
            <div className="cal" role="group" aria-label="Календарь отметок">
              {WEEKDAYS.map((wd) => (
                <div key={wd} className="cal-wd">
                  {wd}
                </div>
              ))}
              {cells.map((cell) => (
                <button
                  key={cell.key}
                  type="button"
                  className="cal-day"
                  aria-pressed={selectedAgo === cell.ago}
                  aria-current={cell.ago === 0 ? 'date' : undefined}
                  disabled={cell.ago < 0}
                  aria-label={cell.date.toLocaleDateString('ru-RU', {
                    day: 'numeric',
                    month: 'long',
                  })}
                  onClick={() => setSelectedAgo(cell.ago)}
                >
                  {cell.date.getDate()}
                </button>
              ))}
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
      </div>
    </section>
  );
}
