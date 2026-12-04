import * as THREE from 'three';
import type { CarDamage, TireCompound } from '../data/types';
import { TIRE_COMPOUND_SPECS } from '../sim/physics';

export interface CarAppearance {
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  finish: 'gloss' | 'matte' | 'metallic';
  helmetPrimary: string;
  helmetAccent: string;
  compound: TireCompound;
}

export interface FormulaCarRig {
  root: THREE.Group;
  chassisGroup: THREE.Group;
  frontWingGroup: THREE.Group;
  rearWingGroup: THREE.Group;
  drsFlap: THREE.Mesh;
  steeringWheel: THREE.Group;
  rpmLeds: THREE.Mesh[];
  frontLeftPivot: THREE.Group;
  frontRightPivot: THREE.Group;
  wheels: THREE.Group[]; // FL, FR, RL, RR spin groups
  tireSidewallMats: THREE.MeshStandardMaterial[];
  brakeDiscMats: THREE.MeshStandardMaterial[];
  rainLightMat: THREE.MeshStandardMaterial;
  primaryMat: THREE.MeshPhysicalMaterial;
  secondaryMat: THREE.MeshStandardMaterial;
  accentMat: THREE.MeshStandardMaterial;
  helmetMat: THREE.MeshPhysicalMaterial;
  updateAppearance: (appearance: CarAppearance) => void;
  updateDynamicState: (params: {
    steerAngle: number;
    wheelRotation: number;
    pitchAngle: number;
    rollAngle: number;
    drsActive: boolean;
    brakeGlow: number;
    rpmRatio: number;
    ersActive: boolean;
    damage: CarDamage;
    compound: TireCompound;
    elapsedSec: number;
  }) => void;
}

// Shared static geometries across all 20 Formula cars to minimize VRAM & draw setup
let sharedGeos: {
  nose: THREE.ExtrudeGeometry;
  monocoque: THREE.BoxGeometry;
  sidepod: THREE.ExtrudeGeometry;
  floor: THREE.BoxGeometry;
  airbox: THREE.CylinderGeometry;
  sharkFin: THREE.BoxGeometry;
  frontWingMain: THREE.BoxGeometry;
  frontWingFlap: THREE.BoxGeometry;
  frontEndplate: THREE.BoxGeometry;
  rearWingMain: THREE.BoxGeometry;
  rearWingDrs: THREE.BoxGeometry;
  rearEndplate: THREE.BoxGeometry;
  halo: THREE.TubeGeometry;
  haloPillar: THREE.CylinderGeometry;
  tireFront: THREE.CylinderGeometry;
  tireRear: THREE.CylinderGeometry;
  rim: THREE.CylinderGeometry;
  sidewallRing: THREE.TorusGeometry;
  brakeDisc: THREE.CylinderGeometry;
  wishbone: THREE.BoxGeometry;
  helmet: THREE.SphereGeometry;
  visor: THREE.SphereGeometry;
  exhaust: THREE.CylinderGeometry;
  diffuser: THREE.BoxGeometry;
  steeringPlate: THREE.BoxGeometry;
  ledDot: THREE.BoxGeometry;
  rainLight: THREE.BoxGeometry;
  shadowPlane: THREE.PlaneGeometry;
} | null = null;

function getSharedGeometries() {
  if (sharedGeos) return sharedGeos;

  // Sculpted tapered F1 nosecone via beveled ExtrudeGeometry
  const noseShape = new THREE.Shape();
  noseShape.moveTo(-0.32, 0);
  noseShape.lineTo(0.32, 0);
  noseShape.lineTo(0.14, 1.55);
  noseShape.lineTo(-0.14, 1.55);
  noseShape.closePath();
  const nose = new THREE.ExtrudeGeometry(noseShape, {
    depth: 0.24,
    bevelEnabled: true,
    bevelThickness: 0.05,
    bevelSize: 0.04,
    bevelSegments: 2,
  });
  nose.rotateX(Math.PI / 2);

  // Undercut sculpted sidepod profile
  const podShape = new THREE.Shape();
  podShape.moveTo(0, 0);
  podShape.lineTo(0.46, 0.08);
  podShape.lineTo(0.42, 0.44);
  podShape.lineTo(0.05, 0.46);
  podShape.closePath();
  const sidepod = new THREE.ExtrudeGeometry(podShape, {
    depth: 1.95,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.03,
    bevelSegments: 2,
  });

  // Titanium Halo arch via TubeGeometry
  const haloCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.34, 0.72, -0.32),
    new THREE.Vector3(-0.32, 0.86, 0.25),
    new THREE.Vector3(0, 0.90, 0.56),
    new THREE.Vector3(0.32, 0.86, 0.25),
    new THREE.Vector3(0.34, 0.72, -0.32),
  ]);
  const halo = new THREE.TubeGeometry(haloCurve, 20, 0.034, 8, false);

  const tireFront = new THREE.CylinderGeometry(0.36, 0.36, 0.32, 20);
  tireFront.rotateZ(Math.PI / 2);
  const tireRear = new THREE.CylinderGeometry(0.37, 0.37, 0.41, 20);
  tireRear.rotateZ(Math.PI / 2);
  const rim = new THREE.CylinderGeometry(0.23, 0.23, 0.34, 14);
  rim.rotateZ(Math.PI / 2);
  const sidewallRing = new THREE.TorusGeometry(0.285, 0.016, 6, 20);
  sidewallRing.rotateY(Math.PI / 2);
  const brakeDisc = new THREE.CylinderGeometry(0.18, 0.18, 0.05, 14);
  brakeDisc.rotateZ(Math.PI / 2);

  sharedGeos = {
    nose,
    monocoque: new THREE.BoxGeometry(0.68, 0.46, 2.25),
    sidepod,
    floor: new THREE.BoxGeometry(1.56, 0.06, 3.25),
    airbox: new THREE.CylinderGeometry(0.16, 0.24, 0.42, 10),
    sharkFin: new THREE.BoxGeometry(0.04, 0.36, 1.35),
    frontWingMain: new THREE.BoxGeometry(1.92, 0.045, 0.46),
    frontWingFlap: new THREE.BoxGeometry(1.86, 0.035, 0.22),
    frontEndplate: new THREE.BoxGeometry(0.04, 0.26, 0.54),
    rearWingMain: new THREE.BoxGeometry(1.04, 0.045, 0.32),
    rearWingDrs: new THREE.BoxGeometry(1.0, 0.038, 0.22),
    rearEndplate: new THREE.BoxGeometry(0.04, 0.48, 0.48),
    halo,
    haloPillar: new THREE.CylinderGeometry(0.025, 0.028, 0.34, 8),
    tireFront,
    tireRear,
    rim,
    sidewallRing,
    brakeDisc,
    wishbone: new THREE.BoxGeometry(0.76, 0.028, 0.055),
    helmet: new THREE.SphereGeometry(0.155, 14, 12),
    visor: new THREE.SphereGeometry(0.161, 12, 8, Math.PI / 2 - 0.78, 1.56, 0.92, 0.56),
    exhaust: new THREE.CylinderGeometry(0.06, 0.07, 0.32, 10),
    diffuser: new THREE.BoxGeometry(0.95, 0.18, 0.48),
    steeringPlate: new THREE.BoxGeometry(0.28, 0.15, 0.035),
    ledDot: new THREE.BoxGeometry(0.026, 0.018, 0.012),
    rainLight: new THREE.BoxGeometry(0.07, 0.12, 0.04),
    shadowPlane: new THREE.PlaneGeometry(2.55, 5.75),
  };

  return sharedGeos;
}

export function buildFormulaCar(
  appearance: CarAppearance,
  carbonMap: THREE.Texture,
  contactShadowMap: THREE.Texture,
  castShadow: boolean
): FormulaCarRig {
  const g = getSharedGeometries();
  const root = new THREE.Group();
  const chassisGroup = new THREE.Group();
  root.add(chassisGroup);

  // Materials with realistic roughness/metalness contrast across adjacent parts
  const primaryMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(appearance.primaryColor),
    metalness: appearance.finish === 'metallic' ? 0.78 : appearance.finish === 'matte' ? 0.18 : 0.35,
    roughness: appearance.finish === 'matte' ? 0.62 : 0.18,
    clearcoat: appearance.finish === 'matte' ? 0.08 : 1.0,
    clearcoatRoughness: 0.08,
  });

  const secondaryMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(appearance.secondaryColor),
    roughness: 0.48,
    metalness: 0.25,
  });

  const accentMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(appearance.accentColor),
    roughness: 0.24,
    metalness: 0.35,
  });

  const carbonMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: carbonMap,
    roughness: 0.55,
    metalness: 0.2,
  });

  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x17191d,
    roughness: 0.86,
    metalness: 0.04,
  });

  const rimMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    roughness: 0.24,
    metalness: 0.88,
  });

  const haloMat = new THREE.MeshStandardMaterial({
    color: 0x1e242c,
    roughness: 0.32,
    metalness: 0.72,
  });

  const helmetMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(appearance.helmetPrimary),
    roughness: 0.14,
    metalness: 0.3,
    clearcoat: 1.0,
  });

  const visorMat = new THREE.MeshPhysicalMaterial({
    color: 0x0b1220,
    roughness: 0.08,
    metalness: 0.85,
  });

  const exhaustMat = new THREE.MeshStandardMaterial({
    color: 0x64748b,
    roughness: 0.28,
    metalness: 0.92,
  });

  // 1. Carbon ground-effect floor & rear diffuser
  const floorMesh = new THREE.Mesh(g.floor, carbonMat);
  floorMesh.position.set(0, 0.12, -0.1);
  floorMesh.castShadow = castShadow;
  floorMesh.receiveShadow = true;
  chassisGroup.add(floorMesh);

  const diffuser = new THREE.Mesh(g.diffuser, carbonMat);
  diffuser.position.set(0, 0.19, -2.18);
  diffuser.rotation.x = 0.22;
  chassisGroup.add(diffuser);

  // 2. Sculpted monocoque tub & beveled nosecone (car faces +Z)
  const monocoque = new THREE.Mesh(g.monocoque, primaryMat);
  monocoque.position.set(0, 0.44, -0.15);
  monocoque.castShadow = castShadow;
  chassisGroup.add(monocoque);

  const nose = new THREE.Mesh(g.nose, primaryMat);
  nose.position.set(0, 0.56, 0.95);
  nose.rotation.x = 0.07;
  nose.castShadow = castShadow;
  chassisGroup.add(nose);

  // Accent nose stripe
  const noseStripe = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.03, 1.38), accentMat);
  noseStripe.position.set(0, 0.575, 1.56);
  noseStripe.rotation.x = 0.07;
  chassisGroup.add(noseStripe);

  // 3. Undercut left & right sidepods + cooling intakes
  const leftPod = new THREE.Mesh(g.sidepod, primaryMat);
  leftPod.position.set(0.32, 0.16, -1.52);
  leftPod.castShadow = castShadow;
  chassisGroup.add(leftPod);

  const rightPod = new THREE.Mesh(g.sidepod, primaryMat);
  rightPod.scale.x = -1;
  rightPod.position.set(-0.32, 0.16, -1.52);
  rightPod.castShadow = castShadow;
  chassisGroup.add(rightPod);

  // Sidepod cooling radiator intakes (dark recessed apertures at front of pods)
  const intakeGeo = new THREE.BoxGeometry(0.36, 0.24, 0.08);
  const intakeL = new THREE.Mesh(intakeGeo, carbonMat);
  intakeL.position.set(0.54, 0.42, 0.44);
  const intakeR = new THREE.Mesh(intakeGeo, carbonMat);
  intakeR.position.set(-0.54, 0.42, 0.44);
  chassisGroup.add(intakeL, intakeR);

  // Sidepod accent trim strips + aerodynamic wing mirrors
  const leftTrim = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.11, 1.85), accentMat);
  leftTrim.position.set(0.76, 0.43, -0.55);
  chassisGroup.add(leftTrim);
  const rightTrim = leftTrim.clone();
  rightTrim.position.x = -0.76;
  chassisGroup.add(rightTrim);

  const mirrorGeo = new THREE.BoxGeometry(0.16, 0.07, 0.08);
  const mirrorL = new THREE.Mesh(mirrorGeo, primaryMat);
  mirrorL.position.set(0.49, 0.68, 0.42);
  const mirrorR = new THREE.Mesh(mirrorGeo, primaryMat);
  mirrorR.position.set(-0.49, 0.68, 0.42);
  chassisGroup.add(mirrorL, mirrorR);

  // 4. Overhead airbox roll hoop & engine cover shark fin
  const airbox = new THREE.Mesh(g.airbox, secondaryMat);
  airbox.position.set(0, 0.85, -0.55);
  airbox.rotation.x = -0.22;
  airbox.castShadow = castShadow;
  chassisGroup.add(airbox);

  const sharkFin = new THREE.Mesh(g.sharkFin, primaryMat);
  sharkFin.position.set(0, 0.84, -1.34);
  chassisGroup.add(sharkFin);

  // 5. Cockpit interior, Halo, Driver Helmet & Interactive Butterfly Steering Wheel
  const cockpitWell = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.14, 0.92), carbonMat);
  cockpitWell.position.set(0, 0.65, 0.04);
  chassisGroup.add(cockpitWell);

  const haloMesh = new THREE.Mesh(g.halo, haloMat);
  chassisGroup.add(haloMesh);

  const haloPillar = new THREE.Mesh(g.haloPillar, haloMat);
  haloPillar.position.set(0, 0.74, 0.54);
  haloPillar.rotation.x = -0.28;
  chassisGroup.add(haloPillar);

  const helmet = new THREE.Mesh(g.helmet, helmetMat);
  helmet.position.set(0, 0.79, -0.14);
  chassisGroup.add(helmet);

  const visor = new THREE.Mesh(g.visor, visorMat);
  visor.position.set(0, 0.80, -0.13);
  chassisGroup.add(visor);

  const steeringWheel = new THREE.Group();
  steeringWheel.position.set(0, 0.72, 0.36);
  steeringWheel.rotation.x = -0.32;
  const wheelPlate = new THREE.Mesh(g.steeringPlate, carbonMat);
  steeringWheel.add(wheelPlate);

  // Sculpted F1 butterfly grips + central telemetry display screen + colored rotary buttons
  const gripGeo = new THREE.BoxGeometry(0.045, 0.17, 0.045);
  const gripL = new THREE.Mesh(gripGeo, secondaryMat);
  gripL.position.set(-0.145, -0.01, 0);
  const gripR = new THREE.Mesh(gripGeo, secondaryMat);
  gripR.position.set(0.145, -0.01, 0);
  const dashScreen = new THREE.Mesh(
    new THREE.BoxGeometry(0.11, 0.065, 0.01),
    new THREE.MeshBasicMaterial({ color: 0x0ea5e9 })
  );
  dashScreen.position.set(0, 0.005, -0.02);
  const btnRed = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.022, 0.012), new THREE.MeshBasicMaterial({ color: 0xef4444 }));
  btnRed.position.set(-0.085, 0.02, -0.02);
  const btnYel = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.022, 0.012), new THREE.MeshBasicMaterial({ color: 0xfacc15 }));
  btnYel.position.set(0.085, 0.02, -0.02);
  const btnGrn = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.022, 0.012), new THREE.MeshBasicMaterial({ color: 0x22c55e }));
  btnGrn.position.set(-0.085, -0.025, -0.02);
  steeringWheel.add(gripL, gripR, dashScreen, btnRed, btnYel, btnGrn);

  const rpmLeds: THREE.Mesh[] = [];
  for (let i = 0; i < 7; i++) {
    const ledColor = i < 2 ? 0x22c55e : i < 5 ? 0xef4444 : 0x3b82f6;
    const ledMat = new THREE.MeshBasicMaterial({ color: ledColor });
    const led = new THREE.Mesh(g.ledDot, ledMat);
    led.position.set((i - 3) * 0.034, 0.058, -0.022);
    led.visible = false;
    steeringWheel.add(led);
    rpmLeds.push(led);
  }
  chassisGroup.add(steeringWheel);

  // 6. Multi-element Front Wing Assembly (can visibly bend/tilt with damage)
  const frontWingGroup = new THREE.Group();
  frontWingGroup.position.set(0, 0.16, 2.38);
  const fwMain = new THREE.Mesh(g.frontWingMain, carbonMat);
  fwMain.castShadow = castShadow;
  frontWingGroup.add(fwMain);

  const fwFlap = new THREE.Mesh(g.frontWingFlap, primaryMat);
  fwFlap.position.set(0, 0.08, -0.11);
  fwFlap.rotation.x = -0.28;
  frontWingGroup.add(fwFlap);

  const fwEndL = new THREE.Mesh(g.frontEndplate, accentMat);
  fwEndL.position.set(0.96, 0.10, -0.02);
  frontWingGroup.add(fwEndL);
  const fwEndR = fwEndL.clone();
  fwEndR.position.x = -0.96;
  frontWingGroup.add(fwEndR);
  chassisGroup.add(frontWingGroup);

  // 7. Rear Wing Assembly + Animated DRS Flap + Exhaust + Rear Rain/ERS Light
  const rearWingGroup = new THREE.Group();
  rearWingGroup.position.set(0, 0.88, -2.26);
  const rwMain = new THREE.Mesh(g.rearWingMain, secondaryMat);
  rwMain.castShadow = castShadow;
  rearWingGroup.add(rwMain);

  const drsFlap = new THREE.Mesh(g.rearWingDrs, accentMat);
  drsFlap.position.set(0, 0.14, -0.05);
  drsFlap.rotation.x = -0.35;
  rearWingGroup.add(drsFlap);

  const rwEndL = new THREE.Mesh(g.rearEndplate, primaryMat);
  rwEndL.position.set(0.52, -0.08, 0);
  rearWingGroup.add(rwEndL);
  const rwEndR = rwEndL.clone();
  rwEndR.position.x = -0.52;
  rearWingGroup.add(rwEndR);

  // Swan-neck rear wing pillar
  const rwPillar = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.45, 0.18), carbonMat);
  rwPillar.position.set(0, -0.25, 0.12);
  rearWingGroup.add(rwPillar);
  chassisGroup.add(rearWingGroup);

  const exhaust = new THREE.Mesh(g.exhaust, exhaustMat);
  exhaust.rotation.x = Math.PI / 2;
  exhaust.position.set(0, 0.44, -2.28);
  chassisGroup.add(exhaust);

  const rainLightMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xef4444,
    emissiveIntensity: 0.25,
    roughness: 0.3,
  });
  const rainLight = new THREE.Mesh(g.rainLight, rainLightMat);
  rainLight.position.set(0, 0.31, -2.41);
  chassisGroup.add(rainLight);

  // 8. Double-Wishbone Suspension Arms + 4 Wheels + Glowing Carbon Brake Discs
  const wheelCoords: Array<{ x: number; y: number; z: number; isFront: boolean; isLeft: boolean }> = [
    { x: 0.84, y: 0.36, z: 1.56, isFront: true, isLeft: true },
    { x: -0.84, y: 0.36, z: 1.56, isFront: true, isLeft: false },
    { x: 0.86, y: 0.37, z: -1.62, isFront: false, isLeft: true },
    { x: -0.86, y: 0.37, z: -1.62, isFront: false, isLeft: false },
  ];

  const frontLeftPivot = new THREE.Group();
  const frontRightPivot = new THREE.Group();
  const wheels: THREE.Group[] = [];
  const tireSidewallMats: THREE.MeshStandardMaterial[] = [];
  const brakeDiscMats: THREE.MeshStandardMaterial[] = [];

  const compoundColor = new THREE.Color(TIRE_COMPOUND_SPECS[appearance.compound].color);

  wheelCoords.forEach((wc, idx) => {
    // Upper and lower suspension wishbones attached to chassis
    const sign = wc.isLeft ? 1 : -1;
    const upperArm = new THREE.Mesh(g.wishbone, carbonMat);
    upperArm.position.set(sign * 0.48, wc.y + 0.1, wc.z);
    chassisGroup.add(upperArm);
    const lowerArm = new THREE.Mesh(g.wishbone, carbonMat);
    lowerArm.position.set(sign * 0.48, wc.y - 0.1, wc.z);
    chassisGroup.add(lowerArm);

    const pivot = idx === 0 ? frontLeftPivot : idx === 1 ? frontRightPivot : new THREE.Group();
    pivot.position.set(wc.x, wc.y, wc.z);
    root.add(pivot);

    // Glowing brake disc inside upright
    const brakeMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      emissive: 0xff4500,
      emissiveIntensity: 0,
      roughness: 0.5,
      metalness: 0.7,
    });
    brakeDiscMats.push(brakeMat);
    const disc = new THREE.Mesh(g.brakeDisc, brakeMat);
    disc.position.x = -sign * 0.16;
    pivot.add(disc);

    // Spinning wheel assembly
    const spinGroup = new THREE.Group();
    pivot.add(spinGroup);
    wheels.push(spinGroup);

    const tireMesh = new THREE.Mesh(wc.isFront ? g.tireFront : g.tireRear, tireMat);
    tireMesh.castShadow = castShadow;
    spinGroup.add(tireMesh);

    const rimMesh = new THREE.Mesh(g.rim, rimMat);
    spinGroup.add(rimMesh);

    // Compound color ring on outer sidewall
    const ringMat = new THREE.MeshStandardMaterial({
      color: compoundColor,
      roughness: 0.35,
      metalness: 0.1,
    });
    tireSidewallMats.push(ringMat);
    const ring = new THREE.Mesh(g.sidewallRing, ringMat);
    ring.position.x = sign * (wc.isFront ? 0.165 : 0.21);
    spinGroup.add(ring);
  });

  // 9. Soft Radial Contact Shadow Plane grounded at y = 0.02 (prevents floating & Z-fighting)
  const shadowMat = new THREE.MeshBasicMaterial({
    map: contactShadowMap,
    transparent: true,
    opacity: 0.62,
    depthWrite: false,
  });
  const shadowPlane = new THREE.Mesh(g.shadowPlane, shadowMat);
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.025;
  root.add(shadowPlane);

  let currentCompound = appearance.compound;

  const updateAppearance = (app: CarAppearance) => {
    primaryMat.color.set(app.primaryColor);
    primaryMat.metalness = app.finish === 'metallic' ? 0.78 : app.finish === 'matte' ? 0.18 : 0.35;
    primaryMat.roughness = app.finish === 'matte' ? 0.62 : 0.18;
    primaryMat.clearcoat = app.finish === 'matte' ? 0.08 : 1.0;
    secondaryMat.color.set(app.secondaryColor);
    accentMat.color.set(app.accentColor);
    helmetMat.color.set(app.helmetPrimary);
    const c = TIRE_COMPOUND_SPECS[app.compound].color;
    tireSidewallMats.forEach((m) => m.color.set(c));
    currentCompound = app.compound;
  };

  const updateDynamicState: FormulaCarRig['updateDynamicState'] = (p) => {
    // Steer front wheel pivots & cockpit steering wheel
    frontLeftPivot.rotation.y = -p.steerAngle;
    frontRightPivot.rotation.y = -p.steerAngle;
    steeringWheel.rotation.z = p.steerAngle * 2.2;

    // Spin all 4 wheels
    for (let i = 0; i < 4; i++) {
      wheels[i].rotation.x = p.wheelRotation;
    }

    // Chassis pitch/roll suspension articulation
    chassisGroup.rotation.x = p.pitchAngle;
    chassisGroup.rotation.z = p.rollAngle;

    // Animated DRS rear flap opening
    const targetDrsRot = p.drsActive ? -0.02 : -0.38;
    drsFlap.rotation.x += (targetDrsRot - drsFlap.rotation.x) * 0.25;

    // Glowing brake discs under hard braking
    const glow = p.brakeGlow * 2.4;
    for (let i = 0; i < 4; i++) {
      brakeDiscMats[i].emissiveIntensity = i < 2 ? glow : glow * 0.65;
    }

    // Steering wheel RPM LED strip
    const litCount = Math.floor(Math.max(0, (p.rpmRatio - 0.55) / 0.45) * rpmLeds.length);
    for (let i = 0; i < rpmLeds.length; i++) {
      rpmLeds[i].visible = i < litCount;
    }

    // Rear blinking rain/ERS harvest light
    const blink = p.ersActive ? (Math.sin(p.elapsedSec * 22) > 0 ? 1.8 : 0.2) : 0.25;
    rainLightMat.emissiveIntensity = blink;

    // Visible structural damage on front & rear wings
    if (p.damage.frontWing > 0.85) {
      frontWingGroup.visible = false;
    } else {
      frontWingGroup.visible = true;
      frontWingGroup.rotation.z = p.damage.frontWing * 0.24;
      frontWingGroup.rotation.y = p.damage.frontWing * 0.14;
    }
    rearWingGroup.rotation.z = p.damage.rearWing * 0.16;

    // Update tire compound ring color if pitted for new tires
    if (p.compound !== currentCompound) {
      currentCompound = p.compound;
      const c = TIRE_COMPOUND_SPECS[p.compound].color;
      tireSidewallMats.forEach((m) => m.color.set(c));
    }
  };

  return {
    root,
    chassisGroup,
    frontWingGroup,
    rearWingGroup,
    drsFlap,
    steeringWheel,
    rpmLeds,
    frontLeftPivot,
    frontRightPivot,
    wheels,
    tireSidewallMats,
    brakeDiscMats,
    rainLightMat,
    primaryMat,
    secondaryMat,
    accentMat,
    helmetMat,
    updateAppearance,
    updateDynamicState,
  };
}
