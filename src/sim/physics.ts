import type {
  CarDamage,
  CarSetup,
  ControlSettings,
  ErsMode,
  TeamSpecs,
  TireCompound,
  TireState,
} from '../data/types';
import type { TrackProjection, TrackSpline } from './track';

export interface VehicleState {
  // Position & orientation (world space, Y up)
  x: number;
  y: number;
  z: number;
  heading: number; // radians, 0 = +Z, atan2(tx, tz)
  vx: number; // world X velocity m/s
  vz: number; // world Z velocity m/s
  yawRate: number; // rad/s
  speedMs: number;
  localForwardSpeed: number;
  localLateralSpeed: number;

  // Powertrain
  rpm: number;
  gear: number; // -1 R, 0 N, 1..8
  shiftCooldown: number;
  drsActive: boolean;
  drsAvailable: boolean;
  ersBattery: number; // 0..100
  ersMode: ErsMode;
  slipstreamFactor: number; // 0..1

  // Fuel, Tires, Damage
  fuelKg: number;
  tire: TireState;
  damage: CarDamage;

  // Dynamic visual feedback
  steerAngle: number; // current front wheel steer rad
  pitchAngle: number; // dive/squat rad
  rollAngle: number; // corner roll rad
  wheelRotation: number; // rad
  brakeGlow: number; // 0..1
  wheelSpin: number; // 0..1
  lockupIntensity: number; // 0..1
  kerbRumble: number; // 0..1
  collisionImpulse: number; // transient impulse magnitude
  inPitLane: boolean;
  pitLimiterActive: boolean;
}

export interface VehicleInput {
  throttle: number; // 0..1
  brake: number; // 0..1
  steering: number; // -1..1 (positive = right, negative = left)
  shiftUp: boolean;
  shiftDown: boolean;
  drsToggle: boolean;
  ersCycle: boolean;
  pitLimiterToggle: boolean;
}

export interface PhysicsEnv {
  trackWetness: number; // 0..1
  airTempC: number;
  damageMultiplier: number; // 0 off, 0.45 reduced, 1.0 simulation
  pitSpeedLimitKmh: number;
  safetyCarCapKmh: number | null;
}

export const TIRE_COMPOUND_SPECS: Record<
  TireCompound,
  {
    label: string;
    short: string;
    color: string;
    dryGrip: number;
    wetGrip: number;
    wearRate: number;
    optimalTemp: number;
    tempWindow: number;
  }
> = {
  soft: {
    label: 'C5 Soft',
    short: 'S',
    color: '#EF4444',
    dryGrip: 1.14,
    wetGrip: 0.42,
    wearRate: 1.45,
    optimalTemp: 95,
    tempWindow: 22,
  },
  medium: {
    label: 'C3 Medium',
    short: 'M',
    color: '#FACC15',
    dryGrip: 1.06,
    wetGrip: 0.46,
    wearRate: 1.0,
    optimalTemp: 92,
    tempWindow: 25,
  },
  hard: {
    label: 'C1 Hard',
    short: 'H',
    color: '#F8FAFC',
    dryGrip: 0.99,
    wetGrip: 0.48,
    wearRate: 0.68,
    optimalTemp: 90,
    tempWindow: 28,
  },
  inter: {
    label: 'Intermediate',
    short: 'I',
    color: '#22C55E',
    dryGrip: 0.88,
    wetGrip: 0.92,
    wearRate: 1.1,
    optimalTemp: 75,
    tempWindow: 25,
  },
  wet: {
    label: 'Full Wet',
    short: 'W',
    color: '#3B82F6',
    dryGrip: 0.78,
    wetGrip: 1.04,
    wearRate: 1.05,
    optimalTemp: 65,
    tempWindow: 25,
  },
};

export const GEAR_RATIOS = [0, 3.35, 2.58, 2.04, 1.66, 1.38, 1.18, 1.02, 0.89];
export const REVERSE_RATIO = -3.1;
export const MAX_RPM = 15000;
export const IDLE_RPM = 4200;

export function createInitialVehicleState(
  x: number,
  y: number,
  z: number,
  heading: number,
  setup: CarSetup
): VehicleState {
  const initialTemp = TIRE_COMPOUND_SPECS[setup.tireCompound].optimalTemp - 18;
  return {
    x,
    y,
    z,
    heading,
    vx: 0,
    vz: 0,
    yawRate: 0,
    speedMs: 0,
    localForwardSpeed: 0,
    localLateralSpeed: 0,
    rpm: IDLE_RPM,
    gear: 1,
    shiftCooldown: 0,
    drsActive: false,
    drsAvailable: false,
    ersBattery: 100,
    ersMode: 'medium',
    slipstreamFactor: 0,
    fuelKg: setup.fuelLoadKg,
    tire: {
      compound: setup.tireCompound,
      wear: [0, 0, 0, 0],
      temp: [initialTemp, initialTemp, initialTemp, initialTemp],
      lockup: [0, 0, 0, 0],
    },
    damage: {
      frontWing: 0,
      rearWing: 0,
      suspensionFL: 0,
      suspensionFR: 0,
      suspensionRL: 0,
      suspensionRR: 0,
      engineTemp: 94,
      engineHealth: 1,
      punctureWheel: -1,
    },
    steerAngle: 0,
    pitchAngle: 0,
    rollAngle: 0,
    wheelRotation: 0,
    brakeGlow: 0,
    wheelSpin: 0,
    lockupIntensity: 0,
    kerbRumble: 0,
    collisionImpulse: 0,
    inPitLane: false,
    pitLimiterActive: false,
  };
}

export function computeAeroCoefficients(
  setup: CarSetup,
  specs: TeamSpecs,
  drsActive: boolean,
  damage: CarDamage,
  slipstreamFactor: number
): { downforceCoeff: number; dragCoeff: number; frontBalance: number } {
  const aeroQuality = 0.88 + (specs.aero / 100) * 0.18;
  const frontEff = (0.42 + (setup.frontWing / 50) * 0.68) * (1 - damage.frontWing * 0.45);
  const rearEff =
    (0.45 + (setup.rearWing / 50) * 0.72) *
    (1 - damage.rearWing * 0.45) *
    (drsActive ? 0.78 : 1.0);

  // Ground effect floor + wings
  const rideHeightPenalty = Math.max(0, (setup.rideHeight - 28) * 0.008);
  const floorDownforce = 1.65 * aeroQuality * (1 - rideHeightPenalty);
  const totalDownforce = (floorDownforce + frontEff * 0.95 + rearEff * 1.15) * 1.12;

  const baseDrag = 0.62 + (setup.frontWing + setup.rearWing) * 0.0042;
  const drsDragScale = drsActive ? 0.74 : 1.0;
  const slipstreamScale = 1 - slipstreamFactor * 0.17;
  const damageDrag = 1 + (damage.frontWing + damage.rearWing) * 0.14;
  const dragCoeff = baseDrag * drsDragScale * slipstreamScale * damageDrag;

  const frontBalance = frontEff / Math.max(0.1, frontEff + rearEff);
  return { downforceCoeff: totalDownforce, dragCoeff, frontBalance };
}

export function computeTireGripFactor(
  tire: TireState,
  trackWetness: number,
  surface: TrackProjection['surface'],
  punctureWheel: number
): number {
  const spec = TIRE_COMPOUND_SPECS[tire.compound];
  // Interpolate dry vs wet grip smoothly
  const wetBlend = Math.max(0, Math.min(1, trackWetness));
  const compoundGrip = spec.dryGrip * (1 - wetBlend) + spec.wetGrip * wetBlend;

  // Average thermal effectiveness across 4 tires
  let tempFactorSum = 0;
  let wearFactorSum = 0;
  for (let i = 0; i < 4; i++) {
    const dt = Math.abs(tire.temp[i] - spec.optimalTemp);
    const overheated = tire.temp[i] > spec.optimalTemp + spec.tempWindow;
    const tEff = Math.max(0.68, 1 - (dt / (spec.tempWindow * 3.1)) * (overheated ? 1.25 : 0.85));
    tempFactorSum += tEff;

    const w = tire.wear[i];
    // Cliff drop-off past 78% wear
    const wEff = w < 0.75 ? 1 - w * 0.24 : Math.max(0.42, 0.82 - (w - 0.75) * 1.6);
    wearFactorSum += wEff;
  }

  let surfaceMult = 1.0;
  if (surface === 'kerb') surfaceMult = 0.91;
  else if (surface === 'runoff') surfaceMult = 0.76;
  else if (surface === 'offtrack') surfaceMult = 0.52;
  else if (surface === 'pit') surfaceMult = 0.95;

  const punctureMult = punctureWheel >= 0 ? 0.56 : 1.0;

  return compoundGrip * (tempFactorSum * 0.25) * (wearFactorSum * 0.25) * surfaceMult * punctureMult;
}

export function computeSetupSummary(setup: CarSetup, specs: TeamSpecs): {
  topSpeedKmh: number;
  corneringRating: number;
  brakingRating: number;
  balanceLabel: string;
  tireLifeRating: number;
} {
  const aeroAvg = (setup.frontWing + setup.rearWing) * 0.5;
  const topSpeedKmh = Math.round(316 + (specs.power - 80) * 0.95 + (50 - aeroAvg) * 0.65);
  const corneringRating = Math.round(
    Math.min(99, 68 + (specs.aero - 80) * 0.65 + aeroAvg * 0.42 + (setup.frontSuspension + setup.rearSuspension) * 0.4)
  );
  const brakingRating = Math.round(Math.min(99, 72 + (setup.brakePressure - 70) * 0.7 + (setup.frontWing / 50) * 6));
  const diffWing = setup.frontWing - setup.rearWing;
  const balanceLabel =
    diffWing > 4 ? 'Oversteery (Sharp)' : diffWing < -4 ? 'Understeery (Stable)' : 'Neutral Balanced';
  const spec = TIRE_COMPOUND_SPECS[setup.tireCompound];
  const tireLifeRating = Math.round(Math.max(30, Math.min(99, 100 / spec.wearRate - setup.onThrottleDiff * 0.12)));
  return { topSpeedKmh, corneringRating, brakingRating, balanceLabel, tireLifeRating };
}

export function stepVehiclePhysics(
  state: VehicleState,
  input: VehicleInput,
  setup: CarSetup,
  specs: TeamSpecs,
  controls: ControlSettings,
  track: TrackSpline,
  env: PhysicsEnv,
  dt: number,
  allowMovement = true
): TrackProjection {
  const clampedDt = Math.min(Math.max(dt, 0.001), 0.05);
  state.collisionImpulse = Math.max(0, state.collisionImpulse - clampedDt * 4);

  const proj = track.projectPoint(state.x, state.z, undefined);
  state.inPitLane = proj.surface === 'pit';

  if (input.pitLimiterToggle) {
    state.pitLimiterActive = !state.pitLimiterActive;
  }
  if (state.inPitLane) {
    state.pitLimiterActive = true;
  }

  // DRS toggle / auto-close under braking or outside zone
  if (input.drsToggle && state.drsAvailable && proj.inDrsZone && env.trackWetness < 0.35) {
    state.drsActive = !state.drsActive;
  }
  if (!proj.inDrsZone || input.brake > 0.12 || env.trackWetness >= 0.35 || !state.drsAvailable) {
    state.drsActive = false;
  }

  // ERS mode cycle
  if (input.ersCycle) {
    const order: ErsMode[] = ['off', 'medium', 'hotlap', 'overtake'];
    const nextIdx = (order.indexOf(state.ersMode) + 1) % order.length;
    state.ersMode = order[nextIdx];
  }

  // Local basis from heading (forward = [sin(h), cos(h)], right = [-cos(h), sin(h)])
  const sinH = Math.sin(state.heading);
  const cosH = Math.cos(state.heading);
  const rightX = -cosH;
  const rightZ = sinH;

  let vForward = state.vx * sinH + state.vz * cosH;
  let vLateral = state.vx * rightX + state.vz * rightZ;
  const absSpeed = Math.hypot(vForward, vLateral);

  if (!allowMovement) {
    // On starting grid during lights countdown: allow revving engine in neutral/1st
    const targetRpm = IDLE_RPM + input.throttle * (MAX_RPM * 0.72 - IDLE_RPM);
    state.rpm += (targetRpm - state.rpm) * Math.min(1, clampedDt * 12);
    state.steerAngle += (input.steering * 0.35 - state.steerAngle) * Math.min(1, clampedDt * 10);
    state.speedMs = 0;
    state.localForwardSpeed = 0;
    state.localLateralSpeed = 0;
    state.y = proj.sample.y;
    return proj;
  }

  // Manual / Auto transmission shifting
  state.shiftCooldown = Math.max(0, state.shiftCooldown - clampedDt);
  if (controls.transmission === 'manual') {
    if (input.shiftUp && state.shiftCooldown <= 0 && state.gear < 8) {
      state.gear = state.gear === -1 ? 1 : state.gear + 1;
      state.shiftCooldown = 0.16;
    } else if (input.shiftDown && state.shiftCooldown <= 0 && state.gear > -1) {
      if (state.gear === 1 && vForward < 3) state.gear = -1;
      else if (state.gear > 1) state.gear -= 1;
      state.shiftCooldown = 0.16;
    }
  } else {
    // Automatic smart Formula sequential gearbox
    if (vForward < 1.5 && input.brake > 0.45 && input.throttle < 0.05) {
      state.gear = -1;
    } else if (state.gear <= 0 && input.throttle > 0.05) {
      state.gear = 1;
    } else if (state.gear >= 1) {
      if (state.rpm > 13400 && state.gear < 8 && state.shiftCooldown <= 0) {
        state.gear += 1;
        state.shiftCooldown = 0.14;
      } else if (state.rpm < 8600 && state.gear > 1 && state.shiftCooldown <= 0) {
        state.gear -= 1;
        state.shiftCooldown = 0.14;
      }
    }
  }

  // Mass (798 kg dry F1 car + remaining fuel)
  const massKg = 798 + Math.max(0, state.fuelKg);
  const aero = computeAeroCoefficients(setup, specs, state.drsActive, state.damage, state.slipstreamFactor);
  const tireGrip = computeTireGripFactor(state.tire, env.trackWetness, proj.surface, state.damage.punctureWheel);

  // Aerodynamic vertical downforce & longitudinal drag (N)
  const airDensity = 1.225;
  const speedSq = vForward * vForward;
  const downforceN = 0.5 * airDensity * aero.downforceCoeff * speedSq * 1.45;
  const dragN = 0.5 * airDensity * aero.dragCoeff * speedSq * 1.15;
  const normalLoadN = massKg * 9.81 + downforceN;

  // ERS power deployment & braking harvest
  let ersKw = 0;
  const ersDraw = state.ersMode === 'overtake' ? 5.2 : state.ersMode === 'hotlap' ? 3.2 : state.ersMode === 'medium' ? 1.4 : 0;
  if (input.throttle > 0.35 && state.ersBattery > 1 && state.gear >= 1 && state.fuelKg > 0.05) {
    ersKw = state.ersMode === 'overtake' ? 135 : state.ersMode === 'hotlap' ? 90 : state.ersMode === 'medium' ? 45 : 0;
    state.ersBattery = Math.max(0, state.ersBattery - ersDraw * clampedDt);
  } else if (input.brake > 0.15 && vForward > 12) {
    // MGU-K kinetic energy harvest under braking
    state.ersBattery = Math.min(100, state.ersBattery + input.brake * 6.5 * clampedDt);
  } else {
    // MGU-H light thermal trickle harvest at partial load
    state.ersBattery = Math.min(100, state.ersBattery + 0.45 * clampedDt);
  }

  // Engine RPM & torque delivery (calibrated so 1st tops ~125 km/h and 8th reaches ~355 km/h)
  const gearRatio = state.gear === -1 ? Math.abs(REVERSE_RATIO) : GEAR_RATIOS[Math.max(1, state.gear)];
  const wheelRpmFromSpeed = (Math.abs(vForward) / (2 * Math.PI * 0.36)) * 60;
  const coupledRpm = wheelRpmFromSpeed * gearRatio * 4.55;
  const targetRpm = Math.max(IDLE_RPM, Math.min(MAX_RPM, coupledRpm + input.throttle * 1200));
  state.rpm += (targetRpm - state.rpm) * Math.min(1, clampedDt * 18);

  // Engine power (kW) scaled by team power rating, RPM torque band, and engine health (~745 kW / 1000 HP total hybrid)
  const rpmNorm = Math.max(0, Math.min(1, (state.rpm - IDLE_RPM) / (MAX_RPM - IDLE_RPM)));
  const torqueBand = 0.78 + 0.32 * Math.sin(rpmNorm * Math.PI * 0.85);
  const powerScale = 0.90 + (specs.power / 100) * 0.16;
  const enginePowerKw = (710 * powerScale * torqueBand * state.damage.engineHealth + ersKw) * (state.fuelKg > 0.02 ? 1 : 0.15);

  // Convert power to tractive force (capped by rear tire slick traction with weight transfer under acceleration)
  const effectiveSpeed = Math.max(20, Math.abs(vForward));
  let driveForceN = (enginePowerKw * 1000) / effectiveSpeed;
  if (state.gear === -1) {
    driveForceN = -Math.min(7200, driveForceN * 0.45);
  }

  const rearLoadFraction = 0.62;
  const maxRearTractionN = normalLoadN * rearLoadFraction * tireGrip * 2.55;
  let requestedDriveN = driveForceN * input.throttle;

  // Traction control & wheelspin simulation
  let wheelSpin = 0;
  if (state.gear >= 1 && Math.abs(requestedDriveN) > maxRearTractionN) {
    const excessRatio = (Math.abs(requestedDriveN) - maxRearTractionN) / maxRearTractionN;
    if (controls.tractionControl === 'full') {
      requestedDriveN = Math.sign(requestedDriveN) * maxRearTractionN * 0.98;
      wheelSpin = 0.05;
    } else if (controls.tractionControl === 'medium') {
      requestedDriveN = Math.sign(requestedDriveN) * maxRearTractionN * 0.94;
      wheelSpin = Math.min(0.45, excessRatio * 0.5);
    } else {
      requestedDriveN = Math.sign(requestedDriveN) * maxRearTractionN * (0.85 - Math.min(0.25, excessRatio * 0.25));
      wheelSpin = Math.min(1, excessRatio * 1.1);
    }
  }
  state.wheelSpin = wheelSpin;

  // Braking & wheel lockup simulation
  const maxBrakeForceN = (28500 * (setup.brakePressure / 100)) * (1 + downforceN / 22000);
  let brakeForceN = input.brake * maxBrakeForceN;
  const frontLoadFraction = 0.46 + Math.min(0.18, input.brake * 0.16);
  const maxFrontBrakeGripN = normalLoadN * frontLoadFraction * tireGrip * 1.65;
  const requestedFrontBrakeN = brakeForceN * (setup.brakeBias / 100);

  let lockup = 0;
  if (input.brake > 0.15 && Math.abs(vForward) > 6 && requestedFrontBrakeN > maxFrontBrakeGripN) {
    if (controls.abs) {
      brakeForceN = (maxFrontBrakeGripN / (setup.brakeBias / 100)) * 0.96;
      lockup = 0.08;
    } else {
      lockup = Math.min(1, (requestedFrontBrakeN - maxFrontBrakeGripN) / maxFrontBrakeGripN * 1.4);
      brakeForceN *= 1 - lockup * 0.32;
    }
  }
  state.lockupIntensity = lockup;
  state.tire.lockup = [lockup, lockup, lockup * 0.35, lockup * 0.35];
  state.brakeGlow += ((input.brake > 0.2 && absSpeed > 18 ? Math.min(1, input.brake * (absSpeed / 70)) : 0) - state.brakeGlow) * Math.min(1, clampedDt * 8);

  // Rolling resistance + engine braking
  const rollingResistN = normalLoadN * (proj.surface === 'offtrack' ? 0.14 : proj.surface === 'runoff' ? 0.045 : 0.014);
  const engineBrakingN = input.throttle < 0.05 && vForward > 2 ? 1250 + state.rpm * 0.14 : 0;

  let longForceN = requestedDriveN - dragN - Math.sign(vForward || 1) * (rollingResistN + engineBrakingN);
  if (Math.abs(vForward) > 0.4) {
    longForceN -= Math.sign(vForward) * brakeForceN;
  } else if (state.gear !== -1 && input.brake > 0.1 && input.throttle < 0.05) {
    vForward = 0;
    longForceN = 0;
  }

  // Pit lane speed limiter or Safety Car speed cap
  const speedLimitKmh = state.pitLimiterActive
    ? env.pitSpeedLimitKmh
    : env.safetyCarCapKmh !== null
      ? env.safetyCarCapKmh
      : null;

  if (speedLimitKmh !== null && vForward * 3.6 > speedLimitKmh && longForceN > 0) {
    longForceN = -Math.min(8000, (vForward * 3.6 - speedLimitKmh) * 650);
  }

  const aForward = longForceN / massKg;
  vForward += aForward * clampedDt;

  // Steering & Lateral Bicycle-Model + Oversteer/Understeer Dynamics
  const speedKmh = Math.abs(vForward) * 3.6;
  // Speed-sensitive steering authority so high-speed corners are razor precise on keyboard/pad
  const speedSteerScale = 1 / (1 + Math.pow(speedKmh / 145, 1.55));
  const maxSteerRad = 0.42 * speedSteerScale + 0.055;
  const suspDamagePull = (state.damage.suspensionFL - state.damage.suspensionFR) * 0.08;
  const targetSteer = input.steering * maxSteerRad + suspDamagePull;
  const steerResponse = 10 + (setup.frontSuspension / 11) * 6;
  state.steerAngle += (targetSteer - state.steerAngle) * Math.min(1, clampedDt * steerResponse);

  // Steering assist gentle centering toward racing line when enabled
  let assistYaw = 0;
  if (controls.steeringAssist && Math.abs(vForward) > 10) {
    const desiredHeading = Math.atan2(proj.sample.tx, proj.sample.tz);
    const headingErr = normalizeAngle(desiredHeading - state.heading);
    assistYaw = headingErr * 0.45;
  }

  // Calculate lateral grip, understeer/oversteer balance from aero + diff + suspension
  const chassisGripBonus = 0.94 + (specs.chassis / 100) * 0.1;
  const maxLatAccel = (normalLoadN / massKg) * tireGrip * chassisGripBonus * 1.48;
  const wheelbaseM = 3.6;

  // Kinematic desired yaw rate from Ackermann steering
  const ackermannYaw = (vForward / wheelbaseM) * Math.tan(-state.steerAngle);
  // Differential & aero balance modifier: higher front wing & looser rear = sharper turn-in
  const diffBias =
    input.throttle > 0.2
      ? (setup.onThrottleDiff - 65) * 0.0025
      : (60 - setup.offThrottleDiff) * 0.002;
  const balanceMult = 0.88 + aero.frontBalance * 0.28 + diffBias - lockup * 0.45;
  const oversteerKick = wheelSpin * (input.steering !== 0 ? -Math.sign(input.steering) : 0) * 0.85;
  const maxYawFromGrip = maxLatAccel / Math.max(8, Math.abs(vForward));
  const clampedTargetYaw =
    Math.max(-maxYawFromGrip, Math.min(maxYawFromGrip, ackermannYaw * balanceMult)) +
    oversteerKick +
    assistYaw;

  const yawStiffness = 9.5 + (setup.rearSuspension / 11) * 3.5;
  state.yawRate += (clampedTargetYaw - state.yawRate) * Math.min(1, clampedDt * yawStiffness);
  state.heading = normalizeAngle(state.heading + state.yawRate * clampedDt);

  // Lateral slip velocity damping (realistic tire cornering stiffness)
  const corneringStiffness = 7.5 * tireGrip * (1 - wheelSpin * 0.35);
  const slipDrag = Math.min(1, corneringStiffness * clampedDt);
  vLateral *= 1 - slipDrag;
  // Centrifugal scrub when pushing past peak lateral grip
  const latAccel = Math.abs(vForward * state.yawRate);
  if (latAccel > maxLatAccel * 0.9) {
    vLateral += Math.sign(state.yawRate) * (latAccel - maxLatAccel * 0.9) * clampedDt * 0.65;
  }

  // Reconstruct world velocity from updated heading & local velocities
  const nSin = Math.sin(state.heading);
  const nCos = Math.cos(state.heading);
  const nRightX = -nCos;
  const nRightZ = nSin;

  state.vx = vForward * nSin + vLateral * nRightX;
  state.vz = vForward * nCos + vLateral * nRightZ;
  state.x += state.vx * clampedDt;
  state.z += state.vz * clampedDt;

  // Barrier collision check (soft TechPro walls beyond runoff)
  const postProj = track.projectPoint(state.x, state.z, proj.t);
  const maxLateral = postProj.sample.width * 0.5 + (postProj.surface === 'pit' ? 12.5 : 8.8);
  if (Math.abs(postProj.lateralOffset) > maxLateral) {
    const side = Math.sign(postProj.lateralOffset);
    const penetration = Math.abs(postProj.lateralOffset) - maxLateral;
    state.x -= postProj.sample.rx * side * penetration;
    state.z -= postProj.sample.rz * side * penetration;

    const normalVel = state.vx * postProj.sample.rx * side + state.vz * postProj.sample.rz * side;
    if (normalVel > 2.5) {
      // Bounce & energy absorption
      state.vx -= postProj.sample.rx * side * normalVel * 1.25;
      state.vz -= postProj.sample.rz * side * normalVel * 1.25;
      state.vx *= 0.82;
      state.vz *= 0.82;
      applyCollisionDamage(state, normalVel, side, env.damageMultiplier);
    }
  }

  state.y = postProj.sample.y;
  state.speedMs = Math.hypot(state.vx, state.vz);
  state.localForwardSpeed = vForward;
  state.localLateralSpeed = vLateral;

  // Suspension pitch/roll & kerb vibration visual dynamics
  const targetPitch = Math.max(-0.045, Math.min(0.045, -aForward * 0.0012));
  const targetRoll = Math.max(-0.05, Math.min(0.05, (vForward * state.yawRate) * 0.0014));
  state.pitchAngle += (targetPitch - state.pitchAngle) * Math.min(1, clampedDt * 10);
  state.rollAngle += (targetRoll - state.rollAngle) * Math.min(1, clampedDt * 10);
  state.wheelRotation = (state.wheelRotation + (vForward / 0.36) * clampedDt) % (Math.PI * 2);
  state.kerbRumble = postProj.surface === 'kerb' || postProj.surface === 'offtrack' ? Math.min(1, state.speedMs / 35) : 0;

  // Fuel consumption (~1.55 kg/min at full throttle)
  const fuelBurnRate = (0.008 + input.throttle * 0.024) * (state.ersMode === 'overtake' ? 1.06 : 1.0);
  state.fuelKg = Math.max(0, state.fuelKg - fuelBurnRate * clampedDt);

  // Tire thermal & wear simulation
  updateTiresAndEngine(state, input, latAccel, absSpeed, env, clampedDt);

  return postProj;
}

function updateTiresAndEngine(
  state: VehicleState,
  input: VehicleInput,
  latAccel: number,
  speedMs: number,
  env: PhysicsEnv,
  dt: number
): void {
  const spec = TIRE_COMPOUND_SPECS[state.tire.compound];
  const ambientTemp = env.airTempC + 10;
  const wetCooling = env.trackWetness * 18;
  const cornerHeat = latAccel * 0.62;
  const brakeHeat = input.brake * (speedMs * 0.24) + state.lockupIntensity * 18;
  const throttleHeat = input.throttle * (speedMs * 0.09) + state.wheelSpin * 22;
  const airCooling = (speedMs * 0.11 + wetCooling) * 0.08;

  const targetTemps = [
    ambientTemp + cornerHeat * 1.15 + brakeHeat * 1.1 - airCooling,
    ambientTemp + cornerHeat * 1.15 + brakeHeat * 1.1 - airCooling,
    ambientTemp + cornerHeat * 0.95 + throttleHeat * 1.25 - airCooling,
    ambientTemp + cornerHeat * 0.95 + throttleHeat * 1.25 - airCooling,
  ];

  // Outer tires heat slightly more during turning
  const turnSign = Math.sign(state.steerAngle);
  if (turnSign > 0) {
    targetTemps[0] += cornerHeat * 0.28;
    targetTemps[2] += cornerHeat * 0.22;
  } else if (turnSign < 0) {
    targetTemps[1] += cornerHeat * 0.28;
    targetTemps[3] += cornerHeat * 0.22;
  }

  for (let i = 0; i < 4; i++) {
    const clampedTarget = Math.max(35, Math.min(138, targetTemps[i]));
    state.tire.temp[i] += (clampedTarget - state.tire.temp[i]) * Math.min(1, dt * 0.22);

    const loadStress =
      (speedMs / 85) * 0.0012 +
      (latAccel / 40) * 0.0022 +
      (i < 2 ? state.lockupIntensity * 0.015 : state.wheelSpin * 0.012);
    const overheatPenalty = state.tire.temp[i] > spec.optimalTemp + spec.tempWindow ? 1.55 : 1.0;
    state.tire.wear[i] = Math.min(1, state.tire.wear[i] + loadStress * spec.wearRate * overheatPenalty * dt);

    // Puncture risk at extreme wear (>95%)
    if (state.tire.wear[i] > 0.96 && state.damage.punctureWheel < 0 && env.damageMultiplier > 0) {
      state.damage.punctureWheel = i;
    }
  }

  // Engine temperature & mechanical reliability
  const targetEngineTemp =
    88 +
    (state.rpm / MAX_RPM) * 26 +
    (state.ersMode === 'overtake' ? 8 : 0) +
    state.slipstreamFactor * 6 -
    (speedMs / 100) * 9;
  state.damage.engineTemp += (targetEngineTemp - state.damage.engineTemp) * Math.min(1, dt * 0.35);
  if (state.damage.engineTemp > 122 && env.damageMultiplier > 0) {
    state.damage.engineHealth = Math.max(0.55, state.damage.engineHealth - 0.015 * env.damageMultiplier * dt);
  }
}

export function applyCollisionDamage(
  state: VehicleState,
  impactSpeedMs: number,
  side: number,
  damageMultiplier: number
): void {
  state.collisionImpulse = Math.max(state.collisionImpulse, Math.min(1, impactSpeedMs / 28));
  if (damageMultiplier <= 0 || impactSpeedMs < 5) return;
  const severity = Math.min(1, ((impactSpeedMs - 5) / 30) * damageMultiplier);
  state.damage.frontWing = Math.min(1, state.damage.frontWing + severity * 0.65);
  if (side < 0) {
    state.damage.suspensionFL = Math.min(1, state.damage.suspensionFL + severity * 0.45);
  } else {
    state.damage.suspensionFR = Math.min(1, state.damage.suspensionFR + severity * 0.45);
  }
  if (impactSpeedMs > 24 && state.damage.punctureWheel < 0) {
    state.damage.punctureWheel = side < 0 ? 0 : 1;
  }
}

export function resolveCarToCarCollision(a: VehicleState, b: VehicleState, damageMultiplier: number): number {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const distSq = dx * dx + dz * dz;
  const minDist = 2.65; // car bounding radius sum (width ~2.0m, length ~5.4m approximated tightly)
  if (distSq >= minDist * minDist || distSq < 0.0001) return 0;

  const dist = Math.sqrt(distSq);
  const nx = dx / dist;
  const nz = dz / dist;
  const overlap = minDist - dist;

  a.x -= nx * overlap * 0.5;
  a.z -= nz * overlap * 0.5;
  b.x += nx * overlap * 0.5;
  b.z += nz * overlap * 0.5;

  const rvx = b.vx - a.vx;
  const rvz = b.vz - a.vz;
  const velAlongNormal = rvx * nx + rvz * nz;
  if (velAlongNormal > 0) return 0;

  const impulse = -(1 + 0.35) * velAlongNormal * 0.5;
  a.vx -= impulse * nx;
  a.vz -= impulse * nz;
  b.vx += impulse * nx;
  b.vz += impulse * nz;

  const impact = Math.abs(velAlongNormal);
  if (impact > 4) {
    applyCollisionDamage(a, impact * 0.75, nx > 0 ? 1 : -1, damageMultiplier);
    applyCollisionDamage(b, impact * 0.75, nx > 0 ? -1 : 1, damageMultiplier);
  }
  return impact;
}

export function normalizeAngle(a: number): number {
  let out = a;
  while (out > Math.PI) out -= Math.PI * 2;
  while (out < -Math.PI) out += Math.PI * 2;
  return out;
}
