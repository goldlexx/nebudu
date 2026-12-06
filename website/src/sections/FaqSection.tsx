import { Fragment } from 'react';
import { messageParts, t } from '../i18n/locale.ts';
import { ExternalLink } from '../components/ExternalLink';
import { metrica } from '../metrica';
import { FAQ_ITEMS, TELEGRAM_SMOKE_BOT } from '../content/siteContent';

export function FaqSection() {
  return (
    <section className="section faq-section" id="faq">
      <div className="container about">
        <div>
          <h2>
            {t('FaqSection.title')}<span className="nowrap">{t('FaqSection.questions')}<i className="stop" aria-hidden="true" /></span>
          </h2>
          <p className="lead">
            {t('FaqSection.intro')}
          </p>
          <p className="note about-note">
            {t('FaqSection.trust')}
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
                  {messageParts('FaqSection.telegramAnswer', {
                    answer: item.answer,
                    smoke: (
                      <Fragment key="smoke">
                        <ExternalLink href={TELEGRAM_SMOKE_BOT.url}>
                          {t('FaqSection.smokeTelegram')}
                        </ExternalLink>
                        {` (${TELEGRAM_SMOKE_BOT.handle})`}
                      </Fragment>
                    ),
                    drink: <a key="drink" href="#direction-drink">{t('FaqSection.drinkTelegram')}</a>,
                  })}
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
