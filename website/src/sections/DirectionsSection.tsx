import { TelegramIcon } from '../components/TelegramIcon';
import { AlcoholSafety } from '../components/AlcoholSafety';
import { ExternalLink } from '../components/ExternalLink';
import { TELEGRAM_DRINK_BOT, TELEGRAM_SMOKE_BOT } from '../content/siteContent';

export function DirectionsSection() {
  return (
    <section className="section" id="directions">
      <div className="container">
        <div className="section-head">
          <h2>
            Два направления<i className="stop" aria-hidden="true" />
            <br />
            Спокойный ритм<i className="stop" aria-hidden="true" />
          </h2>
          <p>
            Выберите то, что актуально для вас сейчас. Каждый трекер устроен просто: время,
            экономия, самочувствие и поддержка в трудную минуту.
          </p>
        </div>
        <div className="routes">
          <article className="route">
            <div className="route-top">
              <h3>
                Не курю<i className="stop" aria-hidden="true" />
              </h3>
              <span className="status live">
                <span className="sd good" aria-hidden="true" />
                Работает сейчас
              </span>
            </div>
            <ul className="lines">
              <li>Счётчик дней, экономии и невыкуренных сигарет</li>
              <li>Ориентиры восстановления организма</li>
              <li>Быстрая поддержка, когда накрывает тяга</li>
            </ul>
            <div className="route-foot">
              <ExternalLink
                className="btn btn-green"
                href={TELEGRAM_SMOKE_BOT.url}
              >
                <TelegramIcon /> Открыть в Telegram
              </ExternalLink>
              <span className="note">{TELEGRAM_SMOKE_BOT.handle}</span>
            </div>
          </article>

          <article className="route" id="direction-drink">
            <div className="route-top">
              <h3>
                Не пью<i className="stop" aria-hidden="true" />
              </h3>
              <span className="status live">
                <span className="sd good" aria-hidden="true" />
                Работает сейчас
              </span>
            </div>
            <ul className="lines">
              <li>Трезвые дни и бережный календарь пути</li>
              <li>Ежедневные заметки без упрёков и оценок</li>
              <li>Поддержка и напоминания о безопасности</li>
            </ul>
            <AlcoholSafety details />
            <div className="route-foot">
              <ExternalLink
                className="btn btn-green"
                href={TELEGRAM_DRINK_BOT.url}
              >
                <TelegramIcon /> Открыть в Telegram
              </ExternalLink>
              <span className="note">{TELEGRAM_DRINK_BOT.handle}</span>
            </div>
          </article>
        </div>
      </div>
    </section>
  );
}
