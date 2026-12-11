import { t } from '../i18n/locale.ts';
export type TrackId = 'smoke' | 'drink';
export type ThemeChoice = 'light' | 'dark';

export interface RecoveryItem {
  title: string;
  text: string;
}

export type MilestoneId = '1d' | '3d' | '7d' | '14d' | '30d' | '60d' | '90d' | '365d';

export interface MilestoneItem {
  id: MilestoneId;
  days: number;
  label: string;
}

export interface FaqItem {
  question: string;
  answer: string;
  telegramLink?: boolean;
  androidLink?: boolean;
}

export const RUSTORE_APP_URL = 'https://www.rustore.ru/catalog/app/ru.nebudu.app';

export const TELEGRAM_SMOKE_BOT = {
  label: 'НЕ КУРЮ',
  handle: '@ne_kuryu_progress_bot',
  url: 'https://t.me/ne_kuryu_progress_bot',
};

export const TELEGRAM_DRINK_BOT = {
  label: 'НЕ ПЬЮ',
  handle: '@happy_without_alcohol_bot',
  url: 'https://t.me/happy_without_alcohol_bot',
};

export const ALCOHOL_WARNING =
  t('siteContent.alcoholWarning');

export const EMERGENCY_HELP = t('siteContent.emergencyHelp');
export const EMERGENCY_DETAILS =
  t('siteContent.emergencyDetails');

export const WEB_EXPORT_NOTICE =
  t('siteContent.exportNotice');

export const MANIFEST_ITEMS = [
  t('siteContent.free'),
  t('siteContent.noAds'),
  t('siteContent.noSubscriptions'),
  t('siteContent.noPaidFeatures'),
  t('siteContent.noDataSales'),
] as const;

export const MILESTONES: readonly MilestoneItem[] = [
  { id: '1d', days: 1, label: t('siteContent.firstDay') },
  { id: '3d', days: 3, label: t('siteContent.threeDays') },
  { id: '7d', days: 7, label: t('siteContent.week') },
  { id: '14d', days: 14, label: t('siteContent.twoWeeks') },
  { id: '30d', days: 30, label: t('siteContent.month') },
  { id: '60d', days: 60, label: t('siteContent.twoMonths') },
  { id: '90d', days: 90, label: t('siteContent.threeMonths') },
  { id: '365d', days: 365, label: t('siteContent.year') },
];

export const RECOVERY_DATA: Record<TrackId, readonly RecoveryItem[]> = {
  smoke: [
    { title: t('siteContent.firstDay'), text: t('siteContent.smokeFirstDay') },
    { title: t('siteContent.smokeTasteTitle'), text: t('siteContent.smokeTaste') },
    { title: t('siteContent.smokeCirculationTitle'), text: t('siteContent.smokeCirculation') },
    { title: t('siteContent.smokeBreathingTitle'), text: t('siteContent.smokeBreathing') },
    { title: t('siteContent.smokeHeartTitle'), text: t('siteContent.smokeHeart') },
    { title: t('siteContent.smokeLongTermTitle'), text: t('siteContent.smokeLongTerm') },
  ],
  drink: [
    { title: t('siteContent.firstDay'), text: t('siteContent.drinkFirstDay') },
    { title: t('siteContent.drinkFirstWeeksTitle'), text: t('siteContent.drinkFirstWeeks') },
    { title: t('siteContent.drinkMonthTitle'), text: t('siteContent.drinkMonth') },
    { title: t('siteContent.drinkLiverTitle'), text: t('siteContent.drinkLiver') },
    { title: t('siteContent.drinkHeartTitle'), text: t('siteContent.drinkHeart') },
    { title: t('siteContent.drinkLongTermTitle'), text: t('siteContent.drinkLongTerm') },
  ],
};

interface SourceItem {
  label: string;
  url: string;
}

export const RECOVERY_SOURCES: Record<TrackId, readonly SourceItem[]> = {
  smoke: [
    {
      label: t('siteContent.who'),
      url: 'https://www.who.int/news-room/questions-and-answers/item/tobacco-health-benefits-of-smoking-cessation',
    },
    {
      label: t('siteContent.cdc'),
      url: 'https://www.cdc.gov/tobacco/about/benefits-of-quitting.html',
    },
    {
      label: t('siteContent.nhsSmoking'),
      url: 'https://www.nhs.uk/better-health/quit-smoking/ready-to-quit-smoking/what-could-happen-when-you-quit-smoking/',
    },
  ],
  drink: [
    {
      label: t('siteContent.nhsDrinking'),
      url: 'https://www.nhs.uk/better-health/drink-less/',
    },
    {
      label: t('siteContent.mehta'),
      url: 'https://bmjopen.bmj.com/content/8/5/e020673',
    },
    {
      label: t('siteContent.leeds'),
      url: 'https://www.leedsth.nhs.uk/patients/resources/alcohol-and-your-liver/',
    },
    {
      label: t('siteContent.iarc'),
      url: 'https://www.iarc.who.int/news-events/iarc-handbooks-of-cancer-prevention-volume-20a-reduction-or-cessation-of-alcohol-consumption/',
    },
  ],
};

export const FAQ_ITEMS: readonly FaqItem[] = [
  {
    question: t('siteContent.faqFreeQuestion'),
    answer: t('siteContent.faqFreeAnswer'),
  },
  {
    question: t('siteContent.faqTelegramQuestion'),
    answer: t('siteContent.faqTelegramAnswer'),
    telegramLink: true,
  },
  {
    question: t('siteContent.faqRelapseQuestion'),
    answer:
      t('siteContent.faqRelapseAnswer'),
  },
  {
    question: t('siteContent.faqSafetyQuestion'),
    answer: t('siteContent.faqSafetyAnswer', { ALCOHOL_WARNING, EMERGENCY_DETAILS }),
  },
  {
    question: t('siteContent.faqStorageQuestion'),
    answer:
      t('siteContent.faqStorageAnswer'),
  },
  {
    question: t('siteContent.faqExportQuestion'),
    answer:
      t('siteContent.faqExportAnswer', { WEB_EXPORT_NOTICE }),
  },
  {
    question: t('siteContent.faqAndroidQuestion'),
    answer: t('siteContent.faqAndroidAnswer'),
    androidLink: true,
  },
];

export const DEFAULT_REASONS: readonly string[] = [
  t('siteContent.reasonBreathing'),
  t('siteContent.motto'),
];

export const DEMO_PRESETS = [
  { days: 1, label: t('siteContent.preset1') },
  { days: 7, label: t('siteContent.preset7') },
  { days: 14, label: t('siteContent.preset14') },
  { days: 30, label: t('siteContent.preset30') },
  { days: 100, label: t('siteContent.preset100') },
  { days: 365, label: t('siteContent.year') },
] as const;
