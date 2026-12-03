import { useState, type ChangeEvent } from 'react';
import { TelegramIcon } from '../components/TelegramIcon';
import { TrackSwitch } from '../components/TrackSwitch';
import { ExternalLink } from '../components/ExternalLink';
import { metrica } from '../metrica';
import {
  DEMO_PRESETS,
  TELEGRAM_DRINK_BOT,
  TELEGRAM_SMOKE_BOT,
  type TrackId,
} from '../content/siteContent';
import {
  DEMO_LIMITS,
  type DemoCalculation,
  type DemoInput,
} from '../model/demo';

import { WORKSPACE_HREF } from '../navigation';

interface HeroSectionProps {
  input: DemoInput;
  calc: DemoCalculation;
  onUpdateInput: (patch: Partial<DemoInput>) => void;
  onOpenDrinkTelegram: (trigger: HTMLButtonElement) => void;
}

function DemoNumberField({
  id, label, value, min, max, onChange, amount = false, hintId,
}: {
  id: string;
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
  amount?: boolean;
  hintId?: string;
}) {
  const [error, setError] = useState<string | null>(null);
  const errorId = `${id}Error`;
  const update = ({ target }: ChangeEvent<HTMLInputElement>) => {
    const { badInput, rangeOverflow, rangeUnderflow, stepMismatch } = target.validity;
    if (badInput || rangeOverflow || rangeUnderflow || stepMismatch) {
      setError(amount ? `Введите сумму от ${min} до ${max} ₽.` : `Введите целое число от ${min} до ${max}.`);
      return;
    }
    setError(null);
    onChange(Number(target.value));
  };
  return (
    <label className="field">
      {label}
      <input
        id={id}
        type="number"
        min={min}
        max={max}
        step={amount ? 'any' : 1}
        defaultValue={value}
        inputMode={amount ? 'decimal' : 'numeric'}
        aria-invalid={error ? true : undefined}
        aria-describedby={[hintId, error ? errorId : undefined].filter(Boolean).join(' ') || undefined}
        onChange={update}
      />
      {error && <span className="status-err" id={errorId} role="alert">{error}</span>}
    </label>
  );
}

export function HeroSection({ input, calc, onUpdateInput, onOpenDrinkTelegram }: HeroSectionProps) {
  const isSmoke = input.track === 'smoke';
  const bot = isSmoke ? TELEGRAM_SMOKE_BOT : TELEGRAM_DRINK_BOT;
  const telegramLabel = <><TelegramIcon /><span>{bot.label} в Telegram</span></>;

  const handleTrackChange = (track: TrackId) => {
    onUpdateInput({ track });
  };

  return (
    <section className="hero container" id="tracker">
      <div className="hero-grid">
        <div className="hero-copy">
          <div className="hero-head">
            <span className="badge">
              <span className="stop sm" aria-hidden="true" />
              Бесплатный социальный проект
            </span>
            <h1 id="homeTitle" tabIndex={-1} aria-label="Моя жизнь. Мой выбор.">
              Моя <span className="nowrap">жизнь<i className="stop" aria-hidden="true" /></span>
              <br />
              Мой <span className="nowrap">выбор<i className="stop" aria-hidden="true" /></span>
            </h1>
          </div>

          <div className="hero-tail">
            <p className="lead">
              Поддержка при отказе от сигарет и алкоголя. Считайте дни, отмечайте прогресс
              в дневнике и открывайте помощь при тяге.
            </p>
            <div className="hero-ctas">
              {isSmoke ? (
                <ExternalLink className="btn btn-ink hero-telegram" href={bot.url}>
                  {telegramLabel}
                </ExternalLink>
              ) : (
                <button type="button" className="btn btn-ink hero-telegram" aria-haspopup="dialog" onClick={(event) => onOpenDrinkTelegram(event.currentTarget)}>
                  {telegramLabel}
                </button>
              )}
              <a className="btn btn-ink" href={WORKSPACE_HREF} onClick={() => metrica?.goal('start_on_site')}>
                Начать на сайте
              </a>
            </div>
          </div>
        </div>

        <div
          className="stage"
          role="group"
          aria-label="Демонстрационный счётчик прогресса: пример данных без сохранения"
        >
          <TrackSwitch
            track={input.track}
            onChange={handleTrackChange}
            ariaLabel="Выбор направления для демонстрации"
          />

          <p className="demo-caption">Демонстрация</p>

          <div className="dot-wrap is-ready">
            <svg className="orbit" viewBox="0 0 200 200" aria-hidden="true">
              <circle className="orbit-track" cx="100" cy="100" r="96" />
              <circle
                className="orbit-arc"
                id="ringFill"
                cx="100"
                cy="100"
                r="96"
                transform="rotate(-90 100 100)"
                strokeDasharray="603.2"
                strokeDashoffset={String(calc.ringDashOffset)}
              />
              <g
                className="orbit-marker"
                id="ringMarker"
                style={{
                  transformOrigin: '100px 100px',
                  transform: `rotate(${calc.ringMarkerDeg}deg)`,
                }}
              >
                <circle className="orbit-mark" cx="196" cy="100" r="6" />
              </g>
            </svg>
            <div className="halo" aria-hidden="true" />
            <div
              className="disc"
              id="discLabel"
              role="img"
              aria-label={`Демонстрация: ${calc.days} ${calc.daysWord} ${calc.trackSub}`}
            >
              <span
                className="num"
                id="daysValue"
                data-len={String(calc.days).length >= 3 ? '3' : '2'}
              >
                {calc.days}
              </span>
              <span className="word" id="daysWord">
                {calc.daysWord}
              </span>
              <span className="sub" id="daysSub">
                {calc.trackSub}
              </span>
            </div>
          </div>

          <p className="next-line" id="nextLine">
            {calc.nextLineText}
          </p>

          <dl
            className="dot-stats"
            aria-label={isSmoke ? 'Экономия и невыкуренные сигареты' : 'Экономия'}
          >
            <div>
              <dt>Примерная экономия</dt>
              <dd className="tabular" id="savedValue">
                {calc.savedFormatted}
              </dd>
            </div>
            {isSmoke && (
              <div>
                <dt>Не выкурено</dt>
                <dd className="tabular">{calc.avoidedFormatted}</dd>
              </div>
            )}
          </dl>

          <div className="presets" role="group" aria-label="Быстрый выбор срока в примере">
            {DEMO_PRESETS.map((preset) => (
              <button
                key={preset.days}
                type="button"
                className="pill"
                aria-pressed={calc.days === preset.days}
                onClick={() => onUpdateInput({ days: preset.days })}
              >
                {preset.label}
              </button>
            ))}
          </div>

          <details className="tune">
            <summary>Настроить пример</summary>
            <div className="tune-body">
              <div>
                <label className="slider-label" htmlFor="daysRange">
                  <span>Срок в примере</span>
                  <span className="tabular" id="rangeLabel">
                    {calc.days} {calc.daysWord}
                  </span>
                </label>
                <input
                  id="daysRange"
                  type="range"
                  min={DEMO_LIMITS.days.min}
                  max={DEMO_LIMITS.days.max}
                  value={calc.days}
                  onChange={(e) => onUpdateInput({ days: Number(e.target.value) })}
                />
              </div>
              {isSmoke ? (
                <div className="grid2" id="smokeInputs" key="smoke">
                  <DemoNumberField
                    id="cigsInput" label="Сигарет в день (пример)"
                    {...DEMO_LIMITS.cigsPerDay} value={input.cigsPerDay}
                    onChange={(cigsPerDay) => onUpdateInput({ cigsPerDay })}
                  />
                  <DemoNumberField
                    id="packInput" label="Стоимость пачки сигарет, ₽"
                    {...DEMO_LIMITS.packPriceRub} value={input.packPriceRub}
                    onChange={(packPriceRub) => onUpdateInput({ packPriceRub })}
                    hintId="demoPackSize" amount
                  />
                  <p className="note pack-size" id="demoPackSize">
                    Цена указана за пачку из 20 сигарет.
                  </p>
                </div>
              ) : (
                <div className="grid2" id="drinkInputs" key="drink">
                  <DemoNumberField
                    id="weeklyInput" label="Расход в неделю (пример), ₽"
                    {...DEMO_LIMITS.weeklySpendRub} value={input.weeklySpendRub}
                    onChange={(weeklySpendRub) => onUpdateInput({ weeklySpendRub })}
                    amount
                  />
                </div>
              )}
            </div>
          </details>

        </div>
      </div>
    </section>
  );
}
