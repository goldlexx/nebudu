import { FAQ_ITEMS, TELEGRAM_DRINK_BOT, TELEGRAM_SMOKE_BOT } from '../content/siteContent';

export function FaqSection() {
  return (
    <section className="section faq-section" id="faq">
      <div className="container about">
        <div>
          <h2>
            О проекте и частые вопросы<i className="stop" aria-hidden="true" />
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
            <details key={item.question}>
              <summary>{item.question}</summary>
              {item.telegramLink ? (
                <p>
                  Направление «НЕ КУРЮ» уже работает в Telegram:{' '}
                  <a href={TELEGRAM_SMOKE_BOT.url} target="_blank" rel="noopener noreferrer">
                    {TELEGRAM_SMOKE_BOT.handle}
                  </a>
                  . Направление «НЕ ПЬЮ» ({TELEGRAM_DRINK_BOT.handle}) сейчас проходит закрытое
                  тестирование.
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
