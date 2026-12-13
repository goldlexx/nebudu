import { getCurrentLanguage, t } from '../i18n/locale.ts';
import { localeHref } from '../i18n/paths';
import { TelegramIcon } from '../components/TelegramIcon';
import { ExternalLink } from '../components/ExternalLink';
import { TELEGRAM_DRINK_BOT, TELEGRAM_SMOKE_BOT } from '../content/siteContent';

export function DirectionsSection({ onOpenDrinkTelegram }: { onOpenDrinkTelegram: (trigger: HTMLButtonElement) => void }) {
  const language = getCurrentLanguage();
  return (
    <section className="section" id="directions">
      <div className="container">
        <div className="section-head">
          <h2>
            {t('DirectionsSection.title')}<span className="nowrap">{t('DirectionsSection.directions')}<i className="stop" aria-hidden="true" /></span>
            <br />
            {t('DirectionsSection.subtitle')}<span className="nowrap">{t('DirectionsSection.rhythm')}<i className="stop" aria-hidden="true" /></span>
          </h2>
          <p>
            {t('DirectionsSection.intro')}
          </p>
        </div>
        <div className="routes">
          <article className="route">
            <div className="route-top">
              <h3>
                {t('DirectionsSection.not')}<span className="nowrap">{t('DirectionsSection.smoke')}<i className="stop" aria-hidden="true" /></span>
              </h3>
              <span className="status live">
                <span className="sd good" aria-hidden="true" />
                {t('DirectionsSection.available')}
              </span>
            </div>
            <ul className="lines">
              <li>{t('DirectionsSection.smokeCounter')}</li>
              <li>{t('DirectionsSection.smokeRecovery')}</li>
              <li>{t('DirectionsSection.smokeSupport')}</li>
            </ul>
            <div className="route-foot">
              <ExternalLink
                className="btn btn-green"
                href={TELEGRAM_SMOKE_BOT.url}
              >
                <TelegramIcon />{t('DirectionsSection.smokeTelegram')}
              </ExternalLink>
              <span className="note">{TELEGRAM_SMOKE_BOT.handle}</span>
            </div>
            <p className="route-more">
              <a href={localeHref(language, 'smoke')}>{t('DirectionsSection.smokeMore')}</a>
            </p>
          </article>

          <article className="route" id="direction-drink">
            <div className="route-top">
              <h3>
                {t('DirectionsSection.not')}<span className="nowrap">{t('DirectionsSection.drink')}<i className="stop" aria-hidden="true" /></span>
              </h3>
              <span className="status live">
                <span className="sd good" aria-hidden="true" />
                {t('DirectionsSection.available')}
              </span>
            </div>
            <ul className="lines">
              <li>{t('DirectionsSection.drinkCounter')}</li>
              <li>{t('DirectionsSection.drinkDiary')}</li>
              <li>{t('DirectionsSection.drinkSupport')}</li>
            </ul>
            <div className="route-foot">
              <button type="button" className="btn btn-green" aria-haspopup="dialog" onClick={(event) => onOpenDrinkTelegram(event.currentTarget)}>
                <TelegramIcon />{t('DirectionsSection.drinkTelegram')}
              </button>
              <span className="note">{TELEGRAM_DRINK_BOT.handle}</span>
            </div>
            <p className="route-more">
              <a href={localeHref(language, 'drink')}>{t('DirectionsSection.drinkMore')}</a>
            </p>
          </article>
        </div>
      </div>
    </section>
  );
}
