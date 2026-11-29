export type TrackId = 'smoke' | 'drink';
export type ThemeChoice = 'light' | 'dark';

export interface RecoveryItem {
  days: number;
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
    {
      days: 1,
      title: 'Первые сутки',
      text: 'Пульс начинает снижаться, уровень угарного газа в крови уменьшается.',
    },
    {
      days: 14,
      title: '2–12 недель',
      text: 'Постепенно улучшаются кровообращение и работа лёгких.',
    },
    {
      days: 30,
      title: '1–9 месяцев',
      text: 'Могут уменьшаться кашель и одышка.',
    },
  ],
  drink: [
    {
      days: 1,
      title: 'Первые сутки',
      text: 'Организм начинает адаптироваться к отсутствию алкоголя. Возможны тревожность и нарушения сна.',
    },
    {
      days: 7,
      title: 'Первая неделя',
      text: 'У многих постепенно ослабевают симптомы отмены. Сон может оставаться нарушенным.',
    },
    {
      days: 30,
      title: 'Месяц и дальше',
      text: 'Могут улучшаться сон, артериальное давление и обмен веществ.',
    },
  ],
};

export interface SourceItem {
  label: string;
  url: string;
}

export const RECOVERY_SOURCES: readonly SourceItem[] = [
  {
    label: 'ВОЗ',
    url: 'https://www.who.int/news-room/questions-and-answers/item/tobacco-health-benefits-of-smoking-cessation',
  },
  {
    label: 'CDC',
    url: 'https://www.cdc.gov/tobacco/about/benefits-of-quitting.html',
  },
  {
    label: 'NHS',
    url: 'https://www.nhs.uk/conditions/alcohol-use-disorder/',
  },
  {
    label: 'NIAAA',
    url: 'https://rethinkingdrinking.niaaa.nih.gov/tools/worksheets-more/how-stop-alcohol-cravings',
  },
  {
    label: 'BMJ Open',
    url: 'https://bmjopen.bmj.com/content/8/5/e020673',
  },
  {
    label: 'Smokefree',
    url: 'https://smokefree.gov/challenges-when-quitting/cravings-triggers/how-manage-cravings',
  },
];

export const ANDROID_SPECS = [
  {
    title: 'Компактная пара 2×1',
    text: 'Дни отказа и примерная экономия всегда на виду.',
  },
  {
    title: 'Быстрая помощь 4×1',
    text: 'Мгновенный запуск 5-минутной паузы или дыхания при тяге.',
  },
  {
    title: 'Недельный ритм 4×2',
    text: 'Семь последних дней отметок и текущее направление.',
  },
] as const;

export const ANDROID_TOKENS = [
  { name: 'primary', value: '#49CC2C, точка бренда', colorVar: 'var(--primary)' },
  { name: 'onPrimary', value: '#191919', colorVar: 'var(--on-primary)' },
  { name: 'background', value: '#F7F5F4 / #191919', colorVar: 'var(--background)' },
  { name: 'surface', value: '#FFFFFF / тёмная', colorVar: 'var(--surface)' },
] as const;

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
    answer:
      'Нет, если есть физическая зависимость или длительное регулярное употребление. Резкий отказ в таких случаях может быть опасен. Пожалуйста, проконсультируйтесь с врачом. При тяжёлых симптомах вызывайте скорую помощь (112).',
  },
  {
    question: 'Где хранятся личные данные и кто может их увидеть?',
    answer:
      'Счётчики, записи дневника, личные причины и настройки хранятся только локально в IndexedDB вашего браузера и не отправляются на сервер. Записи могут видеть другие пользователи того же профиля браузера и устройства. Хостинг получает только технические сетевые метаданные при загрузке страниц сайта. Данные, которыми вы пользуетесь в Telegram-ботах, хранятся отдельно, по правилам ботов.',
  },
  {
    question: 'Как работают экспорт, удаление и восстановление данных?',
    answer:
      'Во вкладке «Настройки» личного пространства можно скачать сохранённые данные в JSON-файл — он содержит записи в открытом виде, без шифрования. Можно удалить как отдельное направление, так и все данные во всех открытых вкладках. Данные привязаны к адресу сайта: на другом домене или предварительном адресе они не появятся. Импорт файла на сайте сейчас не предусмотрен: при очистке данных браузера или закрытии приватного окна без экспорта восстановить записи не получится.',
  },
  {
    question: 'Когда выйдет Android-приложение?',
    answer: 'Приложение с виджетами находится в разработке, точная дата релиза пока не объявлена.',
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
