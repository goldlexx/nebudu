import { ExternalLink } from '../components/ExternalLink';
import { metrica } from '../metrica';
import { FAQ_ITEMS, TELEGRAM_SMOKE_BOT } from '../content/siteContent';

export function FaqSection() {
  return (
    <section className="section faq-section" id="faq">
      <div className="container about">
        <div>
          <h2>
            О проекте и частые <span className="nowrap">вопросы<i className="stop" aria-hidden="true" /></span>
          </h2>
          <p className="lead">
            «Не буду.» создан как бесплатный социальный инструмент. Мы не зарабатываем на тревоге,
            не показываем рекламу и не продаём данные.
          </p>
          <p className="note about-note">
            На сайте нет выдуманных отзывов или искусственной статистики пользователей. Личные
            данные остаются на вашем устройстве.
          </p>
        </div>

        <div className="faq">
          {FAQ_ITEMS.map((item) => (
            <details key={item.question} onToggle={(event) => {
              if (event.currentTarget.open) metrica?.goal('faq_open');
            }}>
              <summary>{item.question}</summary>
              {item.telegramLink ? (
                <p>
                  {item.answer} «НЕ КУРЮ» —{' '}
                  <ExternalLink href={TELEGRAM_SMOKE_BOT.url}>
                    {TELEGRAM_SMOKE_BOT.handle}
                  </ExternalLink>
                  . <a href="#direction-drink">«НЕ ПЬЮ» в Telegram</a>
                  .
                </p>
              ) : (
                <p>{item.answer}</p>
              )}
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
