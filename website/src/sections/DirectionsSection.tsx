import { TelegramIcon } from '../components/TelegramIcon';
import { ExternalLink } from '../components/ExternalLink';
import { TELEGRAM_DRINK_BOT, TELEGRAM_SMOKE_BOT } from '../content/siteContent';

export function DirectionsSection({ onOpenDrinkTelegram }: { onOpenDrinkTelegram: (trigger: HTMLButtonElement) => void }) {
  return (
    <section className="section" id="directions">
      <div className="container">
        <div className="section-head">
          <h2>
            Два <span className="nowrap">направления<i className="stop" aria-hidden="true" /></span>
            <br />
            Спокойный <span className="nowrap">ритм<i className="stop" aria-hidden="true" /></span>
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
                Не <span className="nowrap">курю<i className="stop" aria-hidden="true" /></span>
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
                <TelegramIcon /> НЕ КУРЮ в Telegram
              </ExternalLink>
              <span className="note">{TELEGRAM_SMOKE_BOT.handle}</span>
            </div>
          </article>

          <article className="route" id="direction-drink">
            <div className="route-top">
              <h3>
                Не <span className="nowrap">пью<i className="stop" aria-hidden="true" /></span>
              </h3>
              <span className="status live">
                <span className="sd good" aria-hidden="true" />
                Работает сейчас
              </span>
            </div>
            <ul className="lines">
              <li>Счётчик дней без алкоголя и календарь прогресса</li>
              <li>Ежедневные заметки без упрёков и оценок</li>
              <li>Поддержка в моменты тяги</li>
            </ul>
            <div className="route-foot">
              <button type="button" className="btn btn-green" aria-haspopup="dialog" onClick={(event) => onOpenDrinkTelegram(event.currentTarget)}>
                <TelegramIcon /> НЕ ПЬЮ в Telegram
              </button>
              <span className="note">{TELEGRAM_DRINK_BOT.handle}</span>
            </div>
          </article>
        </div>
      </div>
    </section>
  );
}
