import { useEffect, useRef } from 'react';
import { TrackSwitch } from '../components/TrackSwitch';
import {
  DEMO_PRESETS,
  TELEGRAM_SMOKE_BOT,
  type TrackId,
} from '../content/siteContent';
import {
  DEMO_LIMITS,
  pluralizeDays,
  type DemoCalculation,
  type DemoInput,
} from '../model/demo';

interface HeroSectionProps {
  input: DemoInput;
  calc: DemoCalculation;
  onUpdateInput: (patch: Partial<DemoInput>) => void;
}

export function HeroSection({ input, calc, onUpdateInput }: HeroSectionProps) {
  const isSmoke = input.track === 'smoke';
  const numRef = useRef<HTMLSpanElement>(null);
  const prevDaysRef = useRef<number | null>(null);

  useEffect(() => {
    const el = numRef.current;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (el && !reduce && prevDaysRef.current !== null && prevDaysRef.current !== calc.days) {
      el.animate(
        [
          { transform: 'translateY(8%)', opacity: 0.35 },
          { transform: 'none', opacity: 1 },
        ],
        { duration: 280, easing: 'cubic-bezier(.22,1,.36,1)' },
      );
    }
    prevDaysRef.current = calc.days;
  }, [calc.days]);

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
            <h1 aria-label="Моя жизнь. Мой выбор.">
              Моя жизнь<i className="stop" aria-hidden="true" />
              <br />
              Мой выбор<i className="stop" aria-hidden="true" />
            </h1>
          </div>

          <div className="hero-tail">
            <p className="lead">
              Спокойный спутник для тех, кто отказывается от сигарет или алкоголя. Видьте свой
              прогресс, пережидайте острые минуты тяги и бережно отмечайте каждый день — без
              осуждения, рекламы и платных тарифов.
            </p>
            <div className="hero-ctas">
              <a
                className="btn btn-ink"
                href={TELEGRAM_SMOKE_BOT.url}
                target="_blank"
                rel="noopener noreferrer"
              >
                НЕ КУРЮ в Telegram ↗
              </a>
              <a className="btn" href="#workspace">
                Личное пространство
              </a>
            </div>
            <p className="note">Без рекламы и подписок. Сайт не заменяет врача.</p>
          </div>
        </div>

        <div
          className="stage"
          aria-label="Демонстрационный счётчик прогресса: пример данных без сохранения"
        >
          <TrackSwitch
            track={input.track}
            onChange={handleTrackChange}
            ariaLabel="Выбор направления для демонстрации"
          />

          <p className="demo-caption">Демонстрация · пример данных</p>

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
                ref={numRef}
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

          <p className="next-line" id="nextLine" aria-live="polite">
            {calc.nextLineText}
          </p>

          <dl className="dot-stats">
            <div>
              <dt>Примерная экономия</dt>
              <dd className="tabular" id="savedValue">
                {calc.savedFormatted}
              </dd>
            </div>
            <div>
              <dt id="secondLabel">{isSmoke ? 'Не выкурено' : 'Следующая отметка'}</dt>
              <dd className="tabular" id="secondValue">
                {isSmoke
                  ? calc.avoidedFormatted
                  : calc.nextMilestone
                    ? `через ${calc.remainingToNext} ${pluralizeDays(calc.remainingToNext)}`
                    : 'Год и дальше'}
              </dd>
            </div>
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
            <summary>Изменить пример и настроить расчёт</summary>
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
                <div className="grid2" id="smokeInputs">
                  <label className="field">
                    Сигарет в день (пример)
                    <input
                      id="cigsInput"
                      type="number"
                      min={DEMO_LIMITS.cigsPerDay.min}
                      max={DEMO_LIMITS.cigsPerDay.max}
                      value={input.cigsPerDay}
                      inputMode="numeric"
                      onChange={(e) =>
                        onUpdateInput({
                          cigsPerDay: e.target.value === '' ? 0 : Number(e.target.value),
                        })
                      }
                    />
                  </label>
                  <label className="field">
                    Цена пачки (20 шт.), ₽
                    <input
                      id="packInput"
                      type="number"
                      min={DEMO_LIMITS.packPriceRub.min}
                      max={DEMO_LIMITS.packPriceRub.max}
                      value={input.packPriceRub}
                      inputMode="numeric"
                      onChange={(e) =>
                        onUpdateInput({
                          packPriceRub: e.target.value === '' ? 0 : Number(e.target.value),
                        })
                      }
                    />
                  </label>
                </div>
              ) : (
                <div className="grid2" id="drinkInputs">
                  <label className="field">
                    Расход в неделю (пример), ₽
                    <input
                      id="weeklyInput"
                      type="number"
                      min={DEMO_LIMITS.weeklySpendRub.min}
                      max={DEMO_LIMITS.weeklySpendRub.max}
                      value={input.weeklySpendRub}
                      inputMode="numeric"
                      onChange={(e) =>
                        onUpdateInput({
                          weeklySpendRub: e.target.value === '' ? 0 : Number(e.target.value),
                        })
                      }
                    />
                  </label>
                </div>
              )}
            </div>
          </details>

          {!isSmoke && (
            <div className="warning" id="heroAlcoholWarning">
              <strong>Важно для безопасности:</strong> при физической зависимости резкий
              самостоятельный отказ от алкоголя может быть опасен. Пожалуйста, обсудите безопасный
              план с врачом.
            </div>
          )}

          <p className="note caption-center">
            Цифры примера считаются только в памяти браузера: при перезагрузке они сбрасываются и
            не записываются в личные данные.
          </p>
        </div>
      </div>
    </section>
  );
}
