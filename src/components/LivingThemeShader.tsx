import React, {useEffect, useRef} from 'react';
import type {
  BackdropMoodId,
  ResolvedBackdropMoodId,
  ThemeMode,
  ThemePreset,
} from '../types/livoxy';

export interface BackdropMoodInfo {
  id: ResolvedBackdropMoodId;
  title: string;
  subtitle: string;
  swatch: string;
  unlockRewardId?: string;
}

export const THEME_DEFAULT_BACKDROP: Record<ThemePreset, ResolvedBackdropMoodId> = {
  balance: 'alpine_caustics',
  still: 'jade_ripples',
  ascend: 'golden_rays',
  noir: 'obsidian_contours',
};

export const BACKDROP_MOOD_CATALOG: BackdropMoodInfo[] = [
  {
    id: 'alpine_caustics',
    title: 'Alpine Light',
    subtitle: 'Soft cobalt glass caustics',
    swatch: 'linear-gradient(135deg, #2563EB, #60A5FA)',
  },
  {
    id: 'jade_ripples',
    title: 'Zen Ripples',
    subtitle: 'Concentric jade water rings',
    swatch: 'linear-gradient(135deg, #0F766E, #2DD4BF)',
  },
  {
    id: 'golden_rays',
    title: 'Golden Sunbeams',
    subtitle: 'Warm amber horizon light',
    swatch: 'linear-gradient(135deg, #B45309, #FBBF24)',
  },
  {
    id: 'obsidian_contours',
    title: 'Obsidian Contours',
    subtitle: 'Architectural amethyst lines',
    swatch: 'linear-gradient(135deg, #5B21B6, #A78BFA)',
  },
  {
    id: 'rain_glass',
    title: 'Rain on Glass',
    subtitle: 'Calm rainfall streaks & cool mist',
    swatch: 'linear-gradient(135deg, #1E3A5F, #38BDF8)',
  },
  {
    id: 'aurora_drift',
    title: 'Aurora Drift',
    subtitle: 'Slow sweeping northern ribbons',
    swatch: 'linear-gradient(135deg, #059669, #6366F1)',
  },
  {
    id: 'ember_glow',
    title: 'Hearth Embers',
    subtitle: 'Warm rising copper sparks',
    swatch: 'linear-gradient(135deg, #9A3412, #FB923C)',
  },
  {
    id: 'starfield_nebula',
    title: 'Midnight Nebula',
    subtitle: 'Reward unlock · Deep twilight stars & cosmic haze',
    swatch: 'linear-gradient(135deg, #1E1B4B, #818CF8)',
    unlockRewardId: 'rew_backdrop_nebula',
  },
];

export function resolveBackdropMood(
  mood: BackdropMoodId | undefined,
  preset: ThemePreset,
): ResolvedBackdropMoodId {
  if (!mood || mood === 'match_theme') {
    return THEME_DEFAULT_BACKDROP[preset];
  }
  return BACKDROP_INDEX[mood] !== undefined ? mood : THEME_DEFAULT_BACKDROP[preset];
}

const BACKDROP_INDEX: Record<ResolvedBackdropMoodId, number> = {
  alpine_caustics: 0,
  jade_ripples: 1,
  golden_rays: 2,
  obsidian_contours: 3,
  rain_glass: 4,
  aurora_drift: 5,
  ember_glow: 6,
  starfield_nebula: 7,
};

interface LivingThemeShaderProps {
  preset: ThemePreset;
  backdropMood?: BackdropMoodId;
  themeMode: ThemeMode;
  minimal?: boolean;
  intensity?: number;
  className?: string;
}

const VERTEX_SHADER = `#version 300 es
in vec2 a_pos;
out vec2 v_uv;
void main() {
  v_uv = a_pos * 0.5 + 0.5;
  gl_Position = vec4(a_pos, 0.0, 1.0);
}
`;

const FRAGMENT_SHADER = `#version 300 es
precision highp float;

in vec2 v_uv;
out vec4 fragColor;

uniform float u_time;
uniform vec2 u_resolution;
uniform vec2 u_pointer;
uniform float u_preset;
uniform float u_dark;
uniform float u_intensity;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}

float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
    mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 4; i++) {
    v += a * noise(p);
    p *= 2.02;
    a *= 0.5;
  }
  return v;
}

void main() {
  vec2 uv = v_uv;
  float aspect = u_resolution.x / max(1.0, u_resolution.y);
  vec2 p = (uv - 0.5) * vec2(aspect, 1.0);
  vec2 mouse = (u_pointer - 0.5) * vec2(aspect, 1.0);
  float t = u_time * 0.28;

  vec3 col = vec3(0.0);
  float alpha = 0.0;

  if (u_preset < 0.5) {
    // 0: Alpine Light (layered cobalt glass caustics + prismatic fringe + crystalline bokeh)
    float n1 = fbm(p * 2.0 + vec2(t * 0.55, -t * 0.32));
    float n2 = fbm(p * 3.3 - vec2(t * 0.38, t * 0.48) + n1 * 0.85);
    float caustic = pow(smoothstep(0.30, 0.86, n2), 2.1);
    float causticShift = pow(smoothstep(0.34, 0.88, fbm(p * 3.3 + vec2(0.08, -0.05) - vec2(t * 0.38, t * 0.48) + n1 * 0.85)), 2.4);
    float pointerGlow = exp(-length(p - mouse) * 2.3) * 0.48;
    vec2 gCell = floor((p + vec2(t * 0.06, -t * 0.04)) * 11.0);
    vec2 gLocal = fract((p + vec2(t * 0.06, -t * 0.04)) * 11.0) - 0.5;
    float gRnd = hash(gCell);
    float glint = step(0.92, gRnd) * smoothstep(0.24, 0.0, length(gLocal)) * (0.5 + 0.5 * sin(u_time * 1.8 + gRnd * 9.0));
    vec3 sapphire = vec3(0.145, 0.388, 0.945);
    vec3 arctic = vec3(0.220, 0.741, 0.973);
    vec3 prism = vec3(0.647, 0.886, 1.000);
    col = mix(sapphire, arctic, n1) * (caustic * 0.90 + pointerGlow) + prism * (causticShift * 0.38 + glint * 0.75);
    alpha = clamp((caustic * 0.25 + causticShift * 0.12 + pointerGlow * 0.30 + glint * 0.26) * u_intensity, 0.0, 0.44);
  } else if (u_preset < 1.5) {
    // 1: Zen Ripples (three harmonic concentric jade pond rings + morning mist + dew motes)
    float d1 = length(p - mouse * 0.72);
    float d2 = length(p - vec2(0.32 * sin(t * 0.42), 0.14 * cos(t * 0.36)));
    float d3 = length(p - vec2(-0.38 + 0.12 * cos(t * 0.28), -0.18));
    float r1 = sin(d1 * 20.0 - t * 4.4) * exp(-d1 * 2.0);
    float r2 = sin(d2 * 16.0 - t * 3.2) * exp(-d2 * 1.9);
    float r3 = sin(d3 * 12.0 - t * 2.4) * exp(-d3 * 2.3);
    float ripples = smoothstep(0.08, 0.80, (r1 + r2 + r3 * 0.7) * 0.42 + 0.30);
    float mist = fbm(p * 2.1 + vec2(t * 0.22, t * 0.12));
    vec2 mCell = floor((p - vec2(0.0, t * 0.05)) * 13.0);
    vec2 mLocal = fract((p - vec2(0.0, t * 0.05)) * 13.0) - 0.5;
    float mRnd = hash(mCell);
    float mote = step(0.94, mRnd) * smoothstep(0.22, 0.0, length(mLocal)) * (0.45 + 0.55 * sin(u_time * 1.2 + mRnd * 11.0));
    vec3 jade = vec3(0.045, 0.445, 0.415);
    vec3 celadon = vec3(0.220, 0.855, 0.765);
    col = mix(jade, celadon, ripples * 0.65 + mist * 0.35) + vec3(0.76, 0.99, 0.93) * mote * 0.65;
    alpha = clamp((ripples * 0.22 + mist * 0.14 + mote * 0.20) * u_intensity, 0.0, 0.42);
  } else if (u_preset < 2.5) {
    // 2: Golden Sunbeams (volumetric crepuscular rays + horizon bloom + floating gold dust)
    vec2 rayOrigin = vec2(0.72 + (mouse.x * 0.18), 0.58);
    vec2 delta = p - rayOrigin;
    float angle = atan(delta.y, delta.x);
    float rays = pow(max(0.0, sin(angle * 9.0 + t * 0.9) * 0.5 + 0.5), 3.0) * 0.68;
    rays += pow(max(0.0, sin(angle * 17.0 - t * 0.65) * 0.5 + 0.5), 4.0) * 0.38;
    float falloff = exp(-length(delta) * 1.15);
    float haze = fbm(p * 2.5 + vec2(-t * 0.42, t * 0.18));
    vec2 dCell = floor((p + vec2(-t * 0.07, -t * 0.09)) * 15.0);
    vec2 dLocal = fract((p + vec2(-t * 0.07, -t * 0.09)) * 15.0) - 0.5;
    float dRnd = hash(dCell);
    float dust = step(0.93, dRnd) * smoothstep(0.18, 0.0, length(dLocal)) * (0.4 + 0.6 * sin(u_time * 2.0 + dRnd * 8.0));
    float pointerSun = exp(-length(p - mouse) * 2.1) * 0.46;
    vec3 bronze = vec3(0.725, 0.345, 0.045);
    vec3 champagne = vec3(0.996, 0.788, 0.245);
    col = mix(bronze, champagne, clamp(rays * 0.75 + pointerSun * 0.45 + dust, 0.0, 1.0)) * (0.65 + falloff * 0.6);
    alpha = clamp((rays * falloff * 0.36 + haze * 0.10 + pointerSun * 0.26 + dust * 0.28) * u_intensity, 0.0, 0.44);
  } else if (u_preset < 3.5) {
    // 3: Obsidian Contours (subtle iridescent topographic lines + titanium horizon sheen + starlight dust)
    float f = fbm(p * 2.15 + vec2(t * 0.26, -t * 0.18));
    float contour = abs(fract(f * 6.5) - 0.5);
    float lines = smoothstep(0.042, 0.0, contour) * 0.54;
    float horizon = exp(-abs(p.y + 0.08 - (mouse.y * 0.18)) * 5.2) * 0.40;
    float pointerRim = exp(-length(p - mouse) * 2.5) * 0.38;
    vec2 sCell = floor((p + vec2(t * 0.03, 0.0)) * 22.0);
    vec2 sLocal = fract((p + vec2(t * 0.03, 0.0)) * 22.0) - 0.5;
    float sRnd = hash(sCell);
    float star = step(0.958, sRnd) * smoothstep(0.15, 0.0, length(sLocal)) * (0.5 + 0.5 * sin(u_time * 1.9 + sRnd * 14.0));
    vec3 amethyst = vec3(0.455, 0.195, 0.935);
    vec3 iris = vec3(0.705, 0.585, 0.995);
    vec3 lavender = vec3(0.905, 0.865, 1.000);
    col = mix(amethyst, iris, clamp(horizon + pointerRim, 0.0, 1.0)) * (0.58 + lines) + lavender * star * 0.8;
    alpha = clamp((lines * 0.18 + horizon * 0.24 + pointerRim * 0.22 + star * 0.26) * u_intensity, 0.0, 0.40);
  } else if (u_preset < 4.5) {
    // 4: Rain on Glass (vertical slanted rain streaks + misty blue-slate bokeh)
    vec2 rainUv = vec2(p.x * 16.0 + p.y * 1.4, p.y * 3.8 + t * 4.8);
    float colId = floor(rainUv.x);
    float colRand = hash(vec2(colId, 17.3));
    float streakY = fract(rainUv.y + colRand * 6.0 + t * (1.2 + colRand * 1.5));
    float drop = smoothstep(0.92, 0.99, streakY) * smoothstep(0.45, 0.0, abs(fract(rainUv.x) - 0.5));
    float mist = fbm(p * 2.4 + vec2(0.0, t * 0.6));
    float lampGlow = exp(-length(p - mouse) * 2.2) * 0.38;
    vec3 rainBlue = vec3(0.11, 0.29, 0.48);
    vec3 skyDrop = vec3(0.35, 0.78, 0.98);
    col = mix(rainBlue, skyDrop, clamp(drop * 1.3 + lampGlow + mist * 0.35, 0.0, 1.0));
    alpha = clamp((drop * 0.42 + mist * 0.22 + lampGlow * 0.3) * u_intensity, 0.0, 0.54);
  } else if (u_preset < 5.5) {
    // 5: Aurora Drift (sweeping northern lights curtains)
    float wave = sin(p.x * 2.8 + t * 0.9) * 0.18 + sin(p.x * 5.2 - t * 0.6) * 0.08;
    float curtain = exp(-abs(p.y - wave - 0.05) * 4.2);
    float shimmer = fbm(vec2(p.x * 4.5 + t * 0.5, p.y * 1.8 - t * 0.4));
    float ribbon = curtain * (0.55 + shimmer * 0.85);
    vec3 emerald = vec3(0.06, 0.76, 0.54);
    vec3 indigo = vec3(0.38, 0.42, 0.96);
    vec3 teal = vec3(0.14, 0.84, 0.88);
    col = mix(indigo, mix(emerald, teal, shimmer), clamp(p.y + 0.55, 0.0, 1.0)) * (0.5 + ribbon);
    alpha = clamp((ribbon * 0.44 + shimmer * 0.1) * u_intensity, 0.0, 0.56);
  } else if (u_preset < 6.5) {
    // 6: Hearth Embers (rising warm sparks & copper hearth glow)
    float hearth = exp(-length(p - vec2(0.0, -0.38)) * 2.0) * 0.68;
    vec2 sparkGrid = vec2(p.x * 11.0 + sin(p.y * 3.0 + t * 1.6) * 0.4, p.y * 9.0 - t * 2.8);
    vec2 cell = floor(sparkGrid);
    vec2 local = fract(sparkGrid) - 0.5;
    float rnd = hash(cell);
    float spark = step(0.84, rnd) * smoothstep(0.18, 0.02, length(local - (vec2(rnd, fract(rnd * 7.1)) - 0.5) * 0.5));
    float warmMist = fbm(p * 2.5 - vec2(0.0, t * 0.55));
    vec3 deepCopper = vec3(0.68, 0.22, 0.05);
    vec3 brightEmber = vec3(1.0, 0.68, 0.24);
    col = mix(deepCopper, brightEmber, clamp(spark * 1.4 + hearth * 0.65, 0.0, 1.0));
    alpha = clamp((hearth * 0.34 + spark * 0.52 + warmMist * 0.14) * u_intensity, 0.0, 0.56);
  } else {
    // 7: Midnight Nebula (star dust & deep cosmic indigo haze)
    float neb1 = fbm(p * 2.0 + vec2(t * 0.2, -t * 0.15));
    float neb2 = fbm(p * 3.8 - vec2(t * 0.15, t * 0.22) + neb1 * 0.6);
    vec2 starGrid = floor((p + vec2(t * 0.02, 0.0)) * 28.0);
    vec2 starLocal = fract((p + vec2(t * 0.02, 0.0)) * 28.0) - 0.5;
    float starRnd = hash(starGrid);
    float twinkle = 0.65 + 0.35 * sin(u_time * (1.5 + starRnd * 2.5) + starRnd * 12.0);
    float star = step(0.955, starRnd) * smoothstep(0.16, 0.0, length(starLocal)) * twinkle;
    vec3 deepIndigo = vec3(0.16, 0.14, 0.48);
    vec3 nebulaGlow = vec3(0.54, 0.46, 0.98);
    col = mix(deepIndigo, nebulaGlow, neb2) * (0.6 + neb1 * 0.6) + vec3(0.95, 0.97, 1.0) * star;
    alpha = clamp((neb2 * 0.34 + star * 0.55) * u_intensity, 0.0, 0.58);
  }

  float modeScale = mix(0.84, 1.06, u_dark);
  fragColor = vec4(col * modeScale, alpha);
}
`;

function detectSoftwareGl(): boolean {
  if (typeof document === 'undefined') return true;
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) ?? '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

let cachedSoftwareGl: boolean | null = null;
function isSoftwareWebGl(): boolean {
  if (cachedSoftwareGl === null) {
    cachedSoftwareGl = detectSoftwareGl();
  }
  return cachedSoftwareGl;
}

/**
 * Lightweight zero-dependency WebGL2 GLSL Living Mood Shader with 8 independent animated scenes.
 */
export const LivingThemeShader: React.FC<LivingThemeShaderProps> = ({
  preset,
  backdropMood = 'match_theme',
  themeMode,
  minimal = false,
  intensity = 0.85,
  className = '',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const resolvedMood = resolveBackdropMood(backdropMood, preset);
  const targetPresetRef = useRef<number>(BACKDROP_INDEX[resolvedMood]);
  const currentPresetRef = useRef<number>(BACKDROP_INDEX[resolvedMood]);
  const darkRef = useRef<number>(themeMode === 'dark' ? 1 : 0);
  const intensityRef = useRef<number>(intensity);
  const pointerTargetRef = useRef<{x: number; y: number}>({x: 0.5, y: 0.5});
  const pointerCurrentRef = useRef<{x: number; y: number}>({x: 0.5, y: 0.5});

  targetPresetRef.current = BACKDROP_INDEX[resolvedMood];
  darkRef.current = themeMode === 'dark' ? 1 : 0;
  intensityRef.current = intensity;

  useEffect(() => {
    if (minimal) return;
    if (
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas) return;
    const gl = canvas.getContext('webgl2', {
      alpha: true,
      antialias: false,
      depth: false,
      stencil: false,
      powerPreference: 'high-performance',
      premultipliedAlpha: true,
    });
    if (!gl) return;

    const compileShader = (type: number, source: string): WebGLShader | null => {
      const sh = gl.createShader(type);
      if (!sh) return null;
      gl.shaderSource(sh, source);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
        gl.deleteShader(sh);
        return null;
      }
      return sh;
    };

    const vs = compileShader(gl.VERTEX_SHADER, VERTEX_SHADER);
    const fs = compileShader(gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
    if (!vs || !fs) {
      if (vs) gl.deleteShader(vs);
      if (fs) gl.deleteShader(fs);
      return;
    }

    const program = gl.createProgram();
    if (!program) {
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      return;
    }
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      gl.deleteProgram(program);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      return;
    }

    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
      gl.STATIC_DRAW,
    );

    const posLoc = gl.getAttribLocation(program, 'a_pos');
    const uTime = gl.getUniformLocation(program, 'u_time');
    const uRes = gl.getUniformLocation(program, 'u_resolution');
    const uPtr = gl.getUniformLocation(program, 'u_pointer');
    const uPreset = gl.getUniformLocation(program, 'u_preset');
    const uDark = gl.getUniformLocation(program, 'u_dark');
    const uIntensity = gl.getUniformLocation(program, 'u_intensity');

    const softwareGl = isSoftwareWebGl();

    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      const dpr = softwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 1.5);
      const w = Math.max(1, Math.floor(parent.clientWidth * dpr));
      const h = Math.max(1, Math.floor(parent.clientHeight * dpr));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      gl.viewport(0, 0, canvas.width, canvas.height);
    };

    resize();
    const ro = new ResizeObserver(resize);
    if (canvas.parentElement) ro.observe(canvas.parentElement);

    const onPointerMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      pointerTargetRef.current.x = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
      pointerTargetRef.current.y = Math.max(
        0,
        Math.min(1, 1 - (e.clientY - rect.top) / rect.height),
      );
    };
    window.addEventListener('pointermove', onPointerMove, {passive: true});

    let alive = true;
    let rafId = 0;
    let timerId = 0;
    const startTs = performance.now();

    const afterDraw = (cb: () => void) => {
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (!alive) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const status = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
        if (status === gl.UNSIGNALED) {
          timerId = window.setTimeout(poll, 8);
        } else {
          if (sync) gl.deleteSync(sync);
          timerId = window.setTimeout(cb, 85);
        }
      };
      timerId = window.setTimeout(poll, 8);
    };

    const draw = () => {
      if (!alive) return;
      if (document.hidden) {
        timerId = window.setTimeout(draw, 350);
        return;
      }

      const elapsed = (performance.now() - startTs) / 1000;
      pointerCurrentRef.current.x +=
        (pointerTargetRef.current.x - pointerCurrentRef.current.x) * 0.08;
      pointerCurrentRef.current.y +=
        (pointerTargetRef.current.y - pointerCurrentRef.current.y) * 0.08;
      currentPresetRef.current = targetPresetRef.current;

      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.useProgram(program);
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.enableVertexAttribArray(posLoc);
      gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

      gl.uniform1f(uTime, elapsed);
      gl.uniform2f(uRes, canvas.width, canvas.height);
      gl.uniform2f(uPtr, pointerCurrentRef.current.x, pointerCurrentRef.current.y);
      gl.uniform1f(uPreset, currentPresetRef.current);
      gl.uniform1f(uDark, darkRef.current);
      gl.uniform1f(uIntensity, intensityRef.current);

      gl.drawArrays(gl.TRIANGLES, 0, 6);

      if (softwareGl) {
        afterDraw(draw);
      } else {
        rafId = window.requestAnimationFrame(draw);
      }
    };

    draw();

    return () => {
      alive = false;
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(timerId);
      ro.disconnect();
      window.removeEventListener('pointermove', onPointerMove);
      gl.deleteBuffer(buffer);
      gl.deleteProgram(program);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
    };
  }, [minimal]);

  if (minimal) return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 h-full w-full ${className}`}
    />
  );
};
