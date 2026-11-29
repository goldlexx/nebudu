import { useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { TelegramIcon } from '../components/TelegramIcon';
import { TrackSwitch } from '../components/TrackSwitch';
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
}

export function HeroSection({ input, calc, onUpdateInput }: HeroSectionProps) {
  const isSmoke = input.track === 'smoke';
  const bot = isSmoke ? TELEGRAM_SMOKE_BOT : TELEGRAM_DRINK_BOT;

  const handleTrackChange = (track: TrackId) => {
    onUpdateInput({ track });
  };

  // Демонстрационный блок меняет высоту при смене направления и раскрытии настроек.
  // Резервируем максимальную высоту левой колонки, чтобы она не прыгала.
  const stageRef = useRef<HTMLDivElement>(null);
  const [stageHeight, setStageHeight] = useState<number | null>(null);

  useLayoutEffect(() => {
    const el = stageRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => {
      const height = Math.ceil(el.getBoundingClientRect().height);
      setStageHeight((prev) => (prev !== null && height <= prev ? prev : height));
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <section className="hero container" id="tracker">
      <div
        className="hero-grid"
        style={
          stageHeight
            ? ({ '--hero-stage-h': `${stageHeight}px` } as CSSProperties)
            : undefined
        }
      >
        <div className="hero-copy">
          <div className="hero-head">
            <span className="badge">
              <span className="stop sm" aria-hidden="true" />
              Бесплатный социальный проект
            </span>
            <h1 id="homeTitle" tabIndex={-1} aria-label="Моя жизнь. Мой выбор.">
              Моя жизнь<i className="stop" aria-hidden="true" />
              <br />
              Мой выбор<i className="stop" aria-hidden="true" />
            </h1>
          </div>

          <div className="hero-tail">
            <p className="lead">
              Поддержка при отказе от сигарет и алкоголя. Следите за прогрессом, отмечайте
              каждый день и пользуйтесь инструментами помощи при тяге.
            </p>
            <div className="hero-ctas">
              <a
                className="btn btn-ink"
                href={bot.url}
                target="_blank"
                rel="noopener noreferrer"
              >
                <TelegramIcon /> {bot.label} в Telegram
              </a>
              <a className="btn btn-ink" href={WORKSPACE_HREF}>
                Начать на сайте
              </a>
            </div>
            <p className="note">Без рекламы и подписок. Сайт не заменяет врача.</p>
          </div>
        </div>

        <div
          className="stage"
          ref={stageRef}
          aria-label="Демонстрационный счётчик прогресса: пример данных без сохранения"
        >
          <TrackSwitch
            track={input.track}
            onChange={handleTrackChange}
            ariaLabel="Выбор направления для демонстрации"
          />

          <div className="stage-head">
            <p className="demo-caption">Демонстрация</p>
            <a
              className="stage-telegram"
              href={bot.url}
              target="_blank"
              rel="noopener noreferrer"
            >
              <TelegramIcon /> {bot.label} в Telegram
            </a>
          </div>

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

          <p className="next-line" id="nextLine" aria-live="polite">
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
                    Стоимость пачки сигарет, ₽
                    <input
                      id="packInput"
                      aria-describedby="demoPackSize"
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
                  <p className="note pack-size" id="demoPackSize">
                    Цена указана за пачку из 20 сигарет.
                  </p>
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

        </div>
      </div>
    </section>
  );
}
