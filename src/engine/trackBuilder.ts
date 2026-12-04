import * as THREE from 'three';
import type { CircuitInfo, GraphicsSettings, TimeOfDay } from '../data/types';
import type { TrackSpline } from '../sim/track';
import { isTinWrapRange } from '../sim/track';
import type { ProceduralTextureSet } from './textures';
import { TEAMS } from '../data/teams';

export interface TrackSceneRig {
  group: THREE.Group;
  startLightMats: THREE.MeshStandardMaterial[];
  racingLineMesh: THREE.Line;
  asphaltMat: THREE.MeshStandardMaterial;
  floodlightMaterials: THREE.MeshStandardMaterial[];
  dispose: () => void;
}

export function buildTrackEnvironment(
  spline: TrackSpline,
  textures: ProceduralTextureSet,
  graphics: GraphicsSettings,
  timeOfDay: TimeOfDay,
  isSoftwareGl: boolean
): TrackSceneRig {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];
  const circuit = spline.circuit;
  const samples = spline.samples;
  const n = samples.length;

  // 1. Extended Ground Terrain Plane (huge outdoor expanse matching environment theme, never floating in a void)
  const groundColor = getGroundColor(circuit.environmentTheme);
  const groundGeo = new THREE.PlaneGeometry(3400, 3400, 1, 1);
  const groundMat = new THREE.MeshStandardMaterial({
    color: groundColor,
    roughness: 0.94,
    metalness: 0.02,
  });
  const ground = new THREE.Mesh(groundGeo, groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(160, -0.32, -40);
  ground.receiveShadow = true;
  group.add(ground);
  disposables.push(groundGeo, groundMat);

  // For harbor/bayfront circuits, add reflective water expanse beside circuit
  if (circuit.environmentTheme === 'harbor' || circuit.environmentTheme === 'city') {
    const waterGeo = new THREE.PlaneGeometry(2400, 1400, 1, 1);
    const waterMat = new THREE.MeshStandardMaterial({
      color: timeOfDay === 'night' ? 0x0a1c30 : 0x0e4f73,
      roughness: 0.16,
      metalness: 0.55,
    });
    const water = new THREE.Mesh(waterGeo, waterMat);
    water.rotation.x = -Math.PI / 2;
    water.position.set(220, -0.22, 760);
    group.add(water);
    disposables.push(waterGeo, waterMat);
  }

  // 2. Main Asphalt Track Ribbon (Y = sample.y + 0.0, disjoint from runoff/ground)
  const asphaltGeo = buildRibbonGeometry(samples, -circuit.trackWidth * 0.5, circuit.trackWidth * 0.5, 0.0, 1 / 14);
  const asphaltMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.asphaltMap,
    bumpMap: textures.asphaltBump,
    bumpScale: 0.035,
    roughness: 0.72,
    metalness: 0.08,
  });
  const asphaltMesh = new THREE.Mesh(asphaltGeo, asphaltMat);
  asphaltMesh.receiveShadow = true;
  group.add(asphaltMesh);
  disposables.push(asphaltGeo, asphaltMat);

  // 3. Paved Runoff Apron Ribbon (slightly below asphalt at -0.06 to prevent Z-fighting)
  const halfW = circuit.trackWidth * 0.5;
  const runoffLeftGeo = buildRibbonGeometry(samples, -(halfW + 8.6), -halfW, -0.05, 1 / 20);
  const runoffRightGeo = buildRibbonGeometry(samples, halfW, halfW + 8.6, -0.05, 1 / 20);
  const runoffMat = new THREE.MeshStandardMaterial({
    color: circuit.environmentTheme === 'desert' ? 0x7c6f5b : 0x3b424d,
    roughness: 0.88,
    metalness: 0.04,
  });
  const runoffLeft = new THREE.Mesh(runoffLeftGeo, runoffMat);
  const runoffRight = new THREE.Mesh(runoffRightGeo, runoffMat);
  runoffLeft.receiveShadow = true;
  runoffRight.receiveShadow = true;
  group.add(runoffLeft, runoffRight);
  disposables.push(runoffLeftGeo, runoffRightGeo, runoffMat);

  // 4. Red/White Raised Kerbs along both edges (offset +0.025 on Y)
  const kerbLeftGeo = buildRibbonGeometry(samples, -(halfW + 1.55), -halfW + 0.15, 0.03, 1 / 3.5);
  const kerbRightGeo = buildRibbonGeometry(samples, halfW - 0.15, halfW + 1.55, 0.03, 1 / 3.5);
  const kerbMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.kerbMap,
    roughness: 0.65,
    metalness: 0.05,
  });
  const kerbLeft = new THREE.Mesh(kerbLeftGeo, kerbMat);
  const kerbRight = new THREE.Mesh(kerbRightGeo, kerbMat);
  group.add(kerbLeft, kerbRight);
  disposables.push(kerbLeftGeo, kerbRightGeo, kerbMat);

  // 5. Trackside TechPro / Sponsor Barriers along outer perimeter
  const barrierLeftGeo = buildWallRibbonGeometry(samples, -(halfW + 9.0), 1.25, 1 / 18, true);
  const barrierRightGeo = buildWallRibbonGeometry(samples, halfW + 9.0, 1.25, 1 / 18, false);
  const barrierMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.sponsorMap,
    roughness: 0.55,
    metalness: 0.15,
  });
  const barrierL = new THREE.Mesh(barrierLeftGeo, barrierMat);
  const barrierR = new THREE.Mesh(barrierRightGeo, barrierMat);
  group.add(barrierL, barrierR);
  disposables.push(barrierLeftGeo, barrierRightGeo, barrierMat);

  // 6. Pit Lane Road & Team Pit Garages along start/finish straight
  const pitSamples = samples.filter((s) => isTinWrapRange(s.t, circuit.pitEntryT, circuit.pitExitT));
  if (pitSamples.length > 4) {
    const pitOffset = circuit.pitSide * (halfW + 7.5);
    const pitGeo = buildOpenRibbonGeometry(pitSamples, pitOffset - 3.6, pitOffset + 3.6, 0.01, 1 / 12);
    const pitMat = new THREE.MeshStandardMaterial({
      color: 0x353b45,
      roughness: 0.78,
      metalness: 0.06,
    });
    const pitMesh = new THREE.Mesh(pitGeo, pitMat);
    pitMesh.receiveShadow = true;
    group.add(pitMesh);
    disposables.push(pitGeo, pitMat);
  }

  // Pit Building & 10 Color-Coded Team Garages
  const garageGeo = new THREE.BoxGeometry(7.2, 4.4, 8.2);
  const fasciaGeo = new THREE.BoxGeometry(0.4, 0.9, 8.0);
  disposables.push(garageGeo, fasciaGeo);
  const garageBodyMat = new THREE.MeshStandardMaterial({ color: 0x1c212b, roughness: 0.65, metalness: 0.25 });
  disposables.push(garageBodyMat);

  TEAMS.forEach((team, idx) => {
    const box = spline.getPitBoxPosition(idx);
    const sample = spline.sampleAtT(box.t);
    const gOffset = circuit.pitSide * (halfW + 15.2);
    const gx = sample.x + sample.rx * gOffset;
    const gz = sample.z + sample.rz * gOffset;

    const bldg = new THREE.Mesh(garageGeo, garageBodyMat);
    bldg.position.set(gx, sample.y + 2.2, gz);
    bldg.rotation.y = box.heading;
    bldg.castShadow = !isSoftwareGl;
    bldg.receiveShadow = true;
    group.add(bldg);

    const fasciaMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(team.primaryColor),
      roughness: 0.35,
      metalness: 0.3,
    });
    disposables.push(fasciaMat);
    const fascia = new THREE.Mesh(fasciaGeo, fasciaMat);
    fascia.position.set(
      sample.x + sample.rx * (gOffset - circuit.pitSide * 3.7),
      sample.y + 3.85,
      sample.z + sample.rz * (gOffset - circuit.pitSide * 3.7)
    );
    fascia.rotation.y = box.heading;
    group.add(fascia);
  });

  // 7. Start/Finish Checkered Line, Starting Grid Boxes & Illuminated 5-Red-Lights Gantry
  const startSample = spline.sampleAtT(0);
  const startHeading = Math.atan2(startSample.tx, startSample.tz);
  const startLineGeo = new THREE.PlaneGeometry(circuit.trackWidth, 3.2);
  const startLineMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.startGridMap,
    roughness: 0.6,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
  const startLine = new THREE.Mesh(startLineGeo, startLineMat);
  startLine.rotation.x = -Math.PI / 2;
  startLine.rotation.z = -startHeading;
  startLine.position.set(startSample.x, startSample.y + 0.03, startSample.z);
  group.add(startLine);
  disposables.push(startLineGeo, startLineMat);

  // Starting grid white U-marks (InstancedMesh for 20 slots)
  const gridMarkGeo = new THREE.PlaneGeometry(2.6, 0.35);
  const gridMarkMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
  const gridMarks = new THREE.InstancedMesh(gridMarkGeo, gridMarkMat, 20);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < 20; i++) {
    const slot = spline.getGridSlot(i + 1);
    dummy.position.set(slot.x, slot.y + 0.03, slot.z);
    dummy.rotation.set(-Math.PI / 2, 0, -slot.heading);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    gridMarks.setMatrixAt(i, dummy.matrix);
  }
  gridMarks.instanceMatrix.needsUpdate = true;
  gridMarks.computeBoundingSphere();
  group.add(gridMarks);
  disposables.push(gridMarkGeo, gridMarkMat);

  // Overhead Start Lights Gantry (tall landmark visible right from spawn!)
  const gantryGroup = new THREE.Group();
  gantryGroup.position.set(startSample.x, startSample.y, startSample.z);
  gantryGroup.rotation.y = startHeading;

  const pillarGeo = new THREE.BoxGeometry(0.9, 8.6, 1.1);
  const beamGeo = new THREE.BoxGeometry(circuit.trackWidth + 5.5, 1.6, 1.6);
  const gantryMat = new THREE.MeshStandardMaterial({ color: 0x161b24, roughness: 0.4, metalness: 0.7 });
  const accentBeamMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.35, metalness: 0.4 });
  disposables.push(pillarGeo, beamGeo, gantryMat, accentBeamMat);

  const pLeft = new THREE.Mesh(pillarGeo, gantryMat);
  pLeft.position.set(-(halfW + 2.4), 4.3, 0);
  const pRight = new THREE.Mesh(pillarGeo, gantryMat);
  pRight.position.set(halfW + 2.4, 4.3, 0);
  const beam = new THREE.Mesh(beamGeo, gantryMat);
  beam.position.set(0, 8.2, 0);
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(circuit.trackWidth + 5.6, 0.28, 1.7), accentBeamMat);
  stripe.position.set(0, 8.9, 0);
  gantryGroup.add(pLeft, pRight, beam, stripe);

  const lightPodGeo = new THREE.BoxGeometry(0.95, 1.35, 0.45);
  const bulbGeo = new THREE.CircleGeometry(0.24, 14);
  disposables.push(lightPodGeo, bulbGeo);
  const startLightMats: THREE.MeshStandardMaterial[] = [];

  for (let i = 0; i < 5; i++) {
    const pod = new THREE.Mesh(lightPodGeo, gantryMat);
    pod.position.set((i - 2) * 1.65, 6.85, 0);
    gantryGroup.add(pod);

    const bulbMat = new THREE.MeshStandardMaterial({
      color: 0x3f1212,
      emissive: 0xef4444,
      emissiveIntensity: 0,
      roughness: 0.25,
    });
    startLightMats.push(bulbMat);
    disposables.push(bulbMat);

    // Dual bulbs facing oncoming grid (car faces +Z, gantry at start line ahead of grid -> bulbs face -Z)
    const bulb1 = new THREE.Mesh(bulbGeo, bulbMat);
    bulb1.position.set((i - 2) * 1.65, 7.12, -0.25);
    bulb1.rotation.y = Math.PI;
    const bulb2 = new THREE.Mesh(bulbGeo, bulbMat);
    bulb2.position.set((i - 2) * 1.65, 6.58, -0.25);
    bulb2.rotation.y = Math.PI;
    gantryGroup.add(bulb1, bulb2);
  }
  group.add(gantryGroup);

  // 8. Grandstands & Instanced Crowd Spectators
  const standPositions = [0.96, 0.03, 0.25, 0.55, 0.78];
  const standBaseGeo = new THREE.BoxGeometry(10, 7, 46);
  const standRoofGeo = new THREE.BoxGeometry(12.5, 0.5, 48);
  const standMat = new THREE.MeshStandardMaterial({ color: 0x262d3a, roughness: 0.7, metalness: 0.2 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.45, metalness: 0.35 });
  disposables.push(standBaseGeo, standRoofGeo, standMat, roofMat);

  const crowdCountPerStand =
    graphics.crowdDensity === 'off' ? 0 : graphics.crowdDensity === 'low' ? 24 : graphics.crowdDensity === 'medium' ? 50 : 90;
  const totalCrowd = crowdCountPerStand * standPositions.length;
  const crowdGeo = new THREE.BoxGeometry(0.55, 0.95, 0.55);
  const crowdMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8 });
  const crowdInst = totalCrowd > 0 ? new THREE.InstancedMesh(crowdGeo, crowdMat, totalCrowd) : null;
  let crowdIdx = 0;
  const crowdPalette = [0xef4444, 0x3b82f6, 0xfacc15, 0xf8fafc, 0x10b981, 0xf97316];

  standPositions.forEach((tPos, sIdx) => {
    const s = spline.sampleAtT(tPos);
    const side = sIdx < 2 ? -circuit.pitSide : sIdx % 2 === 0 ? 1 : -1;
    const offset = side * (halfW + 20);
    const heading = Math.atan2(s.tx, s.tz);

    const standGroup = new THREE.Group();
    standGroup.position.set(s.x + s.rx * offset, s.y, s.z + s.rz * offset);
    standGroup.rotation.y = heading;

    const base = new THREE.Mesh(standBaseGeo, standMat);
    base.position.y = 3.5;
    base.castShadow = !isSoftwareGl;
    const roof = new THREE.Mesh(standRoofGeo, roofMat);
    roof.position.set(-side * 1.2, 8.6, 0);
    standGroup.add(base, roof);
    group.add(standGroup);

    if (crowdInst) {
      for (let c = 0; c < crowdCountPerStand; c++) {
        const row = c % 4;
        const col = Math.floor(c / 4);
        const localZ = -20 + (col / Math.max(1, Math.floor(crowdCountPerStand / 4))) * 40;
        const localX = -side * (3.2 - row * 1.4);
        const localY = 2.0 + row * 1.1;
        const cosH = Math.cos(heading);
        const sinH = Math.sin(heading);
        dummy.position.set(
          standGroup.position.x + localX * cosH + localZ * sinH,
          standGroup.position.y + localY,
          standGroup.position.z - localX * sinH + localZ * cosH
        );
        dummy.rotation.set(0, heading, 0);
        dummy.scale.set(1, 0.85 + ((c * 17) % 10) * 0.03, 1);
        dummy.updateMatrix();
        crowdInst.setMatrixAt(crowdIdx, dummy.matrix);
        crowdInst.setColorAt(crowdIdx, new THREE.Color(crowdPalette[c % crowdPalette.length]));
        crowdIdx++;
      }
    }
  });
  if (crowdInst) {
    crowdInst.instanceMatrix.needsUpdate = true;
    if (crowdInst.instanceColor) crowdInst.instanceColor.needsUpdate = true;
    crowdInst.computeBoundingSphere();
    group.add(crowdInst);
    disposables.push(crowdGeo, crowdMat);
  }

  // 9. Floodlight Towers (illuminated at Night/Sunset)
  const floodlightMaterials: THREE.MeshStandardMaterial[] = [];
  const towerPoleGeo = new THREE.CylinderGeometry(0.28, 0.45, 16, 8);
  const lampHeadGeo = new THREE.BoxGeometry(3.2, 1.1, 0.6);
  const lampMat = new THREE.MeshStandardMaterial({
    color: 0xfef9c3,
    emissive: 0xfef08a,
    emissiveIntensity: timeOfDay === 'night' ? 3.5 : timeOfDay === 'sunset' ? 1.4 : 0.05,
    roughness: 0.2,
  });
  floodlightMaterials.push(lampMat);
  disposables.push(towerPoleGeo, lampHeadGeo, lampMat);

  for (let i = 0; i < 14; i++) {
    const s = spline.sampleAtT(i / 14);
    const side = i % 2 === 0 ? 1 : -1;
    const off = side * (halfW + 13.5);
    const pole = new THREE.Mesh(towerPoleGeo, gantryMat);
    pole.position.set(s.x + s.rx * off, s.y + 8, s.z + s.rz * off);
    const lamp = new THREE.Mesh(lampHeadGeo, lampMat);
    lamp.position.set(s.x + s.rx * (off - side * 1.2), s.y + 16.2, s.z + s.rz * (off - side * 1.2));
    lamp.rotation.y = Math.atan2(s.tx, s.tz) + (side > 0 ? Math.PI / 2 : -Math.PI / 2);
    group.add(pole, lamp);
  }

  // 10. Instanced Trackside Scenery (Trees / City Towers / Alpine Ridges / Harbor Yachts)
  addThemedScenery(group, spline, circuit.environmentTheme, timeOfDay, disposables);

  // 11. Dynamic Optimal Racing Line Ribbon (toggleable via settings)
  const rlPts: THREE.Vector3[] = [];
  const rlColors: number[] = [];
  for (let i = 0; i <= n; i++) {
    const s = samples[i % n];
    rlPts.push(new THREE.Vector3(s.x + s.rx * s.optimalOffset, s.y + 0.08, s.z + s.rz * s.optimalOffset));
    const curv = Math.min(1, Math.abs(s.curvature) * 75);
    // Green on straights, amber/red in heavy braking zones
    rlColors.push(curv > 0.45 ? 0.95 : 0.15, curv > 0.72 ? 0.22 : 0.85, 0.25);
  }
  const rlGeo = new THREE.BufferGeometry().setFromPoints(rlPts);
  rlGeo.setAttribute('color', new THREE.Float32BufferAttribute(rlColors, 3));
  const rlMat = new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.72 });
  const racingLineMesh = new THREE.Line(rlGeo, rlMat);
  group.add(racingLineMesh);
  disposables.push(rlGeo, rlMat);

  return {
    group,
    startLightMats,
    racingLineMesh,
    asphaltMat,
    floodlightMaterials,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}

function addThemedScenery(
  group: THREE.Group,
  spline: TrackSpline,
  theme: CircuitInfo['environmentTheme'],
  timeOfDay: TimeOfDay,
  disposables: Array<{ dispose: () => void }>
): void {
  const halfW = spline.circuit.trackWidth * 0.5;
  const dummy = new THREE.Object3D();

  if (theme === 'city' || theme === 'harbor') {
    // High-rise skyline towers around circuit perimeter
    const count = 48;
    const bldgGeo = new THREE.BoxGeometry(1, 1, 1);
    const bldgMat = new THREE.MeshStandardMaterial({
      color: theme === 'city' ? 0x1e293b : 0xd6d3d1,
      roughness: 0.45,
      metalness: 0.35,
      emissive: timeOfDay === 'night' ? 0x1e3a5f : 0x000000,
      emissiveIntensity: timeOfDay === 'night' ? 0.55 : 0,
    });
    const inst = new THREE.InstancedMesh(bldgGeo, bldgMat, count);
    for (let i = 0; i < count; i++) {
      const s = spline.sampleAtT((i / count + 0.01) % 1);
      const side = i % 2 === 0 ? 1 : -1;
      const dist = halfW + 34 + ((i * 19) % 45);
      const h = 18 + ((i * 29) % 46);
      const w = 12 + ((i * 13) % 14);
      dummy.position.set(s.x + s.rx * side * dist, s.y + h * 0.5 - 0.5, s.z + s.rz * side * dist);
      dummy.rotation.set(0, Math.atan2(s.tx, s.tz), 0);
      dummy.scale.set(w, h, w * 0.9);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
    }
    inst.instanceMatrix.needsUpdate = true;
    inst.computeBoundingSphere();
    group.add(inst);
    disposables.push(bldgGeo, bldgMat);
  } else {
    // Composite Instanced Trees (trunks + conical/layered foliage canopies) + distant hills/ridges
    const treeCount = theme === 'desert' ? 35 : 130;
    const trunkGeo = new THREE.CylinderGeometry(0.28, 0.42, 3.2, 6);
    const crownGeo = new THREE.ConeGeometry(2.6, 6.8, 7);
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x4a3525, roughness: 0.92 });
    const crownMat = new THREE.MeshStandardMaterial({
      color: theme === 'desert' ? 0x5f7443 : theme === 'alpine' ? 0x1e4d34 : 0x2d5a32,
      roughness: 0.84,
    });
    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCount);
    const crowns = new THREE.InstancedMesh(crownGeo, crownMat, treeCount);

    for (let i = 0; i < treeCount; i++) {
      const t = ((i * 0.6180339887) % 1);
      const s = spline.sampleAtT(t);
      const side = i % 2 === 0 ? 1 : -1;
      const dist = halfW + 28 + ((i * 37) % 95);
      const scale = 0.85 + ((i * 13) % 10) * 0.06;
      const bx = s.x + s.rx * side * dist;
      const bz = s.z + s.rz * side * dist;

      // Ensure tree never lands on another section of track
      const check = spline.projectPoint(bx, bz);
      const finalDist = Math.abs(check.lateralOffset) < halfW + 18 ? dist + 65 : dist;
      const fx = s.x + s.rx * side * finalDist;
      const fz = s.z + s.rz * side * finalDist;

      dummy.position.set(fx, s.y + 1.5 * scale, fz);
      dummy.rotation.set(0, (i * 1.7) % (Math.PI * 2), 0);
      dummy.scale.setScalar(scale);
      dummy.updateMatrix();
      trunks.setMatrixAt(i, dummy.matrix);

      dummy.position.set(fx, s.y + 5.6 * scale, fz);
      dummy.updateMatrix();
      crowns.setMatrixAt(i, dummy.matrix);
      crowns.setColorAt(i, new THREE.Color().setHSL(0.32 + ((i % 5) - 2) * 0.015, 0.36, 0.24 + (i % 4) * 0.03));
    }
    trunks.instanceMatrix.needsUpdate = true;
    crowns.instanceMatrix.needsUpdate = true;
    if (crowns.instanceColor) crowns.instanceColor.needsUpdate = true;
    trunks.computeBoundingSphere();
    crowns.computeBoundingSphere();
    group.add(trunks, crowns);
    disposables.push(trunkGeo, crownGeo, trunkMat, crownMat);
  }

  // Surrounding horizon mountain/hill silhouettes so the horizon feels grounded and panoramic
  const hillCount = 18;
  const hillGeo = new THREE.ConeGeometry(140, 85, 7);
  const hillMat = new THREE.MeshStandardMaterial({
    color: theme === 'desert' ? 0x8b6f4e : theme === 'alpine' ? 0x475569 : 0x263a2e,
    roughness: 0.95,
  });
  const hills = new THREE.InstancedMesh(hillGeo, hillMat, hillCount);
  for (let i = 0; i < hillCount; i++) {
    const angle = (i / hillCount) * Math.PI * 2;
    const radius = 780 + (i % 3) * 140;
    const hScale = 0.7 + ((i * 7) % 10) * 0.14;
    dummy.position.set(160 + Math.cos(angle) * radius, 38 * hScale - 6, -40 + Math.sin(angle) * radius);
    dummy.rotation.set(0, angle, 0);
    dummy.scale.set(1.4, hScale, 1.4);
    dummy.updateMatrix();
    hills.setMatrixAt(i, dummy.matrix);
  }
  hills.instanceMatrix.needsUpdate = true;
  hills.computeBoundingSphere();
  group.add(hills);
  disposables.push(hillGeo, hillMat);
}

function getGroundColor(theme: CircuitInfo['environmentTheme']): number {
  switch (theme) {
    case 'desert':
      return 0xb69974;
    case 'alpine':
      return 0x2f5334;
    case 'forest':
      return 0x223d28;
    case 'harbor':
      return 0x48505c;
    case 'city':
      return 0x252b36;
    default:
      return 0x2f5233;
  }
}

function buildRibbonGeometry(
  samples: TrackSpline['samples'],
  leftOffset: number,
  rightOffset: number,
  yBias: number,
  uvVScale: number
): THREE.BufferGeometry {
  const n = samples.length;
  const positions = new Float32Array((n + 1) * 2 * 3);
  const uvs = new Float32Array((n + 1) * 2 * 2);
  const indices: number[] = [];

  for (let i = 0; i <= n; i++) {
    const s = samples[i % n];
    const vCoord = (i === n ? samples[n - 1].distance + 4 : s.distance) * uvVScale;
    const lx = s.x + s.rx * leftOffset;
    const lz = s.z + s.rz * leftOffset;
    const rx = s.x + s.rx * rightOffset;
    const rz = s.z + s.rz * rightOffset;
    const y = s.y + yBias;

    const vi = i * 2;
    positions[vi * 3] = lx;
    positions[vi * 3 + 1] = y;
    positions[vi * 3 + 2] = lz;

    positions[(vi + 1) * 3] = rx;
    positions[(vi + 1) * 3 + 1] = y;
    positions[(vi + 1) * 3 + 2] = rz;

    uvs[vi * 2] = 0;
    uvs[vi * 2 + 1] = vCoord;
    uvs[(vi + 1) * 2] = 1;
    uvs[(vi + 1) * 2 + 1] = vCoord;

    if (i < n) {
      const a = vi;
      const b = vi + 1;
      const c = vi + 2;
      const d = vi + 3;
      indices.push(a, b, c, b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function buildOpenRibbonGeometry(
  samples: TrackSpline['samples'],
  leftOffset: number,
  rightOffset: number,
  yBias: number,
  uvVScale: number
): THREE.BufferGeometry {
  const n = samples.length;
  const positions = new Float32Array(n * 2 * 3);
  const uvs = new Float32Array(n * 2 * 2);
  const indices: number[] = [];

  for (let i = 0; i < n; i++) {
    const s = samples[i];
    const vi = i * 2;
    positions[vi * 3] = s.x + s.rx * leftOffset;
    positions[vi * 3 + 1] = s.y + yBias;
    positions[vi * 3 + 2] = s.z + s.rz * leftOffset;

    positions[(vi + 1) * 3] = s.x + s.rx * rightOffset;
    positions[(vi + 1) * 3 + 1] = s.y + yBias;
    positions[(vi + 1) * 3 + 2] = s.z + s.rz * rightOffset;

    uvs[vi * 2] = 0;
    uvs[vi * 2 + 1] = i * uvVScale * 4;
    uvs[(vi + 1) * 2] = 1;
    uvs[(vi + 1) * 2 + 1] = i * uvVScale * 4;

    if (i < n - 1) {
      indices.push(vi, vi + 1, vi + 2, vi + 1, vi + 3, vi + 2);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function buildWallRibbonGeometry(
  samples: TrackSpline['samples'],
  offset: number,
  height: number,
  uvUScale: number,
  faceInwardRight: boolean
): THREE.BufferGeometry {
  const n = samples.length;
  const positions = new Float32Array((n + 1) * 2 * 3);
  const uvs = new Float32Array((n + 1) * 2 * 2);
  const indices: number[] = [];

  for (let i = 0; i <= n; i++) {
    const s = samples[i % n];
    const rawU = (i === n ? samples[n - 1].distance + 4 : s.distance) * uvUScale;
    const uCoord = faceInwardRight ? rawU : -rawU;
    const x = s.x + s.rx * offset;
    const z = s.z + s.rz * offset;
    const vi = i * 2;

    positions[vi * 3] = x;
    positions[vi * 3 + 1] = s.y - 0.1;
    positions[vi * 3 + 2] = z;

    positions[(vi + 1) * 3] = x;
    positions[(vi + 1) * 3 + 1] = s.y + height;
    positions[(vi + 1) * 3 + 2] = z;

    uvs[vi * 2] = uCoord;
    uvs[vi * 2 + 1] = 0;
    uvs[(vi + 1) * 2] = uCoord;
    uvs[(vi + 1) * 2 + 1] = 1;

    if (i < n) {
      if (faceInwardRight) {
        indices.push(vi, vi + 2, vi + 1, vi + 1, vi + 2, vi + 3);
      } else {
        indices.push(vi, vi + 1, vi + 2, vi + 1, vi + 3, vi + 2);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}
