import { detectVisibleSectionHash } from './i18n/sectionAnchor';
import type { ThemePreference } from './model/personal';
import { loadPersonalSnapshot, mutatePersonalSnapshot } from './storage/personalDb';
import { createSenderId, subscribeTabSync } from './storage/tabSync';
import { clearLocalContext } from './storage/localReset';
import { applyTheme, getSystemTheme } from './theme';

const PRIVACY_SECTIONS = ['general', 'telegram-bots', 'local-data', 'network', 'analytics', 'permissions', 'backups', 'medical', 'resources'] as const;
const languageLink = document.querySelector<HTMLAnchorElement>('#privacyLanguage')!;
const alternatePath = languageLink.pathname;
function updateLanguageLink(useScroll = false) {
  const hash = useScroll
    ? detectVisibleSectionHash(PRIVACY_SECTIONS, window.location.hash)
    : window.location.hash;
  languageLink.href = alternatePath + hash;
}
window.addEventListener('hashchange', () => updateLanguageLink(false));
let scrollRaf = 0;
window.addEventListener('scroll', () => {
  if (scrollRaf) return;
  scrollRaf = window.requestAnimationFrame(() => {
    scrollRaf = 0;
    updateLanguageLink(true);
  });
}, { passive: true });
updateLanguageLink(false);

const button = document.querySelector<HTMLButtonElement>('#themeToggle')!;
const icon = button.querySelector('span')!;
const logos = document.querySelectorAll<HTMLSourceElement>('picture source');
const media = window.matchMedia('(prefers-color-scheme: dark)');
let preference: ThemePreference = 'system';
let theme = getSystemTheme();

function updateTheme() {
  theme = preference === 'system' ? getSystemTheme() : preference;
  applyTheme(theme);
  button.setAttribute('aria-pressed', String(theme === 'dark'));
  icon.textContent = theme === 'dark' ? '☀' : '☾';
  logos.forEach((logo) => { logo.media = theme === 'dark' ? 'all' : 'not all'; });
}

async function loadTheme() {
  const result = await loadPersonalSnapshot(undefined, { readOnly: true });
  preference = result.status === 'ready' ? result.snapshot.settings.theme : 'system';
  updateTheme();
  button.disabled = false;
}

const sync = subscribeTabSync(createSenderId(), (event) => {
  if (event.type === 'reset_all') clearLocalContext();
  void loadTheme();
});
media.addEventListener('change', updateTheme);
window.addEventListener('pageshow', (event) => {
  if (event.persisted) void loadTheme();
});
button.addEventListener('click', async () => {
  const nextTheme = theme === 'dark' ? 'light' : 'dark';
  button.disabled = true;
  const result = await mutatePersonalSnapshot((snapshot) => ({
    ...snapshot,
    settings: { ...snapshot.settings, theme: nextTheme },
  }));
  preference = nextTheme;
  updateTheme();
  if (result.status === 'saved') {
    sync.publish('updated', result.meta.resetEpoch, result.meta.revision);
  }
  button.disabled = false;
});

updateTheme();
void loadTheme();
