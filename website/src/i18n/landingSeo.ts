import type { LandingPageKey } from './paths.ts';

export const englishLandingSeo = {
  smoke: {
    description: 'Use a free quit smoking counter to track smoke-free days, estimated savings and recovery milestones. Your personal entries stay in your browser.',
    breadcrumb: 'Quit Smoking',
    imageAlt: "I Won't. — free quit smoking counter and progress tracker",
  },
  drink: {
    description: 'Use a free sober day counter to track alcohol-free days, progress and estimated savings. Your personal entries stay in your browser.',
    breadcrumb: 'Alcohol-Free Counter',
    imageAlt: "I Won't. — free sober day counter and alcohol-free progress tracker",
  },
  tyaga: {
    description: 'Try breathing, a five-minute pause and a simple timer when cravings to smoke or drink hit. Free support, with no registration or ads.',
    breadcrumb: 'Craving Support',
    imageAlt: "I Won't. — breathing exercise and craving support timer",
  },
  android: {
    description: 'A free offline quit smoking and alcohol-free Android app with counters, home-screen widgets and reminders. No ads, subscriptions or registration.',
    breadcrumb: 'Android App',
    imageAlt: "I Won't. — offline Android app with counters and home-screen widgets",
  },
} satisfies Record<LandingPageKey, {
  description: string;
  breadcrumb: string;
  imageAlt: string;
}>;
