import * as THREE from 'three';
import type { ProceduralTextureSet } from './textures';
import type { FurnitureProp, LevelConfig } from './types';

export interface CrocodileRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  headGroup: THREE.Group;
  jaw: THREE.Group;
  leftEyelid: THREE.Mesh;
  rightEyelid: THREE.Mesh;
  leftPupil: THREE.Mesh;
  rightPupil: THREE.Mesh;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  tailSegments: THREE.Group[];
  contactShadow: THREE.Mesh;
  setExpression: (mode: 'normal' | 'sleep' | 'shocked' | 'sneaky' | 'happy') => void;
}

export interface SapwaRig {
  root: THREE.Group;
  headGroup: THREE.Group;
  jaw: THREE.Group;
  tongue: THREE.Mesh;
  capGroup: THREE.Group;
  chainGroup: THREE.Group;
  segments: THREE.Group[];
  alertExclaim: THREE.Group;
  alertQuestion: THREE.Group;
  contactShadow: THREE.Mesh;
}

export interface MoonKeyRig {
  id: string;
  root: THREE.Group;
  keyBody: THREE.Group;
  ring: THREE.Mesh;
  collected: boolean;
  baseX: number;
  baseZ: number;
}

export interface ExitDoorRig {
  root: THREE.Group;
  doorLeafPivot: THREE.Group;
  lockGems: THREE.Mesh[];
  beaconLight: THREE.PointLight;
  beaconRing: THREE.Mesh;
  unlocked: boolean;
}

export interface LevelSceneRig {
  root: THREE.Group;
  moonKeys: MoonKeyRig[];
  exitDoor: ExitDoorRig;
  windowShutterLeft: THREE.Group;
  windowShutterRight: THREE.Group;
  hideMarkers: THREE.Mesh[];
  bedPos: { x: number; z: number } | null;
  dispose: () => void;
}

// ============================================================================
// CHARACTER A: CUTE GREEN CARTOON CROCODILE (Composite 12+ Part Rig)
// ============================================================================
export function createCrocodileRig(textures: ProceduralTextureSet): CrocodileRig {
  const root = new THREE.Group();

  // Contact shadow disc grounded at y = 0.015
  const shadowGeo = new THREE.CircleGeometry(0.68, 24);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: textures.contactShadow,
    transparent: true,
    opacity: 0.48,
    depthWrite: false,
  });
  const contactShadow = new THREE.Mesh(shadowGeo, shadowMat);
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.018;
  root.add(contactShadow);

  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const greenSkinMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.crocScale,
    roughness: 0.58,
    metalness: 0.04,
  });
  const bellyMat = new THREE.MeshStandardMaterial({
    color: 0xffe885,
    roughness: 0.72,
    metalness: 0.0,
  });
  const pajamaMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.starPajama,
    roughness: 0.82,
    metalness: 0.0,
  });
  const eyeWhiteMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.14,
    metalness: 0.05,
  });
  const pupilMat = new THREE.MeshStandardMaterial({
    color: 0x111528,
    roughness: 0.08,
    metalness: 0.1,
  });
  const eyelidMat = new THREE.MeshStandardMaterial({
    color: 0x3ec45f,
    roughness: 0.55,
  });
  const toothMat = new THREE.MeshStandardMaterial({
    color: 0xfffdf2,
    roughness: 0.25,
  });
  const ridgeMat = new THREE.MeshStandardMaterial({
    color: 0x269947,
    roughness: 0.5,
  });

  // Torso (cozy starry pajama shirt + exposed ribbed belly collar)
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.33, 0.42, 10, 18), pajamaMat);
  torso.position.set(0, 0.72, 0);
  torso.scale.set(1.05, 1.0, 0.92);
  torso.castShadow = true;
  torso.receiveShadow = true;
  bodyPivot.add(torso);

  // Cute pajama collar trim
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.055, 10, 20), bellyMat);
  collar.rotation.x = Math.PI / 2;
  collar.position.set(0, 1.04, 0.02);
  bodyPivot.add(collar);

  // Yellow ribbed belly patch peeking at bottom front
  const bellyPatch = new THREE.Mesh(new THREE.SphereGeometry(0.26, 14, 12), bellyMat);
  bellyPatch.scale.set(0.88, 1.1, 0.55);
  bellyPatch.position.set(0, 0.68, 0.21);
  bodyPivot.add(bellyPatch);

  // Head Group
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.18, 0.06);
  bodyPivot.add(headGroup);

  // Main cranium
  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.32, 18, 16), greenSkinMat);
  cranium.scale.set(1.05, 0.92, 1.0);
  cranium.castShadow = true;
  headGroup.add(cranium);

  // Cute rounded cartoon crocodile snout (+Z forward)
  const upperSnout = new THREE.Mesh(new THREE.CapsuleGeometry(0.18, 0.32, 10, 16), greenSkinMat);
  upperSnout.rotation.x = Math.PI / 2;
  upperSnout.scale.set(1.18, 1.0, 0.78);
  upperSnout.position.set(0, -0.02, 0.34);
  upperSnout.castShadow = true;
  headGroup.add(upperSnout);

  // Raised nostrils at snout tip
  for (const side of [-1, 1]) {
    const nostrilBump = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 10), greenSkinMat);
    nostrilBump.position.set(side * 0.1, 0.08, 0.52);
    headGroup.add(nostrilBump);
    const nostrilHole = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 8), pupilMat);
    nostrilHole.position.set(side * 0.1, 0.095, 0.56);
    headGroup.add(nostrilHole);
  }

  // Hinged Lower Jaw + cute teeth
  const jaw = new THREE.Group();
  jaw.position.set(0, -0.1, 0.12);
  headGroup.add(jaw);

  const lowerSnout = new THREE.Mesh(new THREE.CapsuleGeometry(0.14, 0.28, 8, 14), bellyMat);
  lowerSnout.rotation.x = Math.PI / 2;
  lowerSnout.scale.set(1.12, 1.0, 0.6);
  lowerSnout.position.set(0, -0.02, 0.2);
  jaw.add(lowerSnout);

  for (const side of [-1, 1]) {
    for (let t = 0; t < 2; t++) {
      const tooth = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.08, 6), toothMat);
      tooth.position.set(side * (0.14 - t * 0.02), 0.05, 0.18 + t * 0.14);
      jaw.add(tooth);
    }
  }

  // Big Expressive Cartoon Eyes!
  const makeEye = (side: number) => {
    const eyeSocket = new THREE.Group();
    eyeSocket.position.set(side * 0.16, 0.21, 0.16);
    headGroup.add(eyeSocket);

    const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.145, 16, 14), eyeWhiteMat);
    eyeSocket.add(sclera);

    const iris = new THREE.Mesh(
      new THREE.SphereGeometry(0.085, 12, 12),
      new THREE.MeshStandardMaterial({ color: 0xf4a261, roughness: 0.15 }),
    );
    iris.position.set(0, 0, 0.095);
    eyeSocket.add(iris);

    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.055, 12, 12), pupilMat);
    pupil.position.set(0, 0, 0.125);
    eyeSocket.add(pupil);

    const catchlight = new THREE.Mesh(
      new THREE.SphereGeometry(0.022, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xffffff }),
    );
    catchlight.position.set(0.03, 0.04, 0.155);
    eyeSocket.add(catchlight);

    const eyelid = new THREE.Mesh(
      new THREE.SphereGeometry(0.155, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55),
      eyelidMat,
    );
    eyelid.rotation.x = -0.75;
    eyeSocket.add(eyelid);

    return { pupil, eyelid };
  };

  const leftEye = makeEye(-1);
  const rightEye = makeEye(1);

  // Arms (pajama sleeve + cute green paw)
  const makeArm = (side: number) => {
    const arm = new THREE.Group();
    arm.position.set(side * 0.36, 0.92, 0.02);
    const sleeve = new THREE.Mesh(new THREE.CapsuleGeometry(0.095, 0.22, 8, 12), pajamaMat);
    sleeve.position.set(side * 0.05, -0.14, 0);
    sleeve.rotation.z = side * 0.28;
    sleeve.castShadow = true;
    arm.add(sleeve);

    const paw = new THREE.Mesh(new THREE.SphereGeometry(0.095, 10, 10), greenSkinMat);
    paw.position.set(side * 0.1, -0.3, 0.04);
    arm.add(paw);
    bodyPivot.add(arm);
    return arm;
  };
  const leftArm = makeArm(-1);
  const rightArm = makeArm(1);

  // Legs (green stubby legs + cute feet)
  const makeLeg = (side: number) => {
    const leg = new THREE.Group();
    leg.position.set(side * 0.19, 0.34, 0);
    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.18, 8, 12), greenSkinMat);
    thigh.position.set(0, -0.14, 0);
    thigh.castShadow = true;
    leg.add(thigh);

    const foot = new THREE.Mesh(new THREE.CapsuleGeometry(0.095, 0.16, 8, 12), greenSkinMat);
    foot.rotation.x = Math.PI / 2;
    foot.position.set(0, -0.27, 0.09);
    foot.castShadow = true;
    leg.add(foot);
    bodyPivot.add(leg);
    return leg;
  };
  const leftLeg = makeLeg(-1);
  const rightLeg = makeLeg(1);

  // Segmented Wagging Tail with dorsal cartoon ridges!
  const tailSegments: THREE.Group[] = [];
  let tailParent: THREE.Object3D = bodyPivot;
  const tailRadii = [0.19, 0.14, 0.095];
  for (let i = 0; i < 3; i++) {
    const seg = new THREE.Group();
    if (i === 0) seg.position.set(0, 0.42, -0.26);
    else seg.position.set(0, -0.02, -0.28);

    const tailMesh = new THREE.Mesh(
      new THREE.CapsuleGeometry(tailRadii[i], 0.22, 8, 12),
      greenSkinMat,
    );
    tailMesh.rotation.x = Math.PI / 2;
    tailMesh.position.set(0, 0, -0.13);
    tailMesh.castShadow = true;
    seg.add(tailMesh);

    const ridge = new THREE.Mesh(new THREE.ConeGeometry(0.055 - i * 0.01, 0.12, 5), ridgeMat);
    ridge.position.set(0, tailRadii[i] + 0.02, -0.13);
    seg.add(ridge);

    tailParent.add(seg);
    tailSegments.push(seg);
    tailParent = seg;
  }

  const setExpression = (mode: 'normal' | 'sleep' | 'shocked' | 'sneaky' | 'happy') => {
    if (mode === 'sleep') {
      leftEye.eyelid.rotation.x = 0.22;
      rightEye.eyelid.rotation.x = 0.22;
      leftEye.pupil.scale.setScalar(0.8);
      rightEye.pupil.scale.setScalar(0.8);
      jaw.rotation.x = 0.08;
    } else if (mode === 'shocked') {
      leftEye.eyelid.rotation.x = -1.25;
      rightEye.eyelid.rotation.x = -1.25;
      leftEye.pupil.scale.setScalar(0.55);
      rightEye.pupil.scale.setScalar(0.55);
      jaw.rotation.x = 0.48;
    } else if (mode === 'sneaky') {
      leftEye.eyelid.rotation.x = -0.35;
      rightEye.eyelid.rotation.x = -0.35;
      leftEye.pupil.scale.setScalar(1.0);
      rightEye.pupil.scale.setScalar(1.0);
      jaw.rotation.x = 0.04;
    } else if (mode === 'happy') {
      leftEye.eyelid.rotation.x = -1.0;
      rightEye.eyelid.rotation.x = -1.0;
      leftEye.pupil.scale.setScalar(1.2);
      rightEye.pupil.scale.setScalar(1.2);
      jaw.rotation.x = 0.34;
    } else {
      leftEye.eyelid.rotation.x = -0.78;
      rightEye.eyelid.rotation.x = -0.78;
      leftEye.pupil.scale.setScalar(1.0);
      rightEye.pupil.scale.setScalar(1.0);
      jaw.rotation.x = 0.08;
    }
  };

  setExpression('normal');

  return {
    root,
    bodyPivot,
    headGroup,
    jaw,
    leftEyelid: leftEye.eyelid,
    rightEyelid: rightEye.eyelid,
    leftPupil: leftEye.pupil,
    rightPupil: rightEye.pupil,
    leftArm,
    rightArm,
    leftLeg,
    rightLeg,
    tailSegments,
    contactShadow,
    setExpression,
  };
}

// ============================================================================
// CHARACTER B: SAPWA – GANGSTER SNAKE (Black Cap, Sunglasses, 24K Gold Chain!)
// ============================================================================
export function createSapwaRig(textures: ProceduralTextureSet): SapwaRig {
  const root = new THREE.Group();

  const shadowMat = new THREE.MeshBasicMaterial({
    map: textures.contactShadow,
    transparent: true,
    opacity: 0.52,
    depthWrite: false,
  });
  const contactShadow = new THREE.Mesh(new THREE.CircleGeometry(0.85, 24), shadowMat);
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.02;
  root.add(contactShadow);

  const snakeSkinMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: textures.snakeScale,
    roughness: 0.32,
    metalness: 0.18,
  });
  const snakeBellyMat = new THREE.MeshStandardMaterial({
    color: 0x3b4259,
    roughness: 0.55,
    metalness: 0.08,
  });
  const capMat = new THREE.MeshStandardMaterial({
    color: 0x11131e,
    roughness: 0.42,
    metalness: 0.12,
  });
  const shadesLensMat = new THREE.MeshPhysicalMaterial({
    color: 0x06080f,
    roughness: 0.08,
    metalness: 0.35,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
  });
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xffc933,
    roughness: 0.18,
    metalness: 0.92,
    emissive: 0x3d2400,
    emissiveIntensity: 0.25,
  });
  const fangMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.18,
  });
  const tongueMat = new THREE.MeshStandardMaterial({
    color: 0xff3b5c,
    roughness: 0.35,
    emissive: 0x660015,
    emissiveIntensity: 0.35,
  });

  // Undulating Multi-Segment Cobra Spine & Whip Tail (8 segments trailing behind)
  const segments: THREE.Group[] = [];
  const segSpecs = [
    { r: 0.28, y: 1.02, z: -0.02 }, // Upper neck
    { r: 0.31, y: 0.72, z: -0.14 }, // Mid chest (cobra curve)
    { r: 0.32, y: 0.4, z: -0.24 }, // Lower base
    { r: 0.28, y: 0.24, z: -0.52 },
    { r: 0.24, y: 0.2, z: -0.82 },
    { r: 0.19, y: 0.16, z: -1.1 },
    { r: 0.14, y: 0.12, z: -1.36 },
    { r: 0.085, y: 0.085, z: -1.6 }, // Tail tip
  ];

  segSpecs.forEach((spec, idx) => {
    const segGroup = new THREE.Group();
    segGroup.position.set(0, spec.y, spec.z);

    const bodyPart = new THREE.Mesh(
      new THREE.SphereGeometry(spec.r, 16, 14),
      snakeSkinMat,
    );
    bodyPart.scale.set(idx === 1 ? 1.32 : 1.0, idx < 3 ? 1.25 : 0.85, idx < 3 ? 1.0 : 1.35);
    bodyPart.castShadow = true;
    segGroup.add(bodyPart);

    // Subtle belly rib highlight on front upright chest segments
    if (idx <= 2) {
      const bellyPlate = new THREE.Mesh(
        new THREE.SphereGeometry(spec.r * 0.76, 12, 10),
        snakeBellyMat,
      );
      bellyPlate.position.set(0, 0, spec.r * 0.42);
      bellyPlate.scale.set(0.85, 1.15, 0.5);
      segGroup.add(bellyPlate);
    }

    root.add(segGroup);
    segments.push(segGroup);
  });

  // Chunky 24K Gold Cuban Chain around SAPWA's neck!
  const chainGroup = new THREE.Group();
  chainGroup.position.set(0, 1.08, 0.05);
  chainGroup.rotation.x = 0.25;
  const linkCount = 14;
  for (let i = 0; i < linkCount; i++) {
    const a = (i / linkCount) * Math.PI * 2;
    const link = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.024, 8, 12), goldMat);
    link.position.set(Math.sin(a) * 0.31, -Math.cos(a) * 0.08, Math.cos(a) * 0.29);
    link.rotation.y = a + (i % 2 === 0 ? 0.5 : -0.5);
    chainGroup.add(link);
  }
  // Golden medallion pendant in front
  const medallion = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.032, 16), goldMat);
  medallion.rotation.x = Math.PI / 2;
  medallion.position.set(0, -0.15, 0.34);
  chainGroup.add(medallion);
  root.add(chainGroup);

  // SAPWA Head Group
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 1.48, 0.14);
  root.add(headGroup);

  // Sleek viper head
  const headMesh = new THREE.Mesh(new THREE.SphereGeometry(0.32, 18, 16), snakeSkinMat);
  headMesh.scale.set(1.06, 0.88, 1.32);
  headMesh.castShadow = true;
  headGroup.add(headMesh);

  // Hinged Jaw with sharp cartoon fangs & flickering forked red tongue
  const jaw = new THREE.Group();
  jaw.position.set(0, -0.1, 0.1);
  headGroup.add(jaw);

  const lowerJaw = new THREE.Mesh(new THREE.CapsuleGeometry(0.15, 0.26, 8, 12), snakeBellyMat);
  lowerJaw.rotation.x = Math.PI / 2;
  lowerJaw.scale.set(1.12, 1.0, 0.58);
  lowerJaw.position.set(0, -0.02, 0.14);
  jaw.add(lowerJaw);

  for (const side of [-1, 1]) {
    const fang = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.13, 8), fangMat);
    fang.rotation.x = Math.PI;
    fang.position.set(side * 0.12, -0.08, 0.32);
    headGroup.add(fang);
  }

  const tongue = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.018, 0.36), tongueMat);
  tongue.position.set(0, -0.08, 0.44);
  headGroup.add(tongue);

  // Iconic Gangster Aviator Sunglasses (Glossy Black Lenses + Gold Rim & Bridge)
  const shadesGroup = new THREE.Group();
  shadesGroup.position.set(0, 0.06, 0.31);
  headGroup.add(shadesGroup);

  for (const side of [-1, 1]) {
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.125, 0.018, 8, 18), goldMat);
    rim.position.set(side * 0.145, 0, 0.02);
    rim.scale.set(1.18, 0.85, 1.0);
    shadesGroup.add(rim);

    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.118, 16), shadesLensMat);
    lens.position.set(side * 0.145, 0, 0.032);
    lens.scale.set(1.18, 0.85, 1.0);
    shadesGroup.add(lens);

    const templeArm = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.024, 0.36), goldMat);
    templeArm.position.set(side * 0.28, 0.02, -0.14);
    shadesGroup.add(templeArm);
  }
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.025, 0.025), goldMat);
  bridge.position.set(0, 0.03, 0.03);
  shadesGroup.add(bridge);

  // Iconic Black Gangster Cap with Gold Emblem Badge!
  const capGroup = new THREE.Group();
  capGroup.position.set(0, 0.23, -0.02);
  capGroup.rotation.x = -0.12;
  headGroup.add(capGroup);

  const capCrown = new THREE.Mesh(
    new THREE.SphereGeometry(0.33, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.56),
    capMat,
  );
  capCrown.scale.set(1.06, 0.88, 1.12);
  capCrown.castShadow = true;
  capGroup.add(capCrown);

  // Structured front band
  const capBand = new THREE.Mesh(new THREE.CylinderGeometry(0.335, 0.34, 0.1, 18), capMat);
  capBand.position.set(0, 0.02, 0);
  capBand.scale.set(1.04, 1.0, 1.08);
  capGroup.add(capBand);

  // Glossy curved visor brim
  const capVisor = new THREE.Mesh(new THREE.CylinderGeometry(0.31, 0.34, 0.04, 18), shadesLensMat);
  capVisor.position.set(0, 0.0, 0.24);
  capVisor.scale.set(1.02, 1.0, 0.86);
  capVisor.rotation.x = 0.08;
  capGroup.add(capVisor);

  // Gold gangster emblem on front of cap
  const badge = new THREE.Mesh(new THREE.OctahedronGeometry(0.075, 0), goldMat);
  badge.position.set(0, 0.13, 0.34);
  badge.scale.set(1.15, 1.0, 0.45);
  capGroup.add(badge);

  // Diegetic Alert Badges (! and ?) floating over SAPWA's cap
  const alertExclaim = new THREE.Group();
  alertExclaim.position.set(0, 2.25, 0.1);
  alertExclaim.visible = false;
  const exMat = new THREE.MeshStandardMaterial({
    color: 0xff4d6d,
    emissive: 0xff2a55,
    emissiveIntensity: 0.7,
    roughness: 0.25,
  });
  const exBar = new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.34, 6, 10), exMat);
  exBar.position.y = 0.26;
  const exDot = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 10), exMat);
  alertExclaim.add(exBar, exDot);
  root.add(alertExclaim);

  const alertQuestion = new THREE.Group();
  alertQuestion.position.set(0, 2.25, 0.1);
  alertQuestion.visible = false;
  const qMat = new THREE.MeshStandardMaterial({
    color: 0xffd166,
    emissive: 0xffaa00,
    emissiveIntensity: 0.65,
    roughness: 0.25,
  });
  const qHook = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.06, 8, 16, Math.PI * 1.4), qMat);
  qHook.position.y = 0.34;
  const qDot = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 10), qMat);
  alertQuestion.add(qHook, qDot);
  root.add(alertQuestion);

  return {
    root,
    headGroup,
    jaw,
    tongue,
    capGroup,
    chainGroup,
    segments,
    alertExclaim,
    alertQuestion,
    contactShadow,
  };
}

// ============================================================================
// MAGICAL GOLDEN MOON KEY (Composite Sculpted Crescent + Key Shaft)
// ============================================================================
export function createMoonKeyRig(id: string, x: number, z: number): MoonKeyRig {
  const root = new THREE.Group();
  root.position.set(x, 0, z);

  const keyBody = new THREE.Group();
  keyBody.position.y = 1.05;
  root.add(keyBody);

  const goldKeyMat = new THREE.MeshStandardMaterial({
    color: 0xffdf4d,
    metalness: 0.82,
    roughness: 0.16,
    emissive: 0xffa600,
    emissiveIntensity: 0.55,
  });
  const gemMat = new THREE.MeshStandardMaterial({
    color: 0x4cc9f0,
    emissive: 0x00bbf9,
    emissiveIntensity: 0.85,
    roughness: 0.1,
    metalness: 0.2,
  });

  // Crescent moon bow sculpted via ExtrudeGeometry
  const crescentShape = new THREE.Shape();
  crescentShape.absarc(0, 0, 0.34, 0.45, Math.PI * 2 - 0.45, false);
  crescentShape.absarc(0.16, 0, 0.25, Math.PI * 2 - 0.55, 0.55, true);
  const crescentGeo = new THREE.ExtrudeGeometry(crescentShape, {
    depth: 0.09,
    bevelEnabled: true,
    bevelThickness: 0.025,
    bevelSize: 0.025,
    bevelSegments: 2,
  });
  crescentGeo.center();
  const crescentMesh = new THREE.Mesh(crescentGeo, goldKeyMat);
  crescentMesh.position.y = 0.24;
  crescentMesh.castShadow = true;
  keyBody.add(crescentMesh);

  // Glowing cyan moon gem nested in the crescent
  const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), gemMat);
  gem.position.set(0.08, 0.24, 0);
  keyBody.add(gem);

  // Key shaft & ornamental wards
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.52, 12), goldKeyMat);
  shaft.position.y = -0.22;
  keyBody.add(shaft);

  const tooth1 = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.075, 0.07), goldKeyMat);
  tooth1.position.set(0.11, -0.34, 0);
  keyBody.add(tooth1);

  const tooth2 = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.065, 0.07), goldKeyMat);
  tooth2.position.set(0.085, -0.46, 0);
  keyBody.add(tooth2);

  // Magical floor glow ring (offset +0.028 Y to avoid Z-fighting)
  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.45, 0.64, 28),
    new THREE.MeshBasicMaterial({
      color: 0xffd166,
      transparent: true,
      opacity: 0.68,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.03;
  root.add(ring);

  return {
    id,
    root,
    keyBody,
    ring,
    collected: false,
    baseX: x,
    baseZ: z,
  };
}

// ============================================================================
// COLORFUL CARTOON FURNITURE PROP BUILDER
// ============================================================================
function buildFurnitureProp(
  prop: FurnitureProp,
  textures: ProceduralTextureSet,
): THREE.Group {
  const g = new THREE.Group();
  g.position.set(prop.x, 0, prop.z);
  if (prop.rotationY) g.rotation.y = prop.rotationY;

  const mainColor = prop.color ?? 0xf4a261;
  const accentColor = prop.accentColor ?? 0xffd166;

  const mainMat = new THREE.MeshStandardMaterial({ color: mainColor, roughness: 0.58 });
  const accentMat = new THREE.MeshStandardMaterial({ color: accentColor, roughness: 0.45 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0xd98a47, roughness: 0.62 });
  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xffd166,
    metalness: 0.85,
    roughness: 0.22,
  });

  switch (prop.kind) {
    case 'bed': {
      // Raised wooden bed frame (leaves cozy space underneath to hide!)
      const legGeo = new THREE.CylinderGeometry(0.09, 0.09, 0.48, 10);
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          const leg = new THREE.Mesh(legGeo, woodMat);
          leg.position.set(sx * (prop.width * 0.44), 0.24, sz * (prop.depth * 0.44));
          leg.castShadow = true;
          g.add(leg);
        }
      }
      const frame = new THREE.Mesh(
        new THREE.BoxGeometry(prop.width, 0.24, prop.depth),
        woodMat,
      );
      frame.position.y = 0.52;
      frame.castShadow = true;
      frame.receiveShadow = true;
      g.add(frame);

      // Headboard
      const headboard = new THREE.Mesh(
        new THREE.BoxGeometry(prop.width + 0.14, 1.45, 0.22),
        woodMat,
      );
      headboard.position.set(0, 0.92, -prop.depth * 0.48);
      headboard.castShadow = true;
      g.add(headboard);

      // Fluffy mattress
      const mattress = new THREE.Mesh(
        new THREE.BoxGeometry(prop.width - 0.18, 0.34, prop.depth - 0.24),
        new THREE.MeshStandardMaterial({ color: 0xfff8eb, roughness: 0.85 }),
      );
      mattress.position.y = 0.8;
      mattress.receiveShadow = true;
      g.add(mattress);

      // Vibrant coral & turquoise starry blanket
      const blanket = new THREE.Mesh(
        new THREE.BoxGeometry(prop.width - 0.1, 0.38, prop.depth * 0.66),
        mainMat,
      );
      blanket.position.set(0, 0.84, prop.depth * 0.14);
      blanket.castShadow = true;
      g.add(blanket);

      const trim = new THREE.Mesh(
        new THREE.BoxGeometry(prop.width - 0.06, 0.14, 0.32),
        accentMat,
      );
      trim.position.set(0, 0.98, -prop.depth * 0.15);
      g.add(trim);

      // Fluffy Cartoon Pillows
      for (const sx of [-0.72, 0.72]) {
        const pillow = new THREE.Mesh(
          new THREE.CapsuleGeometry(0.24, 0.58, 8, 12),
          new THREE.MeshStandardMaterial({ color: 0xffe66d, roughness: 0.88 }),
        );
        pillow.rotation.z = Math.PI / 2;
        pillow.position.set(sx, 1.06, -prop.depth * 0.31);
        pillow.scale.set(0.65, 1, 0.9);
        g.add(pillow);
      }
      break;
    }

    case 'wardrobe': {
      const body = new THREE.Mesh(
        new THREE.BoxGeometry(prop.width, prop.height, prop.depth),
        mainMat,
      );
      body.position.y = prop.height * 0.5;
      body.castShadow = true;
      body.receiveShadow = true;
      g.add(body);

      const crown = new THREE.Mesh(
        new THREE.BoxGeometry(prop.width + 0.18, 0.2, prop.depth + 0.18),
        accentMat,
      );
      crown.position.y = prop.height + 0.08;
      g.add(crown);

      // Double doors with brass handles facing inward (-X or +X)
      const doorFaceX = prop.x > 0 ? -prop.width * 0.51 : prop.width * 0.51;
      for (const sz of [-prop.depth * 0.23, prop.depth * 0.23]) {
        const panel = new THREE.Mesh(
          new THREE.BoxGeometry(0.06, prop.height * 0.78, prop.depth * 0.4),
          accentMat,
        );
        panel.position.set(doorFaceX, prop.height * 0.52, sz);
        g.add(panel);

        const knob = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 10), brassMat);
        knob.position.set(doorFaceX + (prop.x > 0 ? -0.06 : 0.06), prop.height * 0.5, sz * 0.35);
        g.add(knob);
      }
      break;
    }

    case 'nightstand': {
      const box = new THREE.Mesh(
        new THREE.BoxGeometry(prop.width, prop.height, prop.depth),
        mainMat,
      );
      box.position.y = prop.height * 0.5;
      box.castShadow = true;
      g.add(box);

      const drawerKnob = new THREE.Mesh(new THREE.SphereGeometry(0.065, 10, 10), brassMat);
      drawerKnob.position.set(0, prop.height * 0.65, prop.depth * 0.53);
      g.add(drawerKnob);

      // Cute glowing warm night lamp on top!
      const lampBase = new THREE.Mesh(
        new THREE.CylinderGeometry(0.14, 0.2, 0.24, 12),
        new THREE.MeshStandardMaterial({ color: 0x4cc9f0, roughness: 0.35 }),
      );
      lampBase.position.y = prop.height + 0.12;
      g.add(lampBase);

      const lampShade = new THREE.Mesh(
        new THREE.CylinderGeometry(0.2, 0.34, 0.42, 16),
        new THREE.MeshStandardMaterial({
          color: 0xfff1a8,
          emissive: 0xffc847,
          emissiveIntensity: 0.9,
          roughness: 0.4,
        }),
      );
      lampShade.position.y = prop.height + 0.44;
      g.add(lampShade);
      break;
    }

    case 'sofa': {
      const base = new THREE.Mesh(
        new THREE.BoxGeometry(prop.width, 0.58, prop.depth),
        mainMat,
      );
      base.position.y = 0.34;
      base.castShadow = true;
      base.receiveShadow = true;
      g.add(base);

      const back = new THREE.Mesh(
        new THREE.BoxGeometry(prop.width, 0.82, 0.36),
        mainMat,
      );
      back.position.set(0, 0.92, -prop.depth * 0.35);
      back.castShadow = true;
      g.add(back);

      for (const sx of [-1, 1]) {
        const arm = new THREE.Mesh(
          new THREE.BoxGeometry(0.36, 0.68, prop.depth),
          mainMat,
        );
        arm.position.set(sx * (prop.width * 0.45), 0.66, 0);
        g.add(arm);

        const cushion = new THREE.Mesh(
          new THREE.BoxGeometry(0.62, 0.45, 0.22),
          accentMat,
        );
        cushion.position.set(sx * (prop.width * 0.24), 0.82, -0.1);
        cushion.rotation.z = sx * 0.15;
        g.add(cushion);
      }
      break;
    }

    case 'bookshelf': {
      const frame = new THREE.Mesh(
        new THREE.BoxGeometry(prop.width, prop.height, prop.depth),
        mainMat,
      );
      frame.position.y = prop.height * 0.5;
      frame.castShadow = true;
      g.add(frame);

      const bookPalette = [0xff5964, 0xffd166, 0x06d6a0, 0x4cc9f0, 0x9b5de5];
      const rows = 4;
      for (let r = 0; r < rows; r++) {
        const y = 0.42 + r * 0.6;
        for (let b = 0; b < 5; b++) {
          const book = new THREE.Mesh(
            new THREE.BoxGeometry(
              (prop.width * 0.78) / 5 - 0.05,
              0.38 + ((r + b) % 2) * 0.08,
              prop.depth * 0.9,
            ),
            new THREE.MeshStandardMaterial({
              color: bookPalette[(r * 2 + b) % bookPalette.length],
              roughness: 0.55,
            }),
          );
          book.position.set(
            -prop.width * 0.34 + b * ((prop.width * 0.72) / 4),
            y,
            0.08,
          );
          g.add(book);
        }
      }
      break;
    }

    case 'tv_stand': {
      const stand = new THREE.Mesh(
        new THREE.BoxGeometry(prop.width, 0.75, prop.depth),
        mainMat,
      );
      stand.position.y = 0.375;
      stand.castShadow = true;
      g.add(stand);

      const tvBody = new THREE.Mesh(
        new THREE.BoxGeometry(0.24, 1.05, prop.depth * 0.72),
        new THREE.MeshStandardMaterial({ color: 0x22263d, roughness: 0.35 }),
      );
      tvBody.position.set(0, 1.32, 0);
      g.add(tvBody);

      const screen = new THREE.Mesh(
        new THREE.PlaneGeometry(prop.depth * 0.62, 0.86),
        new THREE.MeshStandardMaterial({
          color: 0x00f5d4,
          emissive: 0x00bbf9,
          emissiveIntensity: 0.55,
          roughness: 0.1,
        }),
      );
      screen.rotation.y = -Math.PI / 2;
      screen.position.set(-0.13, 1.32, 0);
      g.add(screen);
      break;
    }

    case 'fridge': {
      const body = new THREE.Mesh(
        new THREE.BoxGeometry(prop.width, prop.height, prop.depth),
        mainMat,
      );
      body.position.y = prop.height * 0.5;
      body.castShadow = true;
      g.add(body);

      const handle = new THREE.Mesh(
        new THREE.CapsuleGeometry(0.05, 0.65, 6, 10),
        brassMat,
      );
      handle.position.set(prop.width * 0.52, prop.height * 0.62, prop.depth * 0.24);
      g.add(handle);
      break;
    }

    case 'crate_stack': {
      const lower = new THREE.Mesh(
        new THREE.BoxGeometry(prop.width, 1.1, prop.depth),
        mainMat,
      );
      lower.position.y = 0.55;
      lower.castShadow = true;
      g.add(lower);

      const upper = new THREE.Mesh(
        new THREE.BoxGeometry(prop.width * 0.76, 0.95, prop.depth * 0.76),
        accentMat,
      );
      upper.position.set(0.12, 1.56, -0.08);
      upper.rotation.y = 0.2;
      upper.castShadow = true;
      g.add(upper);
      break;
    }

    case 'plant': {
      const pot = new THREE.Mesh(
        new THREE.CylinderGeometry(0.42, 0.28, 0.58, 12),
        accentMat,
      );
      pot.position.y = 0.29;
      pot.castShadow = true;
      g.add(pot);

      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 10), mainMat);
        leaf.scale.set(0.65, 1.65, 0.45);
        leaf.position.set(Math.cos(a) * 0.24, 1.05 + (i % 2) * 0.2, Math.sin(a) * 0.24);
        leaf.rotation.z = -Math.cos(a) * 0.45;
        leaf.rotation.x = Math.sin(a) * 0.45;
        g.add(leaf);
      }
      break;
    }

    case 'toy_chest':
    case 'dresser':
    case 'kitchen_counter':
    case 'table':
    default: {
      const body = new THREE.Mesh(
        new THREE.BoxGeometry(prop.width, prop.height, prop.depth),
        mainMat,
      );
      body.position.y = prop.height * 0.5;
      body.castShadow = true;
      body.receiveShadow = true;
      g.add(body);

      const topLid = new THREE.Mesh(
        new THREE.BoxGeometry(prop.width + 0.12, 0.14, prop.depth + 0.12),
        accentMat,
      );
      topLid.position.y = prop.height + 0.04;
      topLid.castShadow = true;
      g.add(topLid);

      // Playful handles
      for (const sx of [-prop.width * 0.22, prop.width * 0.22]) {
        const knob = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 10), brassMat);
        knob.position.set(sx, prop.height * 0.58, prop.depth * 0.53);
        g.add(knob);
      }
      break;
    }
  }

  // Soft contact grounding shadow beneath furniture
  const sh = new THREE.Mesh(
    new THREE.PlaneGeometry(prop.width + 0.45, prop.depth + 0.45),
    new THREE.MeshBasicMaterial({
      map: textures.contactShadow,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
    }),
  );
  sh.rotation.x = -Math.PI / 2;
  sh.position.y = 0.012;
  g.add(sh);

  return g;
}

// ============================================================================
// FULL COLORFUL CARTOON HOUSE LEVEL SCENE BUILDER
// ============================================================================
export function buildLevelEnvironment(
  level: LevelConfig,
  textures: ProceduralTextureSet,
): LevelSceneRig {
  const root = new THREE.Group();
  const hideMarkers: THREE.Mesh[] = [];

  // 1. Floors per room zone
  const floorTexMap = {
    wood: textures.woodFloor,
    checker: textures.checkerFloor,
    carpet_teal: textures.carpetTeal,
    carpet_coral: textures.carpetCoral,
    playmat: textures.playmatFloor,
  };

  for (const room of level.rooms) {
    const w = room.maxX - room.minX;
    const d = room.maxZ - room.minZ;
    const cx = (room.minX + room.maxX) * 0.5;
    const cz = (room.minZ + room.maxZ) * 0.5;

    const floorMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(w, d),
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: floorTexMap[room.floorTheme],
        roughness: 0.72,
        metalness: 0.02,
      }),
    );
    floorMesh.rotation.x = -Math.PI / 2;
    floorMesh.position.set(cx, 0, cz);
    floorMesh.receiveShadow = true;
    root.add(floorMesh);
  }

  // Cheerful central braided rainbow rug in the primary bedroom/hub
  const rugMesh = new THREE.Mesh(
    new THREE.CircleGeometry(2.6, 36),
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: textures.rainbowRug,
      transparent: true,
      roughness: 0.9,
    }),
  );
  rugMesh.rotation.x = -Math.PI / 2;
  rugMesh.position.set(
    level.id === 1 ? -0.4 : level.windowEntry.x + 1.4,
    0.024,
    level.id === 1 ? 1.8 : level.windowEntry.z + 4.2,
  );
  rugMesh.receiveShadow = true;
  root.add(rugMesh);

  // 2. Walls + Baseboards + Moonlit Window with Swinging Shutters
  const baseboardMat = new THREE.MeshStandardMaterial({ color: 0xfff6e5, roughness: 0.55 });
  const windowFrameMat = new THREE.MeshStandardMaterial({ color: 0xfff8e7, roughness: 0.4 });
  const windowShutterLeft = new THREE.Group();
  const windowShutterRight = new THREE.Group();

  for (const wall of level.walls) {
    if (wall.isDoorFrame) continue; // Exit door is built separately with ornate trim

    const wallMat = new THREE.MeshStandardMaterial({
      color: wall.color ?? 0x89a7ff,
      map: textures.wallpaper,
      roughness: 0.78,
    });

    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(wall.width, wall.height, wall.depth),
      wallMat,
    );
    mesh.position.set(wall.x, wall.height * 0.5, wall.z);
    mesh.receiveShadow = true;
    mesh.castShadow = true;
    root.add(mesh);

    // Baseboard trim
    const trim = new THREE.Mesh(
      new THREE.BoxGeometry(wall.width + 0.06, 0.24, wall.depth + 0.06),
      baseboardMat,
    );
    trim.position.set(wall.x, 0.12, wall.z);
    root.add(trim);

    // Moonlit Window Assembly where SAPWA enters!
    if (wall.hasWindow) {
      const winTop = new THREE.Mesh(
        new THREE.BoxGeometry(wall.width, 0.85, wall.depth),
        wallMat,
      );
      winTop.position.set(wall.x, 3.78, wall.z);
      root.add(winTop);

      // Crisp cream window casing
      const sill = new THREE.Mesh(
        new THREE.BoxGeometry(wall.width + 0.35, 0.18, wall.depth + 0.35),
        windowFrameMat,
      );
      sill.position.set(wall.x, 1.04, wall.z);
      root.add(sill);

      for (const side of [-1, 1]) {
        const jamb = new THREE.Mesh(
          new THREE.BoxGeometry(0.18, 2.38, wall.depth + 0.16),
          windowFrameMat,
        );
        jamb.position.set(wall.x + side * (wall.width * 0.5 - 0.08), 2.22, wall.z);
        root.add(jamb);
      }

      // Swinging cartoon window shutters (animated during opening & SAPWA entry!)
      const shutterMat = new THREE.MeshStandardMaterial({
        color: 0x4cc9f0,
        roughness: 0.45,
      });
      const glassMat = new THREE.MeshStandardMaterial({
        color: 0xbde0fe,
        transparent: true,
        opacity: 0.32,
        roughness: 0.1,
      });

      const halfW = wall.width * 0.46;
      windowShutterLeft.position.set(wall.x - halfW, 2.2, wall.z + 0.1);
      const lFrame = new THREE.Mesh(new THREE.BoxGeometry(halfW, 2.2, 0.1), shutterMat);
      lFrame.position.x = halfW * 0.5;
      const lGlass = new THREE.Mesh(new THREE.PlaneGeometry(halfW - 0.22, 1.85), glassMat);
      lGlass.position.set(halfW * 0.5, 0, 0.06);
      windowShutterLeft.add(lFrame, lGlass);
      windowShutterLeft.rotation.y = -1.35; // Open!
      root.add(windowShutterLeft);

      windowShutterRight.position.set(wall.x + halfW, 2.2, wall.z + 0.1);
      const rFrame = new THREE.Mesh(new THREE.BoxGeometry(halfW, 2.2, 0.1), shutterMat);
      rFrame.position.x = -halfW * 0.5;
      const rGlass = new THREE.Mesh(new THREE.PlaneGeometry(halfW - 0.22, 1.85), glassMat);
      rGlass.position.set(-halfW * 0.5, 0, 0.06);
      windowShutterRight.add(rFrame, rGlass);
      windowShutterRight.rotation.y = 1.35; // Open!
      root.add(windowShutterRight);

      // Vibrant Cartoon Midnight Sky Vista outside the window (Moon, Stars, Trees!)
      const vistaGroup = new THREE.Group();
      vistaGroup.position.set(wall.x, 0, wall.z - 8.5);
      root.add(vistaGroup);

      const moonDisc = new THREE.Mesh(
        new THREE.SphereGeometry(2.1, 24, 24),
        new THREE.MeshBasicMaterial({ color: 0xfff3b0 }),
      );
      moonDisc.position.set(2.4, 5.2, -4.5);
      vistaGroup.add(moonDisc);

      const moonHalo = new THREE.Mesh(
        new THREE.CircleGeometry(3.5, 28),
        new THREE.MeshBasicMaterial({
          color: 0x72b5ff,
          transparent: true,
          opacity: 0.25,
          depthWrite: false,
        }),
      );
      moonHalo.position.set(2.4, 5.2, -4.6);
      vistaGroup.add(moonHalo);

      // Stylized moonlit garden trees & glowing cartoon stars outside
      const treeFoliageMat = new THREE.MeshStandardMaterial({
        color: 0x26547c,
        roughness: 0.8,
      });
      const treeTrunkMat = new THREE.MeshStandardMaterial({ color: 0x5c3d2e, roughness: 0.9 });
      for (const tx of [-5.5, -2.2, 5.2]) {
        const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.38, 2.6, 8), treeTrunkMat);
        trunk.position.set(tx, 1.3, 1.5);
        vistaGroup.add(trunk);
        const crown = new THREE.Mesh(new THREE.DodecahedronGeometry(1.6, 1), treeFoliageMat);
        crown.position.set(tx, 3.3, 1.5);
        vistaGroup.add(crown);
      }

      // Soft moonlight shaft rectangle on the floor inside window
      const moonPatch = new THREE.Mesh(
        new THREE.PlaneGeometry(3.4, 4.2),
        new THREE.MeshBasicMaterial({
          color: 0xa8d8ff,
          transparent: true,
          opacity: 0.16,
          depthWrite: false,
        }),
      );
      moonPatch.rotation.x = -Math.PI / 2;
      moonPatch.position.set(wall.x, 0.032, wall.z + 2.4);
      root.add(moonPatch);
    }
  }

  // Funny Framed Crocodile Wall Portrait hung on the West wall!
  const portraitGroup = new THREE.Group();
  portraitGroup.position.set(level.bounds.minX + 0.26, 2.35, -0.5);
  portraitGroup.rotation.y = Math.PI / 2;
  const pFrame = new THREE.Mesh(
    new THREE.BoxGeometry(1.5, 1.5, 0.12),
    new THREE.MeshStandardMaterial({ color: 0xffb703, roughness: 0.38, metalness: 0.2 }),
  );
  const pCanvas = new THREE.Mesh(
    new THREE.PlaneGeometry(1.22, 1.22),
    new THREE.MeshStandardMaterial({ color: 0xffffff, map: textures.crocPortrait, roughness: 0.6 }),
  );
  pCanvas.position.z = 0.07;
  portraitGroup.add(pFrame, pCanvas);
  root.add(portraitGroup);

  // 3. Furniture Props
  let bedPos: { x: number; z: number } | null = null;
  for (const prop of level.props) {
    if (prop.kind === 'bed') bedPos = { x: prop.x, z: prop.z };
    root.add(buildFurnitureProp(prop, textures));
  }

  // 4. Hiding Spot Subtle Playful Floor Markers (turquoise stealth ring)
  for (const spot of level.hidingSpots) {
    const marker = new THREE.Mesh(
      new THREE.RingGeometry(0.42, 0.56, 24),
      new THREE.MeshBasicMaterial({
        color: 0x06d6a0,
        transparent: true,
        opacity: 0.52,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    marker.rotation.x = -Math.PI / 2;
    marker.position.set(spot.interactX, 0.028, spot.interactZ);
    root.add(marker);
    hideMarkers.push(marker);
  }

  // 5. Moon Keys
  const moonKeys: MoonKeyRig[] = level.keys.map((k) => {
    const rig = createMoonKeyRig(k.id, k.x, k.z);
    root.add(rig.root);
    return rig;
  });

  // 6. Ornate Moon-Locked Exit Door with 3 Glowing Key Gems!
  const doorRoot = new THREE.Group();
  doorRoot.position.set(level.exitDoor.x, 0, level.exitDoor.z);
  doorRoot.rotation.y = level.exitDoor.facingYaw;
  root.add(doorRoot);

  const frameMat = new THREE.MeshStandardMaterial({ color: 0xffd166, roughness: 0.35, metalness: 0.25 });
  const doorMat = new THREE.MeshStandardMaterial({ color: 0x7b2cbf, roughness: 0.45 });
  const doorW = level.exitDoor.width;
  const doorH = 3.2;

  // Solid Jambs & Lintel
  for (const sx of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.28, doorH + 0.3, 0.45), frameMat);
    post.position.set(sx * (doorW * 0.5 + 0.1), (doorH + 0.3) * 0.5, 0);
    doorRoot.add(post);
  }
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(doorW + 0.55, 0.38, 0.52), frameMat);
  lintel.position.set(0, doorH + 0.2, 0);
  doorRoot.add(lintel);

  const doorLeafPivot = new THREE.Group();
  doorLeafPivot.position.set(-doorW * 0.5, 0, 0);
  doorRoot.add(doorLeafPivot);

  const doorLeaf = new THREE.Mesh(new THREE.BoxGeometry(doorW, doorH, 0.2), doorMat);
  doorLeaf.position.set(doorW * 0.5, doorH * 0.5, 0);
  doorLeaf.castShadow = true;
  doorLeafPivot.add(doorLeaf);

  const doorHandle = new THREE.Mesh(
    new THREE.SphereGeometry(0.12, 12, 12),
    new THREE.MeshStandardMaterial({ color: 0xffd166, metalness: 0.85, roughness: 0.2 }),
  );
  doorHandle.position.set(doorW - 0.32, 1.35, 0.16);
  doorLeafPivot.add(doorHandle);

  // 3 Moon Key Lock Gems on the lintel (turn bright glowing gold as each key is collected!)
  const lockGems: THREE.Mesh[] = [];
  for (let i = 0; i < 3; i++) {
    const gem = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.18, 0),
      new THREE.MeshStandardMaterial({
        color: 0x3b4266,
        emissive: 0x1a1f36,
        emissiveIntensity: 0.2,
        roughness: 0.2,
        metalness: 0.5,
      }),
    );
    gem.position.set((i - 1) * 0.58, doorH + 0.22, 0.28);
    doorRoot.add(gem);
    lockGems.push(gem);
  }

  const beaconRing = new THREE.Mesh(
    new THREE.RingGeometry(0.75, 1.05, 30),
    new THREE.MeshBasicMaterial({
      color: 0xff5964,
      transparent: true,
      opacity: 0.55,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  beaconRing.rotation.x = -Math.PI / 2;
  beaconRing.position.set(0, 0.032, 0.9);
  doorRoot.add(beaconRing);

  const beaconLight = new THREE.PointLight(0xff5964, 1.6, 6.5);
  beaconLight.position.set(0, 2.8, 0.9);
  doorRoot.add(beaconLight);

  const exitDoor: ExitDoorRig = {
    root: doorRoot,
    doorLeafPivot,
    lockGems,
    beaconLight,
    beaconRing,
    unlocked: false,
  };

  return {
    root,
    moonKeys,
    exitDoor,
    windowShutterLeft,
    windowShutterRight,
    hideMarkers,
    bedPos,
    dispose: () => {
      root.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
          else obj.material.dispose();
        }
      });
    },
  };
}
