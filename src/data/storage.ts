import type {
  CareerSave,
  CarSetup,
  GraphicsPreset,
  GraphicsSettings,
  LiveryCustomization,
  UserSettings,
} from './types';
import { CIRCUITS } from './circuits';
import { DRIVERS, TEAMS } from './teams';

const STORAGE_KEYS = {
  settings: 'apex_formula_settings_v1',
  setup: 'apex_formula_setup_v1',
  livery: 'apex_formula_livery_v1',
  career: 'apex_formula_career_v1',
  records: 'apex_formula_records_v1',
  profile: 'apex_formula_profile_v1',
} as const;

export function getGraphicsForPreset(preset: Exclude<GraphicsPreset, 'custom'>): GraphicsSettings {
  switch (preset) {
    case 'ultra':
      return {
        preset: 'ultra',
        renderScale: 1.25,
        fpsLimit: 120,
        antialiasing: true,
        shadows: 'high',
        reflections: 'high',
        ambientOcclusion: true,
        textureQuality: 'high',
        anisotropicFiltering: 16,
        motionBlur: true,
        bloom: true,
        depthOfField: true,
        particleQuality: 'high',
        crowdDensity: 'high',
        mirrorQuality: 'high',
        weatherEffects: true,
        rayTracedReflections: true,
      };
    case 'high':
      return {
        preset: 'high',
        renderScale: 1.0,
        fpsLimit: 60,
        antialiasing: true,
        shadows: 'medium',
        reflections: 'high',
        ambientOcclusion: true,
        textureQuality: 'high',
        anisotropicFiltering: 8,
        motionBlur: true,
        bloom: true,
        depthOfField: false,
        particleQuality: 'high',
        crowdDensity: 'medium',
        mirrorQuality: 'low',
        weatherEffects: true,
        rayTracedReflections: false,
      };
    case 'medium':
      return {
        preset: 'medium',
        renderScale: 0.9,
        fpsLimit: 60,
        antialiasing: true,
        shadows: 'low',
        reflections: 'medium',
        ambientOcclusion: false,
        textureQuality: 'medium',
        anisotropicFiltering: 4,
        motionBlur: false,
        bloom: false,
        depthOfField: false,
        particleQuality: 'medium',
        crowdDensity: 'low',
        mirrorQuality: 'off',
        weatherEffects: true,
        rayTracedReflections: false,
      };
    case 'low':
      return {
        preset: 'low',
        renderScale: 0.75,
        fpsLimit: 60,
        antialiasing: false,
        shadows: 'off',
        reflections: 'low',
        ambientOcclusion: false,
        textureQuality: 'low',
        anisotropicFiltering: 1,
        motionBlur: false,
        bloom: false,
        depthOfField: false,
        particleQuality: 'low',
        crowdDensity: 'off',
        mirrorQuality: 'off',
        weatherEffects: false,
        rayTracedReflections: false,
      };
  }
}

export const DEFAULT_SETTINGS: UserSettings = {
  graphics: getGraphicsForPreset('high'),
  controls: {
    transmission: 'auto',
    steeringDeadzone: 0.05,
    steeringSaturation: 1.0,
    steeringSensitivity: 1.0,
    throttleSensitivity: 1.0,
    brakeSensitivity: 1.0,
    vibrationStrength: 0.8,
    ffbGain: 0.75,
    tractionControl: 'medium',
    abs: true,
    steeringAssist: false,
    racingLine: true,
    bindings: {
      throttle: 'KeyW',
      brake: 'KeyS',
      steerLeft: 'KeyA',
      steerRight: 'KeyD',
      shiftUp: 'KeyX',
      shiftDown: 'KeyZ',
      drs: 'KeyE',
      ers: 'KeyQ',
      camera: 'KeyC',
      pitRequest: 'KeyB',
      pitLimiter: 'KeyL',
      lookBack: 'KeyV',
      pause: 'Escape',
    },
  },
  audio: {
    master: 0.7,
    engine: 0.85,
    tires: 0.65,
    ambience: 0.55,
    radio: 0.8,
    muted: false,
  },
  hud: {
    visible: true,
    showTower: true,
    showMinimap: true,
    showTelemetry: true,
    showTires: true,
    showDamage: true,
    showRadio: true,
    showInputs: true,
    cameraFov: 68,
    cameraShake: 0.65,
    headMovement: 0.6,
    defaultCamera: 'chase',
    compactMode: false,
  },
  aiDifficulty: 85,
  damageModel: 'simulation',
  rulesStrictness: 'standard',
};

export const DEFAULT_SETUP: CarSetup = {
  frontWing: 28,
  rearWing: 26,
  onThrottleDiff: 65,
  offThrottleDiff: 58,
  frontSuspension: 6,
  rearSuspension: 6,
  rideHeight: 30,
  brakePressure: 95,
  brakeBias: 56,
  tireCompound: 'soft',
  fuelLoadKg: 35,
};

export const DEFAULT_LIVERY: LiveryCustomization = {
  useCustomLivery: false,
  primaryColor: '#DC1E28',
  secondaryColor: '#14171F',
  accentColor: '#FACC15',
  finish: 'gloss',
  helmetColor: '#EF4444',
  driverNumber: 16,
  customSponsor: 'APEX',
};

export function createNewCareer(
  driverName = 'Alex Mercer',
  driverCode = 'MER',
  driverNumber = 24,
  teamId = TEAMS[0].id
): CareerSave {
  const driverStandings: Record<string, number> = {};
  DRIVERS.forEach((d) => {
    driverStandings[d.id] = 0;
  });
  driverStandings['player'] = 0;

  const constructorStandings: Record<string, number> = {};
  TEAMS.forEach((t) => {
    constructorStandings[t.id] = 0;
  });

  return {
    active: true,
    driverName,
    driverCode: driverCode.toUpperCase().slice(0, 3),
    driverNumber,
    teamId,
    season: 1,
    currentRound: 0,
    reputation: 15,
    driverStandings,
    constructorStandings,
    roundResults: CIRCUITS.map((c, idx) => ({
      roundIndex: idx,
      circuitId: c.id,
      completed: false,
      qualifyingPos: 0,
      racePos: 0,
      pointsScored: 0,
      fastestLapMs: 0,
    })),
    stats: {
      racesCompleted: 0,
      wins: 0,
      podiums: 0,
      poles: 0,
      fastestLaps: 0,
      careerPoints: 0,
      totalDistanceKm: 0,
    },
  };
}

function safeRead<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return { ...fallback, ...parsed };
  } catch {
    return fallback;
  }
}

function safeWrite<T>(key: string, data: T): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(data));
  } catch {
    // Storage quota exceeded or unavailable
  }
}

export function loadSettings(): UserSettings {
  const raw = safeRead<Partial<UserSettings>>(STORAGE_KEYS.settings, {});
  return {
    ...DEFAULT_SETTINGS,
    ...raw,
    graphics: { ...DEFAULT_SETTINGS.graphics, ...(raw.graphics ?? {}) },
    controls: {
      ...DEFAULT_SETTINGS.controls,
      ...(raw.controls ?? {}),
      bindings: { ...DEFAULT_SETTINGS.controls.bindings, ...(raw.controls?.bindings ?? {}) },
    },
    audio: { ...DEFAULT_SETTINGS.audio, ...(raw.audio ?? {}) },
    hud: { ...DEFAULT_SETTINGS.hud, ...(raw.hud ?? {}) },
  };
}

export function saveSettings(s: UserSettings): void {
  safeWrite(STORAGE_KEYS.settings, s);
}

export function loadSetup(): CarSetup {
  return safeRead(STORAGE_KEYS.setup, DEFAULT_SETUP);
}

export function saveSetup(s: CarSetup): void {
  safeWrite(STORAGE_KEYS.setup, s);
}

export function loadLivery(): LiveryCustomization {
  return safeRead(STORAGE_KEYS.livery, DEFAULT_LIVERY);
}

export function saveLivery(l: LiveryCustomization): void {
  safeWrite(STORAGE_KEYS.livery, l);
}

export function loadCareer(): CareerSave {
  const fallback = createNewCareer();
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.career);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as CareerSave;
    if (!parsed || !Array.isArray(parsed.roundResults)) return fallback;
    return parsed;
  } catch {
    return fallback;
  }
}

export function saveCareer(c: CareerSave): void {
  safeWrite(STORAGE_KEYS.career, c);
}

export function loadLapRecords(): Record<string, number> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.records);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export function saveLapRecord(circuitId: string, lapMs: number): Record<string, number> {
  const records = loadLapRecords();
  if (!records[circuitId] || lapMs < records[circuitId]) {
    records[circuitId] = lapMs;
    safeWrite(STORAGE_KEYS.records, records);
  }
  return records;
}
