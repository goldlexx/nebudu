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
  handle: '@ne_kuryu_progress_bot',
  url: 'https://t.me/ne_kuryu_progress_bot',
};

export const TELEGRAM_DRINK_BOT = {
  handle: '@happy_without_alcohol_bot',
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
      title: 'Первые часы и сутки',
      text: 'Пульс и давление у многих постепенно выравниваются, уровень угарного газа снижается.',
    },
    {
      days: 14,
      title: 'Около двух недель',
      text: 'Кровообращение и переносимость обычной ходьбы часто становятся заметно комфортнее.',
    },
    {
      days: 90,
      title: 'Несколько месяцев',
      text: 'Дыхательные пути очищаются, у многих уменьшаются утренний кашель и одышка.',
    },
  ],
  drink: [
    {
      days: 1,
      title: 'Первые сутки',
      text: 'Организм перерабатывает алкоголь. Сон и настроение могут быть неровными — важно беречь себя.',
    },
    {
      days: 7,
      title: 'Первая неделя',
      text: 'У многих постепенно выравнивается сон и появляется больше ясности по утрам.',
    },
    {
      days: 30,
      title: 'Месяц и дальше',
      text: 'Печень и обмен веществ получают передышку, формируются более устойчивые привычки.',
    },
  ],
};

export const ANDROID_SPECS = [
  {
    title: 'Компактная пара 2×1',
    text: 'Дни без привычки и примерная экономия всегда на виду.',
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
    answer:
      'Направление «НЕ КУРЮ» уже работает в Telegram: @ne_kuryu_progress_bot. Направление «НЕ ПЬЮ» (@happy_without_alcohol_bot) сейчас проходит закрытое тестирование.',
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
