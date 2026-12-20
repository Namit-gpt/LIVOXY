import type {RouteId} from '../types/livoxy';

export type TutorialVoiceId = 'Charon' | 'Fenrir' | 'Puck';

export interface TutorialVoiceOption {
  id: TutorialVoiceId;
  label: string;
  description: string;
}

export const TUTORIAL_VOICES: TutorialVoiceOption[] = [
  {
    id: 'Charon',
    label: 'Marcus',
    description: 'Calm, warm & grounded',
  },
  {
    id: 'Fenrir',
    label: 'Daniel',
    description: 'Deep, steady & reassuring',
  },
  {
    id: 'Puck',
    label: 'Leo',
    description: 'Friendly, bright & conversational',
  },
];

export interface TutorialCaption {
  /** Fraction (0..1) of the chapter when this subtitle appears */
  at: number;
  text: string;
}

export interface TutorialChapter {
  id:
    | 'welcome'
    | 'dashboard'
    | 'tasks'
    | 'habits'
    | 'goals'
    | 'study'
    | 'fitness'
    | 'health'
    | 'rewards'
    | 'assistant';
  index: number;
  title: string;
  shortTitle: string;
  subtitle: string;
  route: RouteId;
  actionLabel: string;
  estimatedSeconds: number;
  accentHex: string;
  narration: string;
  highlights: [string, string, string];
  captions: TutorialCaption[];
}

export const TUTORIAL_CHAPTERS: TutorialChapter[] = [
  {
    id: 'welcome',
    index: 1,
    title: 'Welcome & Adaptive Navigation',
    shortTitle: 'Navigation',
    subtitle: 'Built to feel effortless on PC, laptop, tablet, and phone',
    route: 'home',
    actionLabel: 'Open Dashboard',
    estimatedSeconds: 20,
    accentHex: '#2563EB',
    narration:
      "Hey, welcome to LIVOXY. Let's take a quick, calm walk through how everything fits together. On a computer or laptop, you have a collapsible sidebar grouped into Daily, Growth, and Clarity. On a tablet, it slims down to an icon rail with a slide-over menu. And on your phone, everything you need lives right under your thumb in the bottom bar. Anytime you want to jump somewhere fast, just hit Control or Command K to search.",
    highlights: [
      'Grouped into Daily, Growth, and Clarity',
      'Adapts to PC, tablet rail, and mobile bottom bar',
      'Press Ctrl+K / ⌘K to jump anywhere instantly',
    ],
    captions: [
      {at: 0, text: 'Hey, welcome to LIVOXY — a calm walk through how everything fits together.'},
      {at: 0.24, text: 'Desktop gives you a collapsible sidebar grouped into Daily, Growth, and Clarity.'},
      {at: 0.56, text: 'Tablets use a slim icon rail; phones put essentials right in your thumb zone.'},
      {at: 0.8, text: 'Press Ctrl+K or Command+K anytime to search and jump straight to any view.'},
    ],
  },
  {
    id: 'dashboard',
    index: 2,
    title: 'Command Hero & Living Themes',
    shortTitle: 'Dashboard',
    subtitle: 'Your morning overview, four moods, and ambient focus audio',
    route: 'home',
    actionLabel: 'Explore Themes',
    estimatedSeconds: 21,
    accentHex: '#0EA5E9',
    narration:
      "Your Dashboard starts with the essentials without overwhelming you. Up top, your Momentum ring and Day Balance show how much focus you've planned versus how much rest stays protected. Right below, you can switch between four atmospheres — Balance, Still, Ascend, and Noir — turn on ambient soundscapes, open your Morning Brief or Evening Review, and click Customize whenever you want to drag, resize, or hide any card.",
    highlights: [
      'Momentum ring & protected rest buffer at a glance',
      'Four living themes: Balance, Still, Ascend, and Noir',
      'Customize lets you reorder, resize, or hide cards',
    ],
    captions: [
      {at: 0, text: 'Your Dashboard puts calm essentials up front without visual clutter.'},
      {at: 0.25, text: 'Day Balance tracks planned focus while protecting your daily rest buffer.'},
      {at: 0.54, text: 'Switch between Balance, Still, Ascend, and Noir, with matching soundscapes.'},
      {at: 0.8, text: 'Tap Customize anytime to rearrange, resize, or hide workspace cards.'},
    ],
  },
  {
    id: 'tasks',
    index: 3,
    title: 'Priority Tasks & Day Timeline',
    shortTitle: 'Tasks',
    subtitle: 'Fast capture, gestures, privacy tiers, and time-blocking',
    route: 'tasks',
    actionLabel: 'Open Tasks',
    estimatedSeconds: 20,
    accentHex: '#3B82F6',
    narration:
      "In Tasks, adding what matters takes one line and an Enter key. On touch devices or with your mouse, you can swipe right to check something off, or drag rows up and down to reprioritize. You can tag tasks by category, priority, and duration, mark sensitive ones as private so they stay out of AI prompts, and switch to the Day Timeline view to map out realistic focus blocks.",
    highlights: [
      'Swipe right to complete, drag to reprioritize',
      'Private task levels stay excluded from AI prompts',
      'Switch to Day Timeline for realistic time-blocking',
    ],
    captions: [
      {at: 0, text: 'Capture a priority in one line with category, urgency, and time estimate.'},
      {at: 0.28, text: 'Swipe right to complete items, or drag rows to adjust your order.'},
      {at: 0.56, text: 'Mark sensitive tasks as private so they stay excluded from AI context.'},
      {at: 0.78, text: 'Open the Day Timeline view to schedule realistic focus blocks.'},
    ],
  },
  {
    id: 'habits',
    index: 4,
    title: 'Daily Habits & Streak Savers',
    shortTitle: 'Habits',
    subtitle: 'Quiet consistency backed by forgiving streak shields',
    route: 'habits',
    actionLabel: 'Open Habits',
    estimatedSeconds: 18,
    accentHex: '#10B981',
    narration:
      "Habits is designed for steady progress, not guilt. Check off daily routines with one tap and watch your streak counter build quietly over time. And because real life happens, you can protect an important streak using a Streak Saver shield earned right inside the app — no real money, just a fair safety net for busy days.",
    highlights: [
      'One-tap daily check-ins with streak counters',
      'Streak Saver shields protect momentum on busy days',
      'Track discipline progress right from Home or Habits',
    ],
    captions: [
      {at: 0, text: 'Habits rewards quiet daily consistency rather than perfection.'},
      {at: 0.3, text: 'Tap to check in and watch your active streaks grow day by day.'},
      {at: 0.62, text: 'Use earned Streak Saver shields to protect streaks when life gets busy.'},
    ],
  },
  {
    id: 'goals',
    index: 5,
    title: 'Goals & Milestones',
    shortTitle: 'Goals',
    subtitle: 'Turn big intentions into clear, finishable steps',
    route: 'goals',
    actionLabel: 'Open Goals',
    estimatedSeconds: 16,
    accentHex: '#14B8A6',
    narration:
      "When you're aiming at something bigger than a single checklist item, Goals helps you break it down into concrete milestones with target dates. As you tick off each step, your progress bar fills automatically — keeping long-term projects grounded and visibly moving forward.",
    highlights: [
      'Break big goals into small, finishable milestones',
      'Assign target dates and categories for clarity',
      'Progress bars update automatically as you check steps',
    ],
    captions: [
      {at: 0, text: 'Break big long-term intentions into concrete, manageable milestones.'},
      {at: 0.45, text: 'Each milestone you finish updates your live progress bar automatically.'},
      {at: 0.78, text: 'Keep big projects moving without crowding your daily task list.'},
    ],
  },
  {
    id: 'study',
    index: 6,
    title: 'Study Timers & Zen Focus',
    shortTitle: 'Study & Zen',
    subtitle: 'Distraction-free sessions that follow you smoothly',
    route: 'study',
    actionLabel: 'Open Study',
    estimatedSeconds: 19,
    accentHex: '#6366F1',
    narration:
      "Over in Study, you can organize subjects, pick a session length, and start a focused countdown. While a timer is running, a subtle live dock stays with you even if you switch to another view. Whenever you want zero distractions, launch Zen Focus for a calm full-screen sanctuary with optional ambient audio.",
    highlights: [
      'Track focused study minutes by subject',
      'Persistent live session dock across every view',
      'Full-screen Zen Focus with ambient soundscapes',
    ],
    captions: [
      {at: 0, text: 'Pick a subject, set a focus duration, and start a clean countdown.'},
      {at: 0.36, text: 'A compact live dock keeps your timer visible as you move around.'},
      {at: 0.68, text: 'Launch Zen Focus anytime for a full-screen, distraction-free space.'},
    ],
  },
  {
    id: 'fitness',
    index: 7,
    title: 'Adaptive Fitness & Personal Records',
    shortTitle: 'Fitness',
    subtitle: 'Structured workouts, volume tracking, and real PRs',
    route: 'fitness',
    actionLabel: 'Open Fitness',
    estimatedSeconds: 18,
    accentHex: '#F59E0B',
    narration:
      "Fitness handles your training without cluttering your day. Follow a multi-day program, log sets, reps, and weights in real time, and watch your weekly training volume build automatically. Whenever you hit a new best lift, LIVOXY records it as a personal record and feeds it right into your Vitality progress.",
    highlights: [
      'Multi-day workout plans tailored to your pace',
      'Real-time set, rep, and weight logging',
      'Automatic personal records & weekly volume tracking',
    ],
    captions: [
      {at: 0, text: 'Follow your multi-day training plan and log sets in real time.'},
      {at: 0.42, text: 'Weekly volume updates automatically as you complete each workout.'},
      {at: 0.72, text: 'New best lifts become tracked PRs and boost your Vitality score.'},
    ],
  },
  {
    id: 'health',
    index: 8,
    title: 'Health, Hydration & Mood',
    shortTitle: 'Health',
    subtitle: 'Keep energy and wellbeing right beside productivity',
    route: 'health',
    actionLabel: 'Open Health',
    estimatedSeconds: 17,
    accentHex: '#EC4899',
    narration:
      "Productivity only lasts when you feel well, so Health keeps the basics simple. Tap once to log water toward your daily target, and take ten seconds for a mood and energy check-in. Those quiet signals help you pace heavy workdays around how you actually feel.",
    highlights: [
      'One-tap hydration logging toward your daily goal',
      'Quick mood and energy check-ins in seconds',
      'Balances daily output with sustainable recovery',
    ],
    captions: [
      {at: 0, text: 'Tap once to log hydration and track progress toward your daily target.'},
      {at: 0.45, text: 'Take ten seconds to check in with your current mood and energy.'},
      {at: 0.78, text: 'Pace demanding days around how you actually feel.'},
    ],
  },
  {
    id: 'rewards',
    index: 9,
    title: '4-Domain Balance & Rewards Store',
    shortTitle: 'Rewards',
    subtitle: 'Balanced growth across four pillars with earned in-app perks',
    route: 'economy',
    actionLabel: 'Open Rewards',
    estimatedSeconds: 21,
    accentHex: '#8B5CF6',
    narration:
      "Everything you complete feeds into the 4-Domain Balance radar — Tasks, Habits, Fitness, and Health — so you can see at a glance where you're thriving and what deserves a little attention next. Along the way, you earn XP and coins to spend in the Rewards store on Streak Savers, two-times XP boosters, Rest Day Passes, and custom titles. Everything is earned purely in-app, with zero real-money purchases.",
    highlights: [
      'Live radar balances Tasks, Habits, Fitness & Health',
      'Earn XP and coins from consistent real actions',
      '100% in-app Rewards Store — zero real money',
    ],
    captions: [
      {at: 0, text: 'Your 4-Domain Radar connects Tasks, Habits, Fitness, and Health.'},
      {at: 0.35, text: 'Real daily actions earn XP and coins toward levels and perks.'},
      {at: 0.68, text: 'Spend coins on Streak Savers, 2× XP Boosters, Rest Passes, and titles.'},
    ],
  },
  {
    id: 'assistant',
    index: 10,
    title: 'Assistant, Insights, Activity & Sync',
    shortTitle: 'AI & Sync',
    subtitle: 'Smart replanning with full control and offline-first sync',
    route: 'ai',
    actionLabel: 'Open Assistant',
    estimatedSeconds: 23,
    accentHex: '#2563EB',
    narration:
      "Finally, in Clarity, you'll find the AI Assistant, Analytics, Activity history, and Settings. The Assistant can help replan a busy afternoon or spot patterns in your Daily Insight card — and every workspace change stays confirmation-gated, so you're always in control. LIVOXY works completely offline right on this device, and whenever you sign in, your data syncs smoothly across web, Windows, and Android. Take a breath, add one priority, and enjoy your workspace.",
    highlights: [
      'Confirmation-gated AI Assistant & Smart Replan',
      'Deep Analytics trends and searchable Activity log',
      'Offline-first with optional cross-device Cloud Sync',
    ],
    captions: [
      {at: 0, text: 'Clarity brings together Assistant, Analytics, Activity, and Settings.'},
      {at: 0.3, text: 'Smart Replan suggests changes, and you confirm before anything updates.'},
      {at: 0.62, text: 'Works offline on-device; sign in anytime for cross-device cloud sync.'},
      {at: 0.86, text: 'Add one priority, find your rhythm, and enjoy LIVOXY.'},
    ],
  },
];

export const TOTAL_TUTORIAL_SECONDS = TUTORIAL_CHAPTERS.reduce(
  (sum, ch) => sum + ch.estimatedSeconds,
  0,
);

export function formatTutorialClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export function getChapterStartOffset(index: number): number {
  let offset = 0;
  for (let i = 0; i < Math.min(index, TUTORIAL_CHAPTERS.length); i++) {
    offset += TUTORIAL_CHAPTERS[i].estimatedSeconds;
  }
  return offset;
}

export function getActiveCaption(chapter: TutorialChapter, progressRatio: number): string {
  const clamped = Math.max(0, Math.min(1, progressRatio));
  let current = chapter.captions[0]?.text ?? '';
  for (const cue of chapter.captions) {
    if (clamped >= cue.at) {
      current = cue.text;
    } else {
      break;
    }
  }
  return current;
}

export function getTutorialChapterById(id: string): TutorialChapter | undefined {
  return TUTORIAL_CHAPTERS.find((c) => c.id === id);
}
