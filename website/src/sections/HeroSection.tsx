import { format } from '../i18n/format';
import { t } from '../i18n/locale.ts';
import { useState, type ChangeEvent } from 'react';
import { CurrencyField } from '../components/CurrencyField';
import { expenseCurrencyLabel, expenseLimits, type Currency } from '../model/currency';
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
  id, label, value, min, max, onChange, currency, hintId,
}: {
  id: string;
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
  currency?: Currency;
  hintId?: string;
}) {
  const [error, setError] = useState<string | null>(null);
  const amount = currency !== undefined;
  const errorId = `${id}Error`;
  const update = ({ target }: ChangeEvent<HTMLInputElement>) => {
    const { badInput, rangeOverflow, rangeUnderflow, stepMismatch } = target.validity;
    if (badInput || rangeOverflow || rangeUnderflow || stepMismatch) {
      setError(amount ? t('HeroSection.invalidMoney', { min, max, currency: expenseCurrencyLabel(currency) }) : t('HeroSection.invalidInteger', { min, max }));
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
  const currency = input.currency ?? 'RUB';
  const limits = expenseLimits(currency, 'demo');
  const bot = isSmoke ? TELEGRAM_SMOKE_BOT : TELEGRAM_DRINK_BOT;
  const telegramLabel = <><TelegramIcon /><span>{t('HeroSection.telegram', { track: t(isSmoke ? 'siteContent.smoke' : 'siteContent.drink') })}</span></>;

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
              {t('HeroSection.project')}
            </span>
            <h1 id="homeTitle" tabIndex={-1} aria-label={t('HeroSection.motto')}>
              {t('HeroSection.my')}<span className="nowrap">{t('HeroSection.life')}<i className="stop" aria-hidden="true" /></span>
              <br />
              {t('HeroSection.myChoice')}<span className="nowrap">{t('HeroSection.choice')}<i className="stop" aria-hidden="true" /></span>
            </h1>
          </div>

          <div className="hero-tail">
            <p className="lead">
              {t('HeroSection.lead')}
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
                {t('HeroSection.start')}
              </a>
            </div>
          </div>
        </div>

        <div
          className="stage"
          role="group"
          aria-label={t('HeroSection.demoHeading')}
        >
          <TrackSwitch
            track={input.track}
            onChange={handleTrackChange}
            ariaLabel={t('HeroSection.direction')}
          />

          <p className="demo-caption">{t('HeroSection.demo')}</p>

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
              aria-label={t('HeroSection.demoCounter', { days: calc.days, daysWord: calc.daysWord, trackSub: calc.trackSub })}
            >
              <span
                className="num"
                id="daysValue"
                data-len={String(calc.days).length >= 3 ? '3' : '2'}
              >
                {format.count(calc.days)}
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
            aria-label={isSmoke ? t('HeroSection.smokeStats') : t('HeroSection.drinkStats')}
          >
            <div>
              <dt>{t('HeroSection.savings')}</dt>
              <dd className="tabular money-value" data-long={calc.savedFormatted.length > 9} data-wide={calc.savedFormatted.length > 12} id="savedValue">
                {calc.savedFormatted}
              </dd>
            </div>
            {isSmoke && (
              <div>
                <dt>{t('HeroSection.avoided')}</dt>
                <dd className="tabular">{calc.avoidedFormatted}</dd>
              </div>
            )}
          </dl>

          <div className="presets" role="group" aria-label={t('HeroSection.presets')}>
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
            <summary>{t('HeroSection.customize')}</summary>
            <div className="tune-body">
              <div>
                <label className="slider-label" htmlFor="daysRange">
                  <span>{t('HeroSection.period')}</span>
                  <span className="tabular" id="rangeLabel">
                    {t('format.days', { days: calc.days, daysWord: calc.daysWord })}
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
              <CurrencyField value={currency} onChange={(next) => onUpdateInput({
                currency: next,
                packPriceRub: next === 'RUB' ? 250 : 8,
                weeklySpendRub: next === 'RUB' ? 2100 : 35,
              })} />
              {isSmoke ? (
                <div className="grid2" id="smokeInputs" key={'smoke-' + currency}>
                  <DemoNumberField
                    id="cigsInput" label={t('HeroSection.cigarettes')}
                    {...DEMO_LIMITS.cigsPerDay} value={input.cigsPerDay}
                    onChange={(cigsPerDay) => onUpdateInput({ cigsPerDay })}
                  />
                  <DemoNumberField
                    id="packInput" label={t('HeroSection.packPrice', { currency: expenseCurrencyLabel(currency) })}
                    min={0} max={limits.pack} value={input.packPriceRub}
                    onChange={(packPriceRub) => onUpdateInput({ packPriceRub })}
                    hintId="demoPackSize" currency={currency}
                  />
                  <p className="note pack-size" id="demoPackSize">
                    {t('HeroSection.packSize')}
                  </p>
                </div>
              ) : (
                <div className="grid2" id="drinkInputs" key={'drink-' + currency}>
                  <DemoNumberField
                    id="weeklyInput" label={t('HeroSection.weeklySpend', { currency: expenseCurrencyLabel(currency) })}
                    min={0} max={limits.weekly} value={input.weeklySpendRub}
                    onChange={(weeklySpendRub) => onUpdateInput({ weeklySpendRub })}
                    currency={currency}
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
