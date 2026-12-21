import * as THREE from 'three';
import { createContactShadowTexture } from './textures';

interface PedestrianDef {
  gender: 'male' | 'female';
  skin: number;
  coat: number;
  shirt: number;
  pants: number;
  hair: number;
  iris: number;
  hairStyle: 'short' | 'bob' | 'long' | 'ponytail';
  hat?: 'none' | 'cap' | 'beanie';
  hatColor?: number;
  beard?: boolean;
  glasses?: boolean;
  skirt?: boolean;
  prop?: 'none' | 'bag' | 'backpack' | 'coffee';
  route: Array<[number, number]>;
  speed: number;
  pauseChance: number;
}

export type TrafficSignalState =
  | 'car_green'
  | 'car_yellow'
  | 'ped_green'
  | 'ped_blink'
  | 'car_yellow_prep';

export interface TrafficObstacle {
  x: number;
  z: number;
  halfX: number;
  halfZ: number;
  dir: number;
}

interface PedestrianActor {
  group: THREE.Group;
  bodyRoot: THREE.Group;
  head: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftShin: THREE.Group;
  rightShin: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  leftFore: THREE.Group;
  rightFore: THREE.Group;
  route: Array<[number, number]>;
  segIdx: number;
  routeDir: 1 | -1;
  speed: number;
  walkPhase: number;
  pauseTimer: number;
  recoilTimer: number;
  pauseChance: number;
  holdsCoffee: boolean;
  holdsBagRight: boolean;
  phase: number;
}

const PEDESTRIAN_DEFS: PedestrianDef[] = [
  // North sidewalk strolling past garage & warehouse
  {
    gender: 'female',
    skin: 0xf0c9ab,
    coat: 0xc0265d,
    shirt: 0xfdf2f8,
    pants: 0x1e293b,
    hair: 0x4a2c1a,
    iris: 0x3b6e5c,
    hairStyle: 'long',
    skirt: true,
    prop: 'bag',
    route: [[-48, 21.8], [58, 21.8]],
    speed: 1.55,
    pauseChance: 0.35,
  },
  {
    gender: 'male',
    skin: 0xe2b18c,
    coat: 0x1e3a8a,
    shirt: 0xe2e8f0,
    pants: 0x334155,
    hair: 0x2c1e16,
    iris: 0x2e4a66,
    hairStyle: 'short',
    hat: 'cap',
    hatColor: 0x0f172a,
    beard: true,
    prop: 'coffee',
    route: [[52, 22.1], [-46, 22.1]],
    speed: 1.68,
    pauseChance: 0.25,
  },
  {
    gender: 'male',
    skin: 0xd9a782,
    coat: 0x047857,
    shirt: 0xfef3c7,
    pants: 0x1f2937,
    hair: 0x1c1917,
    iris: 0x3d2817,
    hairStyle: 'short',
    hat: 'beanie',
    hatColor: 0x1e293b,
    prop: 'backpack',
    route: [[-82, 21.7], [-14, 21.7]],
    speed: 1.62,
    pauseChance: 0.2,
  },
  {
    gender: 'female',
    skin: 0xecc4a8,
    coat: 0x6d28d9,
    shirt: 0xf3e8ff,
    pants: 0x1e293b,
    hair: 0xb47d3e,
    iris: 0x2d5e8c,
    hairStyle: 'ponytail',
    prop: 'coffee',
    route: [[18, 22.0], [88, 22.0]],
    speed: 1.5,
    pauseChance: 0.3,
  },
  // South sidewalk past Auto Parts Store, Café, Tire Shop & bus shelter
  {
    gender: 'female',
    skin: 0xe8bc9b,
    coat: 0xd97706,
    shirt: 0xffedd5,
    pants: 0x1e293b,
    hair: 0x7c2d12,
    iris: 0x3d5c3a,
    hairStyle: 'bob',
    skirt: true,
    prop: 'bag',
    route: [[-56, 36.2], [54, 36.2]],
    speed: 1.48,
    pauseChance: 0.4,
  },
  {
    gender: 'male',
    skin: 0xcfa07b,
    coat: 0x334155,
    shirt: 0xf8fafc,
    pants: 0x0f172a,
    hair: 0x271c15,
    iris: 0x4b3621,
    hairStyle: 'short',
    beard: true,
    glasses: true,
    route: [[48, 36.6], [-52, 36.6]],
    speed: 1.72,
    pauseChance: 0.25,
  },
  {
    gender: 'female',
    skin: 0xf0c9ab,
    coat: 0x0d9488,
    shirt: 0xccfbf1,
    pants: 0x1e293b,
    hair: 0x1f1916,
    iris: 0x2b3e50,
    hairStyle: 'long',
    prop: 'bag',
    route: [[24, 36.0], [92, 36.0]],
    speed: 1.54,
    pauseChance: 0.25,
  },
  {
    gender: 'male',
    skin: 0xe5b895,
    coat: 0x92400e,
    shirt: 0xfef3c7,
    pants: 0x1e293b,
    hair: 0x3b281c,
    iris: 0x2f5f73,
    hairStyle: 'short',
    hat: 'cap',
    hatColor: 0x334155,
    prop: 'coffee',
    route: [[-90, 36.3], [-18, 36.3]],
    speed: 1.66,
    pauseChance: 0.25,
  },
  // Crosswalk walkers crossing strictly on the zebra between Garage & Auto Parts Store!
  {
    gender: 'female',
    skin: 0xeec6a9,
    coat: 0xe11d48,
    shirt: 0xffe4e6,
    pants: 0x1e293b,
    hair: 0xa16207,
    iris: 0x3a6e4c,
    hairStyle: 'ponytail',
    prop: 'bag',
    route: [[-10, 22.0], [-0.55, 22.0], [-0.55, 36.2], [10, 36.2]],
    speed: 1.62,
    pauseChance: 0.45,
  },
  {
    gender: 'male',
    skin: 0xd8a680,
    coat: 0x3730a3,
    shirt: 0xe0e7ff,
    pants: 0x1f2937,
    hair: 0x1f1916,
    iris: 0x3d2817,
    hairStyle: 'short',
    prop: 'backpack',
    route: [[12, 36.3], [0.55, 36.3], [0.55, 22.0], [-12, 22.0]],
    speed: 1.68,
    pauseChance: 0.4,
  },
  {
    gender: 'male',
    skin: 0xebbfa0,
    coat: 0x0f766e,
    shirt: 0xf0fdfa,
    pants: 0x1e293b,
    hair: 0x3f2a1d,
    iris: 0x2e5b7a,
    hairStyle: 'short',
    hat: 'cap',
    hatColor: 0x1e293b,
    prop: 'coffee',
    route: [[9, 21.9], [0.95, 21.9], [0.95, 36.1], [-9, 36.1]],
    speed: 1.64,
    pauseChance: 0.35,
  },
  // West & East cross-street walkers
  {
    gender: 'male',
    skin: 0xe8be9e,
    coat: 0x475569,
    shirt: 0xf1f5f9,
    pants: 0x0f172a,
    hair: 0x451a03,
    iris: 0x2e5b7a,
    hairStyle: 'short',
    route: [[-32.5, -24], [-32.5, 58]],
    speed: 1.55,
    pauseChance: 0.2,
  },
  {
    gender: 'female',
    skin: 0xf0c9ab,
    coat: 0x15803d,
    shirt: 0xdcfce7,
    pants: 0x1e293b,
    hair: 0x3b281c,
    iris: 0x4a3520,
    hairStyle: 'bob',
    skirt: true,
    prop: 'bag',
    route: [[44.2, 54], [44.2, -20]],
    speed: 1.5,
    pauseChance: 0.25,
  },
];

export class PedestrianSystem {
  public readonly group = new THREE.Group();
  private actors: PedestrianActor[] = [];
  private shadowTex: THREE.CanvasTexture;

  constructor() {
    this.shadowTex = createContactShadowTexture();
    const shadowMat = new THREE.MeshBasicMaterial({
      map: this.shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.72,
    });
    const shadowGeo = new THREE.PlaneGeometry(0.72, 0.72);

    PEDESTRIAN_DEFS.forEach((def, idx) => {
      const actor = this.buildActor(def, shadowGeo, shadowMat, idx);
      this.group.add(actor.group);
      this.actors.push(actor);
    });
  }

  private buildActor(
    def: PedestrianDef,
    shadowGeo: THREE.PlaneGeometry,
    shadowMat: THREE.MeshBasicMaterial,
    idx: number
  ): PedestrianActor {
    const isFemale = def.gender === 'female';
    const g = new THREE.Group();

    const shadow = new THREE.Mesh(shadowGeo, shadowMat);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.02;
    g.add(shadow);

    const skinMat = new THREE.MeshStandardMaterial({ color: def.skin, roughness: 0.62, metalness: 0.02 });
    const coatMat = new THREE.MeshStandardMaterial({ color: def.coat, roughness: 0.76, metalness: 0.04 });
    const coatDarkMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(def.coat).multiplyScalar(0.72),
      roughness: 0.82,
    });
    const shirtMat = new THREE.MeshStandardMaterial({ color: def.shirt, roughness: 0.84 });
    const pantsMat = new THREE.MeshStandardMaterial({ color: def.pants, roughness: 0.88 });
    const hairMat = new THREE.MeshStandardMaterial({ color: def.hair, roughness: 0.82 });
    const irisMat = new THREE.MeshStandardMaterial({ color: def.iris, roughness: 0.25 });
    const scleraMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.2 });
    const hatMat = new THREE.MeshStandardMaterial({ color: def.hatColor ?? 0x1e293b, roughness: 0.72 });
    const shoeMat = new THREE.MeshStandardMaterial({ color: 0x181c24, roughness: 0.72 });
    const soleMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.88 });
    const beltMat = new THREE.MeshStandardMaterial({ color: 0x2b1d14, roughness: 0.6 });
    const buckleMat = new THREE.MeshStandardMaterial({ color: 0xd4af37, metalness: 0.88, roughness: 0.22 });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.35, metalness: 0.3 });
    const lipMat = new THREE.MeshStandardMaterial({
      color: isFemale ? 0xc25462 : 0xa06055,
      roughness: isFemale ? 0.45 : 0.78,
    });
    const blushMat = new THREE.MeshStandardMaterial({
      color: 0xe89ca0,
      transparent: true,
      opacity: isFemale ? 0.38 : 0.14,
      roughness: 0.9,
    });

    // Articulated 2-segment legs (thigh + knee + calf + sneaker with white sole)
    const buildLeg = (side: -1 | 1) => {
      const hipPivot = new THREE.Group();
      hipPivot.position.set(side * (isFemale ? 0.088 : 0.105), 0.82, 0);
      const legMat = def.skirt ? skinMat : pantsMat;

      const thigh = new THREE.Mesh(
        new THREE.CylinderGeometry(isFemale ? 0.07 : 0.084, isFemale ? 0.056 : 0.07, 0.38, 12),
        legMat
      );
      thigh.position.y = -0.19;
      thigh.castShadow = true;
      hipPivot.add(thigh);

      const knee = new THREE.Mesh(
        new THREE.SphereGeometry(isFemale ? 0.056 : 0.068, 10, 8),
        legMat
      );
      knee.position.y = -0.38;
      hipPivot.add(knee);

      const shinPivot = new THREE.Group();
      shinPivot.position.y = -0.38;
      hipPivot.add(shinPivot);

      const calf = new THREE.Mesh(
        new THREE.CylinderGeometry(isFemale ? 0.055 : 0.068, isFemale ? 0.044 : 0.054, 0.34, 12),
        legMat
      );
      calf.position.y = -0.17;
      calf.castShadow = true;
      shinPivot.add(calf);

      // Detailed sneaker with rounded toe & crisp white sole
      const shoe = new THREE.Mesh(new THREE.CapsuleGeometry(0.052, 0.09, 6, 10), shoeMat);
      shoe.rotation.x = Math.PI / 2;
      shoe.scale.set(1.02, 1.0, 0.72);
      shoe.position.set(0, -0.375, 0.048);
      shinPivot.add(shoe);

      const sole = new THREE.Mesh(new THREE.BoxGeometry(0.105, 0.022, 0.195), soleMat);
      sole.position.set(0, -0.412, 0.045);
      shinPivot.add(sole);

      return { hipPivot, shinPivot };
    };

    const leftL = buildLeg(-1);
    const rightL = buildLeg(1);
    g.add(leftL.hipPivot, rightL.hipPivot);

    const bodyRoot = new THREE.Group();
    bodyRoot.position.y = 0.82;
    g.add(bodyRoot);

    // Sculpted waist/hips or flared pleated skirt
    if (def.skirt) {
      const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.132, 0.215, 0.34, 16), coatDarkMat);
      skirt.position.y = -0.04;
      skirt.castShadow = true;
      bodyRoot.add(skirt);
    } else {
      const pelvis = new THREE.Mesh(
        new THREE.CylinderGeometry(isFemale ? 0.14 : 0.155, isFemale ? 0.145 : 0.155, 0.16, 14),
        pantsMat
      );
      pelvis.scale.set(1.05, 1, 0.74);
      pelvis.position.y = 0.02;
      bodyRoot.add(pelvis);
    }

    // Smooth rounded upper torso (capsule/cylinder — ZERO boxy bricks!)
    const waistH = isFemale ? 0.18 : 0.2;
    const waistMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(isFemale ? 0.125 : 0.148, isFemale ? 0.14 : 0.154, waistH, 16),
      coatMat
    );
    waistMesh.scale.set(1.06, 1, 0.72);
    waistMesh.position.y = 0.16;
    waistMesh.castShadow = true;
    bodyRoot.add(waistMesh);

    const chestMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(isFemale ? 0.142 : 0.172, isFemale ? 0.125 : 0.148, 0.29, 16),
      coatMat
    );
    chestMesh.scale.set(1.12, 1, 0.72);
    chestMesh.position.y = 0.39;
    chestMesh.castShadow = true;
    bodyRoot.add(chestMesh);

    // Rounded collarbone shoulder bar
    const shoulderBar = new THREE.Mesh(new THREE.CapsuleGeometry(isFemale ? 0.068 : 0.08, isFemale ? 0.21 : 0.26, 8, 12), coatMat);
    shoulderBar.rotation.z = Math.PI / 2;
    shoulderBar.position.set(0, 0.515, 0);
    bodyRoot.add(shoulderBar);

    // Leather belt + metallic buckle
    const belt = new THREE.Mesh(
      new THREE.CylinderGeometry(isFemale ? 0.142 : 0.156, isFemale ? 0.142 : 0.156, 0.042, 16),
      beltMat
    );
    belt.scale.set(1.07, 1, 0.74);
    belt.position.y = 0.085;
    bodyRoot.add(belt);
    const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.048, 0.02), buckleMat);
    buckle.position.set(0, 0.085, isFemale ? 0.11 : 0.118);
    bodyRoot.add(buckle);

    // Coat lapels / inner shirt / zipper line (clean front detail!)
    const shirtFront = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.042, 0.24, 8), shirtMat);
    shirtFront.scale.set(1.15, 1, 0.55);
    shirtFront.position.set(0, 0.42, isFemale ? 0.095 : 0.105);
    bodyRoot.add(shirtFront);

    [-1, 1].forEach((side) => {
      const lapel = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.21, 0.022), coatDarkMat);
      lapel.position.set(side * 0.055, 0.43, isFemale ? 0.104 : 0.115);
      lapel.rotation.z = side * 0.16;
      bodyRoot.add(lapel);
    });

    if (isFemale) {
      const scarf = new THREE.Mesh(new THREE.TorusGeometry(0.082, 0.028, 8, 16), shirtMat);
      scarf.rotation.x = Math.PI / 2 - 0.15;
      scarf.position.set(0, 0.56, 0.01);
      bodyRoot.add(scarf);
    }

    // Backpack prop on back (fitted snugly with shoulder straps!)
    if (def.prop === 'backpack') {
      const packMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.78 });
      const pack = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.32, 0.12), packMat);
      pack.position.set(0, 0.33, -0.155);
      pack.castShadow = true;
      bodyRoot.add(pack);
      const packPocket = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.12, 0.04), beltMat);
      packPocket.position.set(0, 0.25, -0.22);
      bodyRoot.add(packPocket);
    }

    // Articulated 2-segment arms with rounded shoulder balls, elbows & hands
    const buildArm = (side: -1 | 1) => {
      const shoulderX = side * (isFemale ? 0.165 : 0.198);
      const armPivot = new THREE.Group();
      armPivot.position.set(shoulderX, 0.51, 0);

      const shoulderBall = new THREE.Mesh(new THREE.SphereGeometry(isFemale ? 0.056 : 0.068, 10, 8), coatMat);
      armPivot.add(shoulderBall);

      const upperR = isFemale ? 0.046 : 0.056;
      const upperArm = new THREE.Mesh(new THREE.CylinderGeometry(upperR, upperR * 0.86, 0.24, 10), coatMat);
      upperArm.position.y = -0.12;
      upperArm.castShadow = true;
      armPivot.add(upperArm);

      const elbow = new THREE.Mesh(new THREE.SphereGeometry(upperR * 0.86, 8, 8), coatMat);
      elbow.position.y = -0.24;
      armPivot.add(elbow);

      const forePivot = new THREE.Group();
      forePivot.position.y = -0.24;
      armPivot.add(forePivot);

      const foreArm = new THREE.Mesh(new THREE.CylinderGeometry(upperR * 0.85, upperR * 0.72, 0.23, 10), coatMat);
      foreArm.position.y = -0.115;
      foreArm.castShadow = true;
      forePivot.add(foreArm);

      // Sleeve cuff
      const cuff = new THREE.Mesh(new THREE.CylinderGeometry(upperR * 0.78, upperR * 0.76, 0.025, 10), coatDarkMat);
      cuff.position.y = -0.215;
      forePivot.add(cuff);

      const hand = new THREE.Mesh(new THREE.SphereGeometry(isFemale ? 0.036 : 0.042, 8, 8), skinMat);
      hand.position.y = -0.245;
      forePivot.add(hand);

      // Realistic handbag held by its curved strap right in the hand!
      if (def.prop === 'bag' && side === 1) {
        const bagGroup = new THREE.Group();
        bagGroup.position.set(0.025, -0.34, 0.01);
        const bagMat = new THREE.MeshStandardMaterial({ color: 0x6b3220, roughness: 0.58, metalness: 0.08 });
        const bagBody = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.2, 0.23), bagMat);
        bagBody.castShadow = true;
        bagGroup.add(bagBody);
        const clasp = new THREE.Mesh(new THREE.BoxGeometry(0.098, 0.028, 0.045), buckleMat);
        clasp.position.set(0, 0.045, 0);
        bagGroup.add(clasp);
        const handle = new THREE.Mesh(
          new THREE.TorusGeometry(0.072, 0.011, 6, 14, Math.PI),
          bagMat
        );
        handle.rotation.y = Math.PI / 2;
        handle.position.set(0, 0.095, 0);
        bagGroup.add(handle);
        forePivot.add(bagGroup);
      }

      if (def.prop === 'coffee' && side === 1) {
        const cup = new THREE.Mesh(
          new THREE.CylinderGeometry(0.034, 0.024, 0.105, 10),
          new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.5 })
        );
        cup.position.set(0, -0.235, 0.055);
        forePivot.add(cup);
        const sleeve = new THREE.Mesh(
          new THREE.CylinderGeometry(0.031, 0.028, 0.042, 10),
          beltMat
        );
        sleeve.position.set(0, -0.238, 0.055);
        forePivot.add(sleeve);
        const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 0.018, 10), shoeMat);
        lid.position.set(0, -0.178, 0.055);
        forePivot.add(lid);
      }

      bodyRoot.add(armPivot);
      return { armPivot, forePivot };
    };

    const leftA = buildArm(-1);
    const rightA = buildArm(1);

    // Neck
    const neck = new THREE.Mesh(
      new THREE.CylinderGeometry(isFemale ? 0.046 : 0.054, isFemale ? 0.05 : 0.06, 0.1, 10),
      skinMat
    );
    neck.position.y = 0.6;
    bodyRoot.add(neck);

    // Detailed expressive head (ZERO hair overlapping eyes!)
    const head = new THREE.Group();
    head.position.y = 0.725;
    bodyRoot.add(head);

    const skull = new THREE.Mesh(new THREE.SphereGeometry(isFemale ? 0.108 : 0.114, 16, 12), skinMat);
    skull.scale.set(isFemale ? 0.9 : 0.94, 1.07, 0.97);
    skull.castShadow = true;
    head.add(skull);

    // Ears
    [-0.095, 0.095].forEach((ex) => {
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.02, 8, 6), skinMat);
      ear.position.set(ex, -0.005, -0.005);
      head.add(ear);
    });

    // Sculpted nose bridge
    const nose = new THREE.Mesh(new THREE.CapsuleGeometry(0.014, 0.024, 4, 6), skinMat);
    nose.position.set(0, -0.01, 0.106);
    head.add(nose);

    // Warm cheeks
    [-0.054, 0.054].forEach((cx) => {
      const cheek = new THREE.Mesh(new THREE.CircleGeometry(0.02, 10), blushMat);
      cheek.position.set(cx, -0.026, 0.095);
      cheek.rotation.y = cx < 0 ? -0.35 : 0.35;
      head.add(cheek);
    });

    // Crisp expressive eyes (white sclera + colored iris + dark pupil + arched brows)
    [-0.036, 0.036].forEach((ex) => {
      const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.016, 8, 8), scleraMat);
      sclera.scale.set(1.15, 0.85, 0.65);
      sclera.position.set(ex, 0.015, 0.096);
      head.add(sclera);

      const iris = new THREE.Mesh(new THREE.CircleGeometry(0.009, 8), irisMat);
      iris.position.set(ex, 0.015, 0.1065);
      head.add(iris);

      const pupil = new THREE.Mesh(new THREE.CircleGeometry(0.0048, 8), darkMat);
      pupil.position.set(ex, 0.015, 0.1072);
      head.add(pupil);

      const brow = new THREE.Mesh(
        new THREE.BoxGeometry(isFemale ? 0.032 : 0.036, isFemale ? 0.006 : 0.01, 0.01),
        hairMat
      );
      brow.position.set(ex, 0.04, 0.098);
      brow.rotation.z = ex < 0 ? 0.08 : -0.08;
      head.add(brow);
    });

    if (def.glasses) {
      [-0.036, 0.036].forEach((gx) => {
        const rim = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.004, 6, 14), darkMat);
        rim.position.set(gx, 0.015, 0.108);
        head.add(rim);
      });
      const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.005, 0.006), darkMat);
      bridge.position.set(0, 0.018, 0.11);
      head.add(bridge);
    }

    // Lips
    const mouth = new THREE.Mesh(
      new THREE.CapsuleGeometry(isFemale ? 0.0065 : 0.005, 0.03, 4, 6),
      lipMat
    );
    mouth.rotation.z = Math.PI / 2;
    mouth.position.set(0, -0.048, 0.098);
    head.add(mouth);

    if (def.beard && !isFemale) {
      const beard = new THREE.Mesh(
        new THREE.SphereGeometry(0.104, 12, 8, 0, Math.PI * 2, Math.PI * 0.58, Math.PI * 0.34),
        hairMat
      );
      beard.scale.set(0.95, 0.98, 0.99);
      beard.position.set(0, -0.016, 0.006);
      head.add(beard);
    }

    // Properly positioned hair dome (tilted BACK so forehead & eyes are 100% clear!)
    if (def.hat === 'cap') {
      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(0.114, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.46),
        hatMat
      );
      dome.rotation.x = -0.18;
      dome.position.set(0, 0.028, -0.012);
      head.add(dome);
      const visor = new THREE.Mesh(new THREE.BoxGeometry(0.145, 0.014, 0.11), hatMat);
      visor.position.set(0, 0.056, 0.098);
      visor.rotation.x = 0.08;
      head.add(visor);
      // Hair peeking cleanly at the back
      const nape = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.06, 6, 8), hairMat);
      nape.rotation.z = Math.PI / 2;
      nape.position.set(0, -0.02, -0.078);
      head.add(nape);
    } else if (def.hat === 'beanie') {
      const beanie = new THREE.Mesh(
        new THREE.SphereGeometry(0.118, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.48),
        hatMat
      );
      beanie.rotation.x = -0.22;
      beanie.position.set(0, 0.032, -0.015);
      head.add(beanie);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.104, 0.018, 8, 18), hatMat);
      rim.rotation.x = Math.PI / 2 - 0.22;
      rim.position.set(0, 0.068, -0.012);
      head.add(rim);
    } else {
      // Hair cap tilted backward over crown & back of skull — NEVER covering eyes!
      const hairCap = new THREE.Mesh(
        new THREE.SphereGeometry(0.113, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.47),
        hairMat
      );
      hairCap.scale.set(0.95, 1.04, 1.02);
      hairCap.rotation.x = -0.34;
      hairCap.position.set(0, 0.028, -0.024);
      head.add(hairCap);

      // Soft curved fringe sweeping high on the forehead above the brows
      const bang = new THREE.Mesh(new THREE.CapsuleGeometry(0.024, 0.11, 6, 8), hairMat);
      bang.rotation.set(0.08, 0.12, Math.PI / 2 + 0.14);
      bang.position.set(0.008, 0.078, 0.065);
      head.add(bang);

      if (def.hairStyle === 'long') {
        // Flowing rounded locks behind ears & over shoulders (no flat rectangle bricks!)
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
      } else if (def.hairStyle === 'bob') {
        [-0.086, 0.086].forEach((hx) => {
          const side = new THREE.Mesh(new THREE.CapsuleGeometry(0.032, 0.12, 6, 10), hairMat);
          side.position.set(hx, -0.028, -0.026);
          head.add(side);
        });
        const backBob = new THREE.Mesh(new THREE.CapsuleGeometry(0.066, 0.11, 6, 10), hairMat);
        backBob.scale.set(1.3, 1, 0.6);
        backBob.position.set(0, -0.035, -0.082);
        head.add(backBob);
      } else if (def.hairStyle === 'ponytail') {
        const tie = new THREE.Mesh(new THREE.TorusGeometry(0.028, 0.01, 6, 12), coatMat);
        tie.position.set(0, 0.032, -0.118);
        head.add(tie);
        const tail = new THREE.Mesh(new THREE.CapsuleGeometry(0.032, 0.15, 6, 10), hairMat);
        tail.position.set(0, -0.048, -0.148);
        tail.rotation.x = 0.28;
        head.add(tail);
        const back = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.08, 6, 10), hairMat);
        back.scale.set(1.15, 1, 0.6);
        back.position.set(0, -0.01, -0.078);
        head.add(back);
      } else {
        const back = new THREE.Mesh(new THREE.CapsuleGeometry(0.056, 0.08, 6, 10), hairMat);
        back.rotation.z = Math.PI / 2;
        back.scale.set(1, 0.9, 0.68);
        back.position.set(0, -0.008, -0.078);
        head.add(back);
      }
    }

    const t0 = (idx * 0.29) % 0.9;
    const p0 = def.route[0];
    const p1 = def.route[1];
    g.position.set(p0[0] + (p1[0] - p0[0]) * t0, 0.06, p0[1] + (p1[1] - p0[1]) * t0);
    g.scale.setScalar(isFemale ? 0.96 : 1.03);

    return {
      group: g,
      bodyRoot,
      head,
      leftLeg: leftL.hipPivot,
      rightLeg: rightL.hipPivot,
      leftShin: leftL.shinPivot,
      rightShin: rightL.shinPivot,
      leftArm: leftA.armPivot,
      rightArm: rightA.armPivot,
      leftFore: leftA.forePivot,
      rightFore: rightA.forePivot,
      route: def.route,
      segIdx: 1,
      routeDir: 1,
      speed: def.speed,
      walkPhase: idx * 1.4,
      pauseTimer: 0,
      recoilTimer: 0,
      pauseChance: def.pauseChance,
      holdsCoffee: def.prop === 'coffee',
      holdsBagRight: def.prop === 'bag',
      phase: idx * 1.7,
    };
  }

  public getActorPositions(): Array<{ x: number; z: number }> {
    return this.actors.map((a) => ({ x: a.group.position.x, z: a.group.position.z }));
  }

  public update(
    dt: number,
    elapsed: number,
    obstacles: TrafficObstacle[],
    signalState: TrafficSignalState
  ) {
    this.actors.forEach((a) => {
      // 1. Anti-ghosting bumper collision: NEVER let any car or courier van pass through a pedestrian
      let bumped = false;
      for (let i = 0; i < obstacles.length; i++) {
        const o = obstacles[i];
        const padX = o.halfX + 0.48;
        const padZ = o.halfZ + 0.48;
        const dxO = a.group.position.x - o.x;
        const dzO = a.group.position.z - o.z;
        if (Math.abs(dxO) < padX && Math.abs(dzO) < padZ) {
          if (o.dir !== 0) {
            // Sideways jump out of the traffic lane toward the nearest clear side / curb
            const pushDir =
              o.z >= 29
                ? dzO < -0.18
                  ? -1
                  : 1
                : dzO > 0.18
                  ? 1
                  : -1;
            a.group.position.z = o.z + pushDir * (padZ + 0.18);
          } else {
            // Stationary/cross-moving obstacle (e.g. delivery van): separate along min penetration axis
            const penX = padX - Math.abs(dxO);
            const penZ = padZ - Math.abs(dzO);
            if (penX < penZ) {
              a.group.position.x = o.x + (dxO >= 0 ? 1 : -1) * (padX + 0.12);
            } else {
              a.group.position.z = o.z + (dzO >= 0 ? 1 : -1) * (padZ + 0.12);
            }
          }
          a.recoilTimer = 0.65;
          a.pauseTimer = 0;
          bumped = true;
        }
      }

      if (a.recoilTimer > 0) {
        a.recoilTimer = Math.max(0, a.recoilTimer - dt);
        const t = a.recoilTimer / 0.65;
        a.bodyRoot.position.y = 0.82 + Math.sin(t * Math.PI) * 0.1;
        a.leftArm.rotation.x = THREE.MathUtils.damp(a.leftArm.rotation.x, -1.35 * t, 14, dt);
        a.rightArm.rotation.x = THREE.MathUtils.damp(a.rightArm.rotation.x, -1.35 * t, 14, dt);
        a.leftFore.rotation.x = THREE.MathUtils.damp(a.leftFore.rotation.x, -0.55, 12, dt);
        a.rightFore.rotation.x = THREE.MathUtils.damp(a.rightFore.rotation.x, -0.55, 12, dt);
        a.leftLeg.rotation.x = THREE.MathUtils.damp(a.leftLeg.rotation.x, 0.25 * t, 12, dt);
        a.rightLeg.rotation.x = THREE.MathUtils.damp(a.rightLeg.rotation.x, -0.3 * t, 12, dt);
        a.leftShin.rotation.x = THREE.MathUtils.damp(a.leftShin.rotation.x, 0.3 * t, 12, dt);
        a.rightShin.rotation.x = THREE.MathUtils.damp(a.rightShin.rotation.x, 0.3 * t, 12, dt);
        a.head.rotation.y = Math.sin(elapsed * 8 + a.phase) * 0.35;
        if (bumped) return;
        return;
      }

      const distFromRoadCenter = Math.abs(a.group.position.z - 29);
      const insideRoad = distFromRoadCenter < 5.75;

      if (a.pauseTimer > 0 && !insideRoad) {
        a.pauseTimer -= dt;
        a.leftLeg.rotation.x = THREE.MathUtils.damp(a.leftLeg.rotation.x, 0, 8, dt);
        a.rightLeg.rotation.x = THREE.MathUtils.damp(a.rightLeg.rotation.x, 0, 8, dt);
        a.leftShin.rotation.x = THREE.MathUtils.damp(a.leftShin.rotation.x, 0, 8, dt);
        a.rightShin.rotation.x = THREE.MathUtils.damp(a.rightShin.rotation.x, 0, 8, dt);
        a.leftArm.rotation.x = THREE.MathUtils.damp(a.leftArm.rotation.x, 0, 8, dt);
        a.rightArm.rotation.x = THREE.MathUtils.damp(
          a.rightArm.rotation.x,
          a.holdsCoffee ? -0.35 : a.holdsBagRight ? 0.08 : 0,
          8,
          dt
        );
        a.rightFore.rotation.x = THREE.MathUtils.damp(
          a.rightFore.rotation.x,
          a.holdsCoffee ? -0.95 : -0.18,
          8,
          dt
        );
        a.leftFore.rotation.x = THREE.MathUtils.damp(a.leftFore.rotation.x, -0.12, 8, dt);
        a.bodyRoot.position.y = THREE.MathUtils.damp(a.bodyRoot.position.y, 0.82, 8, dt);
        a.head.rotation.y = Math.sin(elapsed * 1.1 + a.phase) * 0.4;
        return;
      }

      const target = a.route[a.segIdx];
      const dx = target[0] - a.group.position.x;
      const dz = target[1] - a.group.position.z;
      const dist = Math.hypot(dx, dz);

      // 2. Strict traffic light & safe-lane rule before stepping off the curb onto the main road
      const nearCrosswalkOrCrossStreet =
        Math.abs(a.group.position.x) < 2.6 ||
        Math.abs(a.group.position.x - -32.5) < 2.6 ||
        Math.abs(a.group.position.x - 44.2) < 2.6;
      const headingIntoRoad =
        Math.abs(target[1] - 29) < distFromRoadCenter &&
        distFromRoadCenter >= 5.75 &&
        distFromRoadCenter <= 8.2 &&
        Math.abs(dz) > 0.2;

      if (nearCrosswalkOrCrossStreet && headingIntoRoad) {
        // Check BOTH lanes across the crosswalk so nobody steps out while a car occupies or nears either lane
        const anyLaneBlocked = obstacles.some(
          (o) =>
            Math.abs(o.x - a.group.position.x) < o.halfX + 6.4 &&
            Math.abs(o.z - 29) < 6.4
        );
        const greenToEnter = signalState === 'ped_green';

        if (!greenToEnter || anyLaneBlocked) {
          // Wait politely on the curb facing the road, glancing left and right
          const faceYaw = a.group.position.z < 29 ? 0 : Math.PI;
          let yawDiff = faceYaw - a.group.rotation.y;
          while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
          while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
          a.group.rotation.y += yawDiff * (1 - Math.exp(-8 * dt));

          a.leftLeg.rotation.x = THREE.MathUtils.damp(a.leftLeg.rotation.x, 0, 9, dt);
          a.rightLeg.rotation.x = THREE.MathUtils.damp(a.rightLeg.rotation.x, 0, 9, dt);
          a.leftShin.rotation.x = THREE.MathUtils.damp(a.leftShin.rotation.x, 0, 9, dt);
          a.rightShin.rotation.x = THREE.MathUtils.damp(a.rightShin.rotation.x, 0, 9, dt);
          a.leftArm.rotation.x = THREE.MathUtils.damp(a.leftArm.rotation.x, 0, 8, dt);
          a.rightArm.rotation.x = THREE.MathUtils.damp(
            a.rightArm.rotation.x,
            a.holdsCoffee ? -0.35 : a.holdsBagRight ? 0.08 : 0,
            8,
            dt
          );
          a.bodyRoot.position.y = THREE.MathUtils.damp(a.bodyRoot.position.y, 0.82, 8, dt);
          a.head.rotation.y = Math.sin(elapsed * 2.1 + a.phase) * 0.52;
          return;
        }
      }

      if (dist < 0.28) {
        if (!insideRoad && Math.random() < a.pauseChance) {
          a.pauseTimer = 1.4 + Math.random() * 2.2;
        }
        // Ping-pong along multi-point routes so crosswalk walkers ALWAYS return across the zebra!
        if (a.route.length <= 2) {
          a.segIdx = a.segIdx === 0 ? 1 : 0;
        } else {
          const next = a.segIdx + a.routeDir;
          if (next >= a.route.length) {
            a.routeDir = -1;
            a.segIdx = a.route.length - 2;
          } else if (next < 0) {
            a.routeDir = 1;
            a.segIdx = 1;
          } else {
            a.segIdx = next;
          }
        }
        return;
      }

      // Hustle briskly across the crosswalk if the pedestrian signal starts blinking or turns red
      const hustle = insideRoad && signalState !== 'ped_green' ? 1.5 : 1.0;
      const moveSpeed = a.speed * hustle;
      const step = Math.min(dist, moveSpeed * dt);
      const nextX = a.group.position.x + (dx / dist) * step;
      const nextZ = a.group.position.z + (dz / dist) * step;

      // 3. Forward look-ahead obstacle avoidance: NEVER walk blindly into a car or van!
      let blockedAhead = false;
      for (let i = 0; i < obstacles.length; i++) {
        const o = obstacles[i];
        const safeX = o.halfX + 0.92;
        const safeZ = o.halfZ + 0.92;
        const insideNext = Math.abs(nextX - o.x) < safeX && Math.abs(nextZ - o.z) < safeZ;
        if (insideNext) {
          const curDist = Math.hypot(a.group.position.x - o.x, a.group.position.z - o.z);
          const nextDist = Math.hypot(nextX - o.x, nextZ - o.z);
          if (nextDist <= curDist) {
            blockedAhead = true;
            break;
          }
        }
      }

      if (blockedAhead) {
        a.leftLeg.rotation.x = THREE.MathUtils.damp(a.leftLeg.rotation.x, 0, 10, dt);
        a.rightLeg.rotation.x = THREE.MathUtils.damp(a.rightLeg.rotation.x, 0, 10, dt);
        a.leftShin.rotation.x = THREE.MathUtils.damp(a.leftShin.rotation.x, 0, 10, dt);
        a.rightShin.rotation.x = THREE.MathUtils.damp(a.rightShin.rotation.x, 0, 10, dt);
        a.leftArm.rotation.x = THREE.MathUtils.damp(a.leftArm.rotation.x, 0, 9, dt);
        a.rightArm.rotation.x = THREE.MathUtils.damp(
          a.rightArm.rotation.x,
          a.holdsCoffee ? -0.35 : a.holdsBagRight ? 0.08 : 0,
          9,
          dt
        );
        a.bodyRoot.position.y = THREE.MathUtils.damp(a.bodyRoot.position.y, 0.82, 9, dt);
        a.head.rotation.y = Math.sin(elapsed * 2.4 + a.phase) * 0.45;
        return;
      }

      a.group.position.x = nextX;
      a.group.position.z = nextZ;
      const yaw = Math.atan2(dx, dz);
      let diff = yaw - a.group.rotation.y;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      a.group.rotation.y += diff * (1 - Math.exp(-8 * dt));

      a.walkPhase += dt * (moveSpeed * 4.4);
      const swing = Math.sin(a.walkPhase) * (hustle > 1 ? 0.58 : 0.46);
      a.leftLeg.rotation.x = swing;
      a.rightLeg.rotation.x = -swing;
      // Realistic natural knee bend on trailing leg
      a.leftShin.rotation.x = Math.max(0, -Math.sin(a.walkPhase + 0.5) * 0.48);
      a.rightShin.rotation.x = Math.max(0, Math.sin(a.walkPhase + 0.5) * 0.48);

      a.leftArm.rotation.x = -swing * 0.55;
      a.leftFore.rotation.x = -0.18 - Math.max(0, swing) * 0.28;
      if (a.holdsCoffee) {
        a.rightArm.rotation.x = -0.35 + Math.sin(a.walkPhase) * 0.04;
        a.rightFore.rotation.x = -0.95;
      } else if (a.holdsBagRight) {
        a.rightArm.rotation.x = 0.06 - swing * 0.14;
        a.rightFore.rotation.x = -0.22;
      } else {
        a.rightArm.rotation.x = swing * 0.55;
        a.rightFore.rotation.x = -0.18 - Math.max(0, -swing) * 0.28;
      }
      a.bodyRoot.position.y = 0.82 + Math.abs(Math.sin(a.walkPhase)) * 0.028;
      a.head.rotation.y = Math.sin(elapsed * 0.8 + a.phase) * 0.14;
    });
  }

  public dispose() {
    this.shadowTex.dispose();
  }
}
