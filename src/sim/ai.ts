import type { DriverInfo, TeamSpecs, TireCompound } from '../data/types';
import type { TrackSpline } from './track';
import { normalizeAngle, type VehicleInput, type VehicleState } from './physics';

export interface AiDriverBrain {
  driver: DriverInfo;
  specs: TeamSpecs;
  preferredOffset: number;
  overtakeBias: number;
  mistakeTimer: number;
  mistakeSteerBias: number;
  targetCompound: TireCompound;
  pitRequested: boolean;
  skillScalar: number;
}

export function createAiBrain(driver: DriverInfo, specs: TeamSpecs, difficulty: number): AiDriverBrain {
  // Difficulty 60..110 maps cleanly onto pace multiplier 0.76..1.05
  const diffNorm = (difficulty - 60) / 50;
  const driverFactor = (driver.skill - 80) / 100;
  const carFactor = ((specs.power + specs.aero + specs.chassis) / 3 - 85) / 100;
  const skillScalar = Math.max(0.72, Math.min(1.08, 0.78 + diffNorm * 0.24 + driverFactor * 0.45 + carFactor * 0.35));

  return {
    driver,
    specs,
    preferredOffset: 0,
    overtakeBias: 0,
    mistakeTimer: 0,
    mistakeSteerBias: 0,
    targetCompound: 'medium',
    pitRequested: false,
    skillScalar,
  };
}

export interface NearbyCarInfo {
  x: number;
  z: number;
  vx: number;
  vz: number;
  trackT: number;
  lateralOffset: number;
  speedMs: number;
}

export function computeAiInput(
  brain: AiDriverBrain,
  state: VehicleState,
  track: TrackSpline,
  currentT: number,
  currentLateral: number,
  nearbyCars: NearbyCarInfo[],
  trackWetness: number,
  safetyCarCapKmh: number | null,
  dt: number,
  seedPhase: number
): VehicleInput {
  // Pit decision logic when tires wear past 72% or wrong weather tires
  const avgWear = (state.tire.wear[0] + state.tire.wear[1] + state.tire.wear[2] + state.tire.wear[3]) * 0.25;
  if (trackWetness > 0.65 && state.tire.compound !== 'wet') {
    brain.pitRequested = true;
    brain.targetCompound = 'wet';
  } else if (trackWetness > 0.3 && trackWetness <= 0.65 && state.tire.compound !== 'inter') {
    brain.pitRequested = true;
    brain.targetCompound = 'inter';
  } else if (trackWetness <= 0.2 && (state.tire.compound === 'inter' || state.tire.compound === 'wet')) {
    brain.pitRequested = true;
    brain.targetCompound = 'medium';
  } else if (avgWear > 0.74 || state.damage.frontWing > 0.55 || state.damage.punctureWheel >= 0) {
    brain.pitRequested = true;
    brain.targetCompound = avgWear > 0.8 ? 'hard' : 'medium';
  }

  // Look ahead along track spline proportionally to speed
  const lookAheadMeters = Math.max(18, Math.min(68, state.speedMs * 0.85));
  const lookAheadT = (currentT + lookAheadMeters / track.totalLength) % 1;
  const farLookT = (currentT + Math.min(130, lookAheadMeters * 2.1) / track.totalLength) % 1;

  const nearSample = track.sampleAtT(lookAheadT);
  const farSample = track.sampleAtT(farLookT);

  // Determine target lateral offset: racing line + overtaking/defending + pit entry
  let targetLateral = nearSample.optimalOffset;

  // Check nearby cars ahead for overtaking or collision avoidance
  let carBlockingAhead = false;
  let desiredOffsetShift = 0;
  for (const other of nearbyCars) {
    const dx = other.x - state.x;
    const dz = other.z - state.z;
    const dist = Math.hypot(dx, dz);
    if (dist > 28 || dist < 0.5) continue;

    // Is other car ahead in our heading direction?
    const sinH = Math.sin(state.heading);
    const cosH = Math.cos(state.heading);
    const forwardDot = dx * sinH + dz * cosH;
    const latDiff = other.lateralOffset - currentLateral;

    if (forwardDot > 2 && forwardDot < 24 && Math.abs(latDiff) < 3.4) {
      carBlockingAhead = true;
      // Pick the side with more room on track
      const roomRight = nearSample.width * 0.42 - other.lateralOffset;
      const roomLeft = other.lateralOffset + nearSample.width * 0.42;
      const overtakeSide = roomRight > roomLeft ? 1 : -1;
      desiredOffsetShift = overtakeSide * (3.6 + brain.driver.aggression * 1.2);
      break;
    }
  }

  brain.overtakeBias += (desiredOffsetShift - brain.overtakeBias) * Math.min(1, dt * 3.5);
  targetLateral = Math.max(
    -nearSample.width * 0.42,
    Math.min(nearSample.width * 0.42, targetLateral + brain.overtakeBias)
  );

  // If requesting pit and nearing pit entry, pull smoothly toward pit side
  if (brain.pitRequested) {
    const distToPit = ((track.circuit.pitEntryT - currentT) % 1 + 1) % 1;
    if (distToPit < 0.08 || state.inPitLane) {
      targetLateral = track.circuit.pitSide * (nearSample.width * 0.5 + 7.2);
    }
  }

  // Occasional realistic human mistake (rare momentary wide apex or brake lock)
  if (brain.mistakeTimer > 0) {
    brain.mistakeTimer -= dt;
  } else {
    const mistakeChance = (1 - brain.driver.consistency) * 0.03 * dt;
    const pseudoRand = Math.abs(Math.sin(seedPhase * 12.9898 + brain.driver.number * 78.233)) % 1;
    if (pseudoRand < mistakeChance && state.speedMs > 40) {
      brain.mistakeTimer = 0.55;
      brain.mistakeSteerBias = (pseudoRand > mistakeChance * 0.5 ? 1 : -1) * 0.16;
    }
  }

  // Steer toward world target point
  const targetX = nearSample.x + nearSample.rx * targetLateral;
  const targetZ = nearSample.z + nearSample.rz * targetLateral;
  const desiredHeading = Math.atan2(targetX - state.x, targetZ - state.z);
  const headingErr = normalizeAngle(desiredHeading - state.heading);

  // In physics.ts, positive steer turns right (negative yawRate), so invert headingErr sign
  const rawSteer = -headingErr * 2.4 + (brain.mistakeTimer > 0 ? brain.mistakeSteerBias : 0);
  const steering = Math.max(-1, Math.min(1, rawSteer));

  // Corner speed estimation from upcoming curvature (a_lat = v^2 * |k| => v = sqrt(a_lat / |k|))
  const maxCurv = Math.max(Math.abs(nearSample.curvature), Math.abs(farSample.curvature) * 1.15);
  const wetSkillMod = 1 - trackWetness * (0.34 - (brain.driver.wetSkill - 75) * 0.004);
  const cornerGripAccel = 34 * brain.skillScalar * wetSkillMod;
  let targetSpeedMs = maxCurv > 0.0012 ? Math.sqrt(cornerGripAccel / maxCurv) : 96 * brain.skillScalar;
  targetSpeedMs = Math.min(97 * brain.skillScalar, Math.max(20, targetSpeedMs));

  if (state.inPitLane) {
    targetSpeedMs = Math.min(targetSpeedMs, (track.circuit.pitSpeedLimitKmh - 2) / 3.6);
  }
  if (safetyCarCapKmh !== null) {
    targetSpeedMs = Math.min(targetSpeedMs, (safetyCarCapKmh - 4) / 3.6);
  }
  if (carBlockingAhead && Math.abs(brain.overtakeBias) < 1.5) {
    targetSpeedMs *= 0.88;
  }

  let throttle = 0;
  let brake = 0;
  const speedDiff = targetSpeedMs - state.speedMs;
  if (speedDiff > 1.5) {
    throttle = Math.min(1, 0.55 + speedDiff * 0.09);
    brake = 0;
  } else if (speedDiff < -3.0) {
    throttle = 0;
    brake = Math.min(1, (-speedDiff - 2.0) * 0.075);
  } else {
    throttle = 0.45;
    brake = 0;
  }

  // AI activates DRS when eligible on straights
  const drsToggle = state.drsAvailable && !state.drsActive && throttle > 0.8 && Math.abs(steering) < 0.25;

  return {
    throttle,
    brake,
    steering,
    shiftUp: false,
    shiftDown: false,
    drsToggle,
    ersCycle: false,
    pitLimiterToggle: false,
  };
}
