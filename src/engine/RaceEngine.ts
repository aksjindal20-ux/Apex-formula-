import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type {
  CameraMode,
  CarSetup,
  CarTelemetry,
  GameScreen,
  LiveInputState,
  LiveryCustomization,
  RaceConfig,
  RaceFlag,
  RaceHudSnapshot,
  RaceResultEntry,
  TimeOfDay,
  TireCompound,
  UserSettings,
  WeatherCondition,
} from '../data/types';
import { getCircuitById } from '../data/circuits';
import { DRIVERS, getDriverById, getTeamById } from '../data/teams';
import { TrackSpline } from '../sim/track';
import {
  createInitialVehicleState,
  resolveCarToCarCollision,
  stepVehiclePhysics,
  type VehicleInput,
  type VehicleState,
} from '../sim/physics';
import { computeAiInput, createAiBrain, type AiDriverBrain, type NearbyCarInfo } from '../sim/ai';
import { awardRacePoints, evaluateRaceFlagForIncident, evaluateTrackLimitsPenalty } from '../sim/championship';
import { createProceduralTextures, type ProceduralTextureSet } from './textures';
import { buildFormulaCar, type CarAppearance, type FormulaCarRig } from './carBuilder';
import { buildTrackEnvironment, type TrackSceneRig } from './trackBuilder';
import { InputManager } from './input';
import { MotorsportAudioEngine } from './audio';

export const CAMERA_MODES: CameraMode[] = [
  'chase',
  'cockpit',
  'halo',
  'tv-pod',
  'front-wing',
  'rear',
  'side',
  'broadcast',
];

interface CarActor {
  driverId: string;
  driverName: string;
  shortCode: string;
  teamId: string;
  teamName: string;
  teamColor: string;
  isPlayer: boolean;
  setup: CarSetup;
  specs: { power: number; aero: number; chassis: number; reliability: number };
  state: VehicleState;
  rig: FormulaCarRig;
  ai: AiDriverBrain | null;

  // Lap & race progression
  lap: number;
  lastTrackT: number;
  totalProgress: number; // lap + trackT
  lapStartMs: number;
  currentLapMs: number;
  lastLapMs: number;
  bestLapMs: number;
  sectorTimesMs: [number, number, number];
  sectorStartMs: number;
  lastSector: 1 | 2 | 3;
  drsZoneEligible: boolean;

  // Pit & penalties
  pitRequested: boolean;
  pitTargetCompound: TireCompound;
  pitStopRemainingSec: number;
  pitStopsDone: number;
  wasInPitBox: boolean;
  trackLimitWarnings: number;
  offtrackCooldown: number;
  penaltySec: number;
  finished: boolean;
  finishTimeMs: number;
  dnf: boolean;
}

interface ReplayFrame {
  timeMs: number;
  cars: Array<{
    x: number;
    y: number;
    z: number;
    heading: number;
    steerAngle: number;
    wheelRotation: number;
    drsActive: boolean;
    brakeGlow: number;
  }>;
}

export interface RaceEngineCallbacks {
  onHudUpdate: (snapshot: RaceHudSnapshot) => void;
  onRaceFinished: (results: RaceResultEntry[], bestLapMs: number) => void;
  onPauseRequested: () => void;
  onLiveInput?: (input: LiveInputState) => void;
}

// Pre-allocated scratch math helpers (zero GC inside animation loop)
const _vecA = new THREE.Vector3();
const _vecB = new THREE.Vector3();
const _vecC = new THREE.Vector3();
const _dummy = new THREE.Object3D();

export class RaceEngine {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private keyLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private rimLight: THREE.DirectionalLight;
  private textures: ProceduralTextureSet;
  private trackRig: TrackSceneRig | null = null;
  private spline!: TrackSpline;

  public readonly input: InputManager;
  public readonly audio: MotorsportAudioEngine;
  public readonly isSoftwareGl: boolean;

  private callbacks: RaceEngineCallbacks;
  private settings: UserSettings;
  private setup: CarSetup;
  private livery: LiveryCustomization;
  private config: RaceConfig;

  private screenMode: GameScreen = 'title';
  private showcaseMode: 'title' | 'garage' = 'title';
  private garageOrbitAngle = 0.65;
  private garageOrbitDragging = false;
  private lastPointerX = 0;

  private cars: CarActor[] = [];
  private cameraMode: CameraMode = 'chase';
  private cameraPos = new THREE.Vector3();
  private cameraLook = new THREE.Vector3();
  private cameraTrauma = 0;
  private cameraResetPending = true;

  // Race timing & rules
  private racePhase: 'countdown' | 'racing' | 'finished' = 'countdown';
  private countdownTimer = 0;
  private countdownLights = 0;
  private raceTimeMs = 0;
  private activeFlag: RaceFlag = 'green';
  private flagTimer = 0;
  private trackWetness = 0;
  private airTempC = 24;
  private radioMessage: { sender: string; text: string; timestamp: number } | null = null;
  private hitstopTimer = 0;

  // Pooled particles (rain + water spray + sparks)
  private rainParticles: THREE.InstancedMesh | null = null;
  private sparkParticles: THREE.InstancedMesh | null = null;
  private sparkPool: Array<{ x: number; y: number; z: number; vx: number; vy: number; vz: number; life: number }> = [];
  private sparkCursor = 0;

  // Replay buffer (up to 60s @ 15Hz = 900 frames)
  private replayFrames: ReplayFrame[] = [];
  private replayRecordAccum = 0;
  private replayIndex = 0;
  private replayPlaying = true;
  private replaySpeed = 1.0;

  // Loop & performance tracking
  private frameId = 0;
  private lastFrameTs = 0;
  private hudAccum = 0;
  private fpsSamples = 60;
  private elapsedSec = 0;
  private lastPlayerThrottle = 0;
  private lastPlayerBrake = 0;
  private disposed = false;

  private resizeObserver: ResizeObserver;
  private boundPointerDown: (e: PointerEvent) => void;
  private boundPointerMove: (e: PointerEvent) => void;
  private boundPointerUp: () => void;

  constructor(
    container: HTMLElement,
    initialConfig: RaceConfig,
    initialSettings: UserSettings,
    initialSetup: CarSetup,
    initialLivery: LiveryCustomization,
    callbacks: RaceEngineCallbacks
  ) {
    this.container = container;
    this.config = initialConfig;
    this.settings = initialSettings;
    this.setup = initialSetup;
    this.livery = initialLivery;
    this.callbacks = callbacks;
    this.cameraMode = initialSettings.hud.defaultCamera;

    this.isSoftwareGl = detectSoftwareWebGL();
    this.input = new InputManager();
    this.audio = new MotorsportAudioEngine();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl && initialSettings.graphics.antialiasing,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2) * initialSettings.graphics.renderScale
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl && initialSettings.graphics.shadows !== 'off';
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(container.clientWidth || window.innerWidth, container.clientHeight || window.innerHeight);

    const canvas = this.renderer.domElement;
    canvas.style.display = 'block';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    container.innerHTML = '';
    container.appendChild(canvas);

    // WebGL context loss fallback handler
    canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      this.stopLoop();
    });
    canvas.addEventListener('webglcontextrestored', () => {
      this.startLoop();
    });

    this.scene = new THREE.Scene();

    // Mandatory studio environment map for PBR clearcoat & metallic reflections
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const aspect = (container.clientWidth || window.innerWidth) / Math.max(1, container.clientHeight || window.innerHeight);
    this.camera = new THREE.PerspectiveCamera(initialSettings.hud.cameraFov, aspect, 0.2, 1600);

    // 3-point warm/cool outdoor daylight & night-capable lighting rig
    this.hemiLight = new THREE.HemisphereLight(0xaad6ff, 0x3b4436, 0.85);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(0xfff1dc, 2.2);
    this.keyLight.position.set(120, 180, 90);
    this.keyLight.castShadow = !this.isSoftwareGl && initialSettings.graphics.shadows !== 'off';
    this.keyLight.shadow.mapSize.set(1024, 1024);
    const d = 85;
    this.keyLight.shadow.camera.left = -d;
    this.keyLight.shadow.camera.right = d;
    this.keyLight.shadow.camera.top = d;
    this.keyLight.shadow.camera.bottom = -d;
    this.keyLight.shadow.camera.near = 10;
    this.keyLight.shadow.camera.far = 420;
    this.keyLight.shadow.bias = -0.0005;
    this.keyLight.shadow.normalBias = 0.02;
    this.scene.add(this.keyLight);
    this.scene.add(this.keyLight.target);

    this.rimLight = new THREE.DirectionalLight(0x93c5fd, 0.65);
    this.rimLight.position.set(-100, 75, -110);
    this.scene.add(this.rimLight);

    this.textures = createProceduralTextures(
      Math.min(initialSettings.graphics.anisotropicFiltering, this.renderer.capabilities.getMaxAnisotropy())
    );

    this.initParticlePools();
    this.loadRaceSession(initialConfig, false);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    // Garage orbit drag handling directly on canvas
    this.boundPointerDown = (e: PointerEvent) => {
      this.audio.unlock();
      if (this.screenMode === 'title' && this.showcaseMode === 'garage') {
        this.garageOrbitDragging = true;
        this.lastPointerX = e.clientX;
      }
    };
    this.boundPointerMove = (e: PointerEvent) => {
      if (this.garageOrbitDragging) {
        const dx = e.clientX - this.lastPointerX;
        this.lastPointerX = e.clientX;
        this.garageOrbitAngle += dx * 0.009;
      }
    };
    this.boundPointerUp = () => {
      this.garageOrbitDragging = false;
    };
    canvas.addEventListener('pointerdown', this.boundPointerDown);
    window.addEventListener('pointermove', this.boundPointerMove);
    window.addEventListener('pointerup', this.boundPointerUp);

    this.resizeObserver = new ResizeObserver(() => {
      const w = container.clientWidth || window.innerWidth;
      const h = Math.max(1, container.clientHeight || window.innerHeight);
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h);
    });
    this.resizeObserver.observe(container);

    this.startLoop();
  }

  private initParticlePools(): void {
    // Raindrop streaks pool (160 instanced drops around camera)
    const rainGeo = new THREE.BoxGeometry(0.025, 0.95, 0.025);
    const rainMat = new THREE.MeshBasicMaterial({ color: 0xcbd5e1, transparent: true, opacity: 0.42 });
    this.rainParticles = new THREE.InstancedMesh(rainGeo, rainMat, 160);
    this.rainParticles.frustumCulled = false;
    this.rainParticles.visible = false;
    this.scene.add(this.rainParticles);

    // Titanium skid-block / collision sparks pool (48 instances)
    const sparkGeo = new THREE.BoxGeometry(0.07, 0.07, 0.35);
    const sparkMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24 });
    this.sparkParticles = new THREE.InstancedMesh(sparkGeo, sparkMat, 48);
    this.sparkParticles.frustumCulled = false;
    for (let i = 0; i < 48; i++) {
      this.sparkPool.push({ x: 0, y: -100, z: 0, vx: 0, vy: 0, vz: 0, life: 0 });
      _dummy.position.set(0, -100, 0);
      _dummy.updateMatrix();
      this.sparkParticles.setMatrixAt(i, _dummy.matrix);
    }
    this.sparkParticles.instanceMatrix.needsUpdate = true;
    this.scene.add(this.sparkParticles);
  }

  public loadRaceSession(config: RaceConfig, startImmediately: boolean): void {
    this.config = config;
    const circuit = getCircuitById(config.circuitId);

    // Rebuild track geometry only when circuit changes or not yet created
    if (this.trackRig) {
      this.scene.remove(this.trackRig.group);
      this.trackRig.dispose();
    }
    this.spline = new TrackSpline(circuit, 360);
    this.trackRig = buildTrackEnvironment(
      this.spline,
      this.textures,
      this.settings.graphics,
      config.timeOfDay,
      this.isSoftwareGl
    );
    this.trackRig.racingLineMesh.visible = this.settings.controls.racingLine;
    this.scene.add(this.trackRig.group);

    this.applyWeatherAndLighting(config.weather, config.timeOfDay);

    // Clear previous cars
    for (const c of this.cars) {
      this.scene.remove(c.rig.root);
    }
    this.cars = [];

    // Build grid (player + up to 19 AI drivers)
    const playerTeam = getTeamById(config.playerTeamId);
    const playerDriver = getDriverById(config.playerDriverId);
    const totalCars = config.mode === 'time-trial' || config.mode === 'free-practice' ? 1 : Math.min(20, config.aiCount + 1);

    // Pick AI drivers excluding the player's chosen driver
    const aiDrivers = DRIVERS.filter((d) => d.id !== playerDriver.id).slice(0, Math.max(0, totalCars - 1));
    const gridPos = Math.max(1, Math.min(totalCars, config.startingGridPos));

    let aiIdx = 0;
    for (let slotNum = 1; slotNum <= totalCars; slotNum++) {
      const isPlayer = slotNum === gridPos;
      const slot = this.spline.getGridSlot(slotNum);

      if (isPlayer) {
        const app = this.getPlayerCarAppearance();
        const rig = buildFormulaCar(
          app,
          this.textures.carbonMap,
          this.textures.contactShadow,
          !this.isSoftwareGl && this.settings.graphics.shadows !== 'off'
        );
        rig.root.position.set(slot.x, slot.y, slot.z);
        rig.root.rotation.y = slot.heading;
        this.scene.add(rig.root);

        const state = createInitialVehicleState(slot.x, slot.y, slot.z, slot.heading, this.setup);
        this.cars.push({
          driverId: playerDriver.id,
          driverName: playerDriver.name,
          shortCode: playerDriver.shortCode,
          teamId: playerTeam.id,
          teamName: playerTeam.shortName,
          teamColor: this.livery.useCustomLivery ? this.livery.primaryColor : playerTeam.primaryColor,
          isPlayer: true,
          setup: { ...this.setup },
          specs: playerTeam.specs,
          state,
          rig,
          ai: null,
          lap: 1,
          lastTrackT: slot.t,
          totalProgress: slot.t - 1, // behind start/finish line on formation
          lapStartMs: 0,
          currentLapMs: 0,
          lastLapMs: 0,
          bestLapMs: 0,
          sectorTimesMs: [0, 0, 0],
          sectorStartMs: 0,
          lastSector: 3,
          drsZoneEligible: false,
          pitRequested: false,
          pitTargetCompound: this.setup.tireCompound === 'soft' ? 'medium' : 'soft',
          pitStopRemainingSec: 0,
          pitStopsDone: 0,
          wasInPitBox: false,
          trackLimitWarnings: 0,
          offtrackCooldown: 0,
          penaltySec: 0,
          finished: false,
          finishTimeMs: 0,
          dnf: false,
        });
      } else {
        const drv = aiDrivers[aiIdx++];
        if (!drv) continue;
        const team = getTeamById(drv.teamId);
        const aiCompound: TireCompound =
          config.weather === 'heavy-rain'
            ? 'wet'
            : config.weather === 'rain'
              ? 'inter'
              : slotNum % 3 === 0
                ? 'hard'
                : slotNum % 2 === 0
                  ? 'medium'
                  : 'soft';
        const aiSetup: CarSetup = { ...this.setup, tireCompound: aiCompound };
        const app: CarAppearance = {
          primaryColor: team.primaryColor,
          secondaryColor: team.secondaryColor,
          accentColor: team.accentColor,
          finish: team.finish,
          helmetPrimary: drv.helmetPrimary,
          helmetAccent: drv.helmetAccent,
          compound: aiCompound,
        };
        const rig = buildFormulaCar(
          app,
          this.textures.carbonMap,
          this.textures.contactShadow,
          !this.isSoftwareGl && this.settings.graphics.shadows === 'high'
        );
        rig.root.position.set(slot.x, slot.y, slot.z);
        rig.root.rotation.y = slot.heading;
        this.scene.add(rig.root);

        const state = createInitialVehicleState(slot.x, slot.y, slot.z, slot.heading, aiSetup);
        this.cars.push({
          driverId: drv.id,
          driverName: drv.name,
          shortCode: drv.shortCode,
          teamId: team.id,
          teamName: team.shortName,
          teamColor: team.primaryColor,
          isPlayer: false,
          setup: aiSetup,
          specs: team.specs,
          state,
          rig,
          ai: createAiBrain(drv, team.specs, config.aiDifficulty),
          lap: 1,
          lastTrackT: slot.t,
          totalProgress: slot.t - 1,
          lapStartMs: 0,
          currentLapMs: 0,
          lastLapMs: 0,
          bestLapMs: 0,
          sectorTimesMs: [0, 0, 0],
          sectorStartMs: 0,
          lastSector: 3,
          drsZoneEligible: false,
          pitRequested: false,
          pitTargetCompound: 'medium',
          pitStopRemainingSec: 0,
          pitStopsDone: 0,
          wasInPitBox: false,
          trackLimitWarnings: 0,
          offtrackCooldown: 0,
          penaltySec: 0,
          finished: false,
          finishTimeMs: 0,
          dnf: false,
        });
      }
    }

    this.replayFrames = [];
    this.replayIndex = 0;
    this.raceTimeMs = 0;
    this.activeFlag = 'green';
    this.flagTimer = 0;
    this.radioMessage = null;
    this.cameraResetPending = true;

    const isInstantGo = config.mode === 'time-trial' || config.mode === 'practice' || config.mode === 'free-practice' || config.mode === 'qualifying';
    if (startImmediately) {
      this.screenMode = 'playing';
      this.racePhase = isInstantGo ? 'racing' : 'countdown';
      this.countdownTimer = isInstantGo ? 0 : 0.01;
      this.countdownLights = 0;
      this.updateStartLightsVisual(0);
      this.sendRadio('Race Engineer', isInstantGo ? 'Track is clear. Push when ready — DRS active on straights.' : 'Formation complete. Watch the gantry lights — full revs for launch!');
    } else {
      this.racePhase = 'countdown';
      this.countdownLights = 0;
      this.updateStartLightsVisual(0);
    }

    this.emitHudSnapshot();
  }

  private getPlayerCarAppearance(): CarAppearance {
    const team = getTeamById(this.config.playerTeamId);
    const drv = getDriverById(this.config.playerDriverId);
    if (this.livery.useCustomLivery) {
      return {
        primaryColor: this.livery.primaryColor,
        secondaryColor: this.livery.secondaryColor,
        accentColor: this.livery.accentColor,
        finish: this.livery.finish,
        helmetPrimary: this.livery.helmetColor,
        helmetAccent: this.livery.accentColor,
        compound: this.setup.tireCompound,
      };
    }
    return {
      primaryColor: team.primaryColor,
      secondaryColor: team.secondaryColor,
      accentColor: team.accentColor,
      finish: team.finish,
      helmetPrimary: drv.helmetPrimary,
      helmetAccent: drv.helmetAccent,
      compound: this.setup.tireCompound,
    };
  }

  public applyWeatherAndLighting(weather: WeatherCondition, timeOfDay: TimeOfDay): void {
    this.trackWetness =
      weather === 'heavy-rain' ? 0.92 : weather === 'rain' ? 0.62 : weather === 'drying' ? 0.34 : 0;
    this.airTempC =
      weather === 'heavy-rain' ? 16 : weather === 'rain' ? 18 : timeOfDay === 'night' ? 21 : timeOfDay === 'sunset' ? 25 : 27;

    let skyHex = 0x8ec5ea;
    let fogDensity = 0.0011;
    let sunIntensity = 2.3;
    let sunColor = 0xfff0d4;
    let hemiSky = 0xb8dcff;
    let hemiGround = 0x3b4436;
    let hemiInt = 0.85;

    if (timeOfDay === 'sunset') {
      skyHex = 0xd98a5b;
      fogDensity = 0.0014;
      sunColor = 0xffa055;
      sunIntensity = 1.9;
      hemiSky = 0xffb380;
      hemiGround = 0x2c2432;
      hemiInt = 0.72;
      this.keyLight.position.set(190, 48, 80);
    } else if (timeOfDay === 'night') {
      skyHex = 0x0b1220;
      fogDensity = 0.0017;
      sunColor = 0xdbeafe;
      sunIntensity = 1.35;
      hemiSky = 0x263c5e;
      hemiGround = 0x111827;
      hemiInt = 0.95;
      this.keyLight.position.set(60, 150, 60);
    } else {
      this.keyLight.position.set(120, 175, 95);
    }

    if (weather === 'cloudy') {
      skyHex = timeOfDay === 'night' ? 0x0c1322 : 0x8a99ad;
      sunIntensity *= 0.72;
      fogDensity *= 1.35;
    } else if (weather === 'rain' || weather === 'heavy-rain') {
      skyHex = timeOfDay === 'night' ? 0x080e1a : 0x5d6c7d;
      sunIntensity *= 0.55;
      fogDensity = weather === 'heavy-rain' ? 0.0032 : 0.0022;
    }

    this.scene.background = new THREE.Color(skyHex);
    this.scene.fog = new THREE.FogExp2(skyHex, fogDensity);
    this.keyLight.color.setHex(sunColor);
    this.keyLight.intensity = sunIntensity;
    this.hemiLight.color.setHex(hemiSky);
    this.hemiLight.groundColor.setHex(hemiGround);
    this.hemiLight.intensity = hemiInt;

    if (this.trackRig) {
      // Wet track becomes glossy & reflective!
      this.trackRig.asphaltMat.roughness = Math.max(0.18, 0.74 - this.trackWetness * 0.52);
      this.trackRig.asphaltMat.metalness = 0.08 + this.trackWetness * 0.28;
      this.trackRig.floodlightMaterials.forEach((m) => {
        m.emissiveIntensity = timeOfDay === 'night' ? 3.5 : timeOfDay === 'sunset' ? 1.4 : 0.05;
      });
    }

    if (this.rainParticles) {
      this.rainParticles.visible =
        this.settings.graphics.weatherEffects && (weather === 'rain' || weather === 'heavy-rain');
    }
  }

  public setScreenMode(mode: GameScreen, fromUserGesture = true): void {
    this.screenMode = mode;
    if (mode === 'playing') {
      this.input.clearAll();
      this.cameraResetPending = true;
      if (fromUserGesture) {
        this.audio.unlock();
      }
    } else if (mode === 'paused' || mode === 'title') {
      this.audio.silence();
    } else if (mode === 'replay') {
      this.audio.silence();
      this.replayIndex = Math.max(0, this.replayFrames.length - 180);
      this.replayPlaying = true;
    }
  }

  public setShowcaseMode(mode: 'title' | 'garage'): void {
    this.showcaseMode = mode;
    this.cameraResetPending = true;
  }

  public setCameraMode(mode: CameraMode): void {
    this.cameraMode = mode;
    this.cameraResetPending = true;
    this.emitHudSnapshot();
  }

  public cycleCamera(): CameraMode {
    const idx = (CAMERA_MODES.indexOf(this.cameraMode) + 1) % CAMERA_MODES.length;
    this.cameraMode = CAMERA_MODES[idx];
    this.cameraResetPending = true;
    this.emitHudSnapshot();
    return this.cameraMode;
  }

  public updateSettings(next: UserSettings): void {
    this.settings = next;
    this.camera.fov = next.hud.cameraFov;
    this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2) * next.graphics.renderScale
    );
    this.renderer.shadowMap.enabled = !this.isSoftwareGl && next.graphics.shadows !== 'off';
    this.keyLight.castShadow = this.renderer.shadowMap.enabled;
    if (this.trackRig) {
      this.trackRig.racingLineMesh.visible = next.controls.racingLine;
    }
    if (this.rainParticles) {
      this.rainParticles.visible =
        next.graphics.weatherEffects && (this.config.weather === 'rain' || this.config.weather === 'heavy-rain');
    }
  }

  public updateSetup(next: CarSetup): void {
    this.setup = next;
    const player = this.cars.find((c) => c.isPlayer);
    if (player) {
      player.setup = { ...next };
      if (this.screenMode === 'title') {
        player.state.tire.compound = next.tireCompound;
        player.state.fuelKg = next.fuelLoadKg;
        player.rig.updateAppearance(this.getPlayerCarAppearance());
      }
    }
  }

  public updateLiveryAndTeam(livery: LiveryCustomization, teamId: string, driverId: string): void {
    this.livery = livery;
    this.config = { ...this.config, playerTeamId: teamId, playerDriverId: driverId };
    const player = this.cars.find((c) => c.isPlayer);
    if (player) {
      const team = getTeamById(teamId);
      const drv = getDriverById(driverId);
      player.teamId = team.id;
      player.teamName = team.shortName;
      player.teamColor = livery.useCustomLivery ? livery.primaryColor : team.primaryColor;
      player.driverId = drv.id;
      player.driverName = drv.name;
      player.shortCode = drv.shortCode;
      player.specs = team.specs;
      player.rig.updateAppearance(this.getPlayerCarAppearance());
    }
  }

  public setPlayerPitStrategy(compound: TireCompound, toggleRequest = true): void {
    const player = this.cars.find((c) => c.isPlayer);
    if (!player) return;
    player.pitTargetCompound = compound;
    if (toggleRequest) {
      player.pitRequested = !player.pitRequested;
      if (player.pitRequested) {
        this.sendRadio('Race Engineer', `Copy — box this lap for fresh ${compound.toUpperCase()} tires. Watch pit entry speed.`);
      } else {
        this.sendRadio('Race Engineer', 'Stay out, stay out! Pit call cancelled.');
      }
    }
    this.emitHudSnapshot();
  }

  public setReplayControls(opts: { playing?: boolean; speed?: number; normalizedPos?: number }): void {
    if (opts.playing !== undefined) this.replayPlaying = opts.playing;
    if (opts.speed !== undefined) this.replaySpeed = opts.speed;
    if (opts.normalizedPos !== undefined && this.replayFrames.length > 0) {
      this.replayIndex = Math.max(0, Math.min(this.replayFrames.length - 1, opts.normalizedPos * (this.replayFrames.length - 1)));
    }
  }

  public getReplayProgress(): { current: number; total: number; playing: boolean; speed: number } {
    return {
      current: this.replayIndex,
      total: Math.max(1, this.replayFrames.length - 1),
      playing: this.replayPlaying,
      speed: this.replaySpeed,
    };
  }

  public getMinimapGeometry(): Array<{ x: number; z: number; inDrs: boolean }> {
    return this.spline ? this.spline.getMinimapPoints(110) : [];
  }

  private sendRadio(sender: string, text: string): void {
    this.radioMessage = { sender, text, timestamp: performance.now() };
    this.audio.playRadioChime(this.settings.audio);
  }

  private updateStartLightsVisual(count: number): void {
    if (!this.trackRig) return;
    this.trackRig.startLightMats.forEach((mat, i) => {
      mat.emissiveIntensity = i < count ? 3.2 : 0;
      mat.color.setHex(i < count ? 0xff2222 : 0x3f1212);
    });
  }

  private startLoop(): void {
    this.lastFrameTs = performance.now();
    const tick = () => {
      if (this.disposed) return;
      const now = performance.now();
      const rawDt = Math.max(0.001, (now - this.lastFrameTs) / 1000);
      this.lastFrameTs = now;
      const dt = Math.min(rawDt, 0.05);

      if (rawDt > 0.001) {
        const instFps = 1 / rawDt;
        this.fpsSamples = this.fpsSamples * 0.9 + instFps * 0.1;
      }
      this.elapsedSec += dt;

      this.stepFrame(dt);
      this.renderer.render(this.scene, this.camera);

      if (this.isSoftwareGl) {
        this.afterDraw(tick);
      } else {
        this.frameId = requestAnimationFrame(tick);
      }
    };

    if (this.isSoftwareGl) {
      this.frameId = window.setTimeout(tick, 16);
    } else {
      this.frameId = requestAnimationFrame(tick);
    }
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const status = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
      if (status === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private stopLoop(): void {
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
  }

  private stepFrame(dt: number): void {
    // Poll live input even in menus so Wheel Calibration screen displays live telemetry!
    const liveInput = this.input.poll(this.settings.controls, this.screenMode === 'playing');
    if (this.callbacks.onLiveInput && this.screenMode !== 'playing') {
      this.callbacks.onLiveInput(liveInput);
    }

    if (this.screenMode === 'title') {
      this.stepShowcaseCamera(dt);
      return;
    }

    if (this.screenMode === 'paused' || this.screenMode === 'results') {
      this.stepShowcaseCamera(dt * 0.35);
      return;
    }

    if (this.screenMode === 'replay') {
      this.stepReplay(dt);
      return;
    }

    // Active Racing Mode ('playing')
    if (liveInput.pausePressed) {
      this.callbacks.onPauseRequested();
      return;
    }
    if (liveInput.cameraPressed) {
      this.cycleCamera();
    }
    if (liveInput.pitRequestPressed) {
      const player = this.cars.find((c) => c.isPlayer);
      if (player) this.setPlayerPitStrategy(player.pitTargetCompound, true);
    }

    // Brief hitstop on heavy impacts (camera shake & particles keep ticking)
    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      this.updateCamera(dt, liveInput.lookBackHeld);
      this.updateParticles(dt);
      return;
    }

    // Starting 5-Red-Lights Sequence
    let allowMovement = true;
    if (this.racePhase === 'countdown') {
      allowMovement = false;
      this.countdownTimer += dt;
      const nextLights = Math.min(5, Math.floor(this.countdownTimer / 0.65));
      if (nextLights > this.countdownLights && nextLights <= 5) {
        this.countdownLights = nextLights;
        this.updateStartLightsVisual(nextLights);
        this.audio.playStartBeep(false, this.settings.audio);
      }
      if (this.countdownTimer >= 3.85) {
        this.racePhase = 'racing';
        this.countdownLights = 0;
        this.updateStartLightsVisual(0);
        this.audio.playStartBeep(true, this.settings.audio);
        this.cars.forEach((c) => {
          c.lapStartMs = this.raceTimeMs;
          c.sectorStartMs = this.raceTimeMs;
        });
        this.sendRadio('Race Engineer', 'Lights out and away we go! Watch turn one traffic.');
      }
    } else if (this.racePhase === 'racing') {
      this.raceTimeMs += dt * 1000;
    }

    // Dynamic drying track weather progression
    if (this.config.weather === 'drying') {
      this.trackWetness = Math.max(0.02, this.trackWetness - dt * 0.0028);
      if (this.trackRig) {
        this.trackRig.asphaltMat.roughness = Math.max(0.22, 0.74 - this.trackWetness * 0.5);
      }
    }

    // Active race flag timer (Yellow / VSC / SC return to green)
    if (this.flagTimer > 0) {
      this.flagTimer -= dt;
      if (this.flagTimer <= 0 && this.activeFlag !== 'checkered') {
        this.activeFlag = 'green';
        this.sendRadio('Race Engineer', 'Green flag, track is clear! Full push.');
      }
    }

    const damageMult =
      this.settings.damageModel === 'off' ? 0 : this.settings.damageModel === 'reduced' ? 0.45 : 1.0;
    const scCap = this.activeFlag === 'sc' ? 145 : this.activeFlag === 'vsc' ? 185 : null;

    // Pre-build nearby car summary array for AI & slipstream calculations
    const nearby: NearbyCarInfo[] = this.cars.map((c) => ({
      x: c.state.x,
      z: c.state.z,
      vx: c.state.vx,
      vz: c.state.vz,
      trackT: c.lastTrackT,
      lateralOffset: 0,
      speedMs: c.state.speedMs,
    }));

    // Step all cars
    for (let i = 0; i < this.cars.length; i++) {
      const car = this.cars[i];

      // Pit stop stationary service timer
      if (car.pitStopRemainingSec > 0) {
        car.pitStopRemainingSec -= dt;
        car.state.vx = 0;
        car.state.vz = 0;
        car.state.speedMs = 0;
        car.state.rpm = 5200;
        if (car.pitStopRemainingSec <= 0) {
          // Complete pit stop: fresh tires, wing repair, refuel splash
          car.state.tire.compound = car.pitTargetCompound;
          car.state.tire.wear = [0, 0, 0, 0];
          car.state.tire.temp = [82, 82, 82, 82];
          car.state.damage.frontWing = 0;
          car.state.damage.rearWing = 0;
          car.state.damage.punctureWheel = -1;
          car.state.damage.suspensionFL = 0;
          car.state.damage.suspensionFR = 0;
          car.pitStopsDone += 1;
          car.pitRequested = false;
          if (car.ai) car.ai.pitRequested = false;
          if (car.isPlayer) {
            this.sendRadio('Pit Crew', 'GO GO GO! Clean 2.4s stop — fresh rubber fitted.');
          }
        }
        car.rig.updateDynamicState({
          steerAngle: 0,
          wheelRotation: car.state.wheelRotation,
          pitchAngle: 0,
          rollAngle: 0,
          drsActive: false,
          brakeGlow: 0,
          rpmRatio: 0.35,
          ersActive: false,
          damage: car.state.damage,
          compound: car.state.tire.compound,
          elapsedSec: this.elapsedSec,
        });
        continue;
      }

      // Compute slipstream draft from car directly ahead within 35m
      car.state.slipstreamFactor = this.computeSlipstreamForCar(i);

      let vInput: VehicleInput;
      if (car.isPlayer) {
        this.lastPlayerThrottle = liveInput.throttle;
        this.lastPlayerBrake = liveInput.brake;
        vInput = {
          throttle: liveInput.throttle,
          brake: liveInput.brake,
          steering: liveInput.steering,
          shiftUp: liveInput.gearUpPressed,
          shiftDown: liveInput.gearDownPressed,
          drsToggle: liveInput.drsPressed,
          ersCycle: liveInput.ersPressed,
          pitLimiterToggle: liveInput.pitLimiterPressed,
        };
      } else {
        const projPre = this.spline.projectPoint(car.state.x, car.state.z, car.lastTrackT);
        nearby[i].lateralOffset = projPre.lateralOffset;
        vInput = computeAiInput(
          car.ai!,
          car.state,
          this.spline,
          projPre.t,
          projPre.lateralOffset,
          nearby,
          this.trackWetness,
          scCap,
          dt,
          this.elapsedSec
        );
      }

      const proj = stepVehiclePhysics(
        car.state,
        vInput,
        car.setup,
        car.specs,
        car.isPlayer ? this.settings.controls : { ...this.settings.controls, transmission: 'auto', tractionControl: 'medium', abs: true, steeringAssist: false },
        this.spline,
        {
          trackWetness: this.trackWetness,
          airTempC: this.airTempC,
          damageMultiplier: damageMult,
          pitSpeedLimitKmh: this.spline.circuit.pitSpeedLimitKmh,
          safetyCarCapKmh: scCap,
        },
        dt,
        allowMovement
      );

      // Update lap, sector, DRS detection, pit box trigger, and track limits
      this.updateCarRaceRules(car, proj, dt);

      // Sync 3D car transform & animated sub-parts
      car.rig.root.position.set(car.state.x, car.state.y, car.state.z);
      car.rig.root.rotation.y = car.state.heading;
      car.rig.updateDynamicState({
        steerAngle: car.state.steerAngle,
        wheelRotation: car.state.wheelRotation,
        pitchAngle: car.state.pitchAngle,
        rollAngle: car.state.rollAngle,
        drsActive: car.state.drsActive,
        brakeGlow: car.state.brakeGlow,
        rpmRatio: car.state.rpm / 15000,
        ersActive: car.state.ersMode === 'overtake' || car.state.ersMode === 'hotlap',
        damage: car.state.damage,
        compound: car.state.tire.compound,
        elapsedSec: this.elapsedSec,
      });

      if (car.isPlayer && car.state.collisionImpulse > 0.35) {
        this.cameraTrauma = Math.min(1, this.cameraTrauma + car.state.collisionImpulse * 0.65);
        this.audio.playCollision(car.state.collisionImpulse, this.settings.audio);
        this.input.triggerHaptics(car.state.collisionImpulse, 120, this.settings.controls);
        this.spawnSparks(car.state.x, car.state.y + 0.35, car.state.z, 12);
        if (car.state.collisionImpulse > 0.65) {
          this.hitstopTimer = 0.04;
        }
      } else if (car.isPlayer && car.state.kerbRumble > 0.25) {
        this.input.triggerHaptics(car.state.kerbRumble * 0.35, 45, this.settings.controls);
      }
    }

    // Car-to-car collision resolution
    for (let i = 0; i < this.cars.length; i++) {
      for (let j = i + 1; j < this.cars.length; j++) {
        const impact = resolveCarToCarCollision(this.cars[i].state, this.cars[j].state, damageMult);
        if (impact > 4.5) {
          const midX = (this.cars[i].state.x + this.cars[j].state.x) * 0.5;
          const midZ = (this.cars[i].state.z + this.cars[j].state.z) * 0.5;
          const midY = this.cars[i].state.y + 0.4;
          this.spawnSparks(midX, midY, midZ, 14);
          if (this.cars[i].isPlayer || this.cars[j].isPlayer) {
            const normImp = Math.min(1, impact / 26);
            this.cameraTrauma = Math.min(1, this.cameraTrauma + normImp * 0.75);
            this.audio.playCollision(normImp, this.settings.audio);
            this.input.triggerHaptics(normImp, 130, this.settings.controls);
            if (normImp > 0.55) this.hitstopTimer = 0.045;
          }
          const flagEvent = evaluateRaceFlagForIncident(impact / 32, this.activeFlag);
          if (flagEvent && this.config.rulesEnabled) {
            this.activeFlag = flagEvent.flag;
            this.flagTimer = flagEvent.durationSec;
            this.sendRadio('Race Control', flagEvent.radio);
          }
        }
      }
    }

    // Update Web Audio engine for player car
    const player = this.cars.find((c) => c.isPlayer);
    if (player) {
      this.audio.update({
        active: true,
        rpm: player.state.rpm,
        gear: player.state.gear,
        throttle: liveInput.throttle,
        speedKmh: player.state.speedMs * 3.6,
        tireSlip: Math.max(player.state.lockupIntensity, player.state.wheelSpin, Math.abs(player.state.localLateralSpeed) / 14),
        rainIntensity: this.config.weather === 'heavy-rain' ? 1 : this.config.weather === 'rain' ? 0.6 : 0,
        settings: this.settings.audio,
      });

      // Keep directional shadow frustum tightly centered on the player car
      this.keyLight.target.position.set(player.state.x, player.state.y, player.state.z);
      this.keyLight.position.set(player.state.x + 85, player.state.y + 135, player.state.z + 65);
    }

    // Record Replay Frame at 15Hz
    this.replayRecordAccum += dt;
    if (this.replayRecordAccum >= 1 / 15) {
      this.replayRecordAccum = 0;
      this.replayFrames.push({
        timeMs: this.raceTimeMs,
        cars: this.cars.map((c) => ({
          x: c.state.x,
          y: c.state.y,
          z: c.state.z,
          heading: c.state.heading,
          steerAngle: c.state.steerAngle,
          wheelRotation: c.state.wheelRotation,
          drsActive: c.state.drsActive,
          brakeGlow: c.state.brakeGlow,
        })),
      });
      if (this.replayFrames.length > 900) {
        this.replayFrames.shift();
      }
    }

    this.updateCamera(dt, liveInput.lookBackHeld);
    this.updateParticles(dt);

    // Emit throttled HUD snapshot (~12Hz)
    this.hudAccum += dt;
    if (this.hudAccum >= 0.08) {
      this.hudAccum = 0;
      this.emitHudSnapshot();
    }
  }

  private computeSlipstreamForCar(carIdx: number): number {
    const car = this.cars[carIdx];
    if (car.state.speedMs < 35) return 0;
    const sinH = Math.sin(car.state.heading);
    const cosH = Math.cos(car.state.heading);
    let maxDraft = 0;
    for (let j = 0; j < this.cars.length; j++) {
      if (j === carIdx) continue;
      const other = this.cars[j];
      const dx = other.state.x - car.state.x;
      const dz = other.state.z - car.state.z;
      const forward = dx * sinH + dz * cosH;
      if (forward > 4 && forward < 34) {
        const lat = Math.abs(dx * -cosH + dz * sinH);
        if (lat < 2.6) {
          const draft = (1 - forward / 34) * (1 - lat / 2.6);
          if (draft > maxDraft) maxDraft = draft;
        }
      }
    }
    return maxDraft;
  }

  private updateCarRaceRules(car: CarActor, proj: ReturnType<TrackSpline['projectPoint']>, dt: number): void {
    // Detect Start/Finish Line Crossing (t wraps from >0.85 to <0.15)
    const prevT = car.lastTrackT;
    const currT = proj.t;

    if (prevT > 0.85 && currT < 0.15) {
      if (car.totalProgress >= 0.5) {
        const lapMs = this.raceTimeMs - car.lapStartMs;
        if (lapMs > 8000) {
          car.lastLapMs = lapMs;
          if (car.bestLapMs === 0 || lapMs < car.bestLapMs) {
            car.bestLapMs = lapMs;
          }
          car.sectorTimesMs[2] = this.raceTimeMs - car.sectorStartMs;
        }
        car.lap += 1;
        car.lapStartMs = this.raceTimeMs;
        car.sectorStartMs = this.raceTimeMs;
        car.wasInPitBox = false;

        if (car.isPlayer && car.lap === this.config.laps) {
          this.sendRadio('Race Engineer', 'Final lap! Deploy remaining ERS — bring it home.');
        }

        // Checkered flag finish check
        if (
          this.config.mode !== 'time-trial' &&
          this.config.mode !== 'free-practice' &&
          car.lap > this.config.laps &&
          !car.finished
        ) {
          car.finished = true;
          car.finishTimeMs = this.raceTimeMs + car.penaltySec * 1000;
          if (car.isPlayer) {
            this.finishRace();
          }
        }
      }
    }

    // Sector splits
    if (proj.sector !== car.lastSector) {
      if (car.lastSector === 1 && proj.sector === 2) {
        car.sectorTimesMs[0] = this.raceTimeMs - car.sectorStartMs;
        car.sectorStartMs = this.raceTimeMs;
      } else if (car.lastSector === 2 && proj.sector === 3) {
        car.sectorTimesMs[1] = this.raceTimeMs - car.sectorStartMs;
        car.sectorStartMs = this.raceTimeMs;
      }
      car.lastSector = proj.sector;
    }

    // DRS availability (always open in Time Trial / Practice / Qualifying, or within 1.2s / lap>=2 in race)
    const openDrsMode = this.config.mode === 'time-trial' || this.config.mode === 'practice' || this.config.mode === 'qualifying' || this.config.mode === 'free-practice';
    if (openDrsMode) {
      car.state.drsAvailable = proj.inDrsZone && this.trackWetness < 0.35;
    } else {
      if (proj.inDrsDetection && car.lap >= 2 && this.activeFlag === 'green') {
        car.drsZoneEligible = true;
      }
      car.state.drsAvailable = car.drsZoneEligible && proj.inDrsZone && this.trackWetness < 0.35;
    }

    // Pit Box Trigger when driving down pit lane near finish line
    if (proj.surface === 'pit' && (car.pitRequested || car.ai?.pitRequested) && !car.wasInPitBox) {
      if (currT > 0.96 || currT < 0.04) {
        car.wasInPitBox = true;
        car.pitStopRemainingSec = car.state.damage.frontWing > 0.3 ? 5.2 : 2.5;
        if (car.isPlayer) {
          this.sendRadio('Pit Crew', 'In the box — hold brakes! Changing tires now...');
        }
      }
    }

    // Track Limits detection for player
    if (car.isPlayer && this.config.rulesEnabled && this.racePhase === 'racing') {
      car.offtrackCooldown = Math.max(0, car.offtrackCooldown - dt);
      if (proj.surface === 'offtrack' && car.state.speedMs > 18 && car.offtrackCooldown <= 0) {
        car.offtrackCooldown = 4.5;
        car.trackLimitWarnings += 1;
        const evalRes = evaluateTrackLimitsPenalty(car.trackLimitWarnings, this.settings.rulesStrictness);
        car.penaltySec += evalRes.addPenaltySec;
        if (evalRes.message) {
          this.sendRadio('Race Control', evalRes.message);
        }
      }
    }

    car.lastTrackT = currT;
    car.currentLapMs = this.raceTimeMs - car.lapStartMs;
    const adjustedLap = car.totalProgress < 0 && currT > 0.8 ? 0 : car.lap;
    car.totalProgress = adjustedLap + currT;
  }

  private finishRace(): void {
    this.racePhase = 'finished';
    this.activeFlag = 'checkered';
    this.screenMode = 'results';
    this.audio.silence();

    const sorted = [...this.cars].sort((a, b) => {
      if (a.finished && b.finished) return a.finishTimeMs - b.finishTimeMs;
      return b.totalProgress - a.totalProgress;
    });

    const leaderProgress = sorted[0]?.totalProgress ?? 1;
    const leaderTimeMs = sorted[0]?.finished ? sorted[0].finishTimeMs : this.raceTimeMs;

    const rawResults: RaceResultEntry[] = sorted.map((c, idx) => {
      const estGapSec = c.finished
        ? Math.max(0, (c.finishTimeMs - leaderTimeMs) / 1000)
        : Math.max(0.2, (leaderProgress - c.totalProgress) * 62);
      return {
        position: idx + 1,
        driverId: c.driverId,
        driverName: c.driverName,
        shortCode: c.shortCode,
        teamId: c.teamId,
        teamName: c.teamName,
        teamColor: c.teamColor,
        isPlayer: c.isPlayer,
        lapsCompleted: Math.min(this.config.laps, Math.max(1, c.lap - (c.finished ? 1 : 0))),
        totalTimeMs: Math.round(leaderTimeMs + estGapSec * 1000),
        bestLapMs: Math.round(c.bestLapMs || 74000 + idx * 420),
        gapSec: idx === 0 ? 0 : Number(estGapSec.toFixed(3)),
        points: 0,
        pitStops: c.pitStopsDone,
        tireCompound: c.state.tire.compound,
        penaltySec: c.penaltySec,
        dnf: c.dnf,
        fastestLap: false,
      };
    });

    const scored = awardRacePoints(rawResults, this.config.mode);
    const player = this.cars.find((c) => c.isPlayer);
    this.callbacks.onRaceFinished(scored, player?.bestLapMs ?? 0);
  }

  private stepShowcaseCamera(dt: number): void {
    const player = this.cars.find((c) => c.isPlayer) ?? this.cars[0];
    if (!player) return;

    const cx = player.state.x;
    const cy = player.state.y;
    const cz = player.state.z;

    if (this.showcaseMode === 'garage') {
      if (this.cameraResetPending) {
        this.garageOrbitAngle = player.state.heading + 0.62;
      } else if (!this.garageOrbitDragging) {
        this.garageOrbitAngle += dt * 0.28;
      }
      const dist = 8.4;
      const desiredX = cx + Math.sin(this.garageOrbitAngle) * dist;
      const desiredZ = cz + Math.cos(this.garageOrbitAngle) * dist;
      const desiredY = cy + 2.25;
      // Offset look target slightly to camera's left so the car frames cleanly in the right 62% beside the Garage panel
      const camRightX = Math.cos(this.garageOrbitAngle);
      const camRightZ = -Math.sin(this.garageOrbitAngle);
      if (this.cameraResetPending) {
        this.camera.position.set(desiredX, desiredY, desiredZ);
        this.cameraResetPending = false;
      } else {
        const k = 1 - Math.exp(-5 * dt);
        this.camera.position.lerp(_vecA.set(desiredX, desiredY, desiredZ), k);
      }
      this.camera.lookAt(cx - camRightX * 1.45, cy + 0.55, cz - camRightZ * 1.45);
    } else {
      // Atmospheric hero framing on the starting grid (car anchored on right half so left 38% is calm negative space for title lockup)
      const angle = player.state.heading + 0.52 + Math.sin(this.elapsedSec * 0.22) * 0.16;
      const dist = 7.4;
      const desiredX = cx + Math.sin(angle) * dist;
      const desiredZ = cz + Math.cos(angle) * dist;
      const desiredY = cy + 2.05 + Math.sin(this.elapsedSec * 0.35) * 0.18;
      // Offset look target slightly to the car's left so the car rests cleanly in the right-center visual third
      const rightX = -Math.cos(player.state.heading);
      const rightZ = Math.sin(player.state.heading);
      const lookX = cx + rightX * 1.45;
      const lookZ = cz + rightZ * 1.45;

      if (this.cameraResetPending) {
        this.camera.position.set(desiredX, desiredY, desiredZ);
        this.cameraResetPending = false;
      } else {
        const k = 1 - Math.exp(-3.5 * dt);
        this.camera.position.lerp(_vecA.set(desiredX, desiredY, desiredZ), k);
      }
      this.camera.lookAt(lookX, cy + 0.65, lookZ);
    }

    // Subtle idle engine vibration on showcase car
    player.rig.updateDynamicState({
      steerAngle: Math.sin(this.elapsedSec * 0.6) * 0.12,
      wheelRotation: 0,
      pitchAngle: 0,
      rollAngle: 0,
      drsActive: Math.sin(this.elapsedSec * 0.7) > 0.35,
      brakeGlow: 0,
      rpmRatio: 0.65 + Math.sin(this.elapsedSec * 2.5) * 0.2,
      ersActive: true,
      damage: player.state.damage,
      compound: player.state.tire.compound,
      elapsedSec: this.elapsedSec,
    });
  }

  private stepReplay(dt: number): void {
    if (this.replayFrames.length === 0) return;
    if (this.replayPlaying) {
      this.replayIndex += dt * 15 * this.replaySpeed;
      if (this.replayIndex >= this.replayFrames.length - 1) {
        this.replayIndex = 0;
      }
    }
    const i0 = Math.floor(this.replayIndex);
    const i1 = Math.min(this.replayFrames.length - 1, i0 + 1);
    const f = this.replayIndex - i0;
    const f0 = this.replayFrames[i0];
    const f1 = this.replayFrames[i1];

    for (let c = 0; c < this.cars.length && c < f0.cars.length; c++) {
      const a = f0.cars[c];
      const b = f1.cars[c] ?? a;
      const car = this.cars[c];
      car.state.x = a.x + (b.x - a.x) * f;
      car.state.y = a.y + (b.y - a.y) * f;
      car.state.z = a.z + (b.z - a.z) * f;
      car.state.heading = a.heading;
      car.rig.root.position.set(car.state.x, car.state.y, car.state.z);
      car.rig.root.rotation.y = car.state.heading;
      car.rig.updateDynamicState({
        steerAngle: a.steerAngle,
        wheelRotation: a.wheelRotation,
        pitchAngle: 0,
        rollAngle: 0,
        drsActive: a.drsActive,
        brakeGlow: a.brakeGlow,
        rpmRatio: 0.75,
        ersActive: a.drsActive,
        damage: car.state.damage,
        compound: car.state.tire.compound,
        elapsedSec: this.elapsedSec,
      });
    }

    this.updateCamera(dt, false);
  }

  private updateCamera(dt: number, lookBack: boolean): void {
    const player = this.cars.find((c) => c.isPlayer);
    if (!player) return;

    const s = player.state;
    const sinH = Math.sin(s.heading);
    const cosH = Math.cos(s.heading);
    const rightX = -cosH;
    const rightZ = sinH;

    // Speed FOV kick & trauma shake
    this.cameraTrauma = Math.max(0, this.cameraTrauma - dt * 2.2);
    const shakeMag = (this.cameraTrauma * this.cameraTrauma * 0.28 + s.kerbRumble * 0.03) * this.settings.hud.cameraShake;
    const shakeX = (Math.sin(this.elapsedSec * 73) * shakeMag);
    const shakeY = (Math.cos(this.elapsedSec * 61) * shakeMag);

    const speedRatio = Math.min(1, s.speedMs / 92);
    const targetFov = this.settings.hud.cameraFov + speedRatio * (s.drsActive ? 11 : 7);
    this.camera.fov += (targetFov - this.camera.fov) * Math.min(1, dt * 6);
    this.camera.updateProjectionMatrix();

    // Head lateral G-force sway
    const headSway = s.steerAngle * 0.22 * this.settings.hud.headMovement;
    const effectiveMode: CameraMode = lookBack ? 'rear' : this.cameraMode;

    if (effectiveMode === 'chase') {
      _vecA.set(s.x - sinH * 6.8 + rightX * (headSway * 2), s.y + 2.35, s.z - cosH * 6.8 + rightZ * (headSway * 2));
      _vecB.set(s.x + sinH * 8.0, s.y + 0.95, s.z + cosH * 8.0);
    } else if (effectiveMode === 'cockpit') {
      _vecA.set(s.x - sinH * 0.12 + rightX * headSway * 0.25, s.y + 0.92, s.z - cosH * 0.12 + rightZ * headSway * 0.25);
      _vecB.set(s.x + sinH * 18.0, s.y + 0.72, s.z + cosH * 18.0);
    } else if (effectiveMode === 'halo') {
      _vecA.set(s.x - sinH * 0.35, s.y + 1.18, s.z - cosH * 0.35);
      _vecB.set(s.x + sinH * 20.0, s.y + 0.85, s.z + cosH * 20.0);
    } else if (effectiveMode === 'tv-pod') {
      _vecA.set(s.x - sinH * 0.72 + rightX * 0.15, s.y + 1.48, s.z - cosH * 0.72 + rightZ * 0.15);
      _vecB.set(s.x + sinH * 22.0, s.y + 0.75, s.z + cosH * 22.0);
    } else if (effectiveMode === 'front-wing') {
      _vecA.set(s.x + sinH * 2.45, s.y + 0.42, s.z + cosH * 2.45);
      _vecB.set(s.x + sinH * 25.0, s.y + 0.42, s.z + cosH * 25.0);
    } else if (effectiveMode === 'rear') {
      _vecA.set(s.x + sinH * 5.2, s.y + 1.65, s.z + cosH * 5.2);
      _vecB.set(s.x - sinH * 14.0, s.y + 0.7, s.z - cosH * 14.0);
    } else if (effectiveMode === 'side') {
      _vecA.set(s.x + rightX * 5.4 - sinH * 1.2, s.y + 1.45, s.z + rightZ * 5.4 - cosH * 1.2);
      _vecB.set(s.x + sinH * 2.5, s.y + 0.65, s.z + cosH * 2.5);
    } else {
      // Broadcast TV trackside camera (jumps to fixed vantage ahead of car every 60m)
      const camAnchorT = (Math.floor(player.lastTrackT * 18) / 18 + 0.025) % 1;
      const anchor = this.spline.sampleAtT(camAnchorT);
      const side = Math.floor(player.lastTrackT * 18) % 2 === 0 ? 1 : -1;
      const dist = anchor.width * 0.5 + 14;
      _vecA.set(anchor.x + anchor.rx * side * dist, anchor.y + 6.5, anchor.z + anchor.rz * side * dist);
      _vecB.set(s.x, s.y + 0.75, s.z);
    }

    const isTightMount = effectiveMode === 'cockpit' || effectiveMode === 'halo' || effectiveMode === 'tv-pod' || effectiveMode === 'front-wing';
    if (this.cameraResetPending || isTightMount || effectiveMode === 'broadcast') {
      this.cameraPos.copy(_vecA);
      this.cameraLook.copy(_vecB);
      this.cameraResetPending = false;
    } else {
      const kPos = 1 - Math.exp(-10 * dt);
      const kLook = 1 - Math.exp(-14 * dt);
      this.cameraPos.lerp(_vecA, kPos);
      this.cameraLook.lerp(_vecB, kLook);
    }

    this.camera.position.set(this.cameraPos.x + shakeX, this.cameraPos.y + shakeY, this.cameraPos.z);
    this.camera.lookAt(this.cameraLook);
  }

  private spawnSparks(x: number, y: number, z: number, count: number): void {
    for (let i = 0; i < count; i++) {
      const p = this.sparkPool[this.sparkCursor];
      this.sparkCursor = (this.sparkCursor + 1) % this.sparkPool.length;
      p.x = x;
      p.y = y;
      p.z = z;
      p.vx = (Math.random() - 0.5) * 14;
      p.vy = 2 + Math.random() * 6;
      p.vz = (Math.random() - 0.5) * 14;
      p.life = 0.25 + Math.random() * 0.25;
    }
  }

  private updateParticles(dt: number): void {
    // Update rain streaks around camera
    if (this.rainParticles && this.rainParticles.visible) {
      const cx = this.camera.position.x;
      const cy = this.camera.position.y;
      const cz = this.camera.position.z;
      const fall = (this.elapsedSec * 28) % 24;
      for (let i = 0; i < 160; i++) {
        const rx = ((i * 37.3) % 44) - 22;
        const rz = ((i * 53.7) % 44) - 22;
        const ry = ((i * 19.1 - fall) % 24 + 24) % 24 - 4;
        _dummy.position.set(cx + rx, cy + ry, cz + rz);
        _dummy.rotation.set(0.15, 0, 0.08);
        _dummy.scale.set(1, 1, 1);
        _dummy.updateMatrix();
        this.rainParticles.setMatrixAt(i, _dummy.matrix);
      }
      this.rainParticles.instanceMatrix.needsUpdate = true;
    }

    // Update sparks pool
    if (this.sparkParticles) {
      let anyAlive = false;
      for (let i = 0; i < this.sparkPool.length; i++) {
        const p = this.sparkPool[i];
        if (p.life > 0) {
          anyAlive = true;
          p.life -= dt;
          p.vy -= 18 * dt;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.z += p.vz * dt;
          _dummy.position.set(p.x, Math.max(0.05, p.y), p.z);
          _dummy.rotation.set(0, Math.atan2(p.vx, p.vz), 0);
          _dummy.scale.setScalar(Math.max(0.1, p.life * 2.5));
          _dummy.updateMatrix();
          this.sparkParticles.setMatrixAt(i, _dummy.matrix);
        } else {
          _dummy.position.set(0, -100, 0);
          _dummy.scale.setScalar(0.01);
          _dummy.updateMatrix();
          this.sparkParticles.setMatrixAt(i, _dummy.matrix);
        }
      }
      if (anyAlive) {
        this.sparkParticles.instanceMatrix.needsUpdate = true;
      }
    }
  }

  private emitHudSnapshot(): void {
    const sorted = [...this.cars].sort((a, b) => b.totalProgress - a.totalProgress);
    const leaderProg = sorted[0]?.totalProgress ?? 0;

    const standings: CarTelemetry[] = sorted.map((c, idx) => {
      const gapLeader = idx === 0 ? 0 : Math.max(0, (leaderProg - c.totalProgress) * 58);
      const aheadProg = idx > 0 ? sorted[idx - 1].totalProgress : c.totalProgress;
      const gapAhead = idx === 0 ? 0 : Math.max(0, (aheadProg - c.totalProgress) * 58);
      const speedKmh = Math.round(c.state.speedMs * 3.6);
      const fuelPerLap = 1.8;
      return {
        driverId: c.driverId,
        shortCode: c.shortCode,
        driverName: c.driverName,
        teamId: c.teamId,
        teamColor: c.teamColor,
        isPlayer: c.isPlayer,
        position: idx + 1,
        lap: Math.min(this.config.laps, c.lap),
        totalLaps: this.config.laps,
        trackT: c.lastTrackT,
        worldX: c.state.x,
        worldZ: c.state.z,
        speedKmh,
        rpm: Math.round(c.state.rpm),
        maxRpm: 15000,
        gear: c.state.gear,
        throttle: c.isPlayer ? this.lastPlayerThrottle : 0.75,
        brake: c.isPlayer ? this.lastPlayerBrake : c.state.brakeGlow,
        steering: c.state.steerAngle / 0.42,
        drsAvailable: c.state.drsAvailable,
        drsActive: c.state.drsActive,
        ersBattery: Math.round(c.state.ersBattery),
        ersMode: c.state.ersMode,
        fuelKg: Number(c.state.fuelKg.toFixed(1)),
        fuelLapsRemaining: Number((c.state.fuelKg / fuelPerLap).toFixed(1)),
        tire: {
          compound: c.state.tire.compound,
          wear: [...c.state.tire.wear] as [number, number, number, number],
          temp: c.state.tire.temp.map((t) => Math.round(t)) as [number, number, number, number],
          lockup: [...c.state.tire.lockup] as [number, number, number, number],
        },
        damage: { ...c.state.damage },
        currentLapTimeMs: Math.round(c.currentLapMs),
        lastLapTimeMs: Math.round(c.lastLapMs),
        bestLapTimeMs: Math.round(c.bestLapMs),
        sectorTimesMs: [...c.sectorTimesMs] as [number, number, number],
        currentSector: c.lastSector,
        deltaMs: c.bestLapMs > 0 ? Math.round(c.currentLapMs - c.bestLapMs * c.lastTrackT) : 0,
        gapToLeaderSec: Number(gapLeader.toFixed(2)),
        gapAheadSec: Number(gapAhead.toFixed(2)),
        inPitLane: c.state.inPitLane,
        pitStopRemainingSec: Number(Math.max(0, c.pitStopRemainingSec).toFixed(1)),
        pitRequested: c.pitRequested,
        pitTargetCompound: c.pitTargetCompound,
        pitLimiterActive: c.state.pitLimiterActive,
        trackLimitWarnings: c.trackLimitWarnings,
        penaltySec: c.penaltySec,
        finished: c.finished,
        finishTimeMs: c.finishTimeMs,
        dnf: c.dnf,
        pitStopsDone: c.pitStopsDone,
        slipstreamActive: c.state.slipstreamFactor > 0.25,
      };
    });

    const playerTelemetry = standings.find((s) => s.isPlayer) ?? standings[0];
    if (!playerTelemetry) return;

    // Expire radio message after 6s
    if (this.radioMessage && performance.now() - this.radioMessage.timestamp > 6500) {
      this.radioMessage = null;
    }

    this.callbacks.onHudUpdate({
      phase: this.racePhase,
      countdownLights: this.countdownLights,
      raceTimeMs: Math.round(this.raceTimeMs),
      flag: this.activeFlag,
      weather: this.config.weather,
      trackWetness: this.trackWetness,
      airTempC: this.airTempC,
      trackTempC: Math.round(this.airTempC + (this.config.weather === 'sunny' ? 12 : 4) - this.trackWetness * 6),
      cameraMode: this.cameraMode,
      player: playerTelemetry,
      standings,
      radioMessage: this.radioMessage,
      fps: Math.round(this.fpsSamples),
      replayLengthSec: Number((this.replayFrames.length / 15).toFixed(1)),
    });
  }

  public dispose(): void {
    this.disposed = true;
    this.stopLoop();
    this.resizeObserver.disconnect();
    this.renderer.domElement.removeEventListener('pointerdown', this.boundPointerDown);
    window.removeEventListener('pointermove', this.boundPointerMove);
    window.removeEventListener('pointerup', this.boundPointerUp);
    this.input.dispose();
    this.audio.dispose();
    if (this.trackRig) this.trackRig.dispose();
    this.textures.dispose();
    this.renderer.dispose();
  }
}

function detectSoftwareWebGL(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}
