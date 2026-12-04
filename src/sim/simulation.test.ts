import test from 'node:test';
import assert from 'node:assert/strict';
import { CIRCUITS } from '../data/circuits';
import { TEAMS, DRIVERS } from '../data/teams';
import { createNewCareer, DEFAULT_SETTINGS, DEFAULT_SETUP } from '../data/storage';
import { TrackSpline } from './track';
import {
  computeAeroCoefficients,
  computeTireGripFactor,
  createInitialVehicleState,
  resolveCarToCarCollision,
  stepVehiclePhysics,
} from './physics';
import {
  applyRaceToCareer,
  awardRacePoints,
  evaluateRaceFlagForIncident,
  evaluateTrackLimitsPenalty,
  formatLapTime,
  getSortedDriverStandings,
} from './championship';
import type { RaceResultEntry } from '../data/types';

test('TrackSpline builds closed loop with accurate grid slots and projection', () => {
  const circuit = CIRCUITS[0];
  const spline = new TrackSpline(circuit, 360);
  assert.ok(spline.totalLength > 800, 'Track length should be > 800m');
  assert.equal(spline.samples.length, 360);

  const p1 = spline.getGridSlot(1);
  const p2 = spline.getGridSlot(2);
  const proj1 = spline.projectPoint(p1.x, p1.z, p1.t);
  assert.equal(proj1.surface, 'asphalt');
  assert.ok(Math.hypot(p1.x - p2.x, p1.z - p2.z) > 6, 'Grid slots should be spaced apart');
});

test('Vehicle physics accelerates realistically, engages DRS drag reduction, and deploys ERS', () => {
  const spline = new TrackSpline(CIRCUITS[0], 360);
  const slot = spline.getGridSlot(1);
  const car = createInitialVehicleState(slot.x, slot.y, slot.z, slot.heading, DEFAULT_SETUP);
  const specs = TEAMS[0].specs;

  // Step 4 seconds of full throttle
  for (let i = 0; i < 200; i++) {
    stepVehiclePhysics(
      car,
      {
        throttle: 1,
        brake: 0,
        steering: 0,
        shiftUp: false,
        shiftDown: false,
        drsToggle: false,
        ersCycle: false,
        pitLimiterToggle: false,
      },
      DEFAULT_SETUP,
      specs,
      DEFAULT_SETTINGS.controls,
      spline,
      { trackWetness: 0, airTempC: 24, damageMultiplier: 1, pitSpeedLimitKmh: 80, safetyCarCapKmh: null },
      0.02,
      true
    );
  }

  assert.ok(car.speedMs * 3.6 > 160, `Expected >160 km/h after 4s full throttle, got ${(car.speedMs * 3.6).toFixed(1)}`);
  assert.ok(car.gear >= 3, `Expected gear >= 3, got ${car.gear}`);
  assert.ok(car.fuelKg < DEFAULT_SETUP.fuelLoadKg, 'Fuel should be consumed under throttle');
  assert.ok(car.ersBattery < 100, 'ERS battery should deploy under medium mode');

  const aeroClosed = computeAeroCoefficients(DEFAULT_SETUP, specs, false, car.damage, 0);
  const aeroDrs = computeAeroCoefficients(DEFAULT_SETUP, specs, true, car.damage, 0);
  assert.ok(aeroDrs.dragCoeff < aeroClosed.dragCoeff * 0.85, 'DRS must significantly reduce aerodynamic drag');
});

test('Wet track reduces slick tire grip while full wet tires outperform slicks in heavy rain', () => {
  const drySoft = computeTireGripFactor(
    { compound: 'soft', wear: [0, 0, 0, 0], temp: [95, 95, 95, 95], lockup: [0, 0, 0, 0] },
    0,
    'asphalt',
    -1
  );
  const wetSoft = computeTireGripFactor(
    { compound: 'soft', wear: [0, 0, 0, 0], temp: [95, 95, 95, 95], lockup: [0, 0, 0, 0] },
    0.9,
    'asphalt',
    -1
  );
  const wetFullWet = computeTireGripFactor(
    { compound: 'wet', wear: [0, 0, 0, 0], temp: [65, 65, 65, 65], lockup: [0, 0, 0, 0] },
    0.9,
    'asphalt',
    -1
  );
  assert.ok(wetSoft < drySoft * 0.6, 'Slick tires must lose major grip on wet track');
  assert.ok(wetFullWet > wetSoft * 1.4, 'Full wet tires must greatly outperform slicks in rain');
});

test('Car-to-car collision separates overlapping vehicles and inflicts measurable damage', () => {
  const a = createInitialVehicleState(0, 0, 0, 0, DEFAULT_SETUP);
  const b = createInitialVehicleState(0, 0, 1.5, 0, DEFAULT_SETUP);
  a.vz = 30;
  b.vz = 5;
  const impact = resolveCarToCarCollision(a, b, 1.0);
  assert.ok(impact > 20);
  assert.ok(a.damage.frontWing > 0, 'Heavy collision should inflict front wing damage');
  assert.ok(Math.hypot(b.x - a.x, b.z - a.z) >= 2.6, 'Cars should be pushed apart');
});

test('Championship scoring, fastest lap bonus, career progression, and track limits work accurately', () => {
  const mockResults: RaceResultEntry[] = DRIVERS.slice(0, 12).map((d, i) => ({
    position: i + 1,
    driverId: d.id,
    driverName: d.name,
    shortCode: d.shortCode,
    teamId: d.teamId,
    teamName: TEAMS[0].shortName,
    teamColor: TEAMS[0].primaryColor,
    isPlayer: i === 0,
    lapsCompleted: 5,
    totalTimeMs: 420000 + i * 2500,
    bestLapMs: i === 2 ? 81200 : 83500 + i * 300,
    gapSec: i * 2.5,
    points: 0,
    pitStops: 1,
    tireCompound: 'medium',
    penaltySec: 0,
    dnf: false,
    fastestLap: false,
  }));

  const scored = awardRacePoints(mockResults, 'grand-prix');
  assert.equal(scored[0].points, 25);
  assert.equal(scored[2].points, 16, '3rd place (15) + fastest lap bonus (+1) = 16');
  assert.equal(scored[10].points, 0, '11th place scores 0 points');

  const career = createNewCareer('Alex Mercer', 'MER', 24, TEAMS[0].id);
  const updated = applyRaceToCareer(career, CIRCUITS[0].id, mockResults, 'grand-prix', 1);
  assert.equal(updated.stats.wins, 1);
  assert.equal(updated.stats.poles, 1);
  assert.equal(updated.currentRound, 1);
  const sorted = getSortedDriverStandings(updated);
  assert.equal(sorted[0].isPlayer, true);

  const pen = evaluateTrackLimitsPenalty(4, 'standard');
  assert.equal(pen.addPenaltySec, 5);

  const flag = evaluateRaceFlagForIncident(0.9, 'green');
  assert.equal(flag?.flag, 'sc');
  assert.equal(formatLapTime(82345), '1:22.345');
});
