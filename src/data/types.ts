export type GameScreen =
  | 'title'
  | 'playing'
  | 'paused'
  | 'results'
  | 'replay';

export type ActiveMenuModal =
  | null
  | 'race-config'
  | 'career'
  | 'garage'
  | 'setup'
  | 'profile'
  | 'settings'
  | 'multiplayer';

export type GameMode =
  | 'grand-prix'
  | 'championship'
  | 'career'
  | 'time-trial'
  | 'practice'
  | 'qualifying'
  | 'sprint'
  | 'custom'
  | 'free-practice'
  | 'multiplayer';

export type WeatherCondition = 'sunny' | 'cloudy' | 'rain' | 'heavy-rain' | 'drying';
export type TimeOfDay = 'day' | 'sunset' | 'night';

export type TireCompound = 'soft' | 'medium' | 'hard' | 'inter' | 'wet';
export type ErsMode = 'off' | 'medium' | 'hotlap' | 'overtake';
export type RaceFlag = 'green' | 'yellow' | 'vsc' | 'sc' | 'red' | 'checkered';

export type CameraMode =
  | 'chase'
  | 'cockpit'
  | 'halo'
  | 'tv-pod'
  | 'front-wing'
  | 'rear'
  | 'side'
  | 'broadcast';

export type GraphicsPreset = 'ultra' | 'high' | 'medium' | 'low' | 'custom';

export interface GraphicsSettings {
  preset: GraphicsPreset;
  renderScale: number; // 0.5 to 1.5
  fpsLimit: 30 | 60 | 120 | 0; // 0 = unlimited
  antialiasing: boolean;
  shadows: 'off' | 'low' | 'medium' | 'high';
  reflections: 'low' | 'medium' | 'high';
  ambientOcclusion: boolean;
  textureQuality: 'low' | 'medium' | 'high';
  anisotropicFiltering: 1 | 4 | 8 | 16;
  motionBlur: boolean;
  bloom: boolean;
  depthOfField: boolean;
  particleQuality: 'low' | 'medium' | 'high';
  crowdDensity: 'off' | 'low' | 'medium' | 'high';
  mirrorQuality: 'off' | 'low' | 'high';
  weatherEffects: boolean;
  rayTracedReflections: boolean;
}

export interface KeyBindings {
  throttle: string;
  brake: string;
  steerLeft: string;
  steerRight: string;
  shiftUp: string;
  shiftDown: string;
  drs: string;
  ers: string;
  camera: string;
  pitRequest: string;
  pitLimiter: string;
  lookBack: string;
  pause: string;
}

export interface ControlSettings {
  transmission: 'auto' | 'manual';
  steeringDeadzone: number; // 0 - 0.25
  steeringSaturation: number; // 0.5 - 1.0
  steeringSensitivity: number; // 0.5 - 2.0
  throttleSensitivity: number; // 0.5 - 2.0
  brakeSensitivity: number; // 0.5 - 2.0
  vibrationStrength: number; // 0 - 1
  ffbGain: number; // 0 - 1
  tractionControl: 'off' | 'medium' | 'full';
  abs: boolean;
  steeringAssist: boolean;
  racingLine: boolean;
  bindings: KeyBindings;
}

export interface AudioSettings {
  master: number;
  engine: number;
  tires: number;
  ambience: number;
  radio: number;
  muted: boolean;
}

export interface HudSettings {
  visible: boolean;
  showTower: boolean;
  showMinimap: boolean;
  showTelemetry: boolean;
  showTires: boolean;
  showDamage: boolean;
  showRadio: boolean;
  showInputs: boolean;
  cameraFov: number; // 50 - 90
  cameraShake: number; // 0 - 1
  headMovement: number; // 0 - 1
  defaultCamera: CameraMode;
  compactMode: boolean;
}

export interface UserSettings {
  graphics: GraphicsSettings;
  controls: ControlSettings;
  audio: AudioSettings;
  hud: HudSettings;
  aiDifficulty: number; // 60 - 110
  damageModel: 'off' | 'reduced' | 'simulation';
  rulesStrictness: 'relaxed' | 'standard' | 'strict';
}

export interface TeamSpecs {
  power: number; // 75 - 100
  aero: number; // 75 - 100
  chassis: number; // 75 - 100
  reliability: number; // 75 - 100
}

export interface TeamInfo {
  id: string;
  name: string;
  shortName: string;
  country: string;
  base: string;
  powerUnit: string;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  finish: 'gloss' | 'matte' | 'metallic';
  sponsorText: string;
  description: string;
  specs: TeamSpecs;
}

export interface DriverInfo {
  id: string;
  name: string;
  shortCode: string; // 3-letter broadcast code e.g. VER, HAM
  number: number;
  teamId: string;
  country: string;
  helmetPrimary: string;
  helmetAccent: string;
  skill: number; // 78 - 99
  aggression: number; // 0.3 - 0.95
  wetSkill: number; // 75 - 99
  consistency: number; // 0.75 - 0.98
}

export interface LiveryCustomization {
  useCustomLivery: boolean;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  finish: 'gloss' | 'matte' | 'metallic';
  helmetColor: string;
  driverNumber: number;
  customSponsor: string;
}

export interface CarSetup {
  frontWing: number; // 1 - 50
  rearWing: number; // 1 - 50
  onThrottleDiff: number; // 50 - 100%
  offThrottleDiff: number; // 50 - 100%
  frontSuspension: number; // 1 - 11
  rearSuspension: number; // 1 - 11
  rideHeight: number; // 20 - 45 mm
  brakePressure: number; // 70 - 100%
  brakeBias: number; // 50 - 70% front
  tireCompound: TireCompound;
  fuelLoadKg: number; // 10 - 110 kg
}

export interface TrackWaypoint {
  x: number;
  y: number;
  z: number;
  width?: number;
  banking?: number;
}

export interface DrsZoneDef {
  detectionT: number; // 0..1 normalized lap distance
  startT: number;
  endT: number;
}

export interface CircuitInfo {
  id: string;
  name: string;
  grandPrixName: string;
  country: string;
  city: string;
  lengthKm: number;
  corners: number;
  defaultLaps: number;
  pitLaneLossSec: number;
  pitSpeedLimitKmh: number;
  pitEntryT: number;
  pitExitT: number;
  pitSide: 1 | -1;
  drsZones: DrsZoneDef[];
  characteristics: {
    downforce: 'Low' | 'Medium' | 'High';
    tireWear: 'Low' | 'Medium' | 'High';
    braking: 'Low' | 'Medium' | 'High';
    topSpeedKmh: number;
  };
  environmentTheme: 'parkland' | 'harbor' | 'desert' | 'forest' | 'city' | 'alpine';
  defaultWeather: WeatherCondition;
  defaultTimeOfDay: TimeOfDay;
  trackWidth: number;
  waypoints: TrackWaypoint[];
}

export interface RaceConfig {
  mode: GameMode;
  circuitId: string;
  laps: number;
  weather: WeatherCondition;
  timeOfDay: TimeOfDay;
  aiCount: number; // 0 for Time Trial, up to 19
  aiDifficulty: number;
  playerDriverId: string;
  playerTeamId: string;
  startingGridPos: number; // 1 - 20
  rulesEnabled: boolean;
}

export interface CarDamage {
  frontWing: number; // 0 = intact, 1 = broken
  rearWing: number;
  suspensionFL: number;
  suspensionFR: number;
  suspensionRL: number;
  suspensionRR: number;
  engineTemp: number; // 85 - 140 C
  engineHealth: number; // 1 = healthy, 0 = failed
  punctureWheel: number; // -1 none, 0..3 wheel index
}

export interface TireState {
  compound: TireCompound;
  wear: [number, number, number, number]; // FL, FR, RL, RR (0..1)
  temp: [number, number, number, number]; // Celsius
  lockup: [number, number, number, number]; // 0..1 intensity
}

export interface CarTelemetry {
  driverId: string;
  shortCode: string;
  driverName: string;
  teamId: string;
  teamColor: string;
  isPlayer: boolean;
  position: number;
  lap: number;
  totalLaps: number;
  trackT: number; // 0..1
  worldX: number;
  worldZ: number;
  speedKmh: number;
  rpm: number;
  maxRpm: number;
  gear: number; // -1 R, 0 N, 1..8
  throttle: number;
  brake: number;
  steering: number;
  drsAvailable: boolean;
  drsActive: boolean;
  ersBattery: number; // 0..100%
  ersMode: ErsMode;
  fuelKg: number;
  fuelLapsRemaining: number;
  tire: TireState;
  damage: CarDamage;
  currentLapTimeMs: number;
  lastLapTimeMs: number;
  bestLapTimeMs: number;
  sectorTimesMs: [number, number, number];
  currentSector: 1 | 2 | 3;
  deltaMs: number;
  gapToLeaderSec: number;
  gapAheadSec: number;
  inPitLane: boolean;
  pitStopRemainingSec: number;
  pitRequested: boolean;
  pitTargetCompound: TireCompound;
  pitLimiterActive: boolean;
  trackLimitWarnings: number;
  penaltySec: number;
  finished: boolean;
  finishTimeMs: number;
  dnf: boolean;
  pitStopsDone: number;
  slipstreamActive: boolean;
}

export interface RaceHudSnapshot {
  phase: 'countdown' | 'racing' | 'finished';
  countdownLights: number; // 0..5
  raceTimeMs: number;
  flag: RaceFlag;
  weather: WeatherCondition;
  trackWetness: number; // 0..1
  airTempC: number;
  trackTempC: number;
  cameraMode: CameraMode;
  player: CarTelemetry;
  standings: CarTelemetry[];
  radioMessage: { sender: string; text: string; timestamp: number } | null;
  fps: number;
  replayLengthSec: number;
}

export interface RaceResultEntry {
  position: number;
  driverId: string;
  driverName: string;
  shortCode: string;
  teamId: string;
  teamName: string;
  teamColor: string;
  isPlayer: boolean;
  lapsCompleted: number;
  totalTimeMs: number;
  bestLapMs: number;
  gapSec: number;
  points: number;
  pitStops: number;
  tireCompound: TireCompound;
  penaltySec: number;
  dnf: boolean;
  fastestLap: boolean;
}

export interface CareerRoundResult {
  roundIndex: number;
  circuitId: string;
  completed: boolean;
  qualifyingPos: number;
  racePos: number;
  pointsScored: number;
  fastestLapMs: number;
}

export interface CareerSave {
  active: boolean;
  driverName: string;
  driverCode: string;
  driverNumber: number;
  teamId: string;
  season: number;
  currentRound: number;
  reputation: number;
  driverStandings: Record<string, number>;
  constructorStandings: Record<string, number>;
  roundResults: CareerRoundResult[];
  stats: {
    racesCompleted: number;
    wins: number;
    podiums: number;
    poles: number;
    fastestLaps: number;
    careerPoints: number;
    totalDistanceKm: number;
  };
}

export interface LiveInputState {
  steering: number; // -1..1
  throttle: number; // 0..1
  brake: number; // 0..1
  clutch: number; // 0..1
  gearUpPressed: boolean;
  gearDownPressed: boolean;
  drsPressed: boolean;
  ersPressed: boolean;
  cameraPressed: boolean;
  pitRequestPressed: boolean;
  pitLimiterPressed: boolean;
  lookBackHeld: boolean;
  pausePressed: boolean;
  activeDeviceName: string;
  gamepadConnected: boolean;
  hidConnected: boolean;
}
