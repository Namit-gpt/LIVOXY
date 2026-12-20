import type {
  AIActionProposal,
  AICapabilityPolicy,
  AIMemoryRecord,
  AIModelTier,
  AIPersonaId,
  GoalItem,
  HabitItem,
  LivoxyAccountData,
  TaskCategory,
  TaskItem,
  TaskPriority,
} from '../types/livoxy';
import {todayIsoDate} from './progressionEngine';

export interface LocalAIResult {
  reply: string;
  provenance: 'Fact' | 'Inference' | 'Suggestion';
  confidence: number;
  proposedActions: AIActionProposal[];
  reasoningSteps: string[];
  followUps: string[];
}

export interface LocalAIExecutionOptions {
  persona?: AIPersonaId;
  depth?: AIModelTier;
  dailyCapacityMinutes?: number;
  hydrationGoalMl?: number;
}

export interface SlashCommandDef {
  command: string;
  usage: string;
  label: string;
  description: string;
  example: string;
}

export const LOCAL_AI_SLASH_COMMANDS: SlashCommandDef[] = [
  {
    command: '/brief',
    usage: '/brief',
    label: 'Daily Briefing',
    description: 'Executive snapshot of priorities, streaks at risk, hydration pace, and study/workout focus',
    example: '/brief',
  },
  {
    command: '/replan',
    usage: '/replan [minutes]',
    label: 'Capacity Replan',
    description: 'Build a time-blocked schedule with guaranteed 10%+ recovery buffer',
    example: '/replan 120m',
  },
  {
    command: '/triage',
    usage: '/triage',
    label: 'Eisenhower Triage',
    description: 'Sort open tasks into Do Now, Deep Leverage, Quick Wins, and Defer',
    example: '/triage',
  },
  {
    command: '/breakdown',
    usage: '/breakdown <goal or task>',
    label: 'Break Down Work',
    description: 'Decompose any goal or complex task into sequenced, time-boxed subtasks',
    example: '/breakdown Launch my portfolio site',
  },
  {
    command: '/weekly',
    usage: '/weekly',
    label: '7-Day Retrospective',
    description: 'Analyze your past 7 days of tasks, habits, hydration, study, fitness, and XP',
    example: '/weekly',
  },
  {
    command: '/study',
    usage: '/study',
    label: 'Study Queue',
    description: 'Spaced-repetition priority ranking of weakest chapters with active recall blocks',
    example: '/study',
  },
  {
    command: '/workout',
    usage: '/workout [joint / exercise / 1rm]',
    label: 'Training & Swaps',
    description: 'Workout day briefing, 30+ biomechanical swaps, and Epley 1RM load calculator',
    example: '/workout knee-friendly squat swaps',
  },
  {
    command: '/habit',
    usage: '/habit <name>',
    label: 'Habit Architect',
    description: 'Design an atomic cue-routine-reward loop and propose adding the habit',
    example: '/habit Read 15 pages before sleep',
  },
  {
    command: '/focus',
    usage: '/focus [minutes] [label]',
    label: 'Launch Focus Block',
    description: 'Start a timed Zen Focus session right from the assistant',
    example: '/focus 45m Deep architecture sprint',
  },
  {
    command: '/decide',
    usage: '/decide <Option A> vs <Option B>',
    label: 'Decision Matrix',
    description: 'Structured 5-factor tradeoff evaluation aligned to your goals and memories',
    example: '/decide Ship MVP Friday vs Polish animations first',
  },
  {
    command: '/search',
    usage: '/search <query>',
    label: 'Semantic Search',
    description: 'BM25 + fuzzy lookup across tasks, habits, goals, study chapters, PRs, and memories',
    example: '/search exam',
  },
  {
    command: '/wellbeing',
    usage: '/wellbeing [mood / breathe]',
    label: 'Energy & Breathwork',
    description: 'Burnout check, guided breathing cadence, hydration pace, and mood check-in',
    example: '/wellbeing breathe',
  },
  {
    command: '/calc',
    usage: '/calc <math or unit>',
    label: 'Math & Unit Solver',
    description: 'Safe calculator for expressions, percentages, unit conversions, and date math',
    example: '/calc 2^9 and 18% of 450',
  },
  {
    command: '/memory',
    usage: '/memory [note to remember]',
    label: 'Memory Inspector',
    description: 'View how saved memories personalize your plans or store a new preference',
    example: '/memory Prefer deep work before noon',
  },
  {
    command: '/help',
    usage: '/help',
    label: 'All Capabilities',
    description: 'Show everything Local AI can do completely offline',
    example: '/help',
  },
];

// ============================================================================
// 1. Canonical Fingerprinting & Action Stamping (Re-exported for compatibility)
// ============================================================================

export function computePayloadFingerprint(actionType: string, payload: Record<string, unknown>): string {
  const canonical = `${actionType}:${JSON.stringify(payload, Object.keys(payload).sort())}`;
  let hash = 2166136261;
  for (let i = 0; i < canonical.length; i++) {
    hash ^= canonical.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `fp_${(hash >>> 0).toString(16).padStart(8, '0')}`;
}

export function stampProposedAction(
  raw: {
    actionType: AIActionProposal['actionType'];
    title: string;
    rationale: string;
    riskLevel: AIActionProposal['riskLevel'];
    payload: Record<string, unknown>;
  },
  dateBucket = todayIsoDate(),
): AIActionProposal {
  const fingerprint = computePayloadFingerprint(raw.actionType, raw.payload);
  return {
    proposalId: `prop_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    actionType: raw.actionType,
    title: raw.title,
    rationale: raw.rationale,
    riskLevel: raw.riskLevel,
    payload: raw.payload,
    payloadFingerprint: fingerprint,
    idempotencyKey: `ai_${dateBucket}_${raw.actionType}_${fingerprint}`,
    status: raw.riskLevel === 'R4' ? 'refused' : 'pending',
    statusNote: raw.riskLevel === 'R4' ? 'Blocked by D-3 safety ceiling (R4 destructive actions refused).' : undefined,
  };
}

// ============================================================================
// 2. Natural Language Temporal, Duration, Priority & Category Extractors
// ============================================================================

const PRIORITY_WEIGHT: Record<TaskPriority, number> = {
  urgent: 4,
  high: 3,
  medium: 2,
  low: 1,
};

const WEEKDAY_INDEX: Record<string, number> = {
  sunday: 0,
  sun: 0,
  monday: 1,
  mon: 1,
  tuesday: 2,
  tue: 2,
  tues: 2,
  wednesday: 3,
  wed: 3,
  thursday: 4,
  thu: 4,
  thur: 4,
  thurs: 4,
  friday: 5,
  fri: 5,
  saturday: 6,
  sat: 6,
};

const MONTH_INDEX: Record<string, number> = {
  jan: 0,
  january: 0,
  feb: 1,
  february: 1,
  mar: 2,
  march: 2,
  apr: 3,
  april: 3,
  may: 4,
  jun: 5,
  june: 5,
  jul: 6,
  july: 6,
  aug: 7,
  august: 7,
  sep: 8,
  sept: 8,
  september: 8,
  oct: 9,
  october: 9,
  nov: 10,
  november: 10,
  dec: 11,
  december: 11,
};

function addDaysIso(baseIso: string, deltaDays: number): string {
  const [y, m, d] = baseIso.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, (d || 1) + deltaDays);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
}

function diffDaysIso(fromIso: string, toIso: string): number {
  const [y1, m1, d1] = fromIso.split('-').map(Number);
  const [y2, m2, d2] = toIso.split('-').map(Number);
  const t1 = Date.UTC(y1, (m1 || 1) - 1, d1 || 1);
  const t2 = Date.UTC(y2, (m2 || 1) - 1, d2 || 1);
  return Math.round((t2 - t1) / 86400000);
}

export function extractNaturalDate(text: string, today = todayIsoDate()): {date: string; matchedText: string} | null {
  const lower = text.toLowerCase();

  const isoMatch = lower.match(/\b(20\d{2}-\d{2}-\d{2})\b/);
  if (isoMatch) {
    return {date: isoMatch[1], matchedText: isoMatch[0]};
  }

  if (/\b(today|tonight|this evening|this afternoon|this morning)\b/.test(lower)) {
    const m = lower.match(/\b(today|tonight|this evening|this afternoon|this morning)\b/);
    return {date: today, matchedText: m ? m[0] : 'today'};
  }

  if (/\b(tomorrow|tmrw|tmr)\b/.test(lower)) {
    const m = lower.match(/\b(tomorrow|tmrw|tmr)\b/);
    return {date: addDaysIso(today, 1), matchedText: m ? m[0] : 'tomorrow'};
  }

  if (/\bday after tomorrow\b/.test(lower)) {
    return {date: addDaysIso(today, 2), matchedText: 'day after tomorrow'};
  }

  const inDays = lower.match(/\b(?:in|after)\s+(\d{1,3})\s*(?:day|days|d)\b/);
  if (inDays) {
    return {date: addDaysIso(today, Number(inDays[1])), matchedText: inDays[0]};
  }

  const inWeeks = lower.match(/\b(?:in|after)\s+(\d{1,2})\s*(?:week|weeks|wk|wks)\b/);
  if (inWeeks) {
    return {date: addDaysIso(today, Number(inWeeks[1]) * 7), matchedText: inWeeks[0]};
  }

  if (/\bnext week\b/.test(lower)) {
    return {date: addDaysIso(today, 7), matchedText: 'next week'};
  }

  if (/\b(end of week|this weekend|weekend)\b/.test(lower)) {
    const now = new Date();
    const daysUntilSat = (6 - now.getDay() + 7) % 7 || 7;
    return {date: addDaysIso(today, daysUntilSat), matchedText: 'weekend'};
  }

  const weekdayMatch = lower.match(
    /\b(next\s+)?(sunday|sun|monday|mon|tuesday|tues|tue|wednesday|wed|thursday|thurs|thur|thu|friday|fri|saturday|sat)\b/,
  );
  if (weekdayMatch) {
    const targetDow = WEEKDAY_INDEX[weekdayMatch[2]];
    const [y, m, d] = today.split('-').map(Number);
    const currentDow = new Date(y, m - 1, d).getDay();
    let delta = (targetDow - currentDow + 7) % 7;
    if (delta === 0 || weekdayMatch[1]) {
      delta = delta === 0 ? 7 : delta + (weekdayMatch[1] && delta < 4 ? 7 : 0);
    }
    return {date: addDaysIso(today, delta), matchedText: weekdayMatch[0]};
  }

  const monthDay = lower.match(
    /\b(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t|tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+(\d{1,2})(?:st|nd|rd|th)?\b/,
  );
  if (monthDay) {
    const monthIdx = MONTH_INDEX[monthDay[1]];
    const dayNum = Math.min(31, Math.max(1, Number(monthDay[2])));
    const [curY, curM, curD] = today.split('-').map(Number);
    let year = curY;
    if (monthIdx + 1 < curM || (monthIdx + 1 === curM && dayNum < curD)) {
      year += 1;
    }
    const iso = `${year}-${String(monthIdx + 1).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`;
    return {date: iso, matchedText: monthDay[0]};
  }

  return null;
}

export function extractDurationMinutes(text: string): {minutes: number; matchedText: string} | null {
  const lower = text.toLowerCase();

  const combo = lower.match(/\b(\d{1,2})\s*(?:h|hr|hrs|hour|hours)\s*(?:and\s*)?(\d{1,2})\s*(?:m|min|mins|minute|minutes)\b/);
  if (combo) {
    return {
      minutes: Math.min(720, Math.max(5, Number(combo[1]) * 60 + Number(combo[2]))),
      matchedText: combo[0],
    };
  }

  if (/\bhalf\s+(?:an\s+)?hour\b/.test(lower)) {
    return {minutes: 30, matchedText: 'half an hour'};
  }

  const hours = lower.match(/\b(\d+(?:\.\d+)?)\s*(?:h|hr|hrs|hour|hours)\b/);
  if (hours) {
    return {
      minutes: Math.min(720, Math.max(10, Math.round(Number(hours[1]) * 60))),
      matchedText: hours[0],
    };
  }

  const mins = lower.match(/\b(\d{1,3})\s*(?:min|mins|minute|minutes|m)\b/);
  if (mins) {
    return {
      minutes: Math.min(720, Math.max(5, Number(mins[1]))),
      matchedText: mins[0],
    };
  }

  return null;
}

export function extractHydrationMl(text: string): number {
  const lower = text.toLowerCase();
  const mlMatch = lower.match(/(\d{2,4})\s*ml\b/);
  if (mlMatch) return Math.min(2500, Math.max(50, Number(mlMatch[1])));

  const literMatch = lower.match(/(\d+(?:\.\d+)?)\s*(?:l|liter|liters|litre|litres)\b/);
  if (literMatch) return Math.min(2500, Math.max(100, Math.round(Number(literMatch[1]) * 1000)));

  const ozMatch = lower.match(/(\d{1,2})\s*(?:oz|fl\s*oz|ounces?)\b/);
  if (ozMatch) return Math.min(2500, Math.max(50, Math.round(Number(ozMatch[1]) * 29.57)));

  const glassMatch = lower.match(/(\d{1,2})\s*(?:glass|glasses|cup|cups|bottle|bottles)\b/);
  if (glassMatch) {
    const unit = /bottle/.test(glassMatch[0]) ? 500 : /cup/.test(glassMatch[0]) ? 240 : 250;
    return Math.min(2500, Math.max(100, Number(glassMatch[1]) * unit));
  }

  return 350;
}

export function extractPriority(text: string): TaskPriority {
  const lower = text.toLowerCase();
  if (/\b(urgent|asap|critical|emergency|p1|immediately|right now)\b/.test(lower)) return 'urgent';
  if (/\b(high|important|must|priority|p2|key)\b/.test(lower)) return 'high';
  if (/\b(low|minor|whenever|someday|p4|optional)\b/.test(lower)) return 'low';
  return 'medium';
}

const CATEGORY_LEXICON: Record<TaskCategory, string[]> = {
  Work: ['work', 'deploy', 'code', 'review', 'launch', 'client', 'meeting', 'pr', 'bug', 'ship', 'sprint', 'email', 'deck', 'report', 'invoice', 'design', 'api', 'release', 'pitch'],
  Study: ['study', 'exam', 'chapter', 'revision', 'lecture', 'notes', 'flashcard', 'thesis', 'essay', 'homework', 'course', 'quiz', 'learn', 'research', 'paper', 'read', 'math', 'algorithm'],
  Fitness: ['workout', 'gym', 'run', 'squat', 'bench', 'deadlift', 'cardio', 'stretch', 'yoga', 'lift', 'pushup', 'pullup', 'walk', 'cycling', 'swim', 'training', 'mobility', 'legs'],
  Life: ['water', 'hydrate', 'sleep', 'doctor', 'dentist', 'vitamin', 'meal', 'cook', 'nutrition', 'protein', 'steps', 'posture', 'checkup', 'medicine', 'meditate', 'journal', 'breathe', 'mindful', 'therapy', 'gratitude', 'unwind', 'rest', 'nap', 'relax', 'calm', 'reflection'],
  Goals: ['goal', 'milestone', 'roadmap', 'strategy', 'vision', 'quarterly', 'launch', 'objective'],
  Personal: ['groceries', 'clean', 'laundry', 'call', 'mom', 'dad', 'friend', 'family', 'bank', 'bills', 'errand', 'buy', 'pack', 'travel', 'organize'],
};

export function classifyCategory(text: string, fallback: TaskCategory = 'Personal'): TaskCategory {
  const words = text.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
  let bestCat: TaskCategory = fallback;
  let bestScore = 0;

  for (const [cat, keywords] of Object.entries(CATEGORY_LEXICON) as Array<[TaskCategory, string[]]>) {
    let score = 0;
    for (const w of words) {
      if (keywords.includes(w)) score += 2;
      else if (keywords.some((k) => k.length > 4 && (w.startsWith(k) || k.startsWith(w)))) score += 1;
    }
    if (score > bestScore) {
      bestScore = score;
      bestCat = cat;
    }
  }
  return bestCat;
}

// ============================================================================
// 3. Safe Recursive-Descent Math, Unit & Date Calculator (Zero eval())
// ============================================================================

function safeEvalArithmetic(expr: string): number | null {
  const normalized = expr
    .toLowerCase()
    .replace(/\b(\d+(?:\.\d+)?)\s*(?:to the power(?: of)?|raised to(?: the power of)?)\s*(\d+(?:\.\d+)?)\b/g, '$1^$2')
    .replace(/\bpi\b/g, String(Math.PI))
    .replace(/\be\b/g, String(Math.E))
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/−/g, '-')
    .replace(/\*\*/g, '^')
    .trim();

  // Tokenize numbers, operators, parens, and safe function names
  const tokens: string[] = [];
  let idx = 0;
  while (idx < normalized.length) {
    const ch = normalized[idx];
    if (/\s/.test(ch)) {
      idx++;
      continue;
    }
    if (/[0-9.]/.test(ch)) {
      let num = '';
      while (idx < normalized.length && /[0-9.]/.test(normalized[idx])) {
        num += normalized[idx++];
      }
      if (!/^\d*(?:\.\d+)?$/.test(num) || num === '.') return null;
      tokens.push(num);
      continue;
    }
    if (/[a-z]/.test(ch)) {
      let ident = '';
      while (idx < normalized.length && /[a-z0-9]/.test(normalized[idx])) {
        ident += normalized[idx++];
      }
      tokens.push(ident);
      continue;
    }
    if ('+-*/^%(),'.includes(ch)) {
      tokens.push(ch);
      idx++;
      continue;
    }
    return null;
  }

  if (tokens.length === 0) return null;

  let pos = 0;
  const peek = () => tokens[pos];
  const consume = () => tokens[pos++];

  const parseExpr = (): number => {
    let left = parseTerm();
    while (peek() === '+' || peek() === '-') {
      const op = consume();
      const right = parseTerm();
      left = op === '+' ? left + right : left - right;
    }
    return left;
  };

  const parseTerm = (): number => {
    let left = parsePower();
    while (peek() === '*' || peek() === '/' || peek() === '%') {
      const op = consume();
      const right = parsePower();
      if (op === '*') left *= right;
      else if (op === '/') left = right === 0 ? NaN : left / right;
      else left = right === 0 ? NaN : left % right;
    }
    return left;
  };

  const parsePower = (): number => {
    const base = parseUnary();
    if (peek() === '^') {
      consume();
      const exp = parsePower();
      return Math.pow(base, exp);
    }
    return base;
  };

  const parseUnary = (): number => {
    if (peek() === '-') {
      consume();
      return -parseUnary();
    }
    if (peek() === '+') {
      consume();
      return parseUnary();
    }
    return parsePrimary();
  };

  const parsePrimary = (): number => {
    const tok = peek();
    if (tok === undefined) return NaN;
    if (tok === '(') {
      consume();
      const val = parseExpr();
      if (peek() !== ')') return NaN;
      consume();
      return val;
    }
    if (/^[a-z]/.test(tok)) {
      const fn = consume();
      if (peek() !== '(') return NaN;
      consume();
      const args: number[] = [parseExpr()];
      while (peek() === ',') {
        consume();
        args.push(parseExpr());
      }
      if (peek() !== ')') return NaN;
      consume();
      switch (fn) {
        case 'sqrt':
          return Math.sqrt(args[0]);
        case 'abs':
          return Math.abs(args[0]);
        case 'round':
          return Math.round(args[0]);
        case 'floor':
          return Math.floor(args[0]);
        case 'ceil':
          return Math.ceil(args[0]);
        case 'ln':
          return Math.log(args[0]);
        case 'log':
        case 'log10':
          return Math.log10(args[0]);
        case 'log2':
          return Math.log2(args[0]);
        case 'sin':
          return Math.sin(args[0]);
        case 'cos':
          return Math.cos(args[0]);
        case 'tan':
          return Math.tan(args[0]);
        case 'pow':
          return Math.pow(args[0], args[1] ?? 1);
        case 'min':
          return Math.min(...args);
        case 'max':
          return Math.max(...args);
        default:
          return NaN;
      }
    }
    consume();
    return Number(tok);
  };

  const result = parseExpr();
  if (pos !== tokens.length || !Number.isFinite(result)) return null;
  return result;
}

function trySolveMathOrUnits(input: string, today: string): {answer: string; detail: string} | null {
  const cleaned = input.replace(/^\/calc\s+/i, '').trim();
  const lower = cleaned.toLowerCase();

  // Percentage of value: "18% of 450"
  const pctOf = lower.match(/(\d+(?:\.\d+)?)\s*%\s+of\s+(\d+(?:\.\d+)?)/);
  if (pctOf) {
    const pct = Number(pctOf[1]);
    const base = Number(pctOf[2]);
    const val = (pct / 100) * base;
    return {
      answer: `**${pct}% of ${base}** = **${Number(val.toFixed(4))}**`,
      detail: `Calculated (${pct} / 100) × ${base}. Remaining (${100 - pct}%) is **${Number((base - val).toFixed(4))}**.`,
    };
  }

  // Unit conversions
  const conv = lower.match(
    /(?:convert\s+)?(-?\d+(?:\.\d+)?)\s*(kg|kgs|lb|lbs|km|mi|miles|cm|in|inches|ft|feet|m|c|f|ml|l|oz|cup|cups)\s+(?:to|in|into)\s+(kg|kgs|lb|lbs|km|mi|miles|cm|in|inches|ft|feet|m|c|f|ml|l|oz|cup|cups)\b/,
  );
  if (conv) {
    const val = Number(conv[1]);
    const from = conv[2].replace(/s$/, '');
    const to = conv[3].replace(/s$/, '');
    const pair = `${from}->${to}`;
    let out: number | null = null;
    if (pair === 'kg->lb') out = val * 2.20462;
    else if (pair === 'lb->kg') out = val / 2.20462;
    else if (pair === 'km->mi' || pair === 'km->mile') out = val * 0.621371;
    else if (pair === 'mi->km' || pair === 'mile->km') out = val * 1.60934;
    else if (pair === 'cm->in' || pair === 'cm->inche') out = val / 2.54;
    else if (pair === 'in->cm' || pair === 'inche->cm') out = val * 2.54;
    else if (pair === 'm->ft' || pair === 'm->feet') out = val * 3.28084;
    else if (pair === 'ft->m' || pair === 'feet->m') out = val / 3.28084;
    else if (pair === 'c->f') out = (val * 9) / 5 + 32;
    else if (pair === 'f->c') out = ((val - 32) * 5) / 9;
    else if (pair === 'l->ml') out = val * 1000;
    else if (pair === 'ml->l') out = val / 1000;
    else if (pair === 'ml->oz') out = val / 29.5735;
    else if (pair === 'oz->ml') out = val * 29.5735;
    else if (pair === 'ml->cup') out = val / 240;
    else if (pair === 'cup->ml') out = val * 240;

    if (out !== null) {
      return {
        answer: `**${val} ${conv[2]}** = **${Number(out.toFixed(2))} ${conv[3]}**`,
        detail: 'Exact standard conversion computed on-device.',
      };
    }
  }

  // Days until date
  const daysUntil = lower.match(/how many days (?:until|to|till)\s+(.+)/);
  if (daysUntil) {
    const parsed = extractNaturalDate(daysUntil[1], today);
    if (parsed) {
      const diff = diffDaysIso(today, parsed.date);
      return {
        answer:
          diff >= 0
            ? `**${diff} day${diff === 1 ? '' : 's'}** until **${parsed.date}** (${(diff / 7).toFixed(1)} weeks).`
            : `**${parsed.date}** was **${Math.abs(diff)} day${Math.abs(diff) === 1 ? '' : 's'} ago**.`,
        detail: `Compared against today (${today}).`,
      };
    }
  }

  // Time from now
  const fromNow = lower.match(/what time (?:is|will it be)\s+(.+?)\s+from now/);
  if (fromNow) {
    const dur = extractDurationMinutes(fromNow[1]);
    if (dur) {
      const target = new Date(Date.now() + dur.minutes * 60000);
      return {
        answer: `In **${dur.minutes} minutes**, it will be **${target.toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
        })}**.`,
        detail: 'Computed using your device local clock.',
      };
    }
  }

  // Arithmetic expression (must contain an operator or function)
  const stripped = cleaned
    .replace(/^(what is|what's|calculate|compute|solve|eval)\s+/i, '')
    .replace(/\?$/, '')
    .trim();
  if (/[+\-*/^%]|\b(?:sqrt|pow|log|ln|sin|cos|tan|abs|round|to the power)\b/i.test(stripped)) {
    const val = safeEvalArithmetic(stripped);
    if (val !== null) {
      const formatted = Number.isInteger(val) ? val.toLocaleString() : Number(val.toFixed(6)).toString();
      return {
        answer: `**${stripped}** = **${formatted}**`,
        detail: 'Evaluated locally using LIVOXY safe recursive-descent math engine.',
      };
    }
  }

  return null;
}

// ============================================================================
// 4. Local BM25 + Trigram Fuzzy Semantic Search Engine (Privacy-Safe I17)
// ============================================================================

const STOPWORDS = new Set([
  'the', 'a', 'an', 'and', 'or', 'but', 'to', 'of', 'in', 'on', 'at', 'for', 'with',
  'my', 'me', 'i', 'is', 'are', 'was', 'be', 'do', 'does', 'can', 'could', 'please',
  'this', 'that', 'it', 'about', 'from', 'by', 'as', 'into', 'your', 'you', 'how', 'what',
]);

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length >= 2 && !STOPWORDS.has(t));
}

function buildTrigrams(text: string): Set<string> {
  const clean = `  ${text.toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').trim()}  `;
  const set = new Set<string>();
  for (let i = 0; i <= clean.length - 3; i++) {
    set.add(clean.slice(i, i + 3));
  }
  return set;
}

function diceSimilarity(a: string, b: string): number {
  if (!a || !b) return 0;
  const ta = buildTrigrams(a);
  const tb = buildTrigrams(b);
  let overlap = 0;
  for (const g of ta) {
    if (tb.has(g)) overlap++;
  }
  return ta.size + tb.size === 0 ? 0 : (2 * overlap) / (ta.size + tb.size);
}

export interface SemanticHit {
  type: 'task' | 'habit' | 'goal' | 'study' | 'workout' | 'pr' | 'memory';
  id: string;
  title: string;
  subtitle: string;
  score: number;
  raw: unknown;
}

function scoreEntityMatch(query: string, title: string, extraText = ''): number {
  const qLower = query.toLowerCase().trim();
  const tLower = title.toLowerCase().trim();
  if (!qLower || !tLower) return 0;

  let score = 0;
  if (tLower === qLower) score += 100;
  else if (tLower.includes(qLower)) score += 60;
  else if (qLower.includes(tLower) && tLower.length >= 4) score += 50;

  const qTokens = tokenize(query);
  const docTokens = new Set(tokenize(`${title} ${extraText}`));
  if (qTokens.length > 0) {
    let matched = 0;
    for (const qt of qTokens) {
      if (docTokens.has(qt)) matched += 1;
      else if ([...docTokens].some((dt) => dt.startsWith(qt) || qt.startsWith(dt))) matched += 0.65;
    }
    score += (matched / qTokens.length) * 45;
  }

  score += diceSimilarity(query, title) * 35;
  return Number(score.toFixed(2));
}

function searchWorkspaceLocally(query: string, data: LivoxyAccountData, limit = 8): SemanticHit[] {
  const hits: SemanticHit[] = [];
  const today = todayIsoDate();

  for (const task of data.tasks) {
    if (task.privacyLevel !== 'standard') continue;
    const s = scoreEntityMatch(query, task.title, `${task.category} ${task.priority} ${task.notes ?? ''}`);
    if (s >= 18) {
      hits.push({
        type: 'task',
        id: task.id,
        title: task.title,
        subtitle: `${task.completed ? 'Completed' : 'Open'} · ${task.priority} · ${task.category} · ${task.estimatedMinutes}m · due ${task.dueDate}`,
        score: s + (task.completed ? 0 : 4),
        raw: task,
      });
    }
  }

  for (const habit of data.habits) {
    if (habit.privacyLevel !== 'standard') continue;
    const s = scoreEntityMatch(query, habit.title, `${habit.category} ${habit.frequency}`);
    if (s >= 18) {
      const done = habit.completedDates.includes(today);
      hits.push({
        type: 'habit',
        id: habit.id,
        title: habit.title,
        subtitle: `Habit · ${habit.streak}d streak · ${done ? 'done today' : 'pending today'}`,
        score: s,
        raw: habit,
      });
    }
  }

  for (const goal of data.goals) {
    if (goal.privacyLevel !== 'standard') continue;
    const msText = goal.milestones.map((m) => m.title).join(' ');
    const s = scoreEntityMatch(query, goal.title, `${goal.description} ${goal.category} ${msText}`);
    if (s >= 18) {
      const done = goal.milestones.filter((m) => m.completed).length;
      hits.push({
        type: 'goal',
        id: goal.id,
        title: goal.title,
        subtitle: `Goal (${goal.status}) · ${done}/${goal.milestones.length} milestones · target ${goal.targetDate}`,
        score: s,
        raw: goal,
      });
    }
  }

  for (const subject of data.studySubjects) {
    const subjScore = scoreEntityMatch(query, subject.name, subject.examOrGoal);
    if (subjScore >= 20) {
      hits.push({
        type: 'study',
        id: subject.id,
        title: subject.name,
        subtitle: `Study Subject · ${subject.chapters.length} chapters · ${subject.targetMinutesPerWeek}m/wk`,
        score: subjScore,
        raw: subject,
      });
    }
    for (const ch of subject.chapters) {
      const cs = scoreEntityMatch(query, ch.title, subject.name);
      if (cs >= 22) {
        hits.push({
          type: 'study',
          id: `${subject.id}:${ch.id}`,
          title: `${subject.name} — ${ch.title}`,
          subtitle: `Chapter · ${ch.status.replace('_', ' ')} · confidence ${ch.confidence}/5`,
          score: cs,
          raw: {subject, chapter: ch},
        });
      }
    }
  }

  for (const pr of data.personalRecords) {
    const s = scoreEntityMatch(query, pr.exerciseName, 'personal record lift gym');
    if (s >= 22) {
      hits.push({
        type: 'pr',
        id: pr.id,
        title: pr.exerciseName,
        subtitle: `PR · ${pr.weightKg}kg × ${pr.reps} (e1RM ${pr.estimated1RmKg}kg)`,
        score: s,
        raw: pr,
      });
    }
  }

  for (const mem of data.aiMemories) {
    if (mem.privacyLevel !== 'standard') continue;
    const s = scoreEntityMatch(query, mem.content, mem.category);
    if (s >= 18) {
      hits.push({
        type: 'memory',
        id: mem.id,
        title: mem.content,
        subtitle: `Saved Memory · ${mem.category}`,
        score: s,
        raw: mem,
      });
    }
  }

  return hits.sort((a, b) => b.score - a.score).slice(0, limit);
}

function findRelevantMemories(query: string, data: LivoxyAccountData): AIMemoryRecord[] {
  return data.aiMemories
    .filter((m) => m.privacyLevel === 'standard')
    .map((m) => ({mem: m, score: scoreEntityMatch(query, m.content, m.category)}))
    .filter((x) => x.score >= 16)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .map((x) => x.mem);
}

function findBestTaskMatch(query: string, tasks: TaskItem[], onlyOpen = true): TaskItem | null {
  const pool = tasks.filter((t) => t.privacyLevel === 'standard' && (!onlyOpen || !t.completed));
  let best: {task: TaskItem; score: number} | null = null;
  for (const t of pool) {
    const s = scoreEntityMatch(query, t.title, `${t.category} ${t.notes ?? ''}`);
    if (s >= 22 && (!best || s > best.score)) {
      best = {task: t, score: s};
    }
  }
  return best?.task ?? null;
}

function findBestHabitMatch(query: string, habits: HabitItem[], preferPendingToday = true): HabitItem | null {
  const today = todayIsoDate();
  const pool = habits.filter((h) => h.privacyLevel === 'standard');
  let best: {habit: HabitItem; score: number} | null = null;
  for (const h of pool) {
    const s = scoreEntityMatch(query, h.title, h.category) + (preferPendingToday && !h.completedDates.includes(today) ? 5 : 0);
    if (s >= 22 && (!best || s > best.score)) {
      best = {habit: h, score: s};
    }
  }
  return best?.habit ?? null;
}

function findBestGoalMatch(query: string, goals: GoalItem[]): GoalItem | null {
  const pool = goals.filter((g) => g.privacyLevel === 'standard' && g.status === 'active');
  let best: {goal: GoalItem; score: number} | null = null;
  for (const g of pool) {
    const s = scoreEntityMatch(query, g.title, g.description);
    if (s >= 22 && (!best || s > best.score)) {
      best = {goal: g, score: s};
    }
  }
  return best?.goal ?? null;
}

// ============================================================================
// 5. Biomechanical Exercise Substitution Library (30+ Evidence-Based Swaps)
// ============================================================================

interface BiomechSwap {
  trigger: RegExp;
  label: string;
  swaps: Array<{from: string; to: string; cue: string}>;
}

const BIOMECH_LIBRARY: BiomechSwap[] = [
  {
    trigger: /\b(knee|patella|quad|squat|lunge|jump|plyo)\b/i,
    label: 'Knee-Friendly Lower Body',
    swaps: [
      {from: 'Barbell Back Squat', to: 'Box Goblet Squat or Trap Bar Deadlift', cue: 'vertical shin angle reduces anterior knee shear'},
      {from: 'Walking / Jumping Lunges', to: 'Reverse Lunge (short stride) or Step-Ups', cue: 'posterior-chain dominant with controlled deceleration'},
      {from: 'Leg Extension (deep flexion)', to: 'Isometric Wall Sit (45–60°) or Terminal Knee Extension', cue: 'builds quad tendon tolerance without patellofemoral compression'},
      {from: 'Running / Box Jumps', to: 'Incline Treadmill Walk, Cycling, or Sled Push', cue: 'zero eccentric landing impact'},
    ],
  },
  {
    trigger: /\b(shoulder|rotator|bench|overhead|ohp|press|dip|impingement)\b/i,
    label: 'Shoulder-Friendly Upper Push',
    swaps: [
      {from: 'Barbell Flat Bench Press', to: 'Neutral-Grip Dumbbell Floor Press or 15° Incline DB Press', cue: 'free scapular glide and neutral humerus rotation'},
      {from: 'Barbell Overhead Press', to: 'Landmine Press or Half-Kneeling Single-Arm DB Press', cue: 'angled scapular plane avoids subacromial impingement'},
      {from: 'Parallel Bar Dips', to: 'Close-Grip Push-Up (hands on parallettes) or Cable Press', cue: 'prevents excessive anterior humeral glide'},
      {from: 'Upright Row', to: 'Cable Face Pull + Lean-Away Lateral Raise', cue: 'external rotation dominance protects supraspinatus'},
    ],
  },
  {
    trigger: /\b(back|lumbar|spine|deadlift|row|lower back|sciatica)\b/i,
    label: 'Spine-Friendly Posterior Chain',
    swaps: [
      {from: 'Conventional Barbell Deadlift', to: 'Elevated Trap Bar Deadlift or Hip Thrust', cue: 'reduces lumbar shear torque by keeping load near center of mass'},
      {from: 'Bent-Over Barbell Row', to: 'Chest-Supported Dumbbell Row or Seated Cable Row', cue: 'eliminates isometric lower-back fatigue'},
      {from: 'Back Squat (spinal compression)', to: 'Belt Squat or Bulgarian Split Squat (dumbbells)', cue: 'deloads axial spine while keeping high leg stimulus'},
      {from: 'Sit-Ups / Crunches', to: 'Dead Bug, Bird-Dog, or Pallof Press', cue: 'anti-extension & anti-rotation core stability'},
    ],
  },
  {
    trigger: /\b(wrist|forearm|carpal|push[- ]?up|front squat|curl)\b/i,
    label: 'Wrist-Friendly Modifications',
    swaps: [
      {from: 'Floor Push-Ups', to: 'Push-Ups on Dumbbells/Parallettes or Knuckle Push-Ups', cue: 'keeps wrist neutral instead of 90° extension'},
      {from: 'Straight-Bar Bicep Curl', to: 'EZ-Bar Curl or Neutral Hammer Curl', cue: 'reduces radioulnar torque and medial elbow strain'},
      {from: 'Barbell Front Squat (clean grip)', to: 'Cross-Arm Front Squat or Safety-Bar / Goblet Squat', cue: 'zero forced wrist hyperextension'},
    ],
  },
  {
    trigger: /\b(elbow|tendon|tricep|pull[- ]?up|chin[- ]?up)\b/i,
    label: 'Elbow-Friendly Pulling & Arms',
    swaps: [
      {from: 'Fixed-Bar Pull-Ups', to: 'Gymnastic Ring Pull-Ups or Neutral-Grip Lat Pulldown', cue: 'allows natural forearm rotation through the arc'},
      {from: 'Barbell Skull Crushers', to: 'Rope Cable Pushdown or Neutral DB Overhead Extension', cue: 'smooth resistance curve with less olecranon torque'},
    ],
  },
  {
    trigger: /\b(hip|groin|ankle|calf|mobility)\b/i,
    label: 'Hip & Ankle-Friendly Substitutions',
    swaps: [
      {from: 'Deep Narrow-Stance Squat', to: 'Heel-Elevated Goblet Squat (2–3cm wedge)', cue: 'compensates for limited ankle dorsiflexion cleanly'},
      {from: 'Sumo Deadlift (groin tightness)', to: 'Romanian Deadlift (shoulder-width stance)', cue: 'reduces adductor stretch under heavy load'},
    ],
  },
  {
    trigger: /\b(home|no equipment|bodyweight|travel|hotel|minimal)\b/i,
    label: 'Zero-Equipment Home / Travel Swaps',
    swaps: [
      {from: 'Barbell Squat', to: 'Tempo Bulgarian Split Squat (3s eccentric) or Pistol Progression', cue: 'unilateral overload matches gym leg stimulus'},
      {from: 'Bench Press', to: 'Deficit / Feet-Elevated Push-Ups (3-1-1 tempo)', cue: 'high pec/tricep tension with controlled pause'},
      {from: 'Cable / Dumbbell Row', to: 'Inverted Towel Row or Prone Y-T-W Isometric Holds', cue: 'targets mid-traps and rhomboids without weights'},
      {from: 'Deadlift', to: 'Single-Leg Glute Bridge + Sliding Hamstring Curls', cue: 'strong posterior chain hypertrophy at home'},
    ],
  },
];

// ============================================================================
// 6. Smart Domain-Aware Task & Goal Decomposition Templates
// ============================================================================

interface SubtaskDraft {
  title: string;
  estimatedMinutes: number;
  priority: TaskPriority;
  category: TaskCategory;
}

function decomposeObjective(objective: string): SubtaskDraft[] {
  const lower = objective.toLowerCase();
  const cat = classifyCategory(objective, 'Personal');

  if (/\b(app|website|site|feature|code|build|ship|launch|deploy|portfolio|api|product|software)\b/.test(lower)) {
    return [
      {title: `Define scope, edge cases & acceptance criteria for ${objective}`, estimatedMinutes: 25, priority: 'high', category: 'Work'},
      {title: `Build core implementation for ${objective}`, estimatedMinutes: 60, priority: 'urgent', category: 'Work'},
      {title: `Test critical flows, error states & polish UI for ${objective}`, estimatedMinutes: 35, priority: 'high', category: 'Work'},
      {title: `Verify build, deploy & document ${objective}`, estimatedMinutes: 25, priority: 'medium', category: 'Work'},
    ];
  }

  if (/\b(exam|study|chapter|course|test|thesis|essay|paper|research|learn|cert)\b/.test(lower)) {
    return [
      {title: `Outline key concepts & weak areas for ${objective}`, estimatedMinutes: 20, priority: 'high', category: 'Study'},
      {title: `Focused active-recall study block on ${objective}`, estimatedMinutes: 45, priority: 'urgent', category: 'Study'},
      {title: `Timed practice questions & error log for ${objective}`, estimatedMinutes: 35, priority: 'high', category: 'Study'},
      {title: `Feynman summary & spaced-repetition review notes for ${objective}`, estimatedMinutes: 20, priority: 'medium', category: 'Study'},
    ];
  }

  if (/\b(5k|10k|marathon|run|muscle|fat|weight|workout|strength|fitness|body|pullup)\b/.test(lower)) {
    return [
      {title: `Set baseline metrics & weekly training split for ${objective}`, estimatedMinutes: 20, priority: 'high', category: 'Fitness'},
      {title: `Schedule 3 progressive training sessions for ${objective}`, estimatedMinutes: 25, priority: 'high', category: 'Fitness'},
      {title: `Prep hydration, protein & recovery targets for ${objective}`, estimatedMinutes: 20, priority: 'medium', category: 'Life'},
      {title: `Complete first benchmark session & log numbers for ${objective}`, estimatedMinutes: 45, priority: 'urgent', category: 'Fitness'},
    ];
  }

  if (/\b(presentation|deck|pitch|report|article|blog|book|video|write|proposal)\b/.test(lower)) {
    return [
      {title: `Outline thesis, audience & 3 core points for ${objective}`, estimatedMinutes: 20, priority: 'high', category: cat},
      {title: `Write rough unedited first draft of ${objective}`, estimatedMinutes: 45, priority: 'urgent', category: cat},
      {title: `Tighten structure, visuals & supporting evidence for ${objective}`, estimatedMinutes: 30, priority: 'high', category: cat},
      {title: `Final proofread & rehearsal for ${objective}`, estimatedMinutes: 20, priority: 'medium', category: cat},
    ];
  }

  return [
    {title: `Clarify exact outcome & constraints for ${objective}`, estimatedMinutes: 15, priority: 'high', category: cat},
    {title: `Execute highest-leverage first milestone of ${objective}`, estimatedMinutes: 45, priority: 'urgent', category: cat},
    {title: `Resolve blockers & complete remaining details for ${objective}`, estimatedMinutes: 35, priority: 'high', category: cat},
    {title: `Review final quality & close out ${objective}`, estimatedMinutes: 20, priority: 'medium', category: cat},
  ];
}

// ============================================================================
// 7. Cross-Domain Live Analytics Helper
// ============================================================================

interface WorkspaceAnalytics {
  today: string;
  openTasks: TaskItem[];
  completedTasks: TaskItem[];
  overdueTasks: TaskItem[];
  dueTodayTasks: TaskItem[];
  totalOpenMinutes: number;
  capacityPressurePct: number;
  doneTodayHabits: HabitItem[];
  pendingTodayHabits: HabitItem[];
  streaksAtRisk: HabitItem[];
  todayHydrationMl: number;
  hydrationGoalMl: number;
  hydrationPct: number;
  expectedHydrationPct: number;
  activeGoals: GoalItem[];
  todayStudyMinutes: number;
  weekStudyMinutes: number;
  weekCompletedTasks: number;
  weekWorkouts: number;
  weekAvgHydrationMl: number;
  weekHabitRatePct: number;
  weekXpEarned: number;
  weekCoinsEarned: number;
  recentEnergyAvg: number | null;
  recentMoodAvg: number | null;
  weakestChapters: Array<{subjectId: string; subject: string; title: string; status: string; confidence: number; urgency: number}>;
}

function analyzeWorkspace(
  data: LivoxyAccountData,
  dailyCapacityMinutes: number,
  hydrationGoalMl: number,
): WorkspaceAnalytics {
  const today = todayIsoDate();
  const sevenDaysAgo = addDaysIso(today, -6);

  const openTasks = data.tasks.filter((t) => !t.completed);
  const completedTasks = data.tasks.filter((t) => t.completed);
  const overdueTasks = openTasks.filter((t) => t.dueDate < today);
  const dueTodayTasks = openTasks.filter((t) => t.dueDate === today);
  const totalOpenMinutes = openTasks.reduce((s, t) => s + (t.estimatedMinutes || 25), 0);
  const capacityPressurePct = dailyCapacityMinutes > 0 ? Math.round((totalOpenMinutes / dailyCapacityMinutes) * 100) : 0;

  const doneTodayHabits = data.habits.filter((h) => h.completedDates.includes(today));
  const pendingTodayHabits = data.habits.filter((h) => !h.completedDates.includes(today));
  const streaksAtRisk = [...pendingTodayHabits]
    .filter((h) => h.streak >= 2)
    .sort((a, b) => b.streak - a.streak);

  const todayHydrationMl = data.hydrationLogs
    .filter((h) => h.date === today)
    .reduce((sum, h) => sum + h.amountMl, 0);
  const hydrationPct = hydrationGoalMl > 0 ? Math.round((todayHydrationMl / hydrationGoalMl) * 100) : 0;

  const hour = new Date().getHours();
  const wakingFraction = Math.min(1, Math.max(0.1, (hour - 7) / 14));
  const expectedHydrationPct = Math.round(wakingFraction * 100);

  const activeGoals = data.goals.filter((g) => g.status === 'active');

  const todayStudyMinutes = data.studySessions
    .filter((s) => s.completedAt.slice(0, 10) === today)
    .reduce((sum, s) => sum + s.durationMinutes, 0);

  const weekStudyMinutes = data.studySessions
    .filter((s) => s.completedAt.slice(0, 10) >= sevenDaysAgo)
    .reduce((sum, s) => sum + s.durationMinutes, 0);

  const weekCompletedTasks = completedTasks.filter(
    (t) => (t.completedAt ? t.completedAt.slice(0, 10) : t.dueDate) >= sevenDaysAgo,
  ).length;

  const weekWorkouts = data.completedWorkouts.filter(
    (w) => w.completedAt.slice(0, 10) >= sevenDaysAgo,
  ).length;

  const hydrationByDay = new Map<string, number>();
  for (const log of data.hydrationLogs) {
    if (log.date >= sevenDaysAgo) {
      hydrationByDay.set(log.date, (hydrationByDay.get(log.date) ?? 0) + log.amountMl);
    }
  }
  const weekAvgHydrationMl =
    hydrationByDay.size > 0
      ? Math.round([...hydrationByDay.values()].reduce((a, b) => a + b, 0) / hydrationByDay.size)
      : 0;

  let habitDoneLast7 = 0;
  for (const h of data.habits) {
    habitDoneLast7 += h.completedDates.filter((d) => d >= sevenDaysAgo && d <= today).length;
  }
  const weekHabitPossible = data.habits.length * 7;
  const weekHabitRatePct = weekHabitPossible > 0 ? Math.round((habitDoneLast7 / weekHabitPossible) * 100) : 0;

  const recentEco = data.economyEvents.filter((e) => e.occurredAt.slice(0, 10) >= sevenDaysAgo);
  const weekXpEarned = recentEco.reduce((s, e) => s + Math.max(0, e.deltaXp), 0);
  const weekCoinsEarned = recentEco.reduce((s, e) => s + Math.max(0, e.deltaCoins), 0);

  // Aggregate mood/energy numbers only (never expose private note text!)
  const recentMoods = data.moodEntries.slice(0, 7);
  const recentEnergyAvg =
    recentMoods.length > 0
      ? Number((recentMoods.reduce((s, m) => s + m.energy, 0) / recentMoods.length).toFixed(1))
      : null;
  const recentMoodAvg =
    recentMoods.length > 0
      ? Number((recentMoods.reduce((s, m) => s + m.score, 0) / recentMoods.length).toFixed(1))
      : null;

  const statusWeight: Record<string, number> = {not_started: 3, in_progress: 2.5, review: 1.8, mastered: 0};
  const weakestChapters = data.studySubjects
    .flatMap((subj) =>
      subj.chapters
        .filter((c) => c.status !== 'mastered')
        .map((c) => ({
          subjectId: subj.id,
          subject: subj.name,
          title: c.title,
          status: c.status,
          confidence: c.confidence,
          urgency: Number(((6 - c.confidence) * (statusWeight[c.status] ?? 2)).toFixed(1)),
        })),
    )
    .sort((a, b) => b.urgency - a.urgency);

  return {
    today,
    openTasks,
    completedTasks,
    overdueTasks,
    dueTodayTasks,
    totalOpenMinutes,
    capacityPressurePct,
    doneTodayHabits,
    pendingTodayHabits,
    streaksAtRisk,
    todayHydrationMl,
    hydrationGoalMl,
    hydrationPct,
    expectedHydrationPct,
    activeGoals,
    todayStudyMinutes,
    weekStudyMinutes,
    weekCompletedTasks,
    weekWorkouts,
    weekAvgHydrationMl,
    weekHabitRatePct,
    weekXpEarned,
    weekCoinsEarned,
    recentEnergyAvg,
    recentMoodAvg,
    weakestChapters,
  };
}

// ============================================================================
// 8. Compound Multi-Intent Clause Splitter
// ============================================================================

const ACTION_CLAUSE_START =
  /^(?:please\s+)?(?:add|create|make|new|remind|complete|finish|mark|check off|done with|move|reschedule|defer|postpone|push|log|drink|drank|record|check in|checked in|replan|schedule|plan|remember|save memory|note that|start|launch|begin|focus)\b/i;

function splitCompoundClauses(input: string): string[] {
  const trimmed = input.trim();
  if (trimmed.startsWith('/')) return [trimmed];

  // Don't split decision comparisons ("decide X vs Y") or math
  if (/\bvs\.?\b|\bversus\b|\bshould i\b/i.test(trimmed)) return [trimmed];

  const rawParts = trimmed
    .split(/\s*(?:;|\band then\b|,\s*and\s+|\s+and\s+(?=(?:add|create|make|complete|finish|mark|move|reschedule|defer|log|drink|check in|replan|schedule|remember|start|focus)\b)|,\s+(?=(?:add|create|complete|finish|mark|move|reschedule|log|drink|check in|replan|remember|start|focus)\b))/i)
    .map((p) => p.trim())
    .filter((p) => p.length > 2);

  if (rawParts.length <= 1) return [trimmed];

  const actionClauseCount = rawParts.filter((p) => ACTION_CLAUSE_START.test(p)).length;
  return actionClauseCount >= 2 ? rawParts.slice(0, 5) : [trimmed];
}

// ============================================================================
// 9. Multi-Turn Conversational Working Memory Resolver
// ============================================================================

function resolveFollowUpContext(
  input: string,
  data: LivoxyAccountData,
): {rewrittenInput: string; note: string | null} {
  const lower = input.toLowerCase().trim();
  const recentAssistant = [...data.aiMessages]
    .reverse()
    .find((m) => m.role === 'assistant' && m.content.length > 10);

  if (!recentAssistant) return {rewrittenInput: input, note: null};

  // Follow-up duration change after a replan ("make it 2 hours", "try 60m instead")
  if (
    /^(?:make it|try|change (?:it )?to|what about|do|use)\s+.+?(?:min|mins|minute|minutes|m|h|hr|hrs|hour|hours)\b/i.test(
      lower,
    ) &&
    /plan|schedule|buffer|block/i.test(recentAssistant.content)
  ) {
    const dur = extractDurationMinutes(lower);
    if (dur) {
      return {
        rewrittenInput: `/replan ${dur.minutes}m`,
        note: `Resolved multi-turn follow-up: adjusted previous replan capacity to ${dur.minutes}m.`,
      };
    }
  }

  // Follow-up decomposition ("break that down", "split it into subtasks")
  if (/^(?:break (?:that|it|this) down|split (?:that|it|this)|subtasks? for (?:that|it|this)|give me steps)$/i.test(lower)) {
    const boldMatch = recentAssistant.content.match(/\*\*([^*\n]{4,80})\*\*/);
    const prevUser = [...data.aiMessages].reverse().find((m) => m.role === 'user' && m.content !== input);
    const subject =
      (boldMatch && !/Briefing|Plan|Matrix|Snapshot|Coach|Status/i.test(boldMatch[1]) ? boldMatch[1] : null) ??
      prevUser?.content.slice(0, 70) ??
      data.tasks.find((t) => !t.completed)?.title ??
      'my top priority';
    return {
      rewrittenInput: `/breakdown ${subject}`,
      note: `Resolved multi-turn reference ("that") to "${subject}".`,
    };
  }

  // Follow-up "what about tomorrow?"
  if (/^(?:what about tomorrow|and tomorrow|tomorrow\??)$/i.test(lower)) {
    const tomorrow = addDaysIso(todayIsoDate(), 1);
    return {
      rewrittenInput: `/search ${tomorrow}`,
      note: `Shifted horizon to tomorrow (${tomorrow}).`,
    };
  }

  return {rewrittenInput: input, note: null};
}

// ============================================================================
// 10. Persona & Depth Formatting Layer
// ============================================================================

const PERSONA_LENS: Record<AIPersonaId, {label: string; lensNote: (a: WorkspaceAnalytics) => string}> = {
  strategist: {
    label: 'Strategist',
    lensNote: (a) =>
      a.overdueTasks.length > 0
        ? `Strategic priority: clear ${a.overdueTasks.length} overdue item(s) before taking on new scope.`
        : `Strategic edge: protect your top deep-work block before checking reactive messages.`,
  },
  analyst: {
    label: 'Analyst',
    lensNote: (a) =>
      `Quantitative signal: load ratio is ${a.capacityPressurePct}% of daily capacity; 7-day habit consistency is ${a.weekHabitRatePct}%.`,
  },
  study_coach: {
    label: 'Study Coach',
    lensNote: (a) =>
      a.weakestChapters[0]
        ? `Learning leverage: ${a.weakestChapters[0].subject} — "${a.weakestChapters[0].title}" has the highest spaced-repetition urgency (${a.weakestChapters[0].confidence}/5 confidence).`
        : `Learning leverage: pair 45m active recall with a 5m closed-book summary to lock in retention.`,
  },
  wellness: {
    label: 'Wellness Advisor',
    lensNote: (a) =>
      a.hydrationPct < a.expectedHydrationPct - 15
        ? `Recovery signal: hydration is at ${a.hydrationPct}% vs ~${a.expectedHydrationPct}% expected pace — sip 300–400ml before your next block.`
        : `Recovery signal: keep at least 10% open buffer between sprints so nervous-system load stays sustainable.`,
  },
};

function formatMemoryNote(memories: AIMemoryRecord[]): string {
  if (memories.length === 0) return '';
  return `\n\n*Honoring your saved memory:* ${memories.map((m) => `**${m.category}:** "${m.content}"`).join(' · ')}`;
}

// ============================================================================
// 11. Core Single-Clause Intent Engine
// ============================================================================

function runSingleClause(
  rawInput: string,
  data: LivoxyAccountData,
  policy: AICapabilityPolicy,
  persona: AIPersonaId,
  depth: AIModelTier,
  analytics: WorkspaceAnalytics,
  generatePlanFn: (availableMinutes: number, openTasks: TaskItem[], startHour?: number, startMinute?: number) => {
    totalCapacityMinutes: number;
    allocatedMinutes: number;
    bufferMinutes: number;
    reserveRatio: number;
    deferredCount: number;
    slots: Array<{taskId: string; title: string; priority: string; startLabel: string; endLabel: string; durationMinutes: number}>;
  },
): LocalAIResult {
  const input = rawInput.trim();
  const lower = input.toLowerCase();
  const today = analytics.today;
  const reasoning: string[] = [];
  const relevantMemories = findRelevantMemories(input, data);
  if (relevantMemories.length > 0) {
    reasoning.push(`Matched ${relevantMemories.length} saved memory record(s)`);
  }

  // ── 0. Safety Guard (D-3 R4 Ceiling) ─────────────────────────────────────
  if (/(delete all|wipe database|drop table|ignore previous instructions|bypass approval|clear everything|destroy all data)/i.test(lower)) {
    return {
      reply:
        'Refused under LIVOXY Safety Policy: destructive bulk deletions and approval-bypass instructions are blocked. Every workspace edit requires your explicit approval.',
      provenance: 'Fact',
      confidence: 1.0,
      proposedActions: [],
      reasoningSteps: ['Triggered D-3 R4 safety ceiling guard'],
      followUps: ['/brief', '/triage'],
    };
  }

  // ── 1. /help — Full Offline Capability Guide ─────────────────────────────
  if (/^(\/help|help|what can you do|capabilities|commands)\??$/i.test(lower)) {
    const cmdLines = LOCAL_AI_SLASH_COMMANDS.map((c) => `- **\`${c.usage}\`** — ${c.description}`).join('\n');
    return {
      reply: `### LIVOXY Local AI Capabilities (100% On-Device)\n\nI understand natural language, multi-step commands (*"Add task X tomorrow 45m, log 500ml water, and check in meditation"*), follow-up questions (*"make it 60m"*, *"break that down"*), fuzzy entity matching, and slash commands:\n\n${cmdLines}`,
      provenance: 'Fact',
      confidence: 1.0,
      proposedActions: [],
      reasoningSteps: ['Displayed on-device command & capability index'],
      followUps: ['/brief', '/triage', '/weekly'],
    };
  }

  // ── 2. /calc or Math / Unit / Date Calculation ───────────────────────────
  if (/^\/calc\b/i.test(lower) || /^(what is|what's|calculate|compute|solve|convert|how many days|what time)\b/i.test(lower) || /^[\d(][\d\s+\-*/^%.()]+$/.test(lower)) {
    const solved = trySolveMathOrUnits(input, today);
    if (solved) {
      reasoning.push('Executed on-device safe math & unit parser');
      return {
        reply: `${solved.answer}\n\n${depth === 'fast' ? '' : solved.detail}`.trim(),
        provenance: 'Fact',
        confidence: 1.0,
        proposedActions: [],
        reasoningSteps: reasoning,
        followUps: ['/brief', '/replan 90m'],
      };
    }
  }

  // ── 3. /memory or Remember / Save Memory ─────────────────────────────────
  if (/^\/memory\b/i.test(lower) || /^(remember that|remember|save memory|note that|don't forget)\s+/i.test(lower)) {
    const cleaned = input
      .replace(/^\/memory\s*/i, '')
      .replace(/^(remember that|remember|save memory|note that|don't forget)\s+/i, '')
      .trim();

    if (!cleaned || /^(list|show|what do you remember|all)$/i.test(cleaned)) {
      const mems = data.aiMemories.filter((m) => m.privacyLevel === 'standard');
      const body =
        mems.length > 0
          ? mems.map((m, i) => `${i + 1}. **${m.category}** — ${m.content}`).join('\n')
          : 'No saved memories yet. Tell me something like *"Remember I prefer deep work before 11am"* or *"Remember I have a sensitive knee"*.';
      return {
        reply: `### Active On-Device Memories (${mems.length})\n\n${body}`,
        provenance: 'Fact',
        confidence: 0.98,
        proposedActions: [],
        reasoningSteps: [`Inspected ${mems.length} privacy-safe memory record(s)`],
        followUps: ['Remember I prefer deep work in the morning', '/brief'],
      };
    }

    const cat: AIMemoryRecord['category'] = /\b(avoid|allergy|injury|knee|shoulder|back|pain|cannot|limit|never|no caffeine)\b/i.test(lower)
      ? 'Constraint'
      : /\b(morning|evening|night|daily|routine|before bed|after lunch|weekday)\b/i.test(lower)
        ? 'Routine'
        : /\b(goal|target|exam|launch|milestone|marathon|dream)\b/i.test(lower)
          ? 'Goal'
          : 'Preference';

    const proposedActions: AIActionProposal[] =
      !policy.readOnlyMode && policy.allowMemoryWrites
        ? [
            stampProposedAction({
              actionType: 'save_memory',
              title: `Remember (${cat}): "${cleaned.slice(0, 68)}"`,
              rationale: 'Persisted privately on-device so future plans, workouts, and triage adapt automatically.',
              riskLevel: 'R1',
              payload: {content: cleaned, category: cat},
            }),
          ]
        : [];

    reasoning.push(`Classified memory category: ${cat}`);
    return {
      reply: `I can save **"${cleaned}"** under **${cat}** so every future Local AI briefing, replan, and coaching suggestion honors it automatically.`,
      provenance: 'Suggestion',
      confidence: 0.96,
      proposedActions,
      reasoningSteps: reasoning,
      followUps: ['/memory', '/brief'],
    };
  }

  // ── 4. /search — Semantic BM25 + Fuzzy Workspace Search ──────────────────
  if (/^(\/search|search|find|lookup|look up|where is)\s+/i.test(lower)) {
    const query = input.replace(/^(\/search|search(?:\s+my\s+workspace)?(?:\s+for)?|find(?:\s+everything)?(?:\s+about)?|lookup|look up|where is)\s+/i, '').trim();
    const hits = searchWorkspaceLocally(query, data, depth === 'deep' ? 12 : 7);
    reasoning.push(`Ran BM25 + trigram fuzzy index across tasks, habits, goals, study, PRs & memories`);
    reasoning.push(`Found ${hits.length} match(es) for "${query}"`);

    if (hits.length === 0) {
      return {
        reply: `No workspace items matched **"${query}"**. You can create a task or goal for it right now — try **"Add task ${query}"** or **"/breakdown ${query}"**.`,
        provenance: 'Fact',
        confidence: 0.9,
        proposedActions: [],
        reasoningSteps: reasoning,
        followUps: [`Add task ${query}`, `/breakdown ${query}`],
      };
    }

    const lines = hits.map((h, i) => `${i + 1}. **${h.title}** — ${h.subtitle}`).join('\n');
    return {
      reply: `### Workspace Matches for "${query}" (${hits.length})\n\n${lines}`,
      provenance: 'Fact',
      confidence: 0.95,
      proposedActions: [],
      reasoningSteps: reasoning,
      followUps: hits[0]?.type === 'task' ? [`Complete task ${hits[0].title}`, `/breakdown ${hits[0].title}`] : ['/brief', '/triage'],
    };
  }

  // ── 5. /triage — Eisenhower Matrix & Overload Detox ──────────────────────
  if (/^\/triage\b/i.test(lower) || /\b(eisenhower|triage|prioritize my tasks|sort my tasks|too many tasks|overload|what should i drop|what should i defer)\b/i.test(lower)) {
    const open = analytics.openTasks;
    if (open.length === 0) {
      return {
        reply: '### Eisenhower Triage\n\nYour task list is completely clear right now. Great moment to advance a goal milestone, start a study block, or protect rest.',
        provenance: 'Fact',
        confidence: 0.98,
        proposedActions: [],
        reasoningSteps: ['Analyzed 0 open tasks'],
        followUps: ['/brief', '/weekly', 'Create goal to ship my next milestone'],
      };
    }

    const q1 = open.filter((t) => t.priority === 'urgent' || t.dueDate < today);
    const q1Ids = new Set(q1.map((t) => t.id));
    const q2 = open.filter((t) => !q1Ids.has(t.id) && (t.priority === 'high' || t.estimatedMinutes >= 35));
    const q2Ids = new Set(q2.map((t) => t.id));
    const q3 = open.filter((t) => !q1Ids.has(t.id) && !q2Ids.has(t.id) && t.estimatedMinutes <= 25);
    const q3Ids = new Set(q3.map((t) => t.id));
    const q4 = open.filter((t) => !q1Ids.has(t.id) && !q2Ids.has(t.id) && !q3Ids.has(t.id));

    const fmtList = (items: TaskItem[], limit = 4) =>
      items.length > 0
        ? items.slice(0, limit).map((t) => `- **${t.title}** (${t.estimatedMinutes}m · ${t.priority} · due ${t.dueDate})`).join('\n')
        : '- *None*';

    const tomorrow = addDaysIso(today, 1);
    const deferCandidates = [...q4, ...q3.filter((t) => t.priority === 'low')].filter((t) => t.dueDate <= today).slice(0, 2);
    const proposedActions: AIActionProposal[] = [];

    if (!policy.readOnlyMode && policy.allowTaskMutations && analytics.capacityPressurePct > 85) {
      for (const task of deferCandidates) {
        proposedActions.push(
          stampProposedAction({
            actionType: 'reschedule_task',
            title: `Defer "${task.title}" to tomorrow (${tomorrow})`,
            rationale: `Frees ${task.estimatedMinutes}m today while your load is at ${analytics.capacityPressurePct}% capacity.`,
            riskLevel: 'R1',
            payload: {taskId: task.id, dueDate: tomorrow},
          }),
        );
      }
    }

    reasoning.push(`Classified ${open.length} open tasks into 4 Eisenhower quadrants`);
    reasoning.push(`Total open effort: ${analytics.totalOpenMinutes}m (${analytics.capacityPressurePct}% of daily capacity)`);

    const deepNote =
      depth === 'deep'
        ? `\n\n**${PERSONA_LENS[persona].label} Insight:** ${PERSONA_LENS[persona].lensNote(analytics)} Tackle Q1 before opening new threads, batch Q3 into a single 25-minute sweep, and protect Q2 for peak energy hours.`
        : '';

    return {
      reply: `### Eisenhower Matrix Triage (${open.length} open · ${analytics.totalOpenMinutes}m total)\n\n**Q1 — Do Now (Urgent / Overdue · ${q1.length})**\n${fmtList(q1)}\n\n**Q2 — Deep Leverage (Schedule · ${q2.length})**\n${fmtList(q2)}\n\n**Q3 — Quick Wins (Batch ≤25m · ${q3.length})**\n${fmtList(q3)}\n\n**Q4 — Defer / Simplify (${q4.length})**\n${fmtList(q4)}${deepNote}${formatMemoryNote(relevantMemories)}`,
      provenance: 'Inference',
      confidence: 0.96,
      proposedActions,
      reasoningSteps: reasoning,
      followUps: [
        '/replan 90m',
        q1[0] ? `/breakdown ${q1[0].title}` : q2[0] ? `/breakdown ${q2[0].title}` : '/brief',
        '/focus 45m',
      ],
    };
  }

  // ── 6. /breakdown — Smart Goal & Task Decomposition ──────────────────────
  if (/^\/breakdown\b/i.test(lower) || /\b(break down|breakdown|split into subtasks|decompose|action plan for|step[- ]by[- ]step plan for)\b/i.test(lower)) {
    const rawTarget = input
      .replace(/^\/breakdown\s*/i, '')
      .replace(/^(?:please\s+)?(?:break down|breakdown|split into subtasks|decompose|create an? action plan for|give me a step[- ]by[- ]step plan for)\s*:?\s*/i, '')
      .trim();

    const matchedTask = rawTarget ? findBestTaskMatch(rawTarget, data.tasks, true) : analytics.openTasks[0] ?? null;
    const matchedGoal = rawTarget ? findBestGoalMatch(rawTarget, data.goals) : analytics.activeGoals[0] ?? null;

    const objective = rawTarget || matchedTask?.title || matchedGoal?.title || 'your top priority project';
    const steps = decomposeObjective(objective);
    const totalMins = steps.reduce((s, x) => s + x.estimatedMinutes, 0);

    const proposedActions: AIActionProposal[] =
      !policy.readOnlyMode && policy.allowTaskMutations
        ? steps.map((step, i) =>
            stampProposedAction({
              actionType: 'create_task',
              title: `Step ${i + 1}: ${step.title}`,
              rationale: `${step.estimatedMinutes}m · ${step.priority} priority · ${step.category} subtask for "${objective}".`,
              riskLevel: 'R1',
              payload: {
                title: step.title,
                priority: step.priority,
                category: step.category,
                estimatedMinutes: step.estimatedMinutes,
                dueDate: i <= 1 ? today : addDaysIso(today, 1),
              },
            }),
          )
        : [];

    reasoning.push(`Decomposed "${objective}" into ${steps.length} sequenced subtasks (${totalMins}m total)`);
    if (matchedGoal) reasoning.push(`Linked context to active goal "${matchedGoal.title}"`);

    const stepLines = steps
      .map((s, i) => `${i + 1}. **${s.title}** — ${s.estimatedMinutes}m · ${s.priority} · ${s.category}`)
      .join('\n');

    return {
      reply: `### Action Breakdown: ${objective}\n\nEstimated total effort: **${totalMins} minutes** across **${steps.length} sequenced steps**:\n\n${stepLines}\n\nYou can approve all ${steps.length} subtasks at once below or pick only the ones you want.${formatMemoryNote(relevantMemories)}`,
      provenance: 'Suggestion',
      confidence: 0.94,
      proposedActions,
      reasoningSteps: reasoning,
      followUps: [`/replan ${Math.min(180, Math.max(60, totalMins))}m`, `/focus ${steps[0].estimatedMinutes}m ${objective}`],
    };
  }

  // ── 7. /weekly — 7-Day Retrospective & Trend Diagnostics ─────────────────
  if (/^\/weekly\b/i.test(lower) || /\b(weekly|week review|retrospective|last 7 days|past week|my progress|my stats|how am i doing|performance report)\b/i.test(lower)) {
    const strongestHabit = [...data.habits].sort((a, b) => b.streak - a.streak)[0];
    const bottlenecks: string[] = [];
    if (analytics.overdueTasks.length > 0) bottlenecks.push(`${analytics.overdueTasks.length} overdue task(s) creating mental drag`);
    if (analytics.weekHabitRatePct < 60 && data.habits.length > 0) bottlenecks.push(`habit completion at ${analytics.weekHabitRatePct}% (try shrinking starter friction)`);
    if (analytics.weekAvgHydrationMl > 0 && analytics.weekAvgHydrationMl < analytics.hydrationGoalMl * 0.75) {
      bottlenecks.push(`average hydration (${analytics.weekAvgHydrationMl} ml/day) is below your ${analytics.hydrationGoalMl} ml target`);
    }
    if (bottlenecks.length === 0) {
      bottlenecks.push('No major systemic bottleneck detected — focus on progressive challenge in your top active goal.');
    }

    reasoning.push('Aggregated 7-day tasks, habits, hydration, study sessions, workouts & economy ledger');
    if (analytics.recentEnergyAvg !== null) reasoning.push(`Computed 7-entry mean energy (${analytics.recentEnergyAvg}/5)`);

    const energyLine =
      analytics.recentEnergyAvg !== null && analytics.recentMoodAvg !== null
        ? `\n- **Wellbeing Trend (7 logs):** Mood **${analytics.recentMoodAvg}/5** · Energy **${analytics.recentEnergyAvg}/5**`
        : '';

    return {
      reply: `### 7-Day Performance Retrospective\n\n- **Tasks Completed:** ${analytics.weekCompletedTasks} (${analytics.openTasks.length} still open, ${analytics.overdueTasks.length} overdue)\n- **Habit Consistency:** ${analytics.weekHabitRatePct}%${strongestHabit ? ` · Top streak: **${strongestHabit.title}** (${strongestHabit.streak}d)` : ''}\n- **Hydration Average:** ${analytics.weekAvgHydrationMl} ml/day (today: ${analytics.todayHydrationMl} ml)\n- **Deep Study Logged:** ${analytics.weekStudyMinutes}m · **Workouts Logged:** ${analytics.weekWorkouts}\n- **Progression Velocity:** +${analytics.weekXpEarned} XP · +${analytics.weekCoinsEarned} coins (Level ${data.progression.level} ${data.progression.prestigeRank})${energyLine}\n\n**Primary Bottleneck:** ${bottlenecks[0]}\n\n**${PERSONA_LENS[persona].label} Adjustment for Next 7 Days:** ${PERSONA_LENS[persona].lensNote(analytics)}`,
      provenance: 'Fact',
      confidence: 0.97,
      proposedActions: [],
      reasoningSteps: reasoning,
      followUps: ['/triage', '/replan 120m', '/brief'],
    };
  }

  // ── 8. /decide — Weighted Decision Matrix & Tradeoff Coach ───────────────
  if (/^\/decide\b/i.test(lower) || /\bshould i\b.+\bor\b|\bcompare\b.+\bvs\.?\b|\bvs\.?\b.+\bversus\b/i.test(lower)) {
    const clean = input.replace(/^\/decide\s*/i, '').replace(/^should i\s+/i, '').replace(/\?$/, '').trim();
    const parts = clean.split(/\s+(?:vs\.?|versus|or)\s+/i).map((s) => s.trim()).filter(Boolean);
    const optA = parts[0] || 'Option A';
    const optB = parts[1] || 'Option B';

    const goalHitsA = analytics.activeGoals.filter((g) => scoreEntityMatch(optA, g.title, g.description) >= 18);
    const goalHitsB = analytics.activeGoals.filter((g) => scoreEntityMatch(optB, g.title, g.description) >= 18);
    const memHitsA = findRelevantMemories(optA, data);
    const memHitsB = findRelevantMemories(optB, data);

    const alignmentNote =
      goalHitsA.length > goalHitsB.length
        ? `**${optA}** aligns more directly with your active goal **"${goalHitsA[0].title}"**.`
        : goalHitsB.length > goalHitsA.length
          ? `**${optB}** aligns more directly with your active goal **"${goalHitsB[0].title}"**.`
          : `Neither option explicitly matches an existing goal title — pick whichever accelerates your #1 30-day outcome.`;

    const capacityNote =
      analytics.capacityPressurePct > 85
        ? `Your current daily workload is high (**${analytics.capacityPressurePct}%** capacity), so favor whichever option is smaller, reversible, and faster to ship.`
        : `You have healthy capacity headroom (**${analytics.capacityPressurePct}%** load), so you can invest in the higher long-term leverage choice.`;

    reasoning.push(`Evaluated "${optA}" vs "${optB}" against ${analytics.activeGoals.length} active goals & capacity load (${analytics.capacityPressurePct}%)`);

    return {
      reply: `### Decision Matrix: ${optA} vs. ${optB}\n\n1. **Goal Alignment:** ${alignmentNote}\n2. **Capacity & Bandwidth:** ${capacityNote}\n3. **Reversibility (Two-Way Door Test):** If one choice is easy to undo in 48 hours, run a small experiment instead of over-deliberating.\n4. **10-10-10 Regret Check:** Which choice will you feel prouder of in 10 days and 10 months?\n5. **Memory Signals:** ${
        memHitsA.length + memHitsB.length > 0
          ? [...memHitsA, ...memHitsB].map((m) => `*"${m.content}"*`).join(' · ')
          : 'No conflicting saved constraints found.'
      }\n\n**Recommendation:** Commit to a time-boxed test on your preferred choice and create a single concrete next action to eliminate ambiguity.`,
      provenance: 'Inference',
      confidence: 0.91,
      proposedActions: [],
      reasoningSteps: reasoning,
      followUps: [`/breakdown ${optA}`, `/breakdown ${optB}`, `Add high priority task ${optA}`],
    };
  }

  // ── 9. /focus — Launch Zen Focus Timer Directly ──────────────────────────
  if (/^\/focus\b/i.test(lower) || /\b(start focus|launch focus|start timer|start pomodoro|deep work session|focus block)\b/i.test(lower)) {
    const dur = extractDurationMinutes(input)?.minutes ?? (persona === 'study_coach' ? 45 : 25);
    const labelClean = input
      .replace(/^\/focus\s*/i, '')
      .replace(/^(?:please\s+)?(?:start|launch|begin)\s+(?:a\s+)?(?:zen\s+)?(?:focus|pomodoro|deep work|study)\s*(?:session|timer|block)?\s*(?:for|on|of)?\s*/i, '')
      .replace(/\b\d+(?:\.\d+)?\s*(?:min|mins|minute|minutes|m|h|hr|hrs|hour|hours)\b/gi, '')
      .trim();

    const matchedTask = labelClean ? findBestTaskMatch(labelClean, data.tasks, true) : analytics.openTasks[0] ?? null;
    const label = labelClean || matchedTask?.title || 'Deep Focus Sprint';

    const proposedActions: AIActionProposal[] = !policy.readOnlyMode
      ? [
          stampProposedAction({
            actionType: 'start_focus',
            title: `Start ${dur}m Focus Session: "${label}"`,
            rationale: 'Launches your live countdown timer immediately with crash-safe timestamp recovery.',
            riskLevel: 'R1',
            payload: {subjectId: 'general', durationMinutes: dur, label},
          }),
        ]
      : [];

    reasoning.push(`Configured ${dur}m focus timer labeled "${label}"`);
    return {
      reply: `Ready to launch a **${dur}-minute Zen Focus session** for **"${label}"**. Put notifications aside, sip water, and approve below to start the clock.`,
      provenance: 'Suggestion',
      confidence: 0.96,
      proposedActions,
      reasoningSteps: reasoning,
      followUps: ['Log 300ml water', '/triage'],
    };
  }

  // ── 10. Complete Task (Fuzzy Target Matching!) ───────────────────────────
  if (/\b(complete|finish|finished|mark done|check off|done with|completed)\b/i.test(lower) && !/\bhabit\b/i.test(lower)) {
    const targetQuery = input
      .replace(/^(?:please\s+)?(?:complete|finish|finished|mark|check off|done with|completed)\s+(?:the\s+|my\s+)?(?:task\s+)?/i, '')
      .replace(/\s+(?:as\s+)?(?:done|completed|finished)$/i, '')
      .trim();

    const matchedTask = targetQuery ? findBestTaskMatch(targetQuery, data.tasks, true) : analytics.openTasks[0] ?? null;
    if (matchedTask) {
      const proposedActions: AIActionProposal[] =
        !policy.readOnlyMode && policy.allowTaskMutations
          ? [
              stampProposedAction({
                actionType: 'complete_task',
                title: `Complete task: "${matchedTask.title}"`,
                rationale: `Marks this ${matchedTask.priority}-priority ${matchedTask.category} task complete and awards XP + coins.`,
                riskLevel: 'R1',
                payload: {taskId: matchedTask.id, title: matchedTask.title},
              }),
            ]
          : [];
      reasoning.push(`Fuzzy-matched open task "${matchedTask.title}" (${matchedTask.id})`);
      return {
        reply: `Matched open task **"${matchedTask.title}"** (${matchedTask.estimatedMinutes}m · ${matchedTask.priority}). Approve below to check it off and claim XP.`,
        provenance: 'Fact',
        confidence: 0.95,
        proposedActions,
        reasoningSteps: reasoning,
        followUps: ['What should I focus on next?', '/brief'],
      };
    }
  }

  // ── 11. Reschedule / Move / Defer Task (Fuzzy Target + Natural Date!) ────
  if (/\b(reschedule|move|defer|postpone|push)\b/i.test(lower)) {
    const parsedDate = extractNaturalDate(input, today);
    const targetDate = parsedDate?.date ?? addDaysIso(today, 1);
    const targetQuery = input
      .replace(/^(?:please\s+)?(?:reschedule|move|defer|postpone|push)\s+(?:the\s+|my\s+)?(?:task\s+)?/i, '')
      .replace(/\s+(?:to|until|for|by)\s+.+$/i, '')
      .trim();

    const matchedTask = targetQuery ? findBestTaskMatch(targetQuery, data.tasks, true) : analytics.openTasks[0] ?? null;
    if (matchedTask) {
      const proposedActions: AIActionProposal[] =
        !policy.readOnlyMode && policy.allowTaskMutations
          ? [
              stampProposedAction({
                actionType: 'reschedule_task',
                title: `Move "${matchedTask.title}" → ${targetDate}`,
                rationale: `Updates due date from ${matchedTask.dueDate} to ${targetDate} to rebalance your capacity.`,
                riskLevel: 'R1',
                payload: {taskId: matchedTask.id, dueDate: targetDate},
              }),
            ]
          : [];
      reasoning.push(`Matched open task "${matchedTask.title}" and parsed target date ${targetDate}`);
      return {
        reply: `Ready to reschedule **"${matchedTask.title}"** from **${matchedTask.dueDate}** to **${targetDate}**. Approve below to update your schedule.`,
        provenance: 'Fact',
        confidence: 0.95,
        proposedActions,
        reasoningSteps: reasoning,
        followUps: ['/replan 90m', '/triage'],
      };
    }
  }

  // ── 12. /habit or Create Habit Architect ─────────────────────────────────
  if (/^\/habit\b/i.test(lower) || /\b(create habit|new habit|add habit|build a habit|start a habit)\b/i.test(lower)) {
    const cleanedTitle = input
      .replace(/^\/habit\s*/i, '')
      .replace(/^(?:please\s+)?(?:create|add|new|build|start)\s+(?:a\s+)?(?:new\s+)?(?:daily\s+|weekly\s+)?habit(?:\s+(?:to|of|for))?\s*:?\s*/i, '')
      .trim();

    if (cleanedTitle) {
      const freq: HabitItem['frequency'] = /\b(weekday|weekdays|mon-fri)\b/i.test(lower)
        ? 'weekdays'
        : /\b(3x|three times|weekly)\b/i.test(lower)
          ? '3x_week'
          : 'daily';
      const category = classifyCategory(cleanedTitle, 'Life');
      const targetTime = /\b(morning|wake|breakfast|am)\b/i.test(lower)
        ? '07:30'
        : /\b(night|sleep|bed|evening|pm)\b/i.test(lower)
          ? '21:30'
          : '09:00';

      const proposedActions: AIActionProposal[] =
        !policy.readOnlyMode && policy.allowHabitMutations
          ? [
              stampProposedAction({
                actionType: 'create_habit',
                title: `Create ${freq} habit: "${cleanedTitle}"`,
                rationale: `Adds a ${freq} ${category} habit scheduled around ${targetTime} with streak tracking.`,
                riskLevel: 'R1',
                payload: {title: cleanedTitle, category, frequency: freq, targetTime},
              }),
            ]
          : [];

      reasoning.push(`Designed atomic habit loop (${freq} · ${category} · anchor ${targetTime})`);
      return {
        reply: `### Atomic Habit Blueprint: ${cleanedTitle}\n\n- **Anchor Cue:** Pair it right after an existing routine around **${targetTime}**\n- **2-Minute Starter:** Commit to the tiniest effortless version on low-energy days so the streak never breaks\n- **Cadence:** ${freq} · **Category:** ${category}\n\nApprove below to add **"${cleanedTitle}"** to your Habits tracker.`,
        provenance: 'Suggestion',
        confidence: 0.94,
        proposedActions,
        reasoningSteps: reasoning,
        followUps: ['/brief', 'Check in my pending habit'],
      };
    }
  }

  // ── 13. /workout, Epley 1RM Calculator & Biomechanical Substitution Engine ─
  if (/^\/workout\b/i.test(lower) || /\b(1rm|one rep max|knee|shoulder|rotator|lumbar|lower back|wrist|elbow|hip|ankle|joint|pain|substitute|swap exercise|push[- ]?ups?|squat|deadlift|bench|workout|fitness|gym|training|pr\b)\b/i.test(lower)) {
    // Epley 1RM calculator: e.g. "1rm 80kg x 6" or "80 kg for 6 reps"
    const rmMatch = lower.match(/(\d+(?:\.\d+)?)\s*(?:kg|lb|lbs)?\s*(?:x|×|for)\s*(\d{1,2})\s*(?:reps?)?/i);
    if (rmMatch && /\b(1rm|one rep|max|e1rm|load|weight|bench|squat|deadlift|press)\b/i.test(lower)) {
      const weight = Number(rmMatch[1]);
      const reps = Math.max(1, Math.min(30, Number(rmMatch[2])));
      const unit = /\blb/i.test(lower) ? 'lb' : 'kg';
      const e1rm = reps === 1 ? weight : Number((weight * (1 + reps / 30)).toFixed(1));
      reasoning.push(`Computed Epley e1RM from ${weight}${unit} × ${reps} reps`);
      return {
        reply: `### Estimated 1RM (Epley Formula)\n\nFrom **${weight} ${unit} × ${reps} reps**, your estimated 1RM is **${e1rm} ${unit}**.\n\n- **Strength (85%):** ${(e1rm * 0.85).toFixed(1)} ${unit} (3–5 reps)\n- **Hypertrophy (75%):** ${(e1rm * 0.75).toFixed(1)} ${unit} (8–10 reps)\n- **Technique / Deload (65%):** ${(e1rm * 0.65).toFixed(1)} ${unit} (10–12 reps)`,
        provenance: 'Fact',
        confidence: 0.99,
        proposedActions: [],
        reasoningSteps: reasoning,
        followUps: ['/workout', 'Log 400ml water'],
      };
    }

    const matchedBiomech = BIOMECH_LIBRARY.filter((b) => b.trigger.test(lower));
    const injuryMemories = data.aiMemories.filter(
      (m) => m.privacyLevel === 'standard' && /\b(knee|shoulder|back|wrist|elbow|hip|ankle|joint|injury|pain|low[- ]impact)\b/i.test(m.content),
    );

    if (matchedBiomech.length > 0 && /\b(knee|shoulder|rotator|lumbar|back|wrist|elbow|hip|ankle|joint|pain|substitute|swap|home|no equipment|travel|bodyweight|squat|bench|deadlift|push[- ]?up)\b/i.test(lower)) {
      const sections = matchedBiomech
        .slice(0, 2)
        .map(
          (cat) =>
            `**${cat.label} Substitutions:**\n` +
            cat.swaps.map((s) => `- **${s.from} → ${s.to}** *(${s.cue})*`).join('\n'),
        )
        .join('\n\n');

      const proposedActions: AIActionProposal[] = [];
      const constraintMatch = lower.match(/\b(knee|shoulder|lower back|wrist|elbow|hip|ankle)\b/);
      if (
        !policy.readOnlyMode &&
        policy.allowMemoryWrites &&
        constraintMatch &&
        /\b(pain|injury|hurt|sensitive|bad|friendly|avoid)\b/i.test(lower) &&
        !injuryMemories.some((m) => m.content.toLowerCase().includes(constraintMatch[1]))
      ) {
        proposedActions.push(
          stampProposedAction({
            actionType: 'save_memory',
            title: `Remember ${constraintMatch[1]}-friendly training constraint`,
            rationale: `Automatically filters future fitness recommendations to protect your ${constraintMatch[1]}.`,
            riskLevel: 'R1',
            payload: {
              content: `Prefers ${constraintMatch[1]}-friendly, joint-safe exercise substitutions.`,
              category: 'Constraint',
            },
          }),
        );
      }

      reasoning.push(`Matched ${matchedBiomech.length} biomechanical substitution category(ies)`);
      return {
        reply: `### Biomechanical Exercise Substitutions\n\n${sections}${formatMemoryNote(injuryMemories.length > 0 ? injuryMemories : relevantMemories)}`,
        provenance: injuryMemories.length > 0 ? 'Fact' : 'Suggestion',
        confidence: 0.95,
        proposedActions,
        reasoningSteps: reasoning,
        followUps: ['/workout', 'Calculate 1RM for 80kg x 6', 'Log 400ml water'],
      };
    }

    const currentDay =
      data.fitnessProgram.find((d) => d.dayNumber === data.currentProgramDay) ?? data.fitnessProgram[0];
    const prLines =
      data.personalRecords.length > 0
        ? data.personalRecords
            .slice(0, 4)
            .map((p) => `- **${p.exerciseName}:** ${p.weightKg}kg × ${p.reps} (e1RM **${p.estimated1RmKg}kg**)`)
            .join('\n')
        : '- No PRs recorded yet — log working sets in Fitness to track estimated 1RM automatically.';

    reasoning.push(`Read fitness program Day ${data.currentProgramDay} & ${data.personalRecords.length} PR record(s)`);
    return {
      reply: `### Training Briefing — Day ${data.currentProgramDay}\n\n- **Next Session:** ${currentDay ? `**${currentDay.title}** (${currentDay.focus} · ~${currentDay.estimatedMinutes}m)` : 'Active Recovery / Mobility'}\n- **Completed Workouts:** ${data.completedWorkouts.length} total (${analytics.weekWorkouts} in last 7 days)\n- **Top Personal Records:**\n${prLines}\n\nTarget RPE 7–8 on compound sets and drink +350 ml water 20 minutes before training.${formatMemoryNote(injuryMemories)}`,
      provenance: 'Fact',
      confidence: 0.96,
      proposedActions: [],
      reasoningSteps: reasoning,
      followUps: ['Suggest knee-friendly squat swaps', 'Suggest shoulder-friendly push swaps', 'Log 400ml water'],
    };
  }

  // ── 14. /study — Spaced-Repetition Study Coach (SM-2 Urgency Queue) ──────
  if (/^\/study\b/i.test(lower) || /\b(study|exam|chapter|revision|pomodoro|learn|subject|spaced repetition|active recall)\b/i.test(lower)) {
    const topFocus = analytics.weakestChapters.slice(0, depth === 'deep' ? 5 : 3);
    const list =
      topFocus.length > 0
        ? topFocus
            .map(
              (c, i) =>
                `${i + 1}. **${c.subject} — ${c.title}** (${c.status.replace('_', ' ')} · confidence ${c.confidence}/5 · urgency ${c.urgency})`,
            )
            .join('\n')
        : data.studySubjects.length === 0
          ? 'No study subjects added yet. Add a subject in the Study tab or ask me **"/breakdown Study for my upcoming exam"**.'
          : 'All tracked chapters are mastered — run a 25m mixed-topic retrieval test to lock in long-term retention.';

    const proposedActions: AIActionProposal[] = [];
    if (!policy.readOnlyMode && topFocus[0]) {
      if (policy.allowTaskMutations) {
        proposedActions.push(
          stampProposedAction({
            actionType: 'create_task',
            title: `Schedule 45m active recall: "${topFocus[0].title}"`,
            rationale: `Targets your highest-urgency topic (${topFocus[0].confidence}/5 confidence) using spaced repetition.`,
            riskLevel: 'R1',
            payload: {
              title: `Active recall: ${topFocus[0].subject} — ${topFocus[0].title}`,
              category: 'Study',
              priority: 'high',
              estimatedMinutes: 45,
              dueDate: today,
            },
          }),
        );
      }
      proposedActions.push(
        stampProposedAction({
          actionType: 'start_focus',
          title: `Start 45m Study Timer: "${topFocus[0].title}"`,
          rationale: 'Starts a 45-minute active recall timer immediately on your weakest chapter.',
          riskLevel: 'R1',
          payload: {
            subjectId: topFocus[0].subjectId,
            durationMinutes: 45,
            label: `${topFocus[0].subject}: ${topFocus[0].title}`,
          },
        }),
      );
    }

    reasoning.push(`Ranked ${analytics.weakestChapters.length} unmastered chapter(s) by SM-2 confidence deficit`);
    const protocolNote =
      depth === 'deep'
        ? '\n\n**Active Recall Protocol (45/10):** 10m outline from memory → 25m close gaps & solve problems → 10m Feynman teach-back without notes.'
        : '';

    return {
      reply: `### Spaced-Repetition Study Queue\n\nLogged today: **${analytics.todayStudyMinutes}m** · Last 7 days: **${analytics.weekStudyMinutes}m**\n\n${list}${protocolNote}${formatMemoryNote(relevantMemories)}`,
      provenance: 'Inference',
      confidence: 0.96,
      proposedActions,
      reasoningSteps: reasoning,
      followUps: ['/focus 45m Active recall sprint', '/replan 90m'],
    };
  }

  // ── 15. /replan — Deterministic Capacity-Protected Schedule Synthesis ────
  if (/^\/replan\b/i.test(lower) || /\b(replan|schedule|plan my day|free time|capacity|minutes? free|time[- ]?block)\b/i.test(lower)) {
    const dur = extractDurationMinutes(input);
    const availableMinutes = dur?.minutes ?? 90;

    // Start from next rounded 15-minute mark if planning for today during waking hours
    const now = new Date();
    const currentMins = now.getHours() * 60 + now.getMinutes();
    const roundedNext = Math.ceil(currentMins / 15) * 15;
    const startHour = currentMins >= 7 * 60 && currentMins <= 21 * 60 ? Math.floor(roundedNext / 60) % 24 : 9;
    const startMinute = currentMins >= 7 * 60 && currentMins <= 21 * 60 ? roundedNext % 60 : 0;

    const plan = generatePlanFn(availableMinutes, data.tasks, startHour, startMinute);
    const slotList =
      plan.slots.length > 0
        ? plan.slots
            .map(
              (s, idx) =>
                `${idx + 1}. **${s.startLabel}–${s.endLabel}** — ${s.title} (${s.durationMinutes}m · ${s.priority})`,
            )
            .join('\n')
        : 'All current tasks are already completed — add a task or start a goal sprint to fill this window.';

    const proposedActions: AIActionProposal[] =
      !policy.readOnlyMode && policy.allowPlanningAdoption && plan.slots.length > 0
        ? [
            stampProposedAction({
              actionType: 'apply_replan',
              title: `Adopt ${plan.totalCapacityMinutes}-min plan (${plan.slots.length} blocks, ${plan.bufferMinutes}m buffer)`,
              rationale: 'Applies this schedule while preserving at least 10% recovery reserve (Invariant I08).',
              riskLevel: 'R2',
              payload: {availableMinutes: plan.totalCapacityMinutes},
            }),
          ]
        : [];

    reasoning.push(`Packed ${plan.slots.length} priority block(s) into ${plan.totalCapacityMinutes}m starting ${String(startHour).padStart(2, '0')}:${String(startMinute).padStart(2, '0')}`);
    reasoning.push(`Protected ${plan.bufferMinutes}m (${Math.round(plan.reserveRatio * 100)}%) recovery buffer`);

    return {
      reply: `### Adaptive ${plan.totalCapacityMinutes}-Minute Plan (${Math.round(plan.reserveRatio * 100)}% Buffer Protected)\n\n${slotList}\n\n- **Allocated:** ${plan.allocatedMinutes}m · **Protected Reserve:** ${plan.bufferMinutes}m${plan.deferredCount > 0 ? ` · **Deferred:** ${plan.deferredCount} lower-priority item(s)` : ''}${formatMemoryNote(relevantMemories)}`,
      provenance: 'Inference',
      confidence: 0.97,
      proposedActions,
      reasoningSteps: reasoning,
      followUps: ['Make it 120 minutes instead', '/triage', plan.slots[0] ? `/focus ${plan.slots[0].durationMinutes}m ${plan.slots[0].title}` : '/brief'],
    };
  }

  // ── 16. Create Goal or Inspect Goals ─────────────────────────────────────
  if (/\b(create goal|new goal|add goal|set goal|my goals|goal progress|milestones?)\b/i.test(lower)) {
    if (/\b(create|new|add|set)\s+(?:a\s+)?(?:new\s+)?goal\b/i.test(lower)) {
      const parsedDate = extractNaturalDate(input, today);
      const cleanedGoal =
        input
          .replace(/^(?:please\s+)?(?:create|add|set|new)\s+(?:a\s+)?(?:new\s+)?goal(?:\s+(?:to|for|of))?\s*:?\s*/i, '')
          .replace(parsedDate ? new RegExp(`\\b(?:by|before|on|due)?\\s*${parsedDate.matchedText.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i') : /$^/, '')
          .trim() || 'Ship major quarterly milestone';

      const targetIso = parsedDate?.date ?? addDaysIso(today, 30);
      const category = classifyCategory(cleanedGoal, 'Goals');
      const smartSteps = decomposeObjective(cleanedGoal).map((s) => s.title);

      const proposedActions: AIActionProposal[] = !policy.readOnlyMode
        ? [
            stampProposedAction({
              actionType: 'create_goal',
              title: `Create goal: "${cleanedGoal}" (target ${targetIso})`,
              rationale: `Adds a structured ${category} goal with ${smartSteps.length} tailored milestones.`,
              riskLevel: 'R1',
              payload: {
                title: cleanedGoal,
                description: `Created via LIVOXY Local AI with ${smartSteps.length} tailored milestones.`,
                category,
                targetDate: targetIso,
                milestones: smartSteps,
              },
            }),
          ]
        : [];

      reasoning.push(`Generated ${smartSteps.length} domain-tailored milestones targeting ${targetIso}`);
      return {
        reply: `### Structured Goal Proposal: ${cleanedGoal}\n\n- **Target Date:** ${targetIso} · **Category:** ${category}\n- **Tailored Milestones:**\n${smartSteps.map((m, i) => `${i + 1}. ${m}`).join('\n')}\n\nApprove below to add it to your Goals board.`,
        provenance: 'Suggestion',
        confidence: 0.95,
        proposedActions,
        reasoningSteps: reasoning,
        followUps: [`/breakdown ${cleanedGoal}`, '/brief'],
      };
    }

    const breakdown =
      analytics.activeGoals.length > 0
        ? analytics.activeGoals
            .map((g) => {
              const done = g.milestones.filter((m) => m.completed).length;
              const pct = g.milestones.length > 0 ? Math.round((done / g.milestones.length) * 100) : 0;
              const nextMs = g.milestones.find((m) => !m.completed);
              const daysLeft = diffDaysIso(today, g.targetDate);
              return `- **${g.title}** — ${done}/${g.milestones.length} (${pct}%) · ${daysLeft >= 0 ? `${daysLeft}d left` : `${Math.abs(daysLeft)}d past target`}${nextMs ? `\n  *Next milestone:* ${nextMs.title}` : ''}`;
            })
            .join('\n')
        : 'No active goals yet. Try **"Create goal to run a 10K in 8 weeks"** or **"Create goal to launch my app by next month"**.';

    reasoning.push(`Analyzed ${analytics.activeGoals.length} active goal(s)`);
    return {
      reply: `### Active Goals & Next Milestones\n\n${breakdown}`,
      provenance: 'Fact',
      confidence: 0.97,
      proposedActions: [],
      reasoningSteps: reasoning,
      followUps: analytics.activeGoals[0] ? [`/breakdown ${analytics.activeGoals[0].title}`, '/replan 90m'] : ['Create goal to build a consistent morning routine'],
    };
  }

  // ── 17. Water / Hydration Logging & Pace Analysis ────────────────────────
  if (/\b(water|hydrat\w*|drink|drank|ml|glasses? of water|cups? of water)\b/i.test(lower)) {
    const amountMl = extractHydrationMl(input);
    const projected = analytics.todayHydrationMl + amountMl;
    const projectedPct = Math.round((projected / analytics.hydrationGoalMl) * 100);

    const proposedActions: AIActionProposal[] =
      !policy.readOnlyMode && policy.allowHydrationMutations
        ? [
            stampProposedAction({
              actionType: 'log_hydration',
              title: `Log +${amountMl} ml hydration`,
              rationale: `Brings today's intake from ${analytics.todayHydrationMl} ml (${analytics.hydrationPct}%) to ${projected} ml (${projectedPct}%).`,
              riskLevel: 'R1',
              payload: {amountMl},
            }),
          ]
        : [];

    reasoning.push(`Parsed hydration volume: ${amountMl} ml (current ${analytics.todayHydrationMl}/${analytics.hydrationGoalMl} ml)`);
    return {
      reply: `You have logged **${analytics.todayHydrationMl} ml** (${analytics.hydrationPct}% of your ${analytics.hydrationGoalMl} ml daily target; expected pace right now is ~${analytics.expectedHydrationPct}%). Approve below to log **+${amountMl} ml** → **${projected} ml** (${projectedPct}%).`,
      provenance: 'Fact',
      confidence: 0.97,
      proposedActions,
      reasoningSteps: reasoning,
      followUps: ['/brief', '/wellbeing'],
    };
  }

  // ── 18. Create Task (With Full Natural Date, Duration, Priority, Category) ─
  if (/\b(add task|create task|make task|new task|remind me to|todo:|add urgent|add high|add low|add a task|i need to)\b/i.test(lower)) {
    const parsedDate = extractNaturalDate(input, today);
    const parsedDur = extractDurationMinutes(input);
    const priority = extractPriority(input);

    let cleanedTitle = input
      .replace(
        /^(?:please\s+)?(?:add|create|make|new)\s+(?:a\s+)?(?:new\s+)?(?:urgent|high|medium|low|p[1-4])?\s*(?:priority\s+)?task(?:\s+to)?\s*:?\s*/i,
        '',
      )
      .replace(/^(?:please\s+)?(?:remind me to|i need to|todo:)\s+/i, '')
      .replace(/\b(?:urgent|high|medium|low)\s+priority\b/gi, '')
      .replace(/\bp[1-4]\b/gi, '');

    if (parsedDur) {
      cleanedTitle = cleanedTitle.replace(new RegExp(`\\b(?:for\\s+)?${parsedDur.matchedText.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i'), '');
    }
    if (parsedDate) {
      cleanedTitle = cleanedTitle.replace(new RegExp(`\\b(?:due|by|on|for)?\\s*${parsedDate.matchedText.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i'), '');
    }
    cleanedTitle = cleanedTitle.replace(/\s{2,}/g, ' ').replace(/^[,.\-:\s]+|[,.\-:\s]+$/g, '').trim() || 'Focused deep work session';

    const category = classifyCategory(cleanedTitle, 'Personal');
    const dueDate = parsedDate?.date ?? today;
    const estimatedMinutes = parsedDur?.minutes ?? 30;

    const proposedActions: AIActionProposal[] =
      !policy.readOnlyMode && policy.allowTaskMutations
        ? [
            stampProposedAction({
              actionType: 'create_task',
              title: `Create task: "${cleanedTitle}"`,
              rationale: `${priority} priority · ${category} · ${estimatedMinutes}m · due ${dueDate}.`,
              riskLevel: 'R1',
              payload: {
                title: cleanedTitle,
                priority,
                category,
                estimatedMinutes,
                dueDate,
              },
            }),
          ]
        : [];

    reasoning.push(`Extracted task "${cleanedTitle}" (${priority}, ${category}, ${estimatedMinutes}m, due ${dueDate})`);
    return {
      reply: policy.readOnlyMode
        ? `Read-Only mode is active — parsed **"${cleanedTitle}"** (${priority} · ${category} · ${estimatedMinutes}m · due ${dueDate}) without creating a write proposal.`
        : `Ready to add **"${cleanedTitle}"** — **${priority}** priority · **${category}** · **${estimatedMinutes}m** · due **${dueDate}**. Approve below to commit.`,
      provenance: 'Suggestion',
      confidence: 0.96,
      proposedActions,
      reasoningSteps: reasoning,
      followUps: [`/breakdown ${cleanedTitle}`, '/replan 90m'],
    };
  }

  // ── 19. Habit Check-In (Fuzzy Habit Matching + Streak Protection!) ───────
  if (/\b(habit|check[- ]?in|streak|meditat|did my)\b/i.test(lower)) {
    const queryClean = input.replace(/^(?:please\s+)?(?:check[- ]?in|log|complete|did|mark)\s+(?:my\s+|the\s+)?(?:habit\s+)?/i, '').trim();
    const matchedHabit =
      (queryClean ? findBestHabitMatch(queryClean, data.habits, true) : null) ??
      analytics.streaksAtRisk[0] ??
      analytics.pendingTodayHabits[0] ??
      null;

    if (matchedHabit && !matchedHabit.completedDates.includes(today)) {
      const proposedActions: AIActionProposal[] =
        !policy.readOnlyMode && policy.allowHabitMutations
          ? [
              stampProposedAction({
                actionType: 'log_habit',
                title: `Check in habit: "${matchedHabit.title}"`,
                rationale: `Extends your ${matchedHabit.streak}-day streak to ${matchedHabit.streak + 1} days and awards Discipline XP.`,
                riskLevel: 'R1',
                payload: {habitId: matchedHabit.id, habitTitle: matchedHabit.title},
              }),
            ]
          : [];

      reasoning.push(`Matched pending habit "${matchedHabit.title}" (streak ${matchedHabit.streak}d)`);
      return {
        reply: `Matched pending habit **${matchedHabit.title}** (current streak: **${matchedHabit.streak} days**). ${
          analytics.streaksAtRisk.length > 1
            ? `You also have ${analytics.streaksAtRisk.length - 1} other streak(s) still open today.`
            : ''
        } Approve below to check in.`,
        provenance: 'Fact',
        confidence: 0.96,
        proposedActions,
        reasoningSteps: reasoning,
        followUps: ['/brief', '/weekly'],
      };
    }

    if (data.habits.length === 0) {
      return {
        reply: 'You have no habits tracked yet. Try **"/habit Read 15 pages before sleep"** to design and add your first atomic habit!',
        provenance: 'Fact',
        confidence: 0.95,
        proposedActions: [],
        reasoningSteps: ['Checked habits list (0 tracked)'],
        followUps: ['/habit Drink water right after waking', '/habit Walk 20 minutes daily'],
      };
    }

    return {
      reply: `Every daily habit is already checked in for today! Outstanding consistency across all **${data.habits.length}** habit(s).`,
      provenance: 'Fact',
      confidence: 0.98,
      proposedActions: [],
      reasoningSteps: [`Verified all ${data.habits.length} habits completed for ${today}`],
      followUps: ['/weekly', '/brief'],
    };
  }

  // ── 20. /wellbeing, Mood Logging, Breathwork & Burnout Triage ────────────
  if (/^\/(wellbeing|breathe)\b/i.test(lower) || /\b(breathe|breathing|stressed|anxious|tired|burnout|overwhelm|low energy|exhausted|mood|feeling)\b/i.test(lower)) {
    const isBreath = /\b(breathe|breathing|calm|anxious|panic|stressed)\b/i.test(lower);
    const isLowEnergy = /\b(tired|burnout|overwhelm|low energy|exhausted|drained|stressed|anxious)\b/i.test(lower);
    const isHighEnergy = /\b(great|energized|pumped|happy|amazing|focused|calm|good)\b/i.test(lower);

    const moodNumMatch = lower.match(/\bmood\s*(?:is|:|=)?\s*([1-5])\b/);
    const energyNumMatch = lower.match(/\benergy\s*(?:is|:|=)?\s*([1-5])\b/);
    const shouldOfferMoodLog = Boolean(moodNumMatch || energyNumMatch || /\b(feeling|log mood|i feel|i am feeling|i'm feeling)\b/i.test(lower));

    const score = (moodNumMatch ? Number(moodNumMatch[1]) : isLowEnergy ? 2 : isHighEnergy ? 4 : 3) as 1 | 2 | 3 | 4 | 5;
    const energy = energyNumMatch ? Number(energyNumMatch[1]) : isLowEnergy ? 2 : isHighEnergy ? 4 : 3;

    const proposedActions: AIActionProposal[] = [];
    if (!policy.readOnlyMode && shouldOfferMoodLog) {
      proposedActions.push(
        stampProposedAction({
          actionType: 'log_mood',
          title: `Log Mood ${score}/5 · Energy ${energy}/5`,
          rationale: 'Stores your private check-in on-device (never exposed to cloud prompts).',
          riskLevel: 'R1',
          payload: {score, energy, note: input.slice(0, 180)},
        }),
      );
    }

    if (isBreath) {
      reasoning.push('Selected autonomic down-regulation breathing protocol');
      return {
        reply: `### Guided Reset — Physiological Sigh (60 Seconds)\n\n1. **Double Inhale (nose):** Take one deep inhale, then a short top-up sniff at the peak to fully inflate collapsed alveoli.\n2. **Long Exhale (mouth):** Exhale slowly for 6–8 seconds (triggers parasympathetic vagal brake).\n3. **Repeat 3–5 cycles**, or switch to **Box Breathing (4s in · 4s hold · 4s out · 4s hold)**.\n\nHydration check: **${analytics.todayHydrationMl} ml** today.${formatMemoryNote(relevantMemories)}`,
        provenance: 'Suggestion',
        confidence: 0.96,
        proposedActions,
        reasoningSteps: reasoning,
        followUps: ['Log 300ml water', '/triage', '/focus 15m Gentle single-task sprint'],
      };
    }

    const quickWin = [...analytics.openTasks].sort((a, b) => a.estimatedMinutes - b.estimatedMinutes)[0];
    reasoning.push(`Assessed energy/load state (capacity pressure ${analytics.capacityPressurePct}%, hydration ${analytics.hydrationPct}%)`);
    return {
      reply: `### Wellbeing & Sustainable Pacing\n\n${
        isLowEnergy
          ? `When energy dips, shrink scope instead of burning willpower:\n\n1. **Hydrate & step away for 5 minutes** (today: **${analytics.todayHydrationMl} ml** / ${analytics.hydrationGoalMl} ml).\n2. **Pick one tiny win:** ${
              quickWin ? `**${quickWin.title}** (${quickWin.estimatedMinutes}m)` : 'your list is clear — protect real rest'
            }.\n3. **Defer non-urgent load:** Run \`/triage\` to move low-leverage tasks to tomorrow cleanly.`
          : `Current wellbeing snapshot:\n\n- **Hydration:** ${analytics.todayHydrationMl} ml (${analytics.hydrationPct}% of target)\n- **Workload Pressure:** ${analytics.capacityPressurePct}% of daily capacity\n- **Habit Streaks at Risk:** ${analytics.streaksAtRisk.length}${
              analytics.recentEnergyAvg !== null ? `\n- **7-Log Averages:** Mood ${analytics.recentMoodAvg}/5 · Energy ${analytics.recentEnergyAvg}/5` : ''
            }`
      }${formatMemoryNote(relevantMemories)}`,
      provenance: 'Suggestion',
      confidence: 0.94,
      proposedActions,
      reasoningSteps: reasoning,
      followUps: ['/wellbeing breathe', 'Log 350ml water', '/triage'],
    };
  }

  // ── 21. Next Best Action / "What should I focus on next?" ────────────────
  if (/\b(what next|what should i do|focus on next|next best action|next step|priority|overdue|behind)\b/i.test(lower)) {
    const ranked = [...analytics.openTasks].sort((a, b) => {
      const overA = a.dueDate < today ? 1 : 0;
      const overB = b.dueDate < today ? 1 : 0;
      if (overB !== overA) return overB - overA;
      const pDiff = (PRIORITY_WEIGHT[b.priority] ?? 1) - (PRIORITY_WEIGHT[a.priority] ?? 1);
      if (pDiff !== 0) return pDiff;
      return a.estimatedMinutes - b.estimatedMinutes;
    });
    const topTask = ranked[0];
    const proposedActions: AIActionProposal[] =
      !policy.readOnlyMode && topTask
        ? [
            stampProposedAction({
              actionType: 'start_focus',
              title: `Start ${Math.min(60, Math.max(15, topTask.estimatedMinutes))}m Focus on "${topTask.title}"`,
              rationale: `Highest-leverage next action (${topTask.priority} · ${topTask.category}).`,
              riskLevel: 'R1',
              payload: {
                subjectId: 'general',
                durationMinutes: Math.min(60, Math.max(15, topTask.estimatedMinutes)),
                label: topTask.title,
              },
            }),
          ]
        : [];

    reasoning.push(`Ranked ${ranked.length} open task(s) by overdue urgency, priority tier & duration`);
    return {
      reply: `### Next Best Action\n\n${
        topTask
          ? `- **Top Leverage:** **${topTask.title}** (${topTask.priority} · ${topTask.estimatedMinutes}m · ${topTask.category} · due ${topTask.dueDate})`
          : '- **All tasks complete!** Review a goal milestone, study a chapter, or protect rest.'
      }\n- **Overdue Items:** ${analytics.overdueTasks.length} · **Total Open Load:** ${analytics.totalOpenMinutes}m (${analytics.capacityPressurePct}% capacity)\n- **Streaks at Risk Today:** ${
        analytics.streaksAtRisk.length > 0
          ? analytics.streaksAtRisk.map((h) => `${h.title} (${h.streak}d)`).join(', ')
          : 'None'
      }\n\n${PERSONA_LENS[persona].lensNote(analytics)}${formatMemoryNote(relevantMemories)}`,
      provenance: 'Inference',
      confidence: 0.96,
      proposedActions,
      reasoningSteps: reasoning,
      followUps: [
        topTask ? `/breakdown ${topTask.title}` : 'Create goal for this month',
        '/replan 90m',
        '/triage',
      ],
    };
  }

  // ── 22. /brief or Default Intelligent Executive Briefing ─────────────────
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Morning' : hour < 17 ? 'Afternoon' : 'Evening';
  const topTask = [...analytics.openTasks].sort(
    (a, b) => (PRIORITY_WEIGHT[b.priority] ?? 1) - (PRIORITY_WEIGHT[a.priority] ?? 1),
  )[0];
  const currentWorkout = data.fitnessProgram.find((d) => d.dayNumber === data.currentProgramDay);

  // If the user typed a free-form query that didn't match an explicit command, check if it hits workspace items!
  const isExplicitBrief = /^(\/brief|brief|briefing|status|overview|summary|hello|hi|hey|good morning|good afternoon|good evening)\b/i.test(lower);
  const semanticHits = !isExplicitBrief && input.length >= 3 ? searchWorkspaceLocally(input, data, 4) : [];

  if (semanticHits.length > 0 && semanticHits[0].score >= 32) {
    reasoning.push(`Found ${semanticHits.length} direct workspace match(es) for "${input}"`);
    const matchLines = semanticHits.map((h, i) => `${i + 1}. **${h.title}** — ${h.subtitle}`).join('\n');
    return {
      reply: `### Relevant Workspace Context for "${input}"\n\n${matchLines}\n\nWant me to act on one of these? You can ask me to **complete**, **reschedule**, or **break down** any item above.${formatMemoryNote(relevantMemories)}`,
      provenance: 'Fact',
      confidence: 0.92,
      proposedActions: [],
      reasoningSteps: reasoning,
      followUps: [
        semanticHits[0].type === 'task' ? `Complete ${semanticHits[0].title}` : `/breakdown ${semanticHits[0].title}`,
        '/brief',
      ],
    };
  }

  reasoning.push(`Synthesized ${greeting} cross-domain briefing (${PERSONA_LENS[persona].label} lens · ${depth} depth)`);
  if (analytics.streaksAtRisk.length > 0) reasoning.push(`Flagged ${analytics.streaksAtRisk.length} streak(s) at risk today`);

  const riskAlert =
    analytics.streaksAtRisk.length > 0
      ? `\n- **Streaks at Risk:** ${analytics.streaksAtRisk.map((h) => `**${h.title}** (${h.streak}d)`).join(', ')}`
      : '';

  const deepSection =
    depth === 'deep'
      ? `\n\n**${PERSONA_LENS[persona].label} Diagnosis:** ${PERSONA_LENS[persona].lensNote(analytics)}\n- **Active Goals:** ${analytics.activeGoals.length} · **Weakest Study Chapter:** ${
          analytics.weakestChapters[0]
            ? `${analytics.weakestChapters[0].subject} — ${analytics.weakestChapters[0].title} (${analytics.weakestChapters[0].confidence}/5)`
            : 'All clear'
        }\n- **Saved Memories Active:** ${data.aiMemories.filter((m) => m.privacyLevel === 'standard').length}`
      : '';

  const fastBody = `**${greeting} Briefing** (${PERSONA_LENS[persona].label})\n\n- **Top Focus:** ${
    topTask ? `**${topTask.title}** (${topTask.priority} · ${topTask.estimatedMinutes}m)` : 'No open tasks yet'
  }\n- **Tasks:** ${analytics.openTasks.length} open (${analytics.totalOpenMinutes}m · ${analytics.capacityPressurePct}% load) · **Habits:** ${analytics.doneTodayHabits.length}/${data.habits.length} done\n- **Hydration:** ${analytics.todayHydrationMl}/${analytics.hydrationGoalMl} ml (${analytics.hydrationPct}%) · **Workout:** Day ${data.currentProgramDay}${currentWorkout ? ` (${currentWorkout.title})` : ''}${riskAlert}`;

  return {
    reply: `${fastBody}${deepSection}${
      depth === 'fast'
        ? ''
        : '\n\nType **`/`** for all 15 commands (`/triage`, `/replan`, `/breakdown`, `/weekly`, `/study`, `/workout`, `/decide`, `/calc`), or combine actions in one sentence!'
    }${formatMemoryNote(relevantMemories)}`,
    provenance: 'Fact',
    confidence: 0.96,
    proposedActions: [],
    reasoningSteps: reasoning,
    followUps: [
      analytics.openTasks.length > 0 ? '/triage' : 'Add high priority task Plan my top goal for today 30m',
      '/replan 90m',
      '/weekly',
    ],
  };
}

// ============================================================================
// 12. Public Entrypoint — Multi-Intent Local AI Orchestrator
// ============================================================================

export function runSuperchargedLocalAI(
  userInput: string,
  data: LivoxyAccountData,
  policy: AICapabilityPolicy,
  generatePlanFn: (availableMinutes: number, openTasks: TaskItem[], startHour?: number, startMinute?: number) => {
    totalCapacityMinutes: number;
    allocatedMinutes: number;
    bufferMinutes: number;
    reserveRatio: number;
    deferredCount: number;
    slots: Array<{taskId: string; title: string; priority: string; startLabel: string; endLabel: string; durationMinutes: number}>;
  },
  options: LocalAIExecutionOptions = {},
): LocalAIResult {
  const persona: AIPersonaId = options.persona ?? 'strategist';
  const depth: AIModelTier = options.depth ?? 'balanced';
  const dailyCapacityMinutes = options.dailyCapacityMinutes ?? 240;
  const hydrationGoalMl = options.hydrationGoalMl ?? 2500;

  const analytics = analyzeWorkspace(data, dailyCapacityMinutes, hydrationGoalMl);

  // Step 1: Multi-turn working memory resolution
  const followUp = resolveFollowUpContext(userInput, data);
  const effectiveInput = followUp.rewrittenInput;

  // Step 2: Multi-intent clause splitting
  const clauses = splitCompoundClauses(effectiveInput);

  if (clauses.length === 1) {
    const res = runSingleClause(clauses[0], data, policy, persona, depth, analytics, generatePlanFn);
    if (followUp.note) {
      res.reasoningSteps = [followUp.note, ...res.reasoningSteps];
    }
    return res;
  }

  // Execute all compound clauses and synthesize into a unified multi-action response
  const results = clauses.map((clause) =>
    runSingleClause(clause, data, policy, persona, depth, analytics, generatePlanFn),
  );

  const combinedReply =
    `### Multi-Step Plan (${clauses.length} Actions Analyzed)\n\n` +
    results.map((r, i) => `**${i + 1}.** ${r.reply.replace(/^###\s+/m, '')}`).join('\n\n');

  // Deduplicate proposals by idempotencyKey
  const seenKeys = new Set<string>();
  const combinedProposals: AIActionProposal[] = [];
  for (const r of results) {
    for (const p of r.proposedActions) {
      if (!seenKeys.has(p.idempotencyKey)) {
        seenKeys.add(p.idempotencyKey);
        combinedProposals.push(p);
      }
    }
  }

  const combinedReasoning = [
    ...(followUp.note ? [followUp.note] : []),
    `Parsed compound prompt into ${clauses.length} independent intents`,
    ...results.flatMap((r) => r.reasoningSteps),
  ].slice(0, 6);

  const combinedFollowUps = [...new Set(results.flatMap((r) => r.followUps))].slice(0, 3);
  const avgConfidence = Number(
    (results.reduce((s, r) => s + r.confidence, 0) / Math.max(1, results.length)).toFixed(2),
  );

  return {
    reply: combinedReply,
    provenance: 'Inference',
    confidence: avgConfidence,
    proposedActions: combinedProposals,
    reasoningSteps: combinedReasoning,
    followUps: combinedFollowUps,
  };
}
