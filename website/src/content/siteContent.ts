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
}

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
  'При физической зависимости резкий отказ от алкоголя может быть опасен. Обсудите безопасный план отказа с врачом.';

export const EMERGENCY_HELP = 'При опасных симптомах звоните 112.';
export const EMERGENCY_DETAILS =
  'При судорогах, галлюцинациях, сильной спутанности сознания или угрозе жизни нужна экстренная помощь.';

export const WEB_EXPORT_NOTICE =
  'JSON-файл содержит личные данные и автоматически не шифруется. Загрузить его обратно на сайт пока нельзя.';

export const MANIFEST_ITEMS = [
  'Бесплатно',
  'Без рекламы',
  'Без подписок',
  'Без платных функций',
  'Без продажи данных',
] as const;

export const MILESTONES: readonly MilestoneItem[] = [
  { id: '1d', days: 1, label: 'Первые сутки' },
  { id: '3d', days: 3, label: 'Три дня' },
  { id: '7d', days: 7, label: 'Неделя' },
  { id: '14d', days: 14, label: 'Две недели' },
  { id: '30d', days: 30, label: 'Месяц' },
  { id: '60d', days: 60, label: 'Два месяца' },
  { id: '90d', days: 90, label: 'Три месяца' },
  { id: '365d', days: 365, label: 'Год' },
];

export const RECOVERY_DATA: Record<TrackId, readonly RecoveryItem[]> = {
  smoke: [
    { title: 'Первые сутки', text: 'В крови становится меньше угарного газа. Организм получает больше кислорода.' },
    { title: '2–3 дня', text: 'Вкус и обоняние становятся ярче. Дышать становится легче.' },
    { title: '2–12 недель', text: 'Улучшаются кровообращение и работа лёгких.' },
    { title: '3–9 месяцев', text: 'Уменьшаются кашель и одышка. Дыхательная система продолжает восстанавливаться.' },
    { title: '1 год', text: 'По данным ВОЗ, риск ишемической болезни сердца примерно вдвое ниже, чем при продолжении курения.' },
    { title: '5–10 лет и далее', text: 'Со временем снижается риск инсульта и некоторых видов рака, в том числе рака лёгких.' },
  ],
  drink: [
    { title: 'Первые сутки', text: 'Без новых порций алкоголя организм больше не получает дополнительную алкогольную нагрузку.' },
    { title: 'Первые недели', text: 'Днём может стать больше энергии. Сон и концентрация могут улучшаться постепенно.' },
    { title: 'Около месяца', text: 'В исследовании после месяца без алкоголя у участников снизилось давление и улучшилась чувствительность к инсулину.' },
    { title: 'Недели и месяцы', text: 'Отказ даёт печени возможность восстанавливаться. Если из-за алкоголя в ней накопился жир, его количество может уменьшиться.' },
    { title: 'Месяцы и годы', text: 'Со временем снижается риск высокого давления и инсульта. Это долгосрочная польза для сердца и сосудов.' },
    { title: 'Годы без алкоголя', text: 'Со временем снижается риск некоторых видов рака, в том числе рака полости рта и пищевода.' },
  ],
};

interface SourceItem {
  label: string;
  url: string;
}

export const RECOVERY_SOURCES: Record<TrackId, readonly SourceItem[]> = {
  smoke: [
    {
      label: 'ВОЗ · польза отказа от курения',
      url: 'https://www.who.int/news-room/questions-and-answers/item/tobacco-health-benefits-of-smoking-cessation',
    },
    {
      label: 'CDC · изменения с течением времени',
      url: 'https://www.cdc.gov/tobacco/about/benefits-of-quitting.html',
    },
    {
      label: 'NHS · кислород, вкус и обоняние',
      url: 'https://www.nhs.uk/better-health/quit-smoking/ready-to-quit-smoking/what-could-happen-when-you-quit-smoking/',
    },
  ],
  drink: [
    {
      label: 'NHS · польза снижения употребления алкоголя',
      url: 'https://www.nhs.uk/better-health/drink-less/',
    },
    {
      label: 'Mehta и соавт. · давление и обмен веществ',
      url: 'https://bmjopen.bmj.com/content/8/5/e020673',
    },
    {
      label: 'Leeds NHS · алкоголь и печень',
      url: 'https://www.leedsth.nhs.uk/patients/resources/alcohol-and-your-liver/',
    },
    {
      label: 'IARC · изменение риска рака после отказа',
      url: 'https://www.iarc.who.int/news-events/iarc-handbooks-of-cancer-prevention-volume-20a-reduction-or-cessation-of-alcohol-consumption/',
    },
  ],
};

export const FAQ_ITEMS: readonly FaqItem[] = [
  {
    question: 'Проект действительно полностью бесплатный?',
    answer: 'Да. В «Не буду.» нет рекламы, платных подписок, закрытых функций и продажи данных.',
  },
  {
    question: 'Где уже можно пользоваться трекером?',
    answer: 'Оба трекера уже доступны в Telegram, у каждого направления свой бот.',
    telegramLink: true,
  },
  {
    question: 'Что делать, если случился срыв?',
    answer:
      'Срыв бывает у многих и не перечёркивает пройденное вами время. В дневнике он отмечается спокойно, без осуждения — вы можете записать, что произошло, и продолжить путь.',
  },
  {
    question: 'Безопасно ли резко бросать алкоголь самостоятельно?',
    answer: `${ALCOHOL_WARNING} ${EMERGENCY_DETAILS} В этих случаях звоните 112.`,
  },
  {
    question: 'Где хранятся личные данные и кто может их увидеть?',
    answer:
      'Счётчики, записи дневника, личные причины и настройки хранятся только локально в IndexedDB вашего браузера и не отправляются на сервер. Записи могут видеть другие пользователи того же профиля браузера и устройства. Хостинг получает только технические сетевые метаданные при загрузке страниц сайта. Данные, которыми вы пользуетесь в Telegram-ботах, хранятся отдельно, по правилам ботов.',
  },
  {
    question: 'Как работают экспорт, удаление и восстановление данных?',
    answer:
      `Во вкладке «Настройки» личного пространства можно скачать сохранённые данные. ${WEB_EXPORT_NOTICE} Там же можно удалить данные отдельного направления или очистить данные обоих направлений во всех открытых вкладках.`,
  },
  {
    question: 'Когда выйдет Android-приложение?',
    answer: 'Приложение с виджетами отправлено на модерацию RuStore 1 декабря 2026 года. Дата публикации пока не объявлена.',
  },
];

export const DEFAULT_REASONS: readonly string[] = [
  'Дышать свободнее и спокойнее',
  'Моя жизнь. Мой выбор.',
];

export const DEMO_PRESETS = [
  { days: 1, label: '1 день' },
  { days: 7, label: '7 дней' },
  { days: 14, label: '14 дней' },
  { days: 30, label: '30 дней' },
  { days: 100, label: '100 дней' },
  { days: 365, label: 'Год' },
] as const;
