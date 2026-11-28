import { useMemo, useState } from 'react';
import appIconRounded from '../assets/brand/icon-rounded.svg';
import { ANDROID_SPECS, ANDROID_TOKENS, type TrackId } from '../content/siteContent';
import type { DemoCalculation } from '../model/demo';

interface AndroidSectionProps {
  track: TrackId;
  calc: DemoCalculation;
  onOpenSos: (trigger: HTMLElement) => void;
}

const WEEKDAYS_SHORT = ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'] as const;

export function AndroidSection({ track, calc, onOpenSos }: AndroidSectionProps) {
  const [lightMockup, setLightMockup] = useState(false);
  const isSmoke = track === 'smoke';

  const weekDays = useMemo(() => {
    const today = new Date();
    return Array.from({ length: 7 }, (_, i) => {
      const dt = new Date(today);
      dt.setDate(today.getDate() - (6 - i));
      return {
        key: `${dt.getFullYear()}-${dt.getMonth()}-${dt.getDate()}`,
        label: WEEKDAYS_SHORT[dt.getDay()],
        daysAgo: 6 - i,
      };
    });
  }, []);

  return (
    <section className="section" id="android">
      <div className="container android">
        <div>
          <div className="app-head">
            <img
              src={appIconRounded}
              alt="Иконка приложения Не буду."
              className="app-icon-svg"
              width={64}
              height={64}
            />
            <div>
              <span className="tag">В разработке</span>
              <h2 className="app-title">
                Android-приложение и виджеты<i className="stop" aria-hidden="true" />
              </h2>
            </div>
          </div>

          <p className="lead">
            Виджеты на главном экране покажут ваш прогресс и дадут доступ к дыхательной паузе в
            одно касание — без рекламы и лишних уведомлений.
          </p>

          <div className="specs">
            {ANDROID_SPECS.map((spec) => (
              <div key={spec.title}>
                <h3>{spec.title}</h3>
                <p>{spec.text}</p>
              </div>
            ))}
          </div>

          <div className="tokens" aria-label="Токены дизайн-системы для Android">
            {ANDROID_TOKENS.map((token) => (
              <div key={token.name} className="token">
                <i style={{ background: token.colorVar }} aria-hidden="true" />
                <div>
                  <b>{token.name}</b>
                  <span>{token.value}</span>
                </div>
              </div>
            ))}
          </div>

          <div className="android-actions">
            <button
              type="button"
              className="btn"
              id="widgetThemeToggle"
              aria-pressed={lightMockup}
              onClick={() => setLightMockup((prev) => !prev)}
            >
              Сменить тему виджетов
            </button>
            <span className="note">Макет концепции. Дата релиза пока не объявлена.</span>
          </div>
        </div>

        <div className="mockup-wrap">
          <p className="demo-caption">Демонстрация · макет Android-виджетов</p>
          <div
            className={lightMockup ? 'phone is-light' : 'phone'}
            id="phoneMockup"
            aria-label="Демонстрационный макет виджетов на экране Android"
          >
            <div className="phone-status">
              <span className="tabular">09:41</span>
              <span id="widgetTrackLabel">{isSmoke ? 'НЕ КУРЮ' : 'НЕ ПЬЮ'}</span>
              <span>Android</span>
            </div>

            <div className="w-row">
              <div className="w w-green">
                <span className="s" id="wTrackSub">
                  {isSmoke ? 'Без сигарет' : 'Без алкоголя'}
                </span>
                <span className="v tabular" id="wDays">
                  {calc.days} дн.
                </span>
                <span className="s">Моя жизнь. Мой выбор.</span>
              </div>
              <div className="w">
                <span className="s">Экономия</span>
                <span className="v tabular" id="wSaved">
                  {calc.savedFormatted}
                </span>
                <span className="s" id="wSecond">
                  {isSmoke ? calc.avoidedFormatted : 'Трезвый ритм'}
                </span>
              </div>
            </div>

            <div className="w w-action">
              <div>
                <div className="w-action-title">Тяга сейчас</div>
                <div className="s">Пауза и дыхание</div>
              </div>
              <button
                type="button"
                className="w-btn"
                aria-label="Пауза"
                onClick={(e) => onOpenSos(e.currentTarget)}
              >
                Пауза
              </button>
            </div>

            <div className="w">
              <div className="w-week-head">
                <span className="s">Последние 7 дней</span>
                <span className="s">Не буду.</span>
              </div>
              <div className="w-week" id="widgetWeek" aria-hidden="true">
                {weekDays.map((day) => (
                  <div key={day.key} className="w-day">
                    <div className={day.daysAgo < calc.days ? 'w-dot on' : 'w-dot'} />
                    <span>{day.label}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
