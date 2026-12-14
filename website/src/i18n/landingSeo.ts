import type { LandingPageKey } from './paths.ts';

export const englishLandingSeo = {
  smoke: {
    description: 'Track smoke-free days, estimate money saved and follow recovery milestones with a free quit smoking counter. Your personal entries stay in your browser.',
    breadcrumb: 'Quit Smoking',
    imageAlt: "I Won't. — free quit smoking counter and progress tracker",
  },
  drink: {
    description: 'Count alcohol-free days, track your progress and estimate savings with a free sobriety counter. Your personal entries stay in your browser.',
    breadcrumb: 'Alcohol-Free Counter',
    imageAlt: "I Won't. — free alcohol-free day counter and progress tracker",
  },
  tyaga: {
    description: 'Use a breathing exercise, a five-minute pause and a simple timer to ride out cravings to smoke or drink. Free, with no registration or ads.',
    breadcrumb: 'Craving Support',
    imageAlt: "I Won't. — breathing exercise and craving support timer",
  },
  android: {
    description: 'A free offline Android app with smoke-free and alcohol-free counters, home-screen widgets and reminders. No ads, subscriptions or registration.',
    breadcrumb: 'Android App',
    imageAlt: "I Won't. — offline Android app with counters and home-screen widgets",
  },
} satisfies Record<LandingPageKey, {
  description: string;
  breadcrumb: string;
  imageAlt: string;
}>;
