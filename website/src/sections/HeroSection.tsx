import { t } from '../i18n/locale.ts';
import { TelegramIcon } from '../components/TelegramIcon';
import { ExternalLink } from '../components/ExternalLink';
import { DemoCounterStage } from '../components/DemoCounterStage';
import { metrica } from '../metrica';
import {
  TELEGRAM_DRINK_BOT,
  TELEGRAM_SMOKE_BOT,
} from '../content/siteContent';
import {
  type DemoCalculation,
  type DemoInput,
} from '../model/demo';

import { WORKSPACE_HREF } from '../navigation';

interface HeroSectionProps {
  input: DemoInput;
  calc: DemoCalculation;
  onUpdateInput: (patch: Partial<DemoInput>) => void;
  onOpenDrinkTelegram: (trigger: HTMLButtonElement) => void;
  onOpenWorkspace?: () => void;
}

export function HeroSection({
  input,
  calc,
  onUpdateInput,
  onOpenDrinkTelegram,
  onOpenWorkspace,
}: HeroSectionProps) {
  const isSmoke = input.track === 'smoke';
  const bot = isSmoke ? TELEGRAM_SMOKE_BOT : TELEGRAM_DRINK_BOT;
  const telegramLabel = <><TelegramIcon /><span>{t('HeroSection.telegram', { track: t(isSmoke ? 'siteContent.smoke' : 'siteContent.drink') })}</span></>;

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
              <a
                className="btn btn-ink"
                href={WORKSPACE_HREF}
                onClick={() => {
                  onOpenWorkspace?.();
                  metrica?.goal('start_on_site');
                }}
              >
                {t('HeroSection.start')}
              </a>
            </div>
          </div>
        </div>

        <DemoCounterStage
          input={input}
          calc={calc}
          onUpdateInput={onUpdateInput}
        />
      </div>
    </section>
  );
}
