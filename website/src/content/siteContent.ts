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

// Сроки и источники взяты из Android Recovery.kt и сверены с публикациями для сайта.
export const RECOVERY_DATA: Record<TrackId, readonly RecoveryItem[]> = {
  smoke: [
    { title: 'Первые сутки', text: 'В крови становится меньше угарного газа, и организм лучше получает кислород.' },
    { title: 'Через 2 дня', text: 'Вкус и обоняние становятся ярче. Знакомые блюда и запахи открываются заново.' },
    { title: 'Через 2–12 недель', text: 'Улучшается кровообращение, лёгкие работают лучше и двигаться становится легче.' },
  ],
  drink: [
    { title: 'Через несколько недель', text: 'Если в печени накопился жир из-за алкоголя, отказ помогает уменьшить его количество.' },
    { title: 'Примерно через месяц', text: 'Давление может снизиться, а организм — лучше регулировать уровень сахара в крови.' },
    { title: 'Через 6–12 месяцев', text: 'Постепенно восстанавливаются внимание и память: становится легче сосредоточиться и запоминать.' },
  ],
};

interface SourceItem {
  label: string;
  url: string;
}

export const RECOVERY_SOURCES: Record<TrackId, readonly SourceItem[]> = {
  smoke: [
    {
      label: 'ВОЗ · кровообращение и работа лёгких',
      url: 'https://www.who.int/news-room/questions-and-answers/item/tobacco-health-benefits-of-smoking-cessation',
    },
    {
      label: 'NHS · кислород, вкус и обоняние',
      url: 'https://www.nhs.uk/better-health/quit-smoking/ready-to-quit-smoking/what-could-happen-when-you-quit-smoking/',
    },
  ],
  drink: [
    {
      label: 'Thomes и соавт. · восстановление печени',
      url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC8041137/',
    },
    {
      label: 'Mehta и соавт. · давление и обмен веществ',
      url: 'https://bmjopen.bmj.com/content/8/5/e020673',
    },
    {
      label: 'Powell и соавт. · внимание и память',
      url: 'https://journals.plos.org/plosone/article?id=10.1371/journal.pone.0296043',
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
