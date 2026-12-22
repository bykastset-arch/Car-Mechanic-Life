import * as THREE from 'three';

export interface SeatedPersonOptions {
  gender?: 'male' | 'female';
  skinColor?: number;
  jacketColor: number;
  shirtColor?: number;
  pantsColor?: number;
  hairColor?: number;
  hairStyle?: 'short' | 'bob' | 'long' | 'ponytail';
  hatStyle?: 'none' | 'cap' | 'beanie';
  hatColor?: number;
  beard?: boolean;
  sunglasses?: boolean;
  isDriver?: boolean;
  personality?: 'talk' | 'wave' | 'chill';
  scale?: number;
}

export interface SeatedPersonHandle {
  group: THREE.Group;
  head: THREE.Group;
  torso: THREE.Group;
  leftArmPivot: THREE.Group;
  rightArmPivot: THREE.Group;
  leftForePivot: THREE.Group;
  rightForePivot: THREE.Group;
  isDriver: boolean;
  personality: 'talk' | 'wave' | 'chill';
  phase: number;
  baseTorsoY: number;
}

/**
 * Builds a realistic, adult-proportioned seated driver or passenger facing +Z locally.
 * Origin (0, 0, 0) rests at the top center of the seat cushion.
 */
export function createSeatedPerson(opts: SeatedPersonOptions): SeatedPersonHandle {
  const {
    gender = 'male',
    skinColor = 0xe8be9e,
    jacketColor,
    shirtColor = 0xf1f5f9,
    pantsColor = 0x1e293b,
    hairColor = 0x2c1e16,
    hairStyle = gender === 'female' ? 'long' : 'short',
    hatStyle = 'none',
    hatColor = 0x1e293b,
    beard = false,
    sunglasses = false,
    isDriver = false,
    personality = 'chill',
    scale = 1,
  } = opts;

  const isFemale = gender === 'female';
  const group = new THREE.Group();
  group.scale.setScalar(scale);

  const skinMat = new THREE.MeshStandardMaterial({ color: skinColor, roughness: 0.68, metalness: 0.02 });
  const jacketMat = new THREE.MeshStandardMaterial({ color: jacketColor, roughness: 0.78, metalness: 0.04 });
  const shirtMat = new THREE.MeshStandardMaterial({ color: shirtColor, roughness: 0.84 });
  const pantsMat = new THREE.MeshStandardMaterial({ color: pantsColor, roughness: 0.88 });
  const hairMat = new THREE.MeshStandardMaterial({ color: hairColor, roughness: 0.88 });
  const hatMat = new THREE.MeshStandardMaterial({ color: hatColor, roughness: 0.76 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.35, metalness: 0.45 });
  const lipMat = new THREE.MeshStandardMaterial({
    color: isFemale ? 0xc85a64 : 0x9c5a4f,
    roughness: isFemale ? 0.48 : 0.82,
  });

  // Pelvis / hips resting on seat cushion
  const hips = new THREE.Mesh(new THREE.BoxGeometry(isFemale ? 0.29 : 0.32, 0.12, 0.25), pantsMat);
  hips.position.set(0, 0.055, 0);
  group.add(hips);

  // Legs (thighs forward toward dash, shins bent down)
  [-0.09, 0.09].forEach((lx) => {
    const thigh = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.105, 0.34), pantsMat);
    thigh.position.set(lx, 0.05, 0.2);
    thigh.rotation.x = 0.07;
    group.add(thigh);

    const shin = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.26, 0.1), pantsMat);
    shin.position.set(lx, -0.09, 0.34);
    shin.rotation.x = 0.15;
    group.add(shin);
  });

  // Torso tilted back slightly to rest against bucket seat backrest
  const baseTorsoY = 0.1;
  const torso = new THREE.Group();
  torso.position.set(0, baseTorsoY, -0.03);
  torso.rotation.x = -0.14;
  group.add(torso);

  const shoulderSpan = isFemale ? 0.155 : 0.188;
  const chestW = isFemale ? 0.285 : 0.34;
  const chestH = isFemale ? 0.39 : 0.41;

  const waist = new THREE.Mesh(new THREE.BoxGeometry(isFemale ? 0.25 : 0.31, 0.17, 0.19), jacketMat);
  waist.position.set(0, 0.1, 0);
  torso.add(waist);

  const chest = new THREE.Mesh(new THREE.BoxGeometry(chestW, chestH * 0.66, 0.205), jacketMat);
  chest.position.set(0, 0.27, 0.005);
  torso.add(chest);

  const innerShirt = new THREE.Mesh(new THREE.BoxGeometry(isFemale ? 0.1 : 0.125, 0.18, 0.214), shirtMat);
  innerShirt.position.set(0, 0.31, 0.01);
  torso.add(innerShirt);

  if (isFemale) {
    const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.082, 0.024, 6, 12), shirtMat);
    scarf.rotation.x = Math.PI / 2 - 0.15;
    scarf.position.set(0, 0.41, 0.015);
    torso.add(scarf);
  }

  // Shoulders & articulated arms
  const buildArm = (side: -1 | 1) => {
    const shoulder = new THREE.Mesh(
      new THREE.SphereGeometry(isFemale ? 0.058 : 0.072, 10, 8),
      jacketMat
    );
    shoulder.position.set(side * shoulderSpan, 0.36, 0.01);
    torso.add(shoulder);

    const armPivot = new THREE.Group();
    armPivot.position.set(side * shoulderSpan, 0.36, 0.01);
    if (isDriver) {
      // Lowered naturally onto steering wheel rim inside cabin (never sticking through glass!)
      armPivot.rotation.set(-0.56, -side * 0.18, side * 0.08);
    } else {
      // Relaxed comfortably down toward lap / armrest
      armPivot.rotation.set(-0.22, -side * 0.06, side * 0.1);
    }

    const armR = isFemale ? 0.04 : 0.048;
    const upperArm = new THREE.Mesh(new THREE.CylinderGeometry(armR, armR * 0.9, 0.25, 8), jacketMat);
    upperArm.position.y = -0.125;
    armPivot.add(upperArm);

    const forePivot = new THREE.Group();
    forePivot.position.set(0, -0.24, 0);
    forePivot.rotation.x = isDriver ? -0.82 : -0.92;
    armPivot.add(forePivot);

    const foreArm = new THREE.Mesh(new THREE.CylinderGeometry(armR * 0.88, armR * 0.78, 0.22, 8), jacketMat);
    foreArm.position.y = -0.11;
    forePivot.add(foreArm);

    const hand = new THREE.Mesh(new THREE.SphereGeometry(isFemale ? 0.036 : 0.042, 8, 8), skinMat);
    hand.position.set(0, -0.225, 0);
    forePivot.add(hand);

    torso.add(armPivot);
    return { armPivot, forePivot };
  };

  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);

  // Neck
  const neck = new THREE.Mesh(
    new THREE.CylinderGeometry(isFemale ? 0.046 : 0.056, isFemale ? 0.05 : 0.06, 0.1, 8),
    skinMat
  );
  neck.position.set(0, 0.44, 0.01);
  torso.add(neck);

  // Head group (faces +Z locally)
  const head = new THREE.Group();
  head.position.set(0, 0.565, 0.02);
  torso.add(head);

  const skull = new THREE.Mesh(new THREE.SphereGeometry(isFemale ? 0.11 : 0.116, 12, 10), skinMat);
  skull.scale.set(isFemale ? 0.9 : 0.95, 1.06, 0.97);
  head.add(skull);

  [-0.098, 0.098].forEach((ex) => {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.022, 6, 6), skinMat);
    ear.position.set(ex, 0, 0);
    head.add(ear);
  });

  const nose = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.034, 0.028), skinMat);
  nose.position.set(0, -0.008, 0.108);
  head.add(nose);

  if (sunglasses) {
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.145, 0.036, 0.022), darkMat);
    frame.position.set(0, 0.016, 0.1);
    head.add(frame);
  } else {
    [-0.035, 0.035].forEach((ex) => {
      const eyeWhite = new THREE.Mesh(
        new THREE.SphereGeometry(0.016, 8, 8),
        new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.22 })
      );
      eyeWhite.scale.set(1.12, 0.85, 0.65);
      eyeWhite.position.set(ex, 0.016, 0.095);
      head.add(eyeWhite);

      const pupil = new THREE.Mesh(new THREE.CircleGeometry(0.0065, 8), darkMat);
      pupil.position.set(ex, 0.016, 0.106);
      head.add(pupil);

      const brow = new THREE.Mesh(
        new THREE.BoxGeometry(isFemale ? 0.032 : 0.036, isFemale ? 0.006 : 0.01, 0.01),
        hairMat
      );
      brow.position.set(ex, 0.04, 0.098);
      if (isFemale) brow.rotation.z = ex < 0 ? 0.08 : -0.08;
      head.add(brow);
    });
  }

  const mouth = new THREE.Mesh(
    new THREE.CapsuleGeometry(isFemale ? 0.0065 : 0.005, 0.03, 4, 6),
    lipMat
  );
  mouth.rotation.z = Math.PI / 2;
  mouth.position.set(0, -0.048, 0.098);
  head.add(mouth);

  if (beard && !isFemale) {
    const beardShell = new THREE.Mesh(
      new THREE.SphereGeometry(0.106, 12, 8, 0, Math.PI * 2, Math.PI * 0.58, Math.PI * 0.34),
      hairMat
    );
    beardShell.scale.set(0.95, 0.99, 0.99);
    beardShell.position.set(0, -0.015, 0.006);
    head.add(beardShell);
  }

  if (hatStyle === 'cap') {
    const capDome = new THREE.Mesh(
      new THREE.SphereGeometry(0.116, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.46),
      hatMat
    );
    capDome.rotation.x = -0.18;
    capDome.position.set(0, 0.028, -0.012);
    head.add(capDome);

    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.148, 0.015, 0.112), hatMat);
    visor.position.set(0, 0.056, 0.098);
    visor.rotation.x = 0.08;
    head.add(visor);
  } else if (hatStyle === 'beanie') {
    const beanie = new THREE.Mesh(
      new THREE.SphereGeometry(0.12, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.48),
      hatMat
    );
    beanie.rotation.x = -0.22;
    beanie.position.set(0, 0.032, -0.014);
    head.add(beanie);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.106, 0.018, 8, 18), hatMat);
    rim.rotation.x = Math.PI / 2 - 0.22;
    rim.position.set(0, 0.068, -0.012);
    head.add(rim);
  } else {
    // Hair tilted cleanly backward above forehead & brows
    const hairTop = new THREE.Mesh(
      new THREE.SphereGeometry(0.115, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.47),
      hairMat
    );
    hairTop.scale.set(0.95, 1.04, 1.02);
    hairTop.rotation.x = -0.34;
    hairTop.position.set(0, 0.028, -0.024);
    head.add(hairTop);

    const bang = new THREE.Mesh(new THREE.CapsuleGeometry(0.024, 0.11, 6, 8), hairMat);
    bang.rotation.set(0.08, 0.12, Math.PI / 2 + 0.14);
    bang.position.set(0.008, 0.078, 0.065);
    head.add(bang);

    if (hairStyle === 'long') {
      [-0.082, 0.082].forEach((hx) => {
        const lock = new THREE.Mesh(new THREE.CapsuleGeometry(0.034, 0.22, 6, 10), hairMat);
        lock.position.set(hx, -0.085, -0.038);
        lock.rotation.x = 0.08;
        head.add(lock);
      });
      const backCurtain = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.2, 6, 10), hairMat);
      backCurtain.scale.set(1.25, 1, 0.58);
      backCurtain.position.set(0, -0.095, -0.085);
      head.add(backCurtain);
    } else if (hairStyle === 'bob') {
      [-0.086, 0.086].forEach((hx) => {
        const side = new THREE.Mesh(new THREE.CapsuleGeometry(0.032, 0.12, 6, 10), hairMat);
        side.position.set(hx, -0.028, -0.026);
        head.add(side);
      });
      const backBob = new THREE.Mesh(new THREE.CapsuleGeometry(0.066, 0.11, 6, 10), hairMat);
      backBob.scale.set(1.3, 1, 0.6);
      backBob.position.set(0, -0.035, -0.082);
      head.add(backBob);
    } else if (hairStyle === 'ponytail') {
      const tie = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.01, 6, 12), jacketMat);
      tie.position.set(0, 0.032, -0.118);
      head.add(tie);
      const tail = new THREE.Mesh(new THREE.CapsuleGeometry(0.034, 0.15, 6, 10), hairMat);
      tail.position.set(0, -0.048, -0.148);
      tail.rotation.x = 0.28;
      head.add(tail);
      const backBase = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.08, 6, 10), hairMat);
      backBase.scale.set(1.15, 1, 0.6);
      backBase.position.set(0, -0.01, -0.078);
      head.add(backBase);
    } else {
      const hairBack = new THREE.Mesh(new THREE.CapsuleGeometry(0.056, 0.08, 6, 10), hairMat);
      hairBack.rotation.z = Math.PI / 2;
      hairBack.scale.set(1, 0.9, 0.68);
      hairBack.position.set(0, -0.008, -0.078);
      head.add(hairBack);
    }
  }

  return {
    group,
    head,
    torso,
    leftArmPivot: leftArm.armPivot,
    rightArmPivot: rightArm.armPivot,
    leftForePivot: leftArm.forePivot,
    rightForePivot: rightArm.forePivot,
    isDriver,
    personality,
    phase: Math.random() * Math.PI * 2,
    baseTorsoY,
  };
}

/**
 * Rich, lifelike animation loop for seated drivers & passengers inside vehicles.
 */
export function animateSeatedPerson(p: SeatedPersonHandle, t: number) {
  const ph = p.phase;
  // Subtle road-bump body suspension + breathing
  const bump = Math.sin(t * 7.5 + ph * 2.1) * 0.005 + Math.sin(t * 2.3 + ph) * 0.008;
  p.torso.position.y = p.baseTorsoY + bump;
  p.torso.rotation.z = Math.sin(t * 1.15 + ph) * 0.022;

  if (p.isDriver) {
    // Alternating steering wheel corrections
    const steer = Math.sin(t * 1.45 + ph) * 0.09;
    p.leftArmPivot.rotation.x = -0.56 + steer;
    p.rightArmPivot.rotation.x = -0.56 - steer;
    p.leftForePivot.rotation.x = -0.82 - steer * 0.35;
    p.rightForePivot.rotation.x = -0.82 + steer * 0.35;

    // Periodic right-hand gear shift dip
    const shiftCycle = (t * 0.19 + ph) % 1;
    if (shiftCycle > 0.78 && shiftCycle < 0.94) {
      const k = Math.sin(((shiftCycle - 0.78) / 0.16) * Math.PI);
      p.rightArmPivot.rotation.x = -0.56 + k * 0.32;
      p.rightArmPivot.rotation.z = -0.06 - k * 0.16;
      p.rightForePivot.rotation.x = -0.82 - k * 0.28;
    } else {
      p.rightArmPivot.rotation.z = 0.08;
    }

    // Mirror checks + music head nod
    const mirrorWave = Math.sin(t * 0.55 + ph);
    p.head.rotation.y = mirrorWave * 0.24 + (mirrorWave > 0.85 ? 0.22 : 0);
    p.head.rotation.x = Math.sin(t * 3.1 + ph) * 0.045;
  } else {
    // Passenger animated personalities: chatting, waving, or relaxing to music
    if (p.personality === 'talk') {
      const chat = Math.sin(t * 4.2 + ph);
      p.head.rotation.y = -0.32 + Math.sin(t * 0.9 + ph) * 0.22;
      p.head.rotation.x = Math.sin(t * 2.8 + ph) * 0.07;
      p.leftArmPivot.rotation.x = -0.35 - Math.abs(chat) * 0.18;
      p.leftForePivot.rotation.x = -0.95 + chat * 0.26;
      p.rightArmPivot.rotation.x = -0.22;
      p.rightForePivot.rotation.x = -0.9;
    } else if (p.personality === 'wave') {
      const waveCycle = (t * 0.25 + ph) % 1;
      const isWaving = waveCycle > 0.45 && waveCycle < 0.82;
      if (isWaving) {
        p.head.rotation.y = 0.48;
        p.rightArmPivot.rotation.x = -1.25;
        p.rightArmPivot.rotation.z = 0.32 + Math.sin(t * 10.5) * 0.28;
        p.rightForePivot.rotation.x = -0.35;
      } else {
        p.head.rotation.y = 0.2 + Math.sin(t * 0.8 + ph) * 0.25;
        p.rightArmPivot.rotation.x = -0.22;
        p.rightArmPivot.rotation.z = 0.1;
        p.rightForePivot.rotation.x = -0.88;
      }
      p.head.rotation.x = Math.sin(t * 2.6 + ph) * 0.04;
    } else {
      // Chill: nodding gently to music, looking out at garage & street
      p.head.rotation.y = Math.sin(t * 0.45 + ph) * 0.36;
      p.head.rotation.x = 0.03 + Math.sin(t * 3.8 + ph) * 0.065;
      p.leftArmPivot.rotation.x = -0.2;
      p.rightArmPivot.rotation.x = -0.2;
      p.leftForePivot.rotation.x = -0.9 + Math.sin(t * 3.8 + ph) * 0.05;
      p.rightForePivot.rotation.x = -0.9;
    }
  }
}
