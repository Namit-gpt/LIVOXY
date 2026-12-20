import type {ThemePreset} from '../types/livoxy';

export interface ThemeAtmosphereSpec {
  id: ThemePreset;
  name: string;
  tagline: string;
  displayFontName: string;
  swatchHex: string;
  darkSwatchHex: string;
  heroImage: string;
  heroAlt: string;
  fallbackGradient: string;
  widgetName: string;
  widgetDescription: string;
  motionSignature: string;
}

export const THEME_ATMOSPHERES: Record<ThemePreset, ThemeAtmosphereSpec> = {
  balance: {
    id: 'balance',
    name: 'Balance',
    tagline: 'Glacial optical glass, sapphire caustics & effortless equilibrium',
    displayFontName: 'Plus Jakarta Sans',
    swatchHex: '#2563EB',
    darkSwatchHex: '#3B82F6',
    heroImage: '/src/assets/images/theme_balance_v2_1797746889106.jpg',
    heroAlt: 'Sculptural optical glass and brushed aluminum pavilion cantilevered over a cobalt alpine lake at blue hour',
    fallbackGradient: 'linear-gradient(135deg, #071126 0%, #173f9e 52%, #0284c7 100%)',
    widgetName: 'Day Balance Dial',
    widgetDescription: 'Dual-arc radial gauge balancing active focus against protected recovery.',
    motionSignature: 'Prismatic caustic refraction & orbital glass drift',
  },
  still: {
    id: 'still',
    name: 'Still',
    tagline: 'Hinoki cedar, misty jade reflections & quiet editorial calm',
    displayFontName: 'Fraunces',
    swatchHex: '#0F766E',
    darkSwatchHex: '#2DD4BF',
    heroImage: '/src/assets/images/theme_still_v3_1797746912281.jpg',
    heroAlt: 'Japanese hinoki cedar and dark basalt tea pavilion beside a misty jade reflection pond with soft ripples',
    fallbackGradient: 'linear-gradient(135deg, #041c1a 0%, #0d5a53 52%, #134e4a 100%)',
    widgetName: 'Guided Breathing',
    widgetDescription: 'Concentric water-ripple 4-4-4-4 cadence for calm mental reset.',
    motionSignature: 'Harmonic pond ripples & soft diffused damping',
  },
  ascend: {
    id: 'ascend',
    name: 'Ascend',
    tagline: 'Honed travertine, champagne bronze & golden-hour momentum',
    displayFontName: 'Outfit',
    swatchHex: '#B45309',
    darkSwatchHex: '#F59E0B',
    heroImage: '/src/assets/images/theme_ascend_v2_1797746890158.jpg',
    heroAlt: 'Monumental travertine stone and champagne-bronze sanctuary illuminated by golden-hour sunbeams',
    fallbackGradient: 'linear-gradient(135deg, #1f0e04 0%, #9a4708 54%, #d97706 100%)',
    widgetName: 'Momentum Sprint',
    widgetDescription: '12-segment velocity meter with streak flame and instant 25m sprint.',
    motionSignature: 'Volumetric crepuscular sunbeams & kinetic springs',
  },
  noir: {
    id: 'noir',
    name: 'Noir',
    tagline: 'Smoked obsidian, brushed titanium & iris deep-work precision',
    displayFontName: 'Bricolage Grotesque',
    swatchHex: '#6D28D9',
    darkSwatchHex: '#9061F9',
    heroImage: '/src/assets/images/theme_noir_v2_1797746889409.jpg',
    heroAlt: 'Smoked obsidian glass and titanium observatory gallery above midnight water with amethyst cove lighting',
    fallbackGradient: 'linear-gradient(135deg, #05040a 0%, #2b0f54 56%, #5b21b6 100%)',
    widgetName: 'Deep-Work Deck',
    widgetDescription: 'Studio horizon readiness, instant Zen sanctuary, and quick command.',
    motionSignature: 'Iridescent contour topography & horizon rim sheen',
  },
};

export const THEME_PRESET_LIST: ThemeAtmosphereSpec[] = [
  THEME_ATMOSPHERES.balance,
  THEME_ATMOSPHERES.still,
  THEME_ATMOSPHERES.ascend,
  THEME_ATMOSPHERES.noir,
];
