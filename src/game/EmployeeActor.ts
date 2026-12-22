import * as THREE from 'three';
import { CustomerOrder, EmployeeDef, EmployeeStatusSnapshot } from './types';
import { EMPLOYEE_SUIT_COLORS } from './catalog';
import { createMechanicFaceTexture } from './textures';

export interface CarObstacle {
  x: number;
  z: number;
  halfX: number;
  halfZ: number;
  liftHeight: number;
}

export interface PostObstacle {
  x: number;
  z: number;
  halfX: number;
  halfZ: number;
}

const LOOK_CONFIGS: Record<
  string,
  { skin: number; skinHex: string; hair: number; hairHex: string; eyeHex: string; stubble: boolean; beard: boolean; glasses: boolean; safetyStripe: string; smile: number }
> = {
  emp_1: { skin: 0xe3b595, skinHex: '#e3b595', hair: 0x2b1d14, hairHex: '#2b1d14', eyeHex: '#5c3d2e', stubble: false, beard: true, glasses: false, safetyStripe: '#eab308', smile: 0.42 },
  emp_2: { skin: 0xebc2a4, skinHex: '#ebc2a4', hair: 0x4b3621, hairHex: '#4b3621', eyeHex: '#3b6d4a', stubble: true, beard: false, glasses: false, safetyStripe: '#cbd5e1', smile: 0.65 },
  emp_3: { skin: 0xdcb092, skinHex: '#dcb092', hair: 0x1e2430, hairHex: '#1e2430', eyeHex: '#2f659c', stubble: false, beard: false, glasses: true, safetyStripe: '#38bdf8', smile: 0.35 },
  emp_4: { skin: 0xe7bda0, skinHex: '#e7bda0', hair: 0x4a2511, hairHex: '#4a2511', eyeHex: '#6d4c41', stubble: true, beard: false, glasses: false, safetyStripe: '#fbbf24', smile: 0.55 },
  emp_5: { skin: 0xdeb192, skinHex: '#deb192', hair: 0x1f2937, hairHex: '#1f2937', eyeHex: '#2d6a6a', stubble: false, beard: true, glasses: true, safetyStripe: '#2dd4bf', smile: 0.45 },
};

function createWorkwearTexture(baseHex: string, shirtHex: string, stripeHex: string, nameText: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  // Base denim/canvas overalls fabric
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);

  // Subtle vertical weave grain
  ctx.fillStyle = 'rgba(0,0,0,0.06)';
  for (let x = 0; x < 256; x += 4) ctx.fillRect(x, 0, 1, 256);
  ctx.fillStyle = 'rgba(255,255,255,0.04)';
  for (let y = 0; y < 256; y += 6) ctx.fillRect(0, y, 256, 1);

  // High-visibility safety stripe around chest/midsection
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(0, 128, 256, 22);
  ctx.fillStyle = stripeHex;
  ctx.fillRect(0, 134, 256, 10);

  // Subtle central zipper seam & contrast placket
  ctx.fillStyle = 'rgba(15, 23, 42, 0.35)';
  ctx.fillRect(124, 0, 8, 256);
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(127, 0, 2, 256);

  // Two chest pockets with flaps
  ctx.fillStyle = 'rgba(0,0,0,0.16)';
  ctx.fillRect(72, 62, 42, 42);
  ctx.fillRect(142, 62, 42, 42);
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.fillRect(70, 60, 46, 12);
  ctx.fillRect(140, 60, 46, 12);

  // Pen tucked in left pocket
  ctx.fillStyle = '#ef4444';
  ctx.fillRect(148, 48, 5, 16);
  ctx.fillStyle = '#facc15';
  ctx.fillRect(156, 50, 4, 14);

  // Embroidered name patch on right chest (viewer left)
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(72, 80, 40, 14);
  ctx.fillStyle = shirtHex;
  ctx.fillRect(74, 82, 36, 10);
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 8px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(nameText.toUpperCase().slice(0, 7), 92, 87);

  // Stitching accents
  ctx.strokeStyle = 'rgba(255,255,255,0.18)';
  ctx.setLineDash([4, 4]);
  ctx.lineWidth = 2;
  ctx.strokeRect(18, 12, 220, 232);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 60);
  grad.addColorStop(0, 'rgba(0,0,0,0.48)');
  grad.addColorStop(0.55, 'rgba(0,0,0,0.22)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

export class EmployeeActor {
  public readonly id: string;
  public readonly group = new THREE.Group();
  public readonly suitColor: string;

  private poseRoot: THREE.Group;
  private creeperGroup: THREE.Group;
  private shadowDisc: THREE.Mesh;
  private leftLegPivot: THREE.Group;
  private rightLegPivot: THREE.Group;
  private leftKneePivot: THREE.Group;
  private rightKneePivot: THREE.Group;
  private leftArmPivot: THREE.Group;
  private rightArmPivot: THREE.Group;
  private leftForearmPivot: THREE.Group;
  private rightForearmPivot: THREE.Group;
  private bodyRoot: THREE.Group;
  private headGroup: THREE.Group;
  private wrenchGroup: THREE.Group;
  private sparkCluster: THREE.Group;
  private scannerGroup: THREE.Group;
  private oilCanGroup: THREE.Group;
  private sprayGunGroup: THREE.Group;
  private sprayMistMat: THREE.MeshBasicMaterial;
  private sprayMist: THREE.Mesh;

  private labelCanvas: HTMLCanvasElement;
  private labelCtx: CanvasRenderingContext2D;
  private labelTex: THREE.CanvasTexture;
  private labelSprite: THREE.Sprite;
  private workwearTex: THREE.CanvasTexture;
  private faceTex: THREE.CanvasTexture;
  private shadowTex: THREE.CanvasTexture;
  private lastLabelKey = '';

  private walkPhase = 0;
  private workPhase = 0;
  private velX = 0;
  private velZ = 0;
  private smoothSteerX = 0;
  private smoothSteerZ = 0;
  private wasWalking = false;
  private walkBlend = 0;
  private lieBlend = 0;
  private lastStationKey = '';
  private currentAction = 'Свободен';
  private currentPhase: EmployeeStatusSnapshot['phase'] = 'idle';

  public isWalkingNow(): boolean {
    return this.wasWalking;
  }

  public isLyingNow(): boolean {
    return this.lieBlend > 0.25;
  }

  constructor(emp: EmployeeDef) {
    this.id = emp.id;
    const colors = EMPLOYEE_SUIT_COLORS[emp.id] || {
      overalls: '#15803d',
      shirt: '#d97706',
      cap: '#0f172a',
    };
    const look = LOOK_CONFIGS[emp.id] || LOOK_CONFIGS.emp_1;
    const shortName = emp.name.split(' ')[0];
    this.suitColor = colors.overalls;

    // Ground contact shadow disc
    this.shadowTex = createContactShadowTexture();
    this.shadowDisc = new THREE.Mesh(
      new THREE.PlaneGeometry(0.95, 0.95),
      new THREE.MeshBasicMaterial({ map: this.shadowTex, transparent: true, depthWrite: false, opacity: 0.9 })
    );
    this.shadowDisc.rotation.x = -Math.PI / 2;
    this.shadowDisc.position.y = 0.048;
    this.group.add(this.shadowDisc);

    // Rolling mechanic creeper board (appears automatically when lying down under lifted cars)
    this.creeperGroup = new THREE.Group();
    this.creeperGroup.visible = false;
    const creeperFrameMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.72, roughness: 0.42 });
    const creeperPadMat = new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.68, metalness: 0.08 });
    const creeperHeadMat = new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.62 });
    const creeperDeck = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.045, 1.38), creeperPadMat);
    creeperDeck.position.set(0, 0.122, 0.12);
    creeperDeck.castShadow = true;
    this.creeperGroup.add(creeperDeck);
    const creeperRail = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.032, 1.44), creeperFrameMat);
    creeperRail.position.set(0, 0.102, 0.12);
    this.creeperGroup.add(creeperRail);
    const creeperHeadrest = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.065, 0.24), creeperHeadMat);
    creeperHeadrest.position.set(0, 0.162, 0.66);
    creeperHeadrest.rotation.x = -0.14;
    this.creeperGroup.add(creeperHeadrest);
    const casterGeo = new THREE.CylinderGeometry(0.038, 0.038, 0.028, 10);
    [[-0.26, -0.48], [0.26, -0.48], [-0.26, 0.72], [0.26, 0.72]].forEach(([cx, cz]) => {
      const caster = new THREE.Mesh(casterGeo, creeperFrameMat);
      caster.rotation.z = Math.PI / 2;
      caster.position.set(cx, 0.078, cz);
      this.creeperGroup.add(caster);
    });
    this.group.add(this.creeperGroup);

    // Pose root wraps legs + bodyRoot so lying flat on the creeper rotates the entire character cleanly
    this.poseRoot = new THREE.Group();
    this.group.add(this.poseRoot);

    // Materials
    this.workwearTex = createWorkwearTexture(colors.overalls, colors.shirt, look.safetyStripe, shortName);
    const overallsMat = new THREE.MeshStandardMaterial({ color: colors.overalls, roughness: 0.8, metalness: 0.05 });
    const torsoMat = new THREE.MeshStandardMaterial({ map: this.workwearTex, roughness: 0.78, metalness: 0.06 });
    const shirtMat = new THREE.MeshStandardMaterial({ color: colors.shirt, roughness: 0.82 });
    const skinMat = new THREE.MeshStandardMaterial({ color: look.skin, roughness: 0.58 });
    const hairMat = new THREE.MeshStandardMaterial({ color: look.hair, roughness: 0.86 });
    const bootMat = new THREE.MeshStandardMaterial({ color: 0x1b1f26, roughness: 0.76, metalness: 0.08 });
    const soleMat = new THREE.MeshStandardMaterial({ color: 0x0f1115, roughness: 0.92 });
    const gloveMat = new THREE.MeshStandardMaterial({ color: 0x272c35, roughness: 0.72, metalness: 0.1 });
    const leatherMat = new THREE.MeshStandardMaterial({ color: 0x452a1b, roughness: 0.78 });
    const capMat = new THREE.MeshStandardMaterial({ color: colors.cap, roughness: 0.68 });
    const chromeMat = new THREE.MeshStandardMaterial({ color: 0xd9dde2, metalness: 0.9, roughness: 0.18 });
    const padMat = new THREE.MeshStandardMaterial({ color: 0x1f252e, roughness: 0.85 });
    const stripeMat = new THREE.MeshStandardMaterial({
      color: look.safetyStripe,
      roughness: 0.35,
      metalness: 0.25,
    });

    // Helper for building articulated 2-segment legs (hip -> thigh -> knee -> calf -> boot)
    // Standing: hipY = 0.80, thigh = 0.36, calf+sole bottom = 0.44 -> flush on floor y=0
    const buildLeg = (side: -1 | 1) => {
      const hipPivot = new THREE.Group();
      hipPivot.position.set(side * 0.12, 0.80, 0);

      // Hip ball seals thigh seamlessly into pelvis
      const hipJoint = new THREE.Mesh(new THREE.SphereGeometry(0.10, 10, 8), overallsMat);
      hipPivot.add(hipJoint);

      // Thigh
      const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.092, 0.36, 12), overallsMat);
      thigh.position.set(0, -0.18, 0);
      thigh.castShadow = true;
      hipPivot.add(thigh);

      // Knee pivot at -0.36 below hip
      const kneePivot = new THREE.Group();
      kneePivot.position.set(0, -0.36, 0);
      hipPivot.add(kneePivot);

      const kneeJoint = new THREE.Mesh(new THREE.SphereGeometry(0.088, 10, 10), overallsMat);
      kneePivot.add(kneeJoint);

      // Reinforced knee pad
      const knee = new THREE.Mesh(new THREE.BoxGeometry(0.145, 0.12, 0.05), padMat);
      knee.position.set(0, 0, -0.074);
      kneePivot.add(knee);

      // Calf
      const calf = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.072, 0.32, 12), overallsMat);
      calf.position.set(0, -0.16, 0);
      calf.castShadow = true;
      kneePivot.add(calf);

      // Safety reflective cuff stripe
      const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.079, 0.076, 0.035, 12), stripeMat);
      cuff.position.set(0, -0.25, 0);
      kneePivot.add(cuff);

      // Lace-up work boot
      const bootShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.076, 0.08, 0.09, 12), bootMat);
      bootShaft.position.set(0, -0.35, 0);
      bootShaft.castShadow = true;
      kneePivot.add(bootShaft);

      const bootBody = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.12, 6, 10), bootMat);
      bootBody.rotation.x = Math.PI / 2;
      bootBody.scale.set(1.06, 1.0, 0.85);
      bootBody.position.set(0, -0.388, -0.055);
      bootBody.castShadow = true;
      kneePivot.add(bootBody);

      const sole = new THREE.Mesh(new THREE.BoxGeometry(0.145, 0.032, 0.27), soleMat);
      sole.position.set(0, -0.424, -0.052);
      kneePivot.add(sole);

      return { hipPivot, kneePivot };
    };

    const leftLeg = buildLeg(-1);
    const rightLeg = buildLeg(1);
    this.leftLegPivot = leftLeg.hipPivot;
    this.leftKneePivot = leftLeg.kneePivot;
    this.rightLegPivot = rightLeg.hipPivot;
    this.rightKneePivot = rightLeg.kneePivot;
    this.poseRoot.add(this.leftLegPivot, this.rightLegPivot);

    // Body root (hips + torso + arms + head) for natural walk/work bounce
    this.bodyRoot = new THREE.Group();
    this.bodyRoot.position.set(0, 0.8, 0);
    this.poseRoot.add(this.bodyRoot);

    // Pelvis / hip block connecting legs seamlessly
    const pelvis = new THREE.Mesh(new THREE.CylinderGeometry(0.195, 0.205, 0.16, 14), overallsMat);
    pelvis.scale.set(1.12, 1.0, 0.72);
    pelvis.position.set(0, 0.04, 0);
    pelvis.castShadow = true;
    this.bodyRoot.add(pelvis);

    // Heavy leather tool belt + brass buckle + pouches + screwdrivers
    const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.212, 0.212, 0.075, 16), leatherMat);
    belt.scale.set(1.14, 1.0, 0.75);
    belt.position.set(0, 0.085, 0);
    this.bodyRoot.add(belt);

    const buckle = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, 0.068, 0.025),
      new THREE.MeshStandardMaterial({ color: 0xd4a017, metalness: 0.85, roughness: 0.25 })
    );
    buckle.position.set(0, 0.085, -0.162);
    this.bodyRoot.add(buckle);

    [-0.21, 0.21].forEach((px, idx) => {
      const pouch = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.13, 0.13), leatherMat);
      pouch.position.set(px, 0.04, idx === 0 ? -0.02 : 0.02);
      this.bodyRoot.add(pouch);
      const driver = new THREE.Mesh(
        new THREE.CylinderGeometry(0.015, 0.015, 0.11, 8),
        new THREE.MeshStandardMaterial({ color: idx === 0 ? 0xef4444 : 0xfacc15, roughness: 0.4 })
      );
      driver.position.set(px, 0.13, idx === 0 ? -0.02 : 0.02);
      this.bodyRoot.add(driver);
    });

    // Tapered athletic torso with procedural workwear canvas texture
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.235, 0.195, 0.52, 16), torsoMat);
    torso.scale.set(1.12, 1.0, 0.72);
    torso.rotation.y = Math.PI; // face front chest pocket & name patch toward -Z (forward)
    torso.position.set(0, 0.35, 0);
    torso.castShadow = true;
    this.bodyRoot.add(torso);

    // Shoulder pads / yoke bridging arms tightly into torso
    const shoulders = new THREE.Mesh(new THREE.CapsuleGeometry(0.115, 0.33, 8, 12), overallsMat);
    shoulders.rotation.z = Math.PI / 2;
    shoulders.scale.set(1.0, 1.0, 1.15);
    shoulders.position.set(0, 0.56, 0);
    shoulders.castShadow = true;
    this.bodyRoot.add(shoulders);

    // Folded shirt collar at neckline
    const shirtInner = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.13, 0.09, 14), shirtMat);
    shirtInner.position.set(0, 0.625, 0);
    this.bodyRoot.add(shirtInner);
    [-1, 1].forEach((side) => {
      const collarFlap = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.035, 0.08), overallsMat);
      collarFlap.position.set(side * 0.085, 0.635, -0.085);
      collarFlap.rotation.y = side * 0.45;
      collarFlap.rotation.x = 0.25;
      this.bodyRoot.add(collarFlap);
    });

    // Helper for articulated arms connected solidly at shoulder socket
    const buildArm = (side: -1 | 1) => {
      const shoulderPivot = new THREE.Group();
      shoulderPivot.position.set(side * 0.255, 0.555, 0);

      // Shoulder cap (seamless joint into yoke)
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.092, 12, 10), shirtMat);
      cap.castShadow = true;
      shoulderPivot.add(cap);

      // Short rolled-up sleeve upper arm
      const upperArm = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.068, 0.25, 12), shirtMat);
      upperArm.position.set(0, -0.125, 0);
      upperArm.castShadow = true;
      shoulderPivot.add(upperArm);

      // Rolled sleeve cuff
      const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.014, 6, 12), shirtMat);
      cuff.rotation.x = Math.PI / 2;
      cuff.position.set(0, -0.24, 0);
      shoulderPivot.add(cuff);

      // Forearm pivot at elbow
      const forearmPivot = new THREE.Group();
      forearmPivot.position.set(0, -0.255, 0);

      const elbow = new THREE.Mesh(new THREE.SphereGeometry(0.058, 10, 8), skinMat);
      forearmPivot.add(elbow);

      // Bare skin forearm (authentic mechanic look!)
      const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.048, 0.24, 10), skinMat);
      forearm.position.set(0, -0.12, 0);
      forearm.castShadow = true;
      forearmPivot.add(forearm);

      // Watch band on left wrist
      if (side === -1) {
        const watch = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.025, 10), bootMat);
        watch.position.set(0, -0.215, 0);
        forearmPivot.add(watch);
      }

      // Dark mechanic work glove hand
      const gloveWrist = new THREE.Mesh(new THREE.CylinderGeometry(0.053, 0.05, 0.04, 10), gloveMat);
      gloveWrist.position.set(0, -0.245, 0);
      forearmPivot.add(gloveWrist);

      const palm = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.09, 0.055), gloveMat);
      palm.position.set(0, -0.295, -0.005);
      palm.castShadow = true;
      forearmPivot.add(palm);

      const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.017, 0.04, 4, 6), gloveMat);
      thumb.position.set(-side * 0.036, -0.29, -0.025);
      thumb.rotation.z = side * 0.45;
      forearmPivot.add(thumb);

      shoulderPivot.add(forearmPivot);
      return { shoulderPivot, forearmPivot };
    };

    const leftArm = buildArm(-1);
    const rightArm = buildArm(1);
    this.leftArmPivot = leftArm.shoulderPivot;
    this.leftForearmPivot = leftArm.forearmPivot;
    this.rightArmPivot = rightArm.shoulderPivot;
    this.rightForearmPivot = rightArm.forearmPivot;
    this.bodyRoot.add(this.leftArmPivot, this.rightArmPivot);

    // Chrome open-end wrench prop attached to right gloved hand
    this.wrenchGroup = new THREE.Group();
    this.wrenchGroup.position.set(0, -0.31, -0.06);
    const wrenchShaft = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.032, 0.30), chromeMat);
    wrenchShaft.position.set(0, 0, -0.10);
    this.wrenchGroup.add(wrenchShaft);
    const wrenchJaw = new THREE.Mesh(new THREE.TorusGeometry(0.032, 0.01, 6, 12, Math.PI * 1.45), chromeMat);
    wrenchJaw.rotation.y = Math.PI / 2;
    wrenchJaw.rotation.z = -0.3;
    wrenchJaw.position.set(0, 0, -0.26);
    this.wrenchGroup.add(wrenchJaw);
    this.sparkCluster = new THREE.Group();
    this.sparkCluster.position.set(0, 0, -0.28);
    const sparkMat = new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.92 });
    const sparkCore = new THREE.Mesh(new THREE.SphereGeometry(0.036, 8, 8), sparkMat);
    this.sparkCluster.add(sparkCore);
    for (let s = 0; s < 5; s++) {
      const ray = new THREE.Mesh(
        new THREE.BoxGeometry(0.012, 0.012, 0.11),
        new THREE.MeshBasicMaterial({ color: s % 2 === 0 ? 0xfb923c : 0xfef08a, transparent: true, opacity: 0.85 })
      );
      ray.rotation.set(s * 0.9, s * 1.25, 0.4);
      ray.position.set(Math.sin(s * 1.7) * 0.05, Math.cos(s * 2.1) * 0.05, -0.02);
      this.sparkCluster.add(ray);
    }
    this.sparkCluster.visible = false;
    this.wrenchGroup.add(this.sparkCluster);
    this.rightForearmPivot.add(this.wrenchGroup);

    // Motor oil pouring canister prop attached to right gloved hand
    this.oilCanGroup = new THREE.Group();
    this.oilCanGroup.position.set(0.02, -0.30, -0.09);
    this.oilCanGroup.rotation.x = 0.65;
    const oilBody = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.21, 0.09),
      new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.35, metalness: 0.15 })
    );
    this.oilCanGroup.add(oilBody);
    const oilCap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.024, 0.028, 0.05, 8),
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.5 })
    );
    oilCap.position.set(0.035, 0.125, 0);
    this.oilCanGroup.add(oilCap);
    const oilLabel = new THREE.Mesh(
      new THREE.PlaneGeometry(0.10, 0.10),
      new THREE.MeshBasicMaterial({ color: 0xfef3c7, side: THREE.DoubleSide })
    );
    oilLabel.position.set(0, 0, -0.047);
    this.oilCanGroup.add(oilLabel);
    this.oilCanGroup.visible = false;
    this.rightForearmPivot.add(this.oilCanGroup);

    // HVLP Paint spray gun prop with translucent paint mist cone
    this.sprayGunGroup = new THREE.Group();
    this.sprayGunGroup.position.set(0, -0.29, -0.08);
    const gunBody = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.11, 0.16), chromeMat);
    gunBody.position.set(0, 0, -0.05);
    this.sprayGunGroup.add(gunBody);
    const paintCup = new THREE.Mesh(
      new THREE.CylinderGeometry(0.048, 0.036, 0.11, 10),
      new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.25, metalness: 0.3 })
    );
    paintCup.position.set(0, 0.09, -0.04);
    this.sprayGunGroup.add(paintCup);
    this.sprayMistMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.sprayMist = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.52, 12, 1, true), this.sprayMistMat);
    this.sprayMist.rotation.x = Math.PI / 2;
    this.sprayMist.position.set(0, 0, -0.38);
    this.sprayMist.visible = false;
    this.sprayGunGroup.add(this.sprayMist);
    this.sprayGunGroup.visible = false;
    this.rightForearmPivot.add(this.sprayGunGroup);

    // Detailed OBD-II tablet scanner prop attached to left gloved hand
    this.scannerGroup = new THREE.Group();
    this.scannerGroup.position.set(0.03, -0.29, -0.11);
    this.scannerGroup.rotation.x = -0.55;
    const tabletBody = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.025, 0.13),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5 })
    );
    this.scannerGroup.add(tabletBody);
    const tabletScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(0.15, 0.10),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8 })
    );
    tabletScreen.rotation.x = -Math.PI / 2;
    tabletScreen.position.y = 0.014;
    this.scannerGroup.add(tabletScreen);
    this.scannerGroup.visible = false;
    this.leftForearmPivot.add(this.scannerGroup);

    // Neck + sculpted head with facial features & cap
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.078, 0.12, 12), skinMat);
    neck.position.set(0, 0.67, 0);
    this.bodyRoot.add(neck);

    this.headGroup = new THREE.Group();
    this.headGroup.position.set(0, 0.84, 0);
    this.bodyRoot.add(this.headGroup);

    // Sculpted oval head with high-detail painted face texture (u=0.5 faces -Z via rotation.y = Math.PI / 2)
    this.faceTex = createMechanicFaceTexture({
      skinHex: look.skinHex,
      hairHex: look.hairHex,
      eyeHex: look.eyeHex,
      stubble: look.stubble,
      beard: look.beard,
      smile: look.smile,
    });
    const headFaceMat = new THREE.MeshStandardMaterial({
      map: this.faceTex,
      roughness: 0.56,
      metalness: 0.02,
    });
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.155, 24, 20), headFaceMat);
    head.rotation.y = Math.PI / 2;
    head.scale.set(0.98, 1.06, 0.94);
    head.castShadow = true;
    this.headGroup.add(head);

    // Ears positioned forward of back hair wrap so they stay cleanly visible
    [-1, 1].forEach((side) => {
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), skinMat);
      ear.scale.set(0.52, 0.98, 0.78);
      ear.position.set(side * 0.146, -0.012, -0.008);
      this.headGroup.add(ear);
    });

    // Hair back & sideburns tucked cleanly under cap dome
    const hairBack = new THREE.Mesh(
      new THREE.SphereGeometry(0.152, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.56),
      hairMat
    );
    hairBack.scale.set(0.95, 0.96, 0.98);
    hairBack.rotation.x = -0.34;
    hairBack.position.set(0, 0.02, 0.032);
    this.headGroup.add(hairBack);

    // Optional short beard/jawline volume for Mikhail
    if (look.beard) {
      const beard = new THREE.Mesh(
        new THREE.SphereGeometry(0.148, 14, 10, 0, Math.PI * 2, Math.PI * 0.62, Math.PI * 0.34),
        hairMat
      );
      beard.scale.set(0.94, 0.92, 0.98);
      beard.position.set(0, -0.022, -0.016);
      this.headGroup.add(beard);
    }

    // Subtle sculpted 3D nose ridge matching painted nostrils
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.044, 10), skinMat);
    nose.rotation.x = -Math.PI / 2;
    nose.position.set(0, -0.010, -0.155);
    this.headGroup.add(nose);

    // Clear safety glasses for electronics specialist
    if (look.glasses) {
      const frameMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.35, metalness: 0.5 });
      const lensMat = new THREE.MeshPhysicalMaterial({
        color: 0xbae6fd,
        transparent: true,
        opacity: 0.38,
        roughness: 0.08,
        metalness: 0.1,
      });
      const glassBar = new THREE.Mesh(new THREE.BoxGeometry(0.165, 0.048, 0.018), lensMat);
      glassBar.position.set(0, 0.02, -0.158);
      this.headGroup.add(glassBar);
      const topRim = new THREE.Mesh(new THREE.BoxGeometry(0.175, 0.01, 0.022), frameMat);
      topRim.position.set(0, 0.044, -0.158);
      this.headGroup.add(topRim);
    }

    // Layered mechanic cap with curved visor & logo patch
    const capDome = new THREE.Mesh(
      new THREE.SphereGeometry(0.163, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.53),
      capMat
    );
    capDome.scale.set(0.97, 1.0, 1.02);
    capDome.position.set(0, 0.042, 0);
    capDome.castShadow = true;
    this.headGroup.add(capDome);

    const visor = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.14, 0.018, 16, 1, false, Math.PI * 0.65, Math.PI * 0.7), capMat);
    visor.position.set(0, 0.045, -0.09);
    visor.rotation.x = 0.08;
    visor.castShadow = true;
    this.headGroup.add(visor);

    const capButton = new THREE.Mesh(new THREE.SphereGeometry(0.016, 8, 6), stripeMat);
    capButton.position.set(0, 0.205, 0);
    this.headGroup.add(capButton);

    const capPatch = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.04, 0.015), stripeMat);
    capPatch.position.set(0, 0.095, -0.158);
    this.headGroup.add(capPatch);

    // Clean floating first name only (no bulky box, dot, progress bar, or status line)
    this.labelCanvas = document.createElement('canvas');
    this.labelCanvas.width = 320;
    this.labelCanvas.height = 84;
    const ctx = this.labelCanvas.getContext('2d')!;
    this.labelCtx = ctx;
    this.labelTex = new THREE.CanvasTexture(this.labelCanvas);
    this.labelTex.colorSpace = THREE.SRGBColorSpace;
    this.labelSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.labelTex,
        transparent: true,
        depthTest: false,
        depthWrite: false,
      })
    );
    this.labelSprite.renderOrder = 12;
    this.labelSprite.position.set(0, 2.15, 0);
    this.labelSprite.scale.set(1.08, 0.28, 1);
    this.group.add(this.labelSprite);

    this.drawLabel(shortName);
  }

  private drawLabel(shortName: string) {
    if (shortName === this.lastLabelKey) return;
    this.lastLabelKey = shortName;

    const ctx = this.labelCtx;
    const w = this.labelCanvas.width;
    const h = this.labelCanvas.height;
    ctx.clearRect(0, 0, w, h);

    ctx.font = 'bold 46px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.miterLimit = 2;

    // Soft dark shadow + thin crisp outline for readability against any bright wall or lamp
    ctx.shadowColor = 'rgba(0, 0, 0, 0.65)';
    ctx.shadowBlur = 10;
    ctx.shadowOffsetY = 2;
    ctx.strokeStyle = 'rgba(10, 14, 24, 0.88)';
    ctx.lineWidth = 8;
    ctx.strokeText(shortName, w / 2, h / 2 + 2);

    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;
    ctx.fillStyle = '#f8fafc';
    ctx.fillText(shortName, w / 2, h / 2 + 2);

    this.labelTex.needsUpdate = true;
  }

  public getStatus(emp: EmployeeDef, order: CustomerOrder | undefined): EmployeeStatusSnapshot {
    return {
      id: emp.id,
      name: emp.name,
      action: this.currentAction,
      phase: this.currentPhase,
      orderTitle: order ? order.title : null,
      vehicleName: order ? `${order.vehicle.brand} ${order.vehicle.model}` : null,
      liftIndex: order ? order.vehicle.liftIndex : null,
      progress: order ? Math.round(order.assignedProgress) : 0,
      suitColor: this.suitColor,
    };
  }

  public update(
    dt: number,
    emp: EmployeeDef,
    order: CustomerOrder | undefined,
    bayCenter: { x: number; z: number } | null,
    homePos: { x: number; z: number },
    carObstacles: CarObstacle[] = [],
    targetCarFootprint: { halfX: number; halfZ: number } | null = null,
    liftPosts: PostObstacle[] = []
  ): { desiredLiftHeight: number | null; desiredHoodOpen: boolean | null } {
    this.group.visible = emp.hired;
    if (!emp.hired) return { desiredLiftHeight: null, desiredHoodOpen: null };

    const shortName = emp.name.split(' ')[0];
    let targetX = homePos.x;
    let targetZ = homePos.z;
    let lookX = homePos.x;
    let lookZ = homePos.z + 2;
    let desiredLiftHeight: number | null = null;
    let desiredHoodOpen: boolean | null = null;
    let active = false;
    let crouch = false;
    let activeTool: 'none' | 'wrench' | 'scanner' | 'oil' | 'spray' = 'none';

    // Snug standoffs just outside carObstacles so mechanics actually reach into the open hood, wheels & doors without clipping
    const frontStand = Math.max(2.38, (targetCarFootprint?.halfZ ?? 2.30) + 0.08);
    const sideStand = Math.max(1.28, (targetCarFootprint?.halfX ?? 0.96) + 0.08);
    const paintRx = Math.max(1.52, (targetCarFootprint?.halfX ?? 0.96) + 0.34);
    const paintRz = Math.max(2.58, (targetCarFootprint?.halfZ ?? 2.30) + 0.34);
    let allowUnderOwnBay = false;
    let shouldLieUnderCar = false;
    let stationKey = 'idle';

    if (order && bayCenter) {
      active = true;
      const p = order.assignedProgress;
      const ot = order.orderType;
      lookX = bayCenter.x;
      lookZ = bayCenter.z;

      if (p < 14) {
        this.currentPhase = 'diagnosing';
        this.currentAction = 'Подключение OBD-II сканера';
        targetX = bayCenter.x - sideStand;
        targetZ = bayCenter.z + Math.min(1.65, frontStand - 0.85);
        desiredLiftHeight = 0;
        desiredHoodOpen = true;
        activeTool = 'scanner';
      } else if (p < 36) {
        this.currentPhase = 'working';
        if (ot === 'oil_change' || ot === 'full_service') {
          this.currentAction = 'Слив старого масла под днищем';
          targetX = bayCenter.x;
          targetZ = bayCenter.z + 0.55;
          desiredLiftHeight = 1.62;
          desiredHoodOpen = false;
          activeTool = 'oil';
          allowUnderOwnBay = true;
          shouldLieUnderCar = true;
          stationKey = `${order.id}:drain`;
        } else if (ot === 'brake_service' || ot === 'tires_service' || ot === 'suspension_repair' || ot === 'rally_prep' || ot === 'offroad_lift' || ot === 'steering_rack') {
          this.currentAction =
            ot === 'tires_service'
              ? 'Снятие колеса (ПЛ)'
              : ot === 'suspension_repair' || ot === 'steering_rack'
              ? 'Разборка стойки (ПЛ)'
              : 'Замена колодок (ПЛ)';
          targetX = bayCenter.x - sideStand;
          targetZ = bayCenter.z + 1.25;
          desiredLiftHeight = 0.55;
          desiredHoodOpen = false;
          crouch = true;
          activeTool = 'wrench';
        } else if (ot === 'door_replace' || ot === 'rust_weld') {
          this.currentAction = ot === 'rust_weld' ? 'Сварка порогов и снятие двери' : 'Откручивание петель двери';
          targetX = bayCenter.x - sideStand;
          targetZ = bayCenter.z + 1.05;
          desiredLiftHeight = 0;
          desiredHoodOpen = false;
          activeTool = 'wrench';
        } else if (ot === 'paint_job' || ot === 'vip_detailing' || ot === 'body_restoration') {
          this.currentAction = 'Грунтование кузова (левая сторона)';
          // Calm discrete paint station stops (prevents continuous target drift shuffling)
          const station = Math.floor((p - 14) / 7.5);
          const angles = [-Math.PI * 0.72, -Math.PI * 0.32, Math.PI * 0.12];
          const angle = angles[Math.max(0, Math.min(angles.length - 1, station))];
          targetX = bayCenter.x + Math.sin(angle) * paintRx;
          targetZ = bayCenter.z + Math.cos(angle) * paintRz;
          desiredLiftHeight = 0;
          desiredHoodOpen = false;
          activeTool = 'spray';
          if (order.vehicle.targetPaint) this.sprayMistMat.color.set(order.vehicle.targetPaint.hex);
        } else if (ot === 'cooling_service' || ot === 'ac_recharge') {
          this.currentAction = ot === 'ac_recharge' ? 'Вакуумирование кондиционера' : 'Демонтаж радиатора';
          targetX = bayCenter.x + 0.25;
          targetZ = bayCenter.z + frontStand;
          desiredLiftHeight = 0;
          desiredHoodOpen = true;
          activeTool = 'wrench';
        } else if (ot === 'transmission_service' || ot === 'clutch_slip' || ot === 'exhaust_leak') {
          this.currentAction =
            ot === 'exhaust_leak' ? 'Снятие выхлопной трубы' : 'Разборка картера КПП и сцепления';
          targetX = bayCenter.x;
          targetZ = bayCenter.z - 0.15;
          desiredLiftHeight = 1.62;
          desiredHoodOpen = false;
          activeTool = 'wrench';
          allowUnderOwnBay = true;
          shouldLieUnderCar = true;
          stationKey = `${order.id}:underbody`;
        } else {
          this.currentAction = 'Разборка узлов под капотом';
          targetX = bayCenter.x;
          targetZ = bayCenter.z + frontStand;
          desiredLiftHeight = 0;
          desiredHoodOpen = true;
          activeTool = 'wrench';
        }
      } else if (p < 60) {
        this.currentPhase = 'working';
        if (ot === 'oil_change') {
          this.currentAction = 'Замена масляного фильтра';
          targetX = bayCenter.x;
          targetZ = bayCenter.z + 0.65;
          desiredLiftHeight = 1.62;
          desiredHoodOpen = false;
          activeTool = 'wrench';
          allowUnderOwnBay = true;
          shouldLieUnderCar = true;
          stationKey = `${order.id}:filter_under`;
        } else if (ot === 'brake_service' || ot === 'tires_service' || ot === 'suspension_repair' || ot === 'rally_prep' || ot === 'offroad_lift' || ot === 'steering_rack') {
          this.currentAction =
            ot === 'tires_service'
              ? 'Монтаж новых шин (ПП)'
              : ot === 'suspension_repair' || ot === 'steering_rack'
              ? 'Сборка новой стойки (ПП)'
              : 'Замена колодок (ПП)';
          targetX = bayCenter.x + sideStand;
          targetZ = bayCenter.z + 1.25;
          desiredLiftHeight = 0.55;
          desiredHoodOpen = false;
          crouch = true;
          activeTool = 'wrench';
        } else if (ot === 'paint_job' || ot === 'vip_detailing' || ot === 'body_restoration' || ot === 'rust_weld') {
          this.currentAction = 'Покраска кузова пульверизатором';
          const station = Math.floor((p - 36) / 8);
          const angles = [Math.PI * 0.28, Math.PI * 0.72, -Math.PI * 0.85];
          const angle = angles[Math.max(0, Math.min(angles.length - 1, station))];
          targetX = bayCenter.x + Math.sin(angle) * paintRx;
          targetZ = bayCenter.z + Math.cos(angle) * paintRz;
          desiredLiftHeight = 0;
          desiredHoodOpen = false;
          activeTool = 'spray';
          if (order.vehicle.targetPaint) this.sprayMistMat.color.set(order.vehicle.targetPaint.hex);
        } else if (ot === 'door_replace') {
          this.currentAction = 'Навеска и затяжка новой двери';
          targetX = bayCenter.x - sideStand;
          targetZ = bayCenter.z + 1.05;
          desiredLiftHeight = 0;
          desiredHoodOpen = false;
          activeTool = 'wrench';
        } else {
          this.currentAction = 'Замена изношенных узлов';
          targetX = bayCenter.x - 0.35;
          targetZ = bayCenter.z + frontStand;
          desiredLiftHeight = 0;
          desiredHoodOpen = true;
          activeTool = 'wrench';
        }
      } else if (p < 84) {
        this.currentPhase = 'working';
        if (ot === 'oil_change' || ot === 'full_service') {
          this.currentAction = 'Заливка свежего масла 5W-30';
          targetX = bayCenter.x + 0.1;
          targetZ = bayCenter.z + frontStand;
          desiredLiftHeight = 0;
          desiredHoodOpen = true;
          activeTool = 'oil';
        } else if (ot === 'brake_service' || ot === 'tires_service' || ot === 'rally_prep') {
          this.currentAction = 'Затяжка колёсных болтов (ЗЛ)';
          targetX = bayCenter.x - sideStand;
          targetZ = bayCenter.z - 1.25;
          desiredLiftHeight = 0.55;
          desiredHoodOpen = false;
          crouch = true;
          activeTool = 'wrench';
        } else if (ot === 'battery_replace' || ot === 'electronics_diag' || ot === 'alternator_fail' || ot === 'headlight_restore') {
          this.currentAction = ot === 'alternator_fail' ? 'Замена генератора и ремня' : 'Прошивка ЭБУ и тест АКБ';
          targetX = bayCenter.x - 0.35;
          targetZ = bayCenter.z + frontStand;
          desiredLiftHeight = 0;
          desiredHoodOpen = true;
          activeTool = 'scanner';
        } else if (ot === 'paint_job' || ot === 'vip_detailing') {
          this.currentAction = 'Финишный слой лака и полировка';
          targetX = bayCenter.x + sideStand + 0.12;
          targetZ = bayCenter.z + 0.65;
          desiredLiftHeight = 0;
          desiredHoodOpen = false;
          activeTool = 'spray';
          if (order.vehicle.targetPaint) this.sprayMistMat.color.set(order.vehicle.targetPaint.hex);
        } else {
          this.currentAction = 'Сборка и затяжка креплений';
          targetX = bayCenter.x + 0.28;
          targetZ = bayCenter.z + frontStand;
          desiredLiftHeight = 0;
          desiredHoodOpen = true;
          activeTool = 'wrench';
        }
      } else {
        this.currentPhase = 'testing';
        this.currentAction = 'Контрольный пуск и OBD-проверка';
        targetX = bayCenter.x - sideStand;
        targetZ = bayCenter.z + Math.min(1.85, frontStand - 0.7);
        desiredLiftHeight = 0;
        desiredHoodOpen = false;
        activeTool = 'scanner';
      }

      // If task wants to go under the car, wait cleanly outside the side edge until lift is raised high enough!
      let ownCarLiftHeight = 1.62;
      if (allowUnderOwnBay) {
        const ownCar = carObstacles.find(
          (o) => Math.abs(o.x - bayCenter.x) < 0.25 && Math.abs(o.z - bayCenter.z) < 0.25
        );
        ownCarLiftHeight = ownCar ? ownCar.liftHeight : 0;
        if (ownCarLiftHeight < 1.32) {
          shouldLieUnderCar = false;
          targetX = bayCenter.x - sideStand;
          targetZ = bayCenter.z + 1.15;
          stationKey = `${order.id}:wait_lift`;
        }
      }
      if (stationKey === 'idle') {
        stationKey = `${order.id}:${this.currentAction}:${targetX.toFixed(1)}:${targetZ.toFixed(1)}`;
      }
    } else {
      this.currentPhase = 'idle';
      this.currentAction = 'Свободен · ждёт заказ';
      stationKey = `home:${homePos.x.toFixed(1)}:${homePos.z.toFixed(1)}`;
    }

    // Ensure the raw target point NEVER sits inside any hydraulic lift column (margin strictly > repulsion pad!)
    const postMargin = 0.30;
    for (let pi = 0; pi < liftPosts.length; pi++) {
      const post = liftPosts[pi];
      const hx = post.halfX + postMargin;
      const hz = post.halfZ + postMargin;
      const rx = targetX - post.x;
      const rz = targetZ - post.z;
      const px = hx - Math.abs(rx);
      const pz = hz - Math.abs(rz);
      if (px > 0 && pz > 0) {
        if (pz < px) {
          targetZ = post.z + (rz >= 0 ? hz : -hz);
        } else {
          targetX = post.x + (rx >= 0 ? hx : -hx);
        }
      }
    }

    const dx = targetX - this.group.position.x;
    const dz = targetZ - this.group.position.z;
    const dist = Math.hypot(dx, dz);

    // Station-aware hysteresis prevents ANY walk <-> idle twitching or shuffling at the repair spot
    const stationChanged = stationKey !== this.lastStationKey;
    if (stationChanged) {
      this.lastStationKey = stationKey;
    }
    const startWalkDist = active ? (stationChanged ? 0.32 : 0.62) : 0.58;
    const stopWalkDist = active ? 0.14 : 0.24;
    const isWalking = this.wasWalking ? dist > stopWalkDist : dist > startWalkDist;
    this.wasWalking = isWalking;

    // Detect if mechanic is currently under or right beside a raised vehicle overhang so they duck naturally!
    let duckForCar = false;
    const curX = this.group.position.x;
    const curZ = this.group.position.z;
    for (let i = 0; i < carObstacles.length; i++) {
      const obs = carObstacles[i];
      if (obs.liftHeight >= 0.72 && obs.liftHeight < 2.15) {
        const margin = isWalking ? 0.42 : 0.25;
        if (
          Math.abs(curX - obs.x) < obs.halfX + margin &&
          Math.abs(curZ - obs.z) < obs.halfZ + margin
        ) {
          duckForCar = true;
          break;
        }
      }
    }

    const isLying = !isWalking && shouldLieUnderCar && active && this.currentPhase === 'working';

    const showTool = (t: typeof activeTool, workingSparks: boolean, spraying: boolean) => {
      this.wrenchGroup.visible = t === 'wrench';
      this.sparkCluster.visible = t === 'wrench' && workingSparks;
      this.scannerGroup.visible = t === 'scanner';
      this.oilCanGroup.visible = t === 'oil';
      this.sprayGunGroup.visible = t === 'spray';
      this.sprayMist.visible = t === 'spray' && spraying;
    };

    // Build smooth desired velocity — NEVER repel an employee away from the exact car they are repairing!
    let desiredVx = 0;
    let desiredVz = 0;
    let rawSteerX = 0;
    let rawSteerZ = 0;
    if (isWalking && dist > 0.001) {
      if (active) this.currentPhase = 'walking';
      const cruiseSpeed = duckForCar ? 1.55 : 2.05;
      const slowFactor = THREE.MathUtils.clamp(dist / 0.85, 0.24, 1);
      desiredVx = (dx / dist) * cruiseSpeed * slowFactor;
      desiredVz = (dz / dist) * cruiseSpeed * slowFactor;

      const lookAhead = 0.65;
      const dirX = dx / dist;
      const dirZ = dz / dist;

      // Soft repulsion around LOW cars (skip own target bay car during final approach so mechanic walks straight up!)
      for (let i = 0; i < carObstacles.length; i++) {
        const obs = carObstacles[i];
        if (obs.liftHeight >= 1.25) continue;
        const isOwnCar =
          bayCenter !== null &&
          Math.abs(obs.x - bayCenter.x) < 0.25 &&
          Math.abs(obs.z - bayCenter.z) < 0.25;
        // Never push the mechanic away from the side/front they're walking up to service!
        if (isOwnCar) {
          const sameSideX = (curX - obs.x) * (targetX - obs.x) >= -0.05;
          const sameSideZ = (curZ - obs.z) * (targetZ - obs.z) >= -0.05;
          if (dist < 1.9 && (sameSideX || sameSideZ)) continue;
        }
        const padX = obs.halfX + (isOwnCar ? 0.02 : 0.22);
        const padZ = obs.halfZ + (isOwnCar ? 0.02 : 0.22);
        const relX = curX - obs.x;
        const relZ = curZ - obs.z;
        const futureX = relX + dirX * lookAhead;
        const futureZ = relZ + dirZ * lookAhead;
        const penFX = padX - Math.abs(futureX);
        const penFZ = padZ - Math.abs(futureZ);
        if (penFX > 0 && penFZ > 0) {
          const weight = THREE.MathUtils.clamp(Math.min(penFX, penFZ) / 0.42, 0.08, 1);
          const penX = padX - Math.abs(relX);
          const penZ = padZ - Math.abs(relZ);
          if (penX < penZ) {
            rawSteerX += (relX >= 0 ? 1 : -1) * 1.15 * weight;
            rawSteerZ += (targetZ >= obs.z ? 1 : -1) * 1.55 * weight;
          } else {
            rawSteerX += (targetX >= obs.x ? 1 : -1) * 1.55 * weight;
            rawSteerZ += (relZ >= 0 ? 1 : -1) * 1.15 * weight;
          }
        }
      }

      // Soft repulsion around hydraulic lift columns (pad 0.18 < postMargin 0.30 so target is NEVER inside!)
      for (let i = 0; i < liftPosts.length; i++) {
        const post = liftPosts[i];
        const padX = post.halfX + 0.18;
        const padZ = post.halfZ + 0.18;
        const relX = curX - post.x;
        const relZ = curZ - post.z;
        const futureX = relX + dirX * 0.55;
        const futureZ = relZ + dirZ * 0.55;
        const penFX = padX - Math.abs(futureX);
        const penFZ = padZ - Math.abs(futureZ);
        if (penFX > 0 && penFZ > 0) {
          const weight = THREE.MathUtils.clamp(Math.min(penFX, penFZ) / 0.32, 0.08, 1);
          const penX = padX - Math.abs(relX);
          const penZ = padZ - Math.abs(relZ);
          if (penX < penZ) {
            rawSteerX += (relX >= 0 ? 1 : -1) * 1.45 * weight;
            rawSteerZ += (targetZ >= post.z ? 1 : -1) * 1.0 * weight;
          } else {
            rawSteerX += (targetX >= post.x ? 1 : -1) * 1.0 * weight;
            rawSteerZ += (relZ >= 0 ? 1 : -1) * 1.45 * weight;
          }
        }
      }
    }

    // Filter steering vector across frames so obstacle edges never cause twitching
    this.smoothSteerX = THREE.MathUtils.damp(this.smoothSteerX, rawSteerX, 5.0, dt);
    this.smoothSteerZ = THREE.MathUtils.damp(this.smoothSteerZ, rawSteerZ, 5.0, dt);
    if (isWalking && (Math.abs(this.smoothSteerX) > 0.01 || Math.abs(this.smoothSteerZ) > 0.01)) {
      const combinedX = desiredVx + this.smoothSteerX;
      const combinedZ = desiredVz + this.smoothSteerZ;
      const len = Math.hypot(combinedX, combinedZ) || 1;
      const slowFactor = THREE.MathUtils.clamp(dist / 0.85, 0.24, 1);
      const targetSpd = (duckForCar ? 1.55 : 2.05) * Math.max(0.42, slowFactor);
      desiredVx = (combinedX / len) * targetSpd;
      desiredVz = (combinedZ / len) * targetSpd;
    }

    // Critically smooth velocity & position integration with firm foot-plant dead-zone when arrived
    const velLambda = isWalking ? 5.2 : 10.0;
    this.velX = THREE.MathUtils.damp(this.velX, desiredVx, velLambda, dt);
    this.velZ = THREE.MathUtils.damp(this.velZ, desiredVz, velLambda, dt);
    let speed = Math.hypot(this.velX, this.velZ);
    if (!isWalking && speed < 0.08) {
      this.velX = 0;
      this.velZ = 0;
      speed = 0;
    } else if (speed > 0.015) {
      this.group.position.x += this.velX * dt;
      this.group.position.z += this.velZ * dt;
    }

    // Smooth blend factor between locomotion and stationary work/idle pose
    this.walkBlend = THREE.MathUtils.damp(
      this.walkBlend,
      isWalking && speed > 0.14 ? THREE.MathUtils.clamp(speed / 1.9, 0.22, 1) : 0,
      5.8,
      dt
    );

    // Smooth facing angle — when lying under a car, align cleanly along the car length (+Z head, -Z feet)
    if (isLying) {
      this.group.rotation.y = this.dampAngle(this.group.rotation.y, 0, 5.5, dt);
    } else if (isWalking && speed > 0.25 && dist > 1.05) {
      const moveYaw = Math.atan2(-this.velX, -this.velZ);
      this.group.rotation.y = this.dampAngle(this.group.rotation.y, moveYaw, 5.0, dt);
    } else {
      const fdx = lookX - this.group.position.x;
      const fdz = lookZ - this.group.position.z;
      if (Math.hypot(fdx, fdz) > 0.05) {
        const faceYaw = Math.atan2(-fdx, -fdz);
        this.group.rotation.y = this.dampAngle(this.group.rotation.y, faceYaw, 5.2, dt);
      }
    }

    // Smooth transition onto / off the rolling mechanic creeper
    this.lieBlend = THREE.MathUtils.damp(this.lieBlend, isLying ? 1 : 0, 5.2, dt);
    const creeperActive = this.lieBlend > 0.08;
    this.creeperGroup.visible = creeperActive;
    if (creeperActive) {
      const s = THREE.MathUtils.clamp(this.lieBlend * 1.15, 0.01, 1);
      this.creeperGroup.scale.set(s, 1, s);
    }
    this.shadowDisc.scale.setScalar(THREE.MathUtils.lerp(1.0, 1.45, this.lieBlend));
    this.poseRoot.rotation.x = THREE.MathUtils.damp(this.poseRoot.rotation.x, isLying ? Math.PI / 2 : 0, 5.2, dt);
    this.poseRoot.position.y = THREE.MathUtils.damp(this.poseRoot.position.y, isLying ? 0.24 : 0, 5.2, dt);
    this.poseRoot.position.z = THREE.MathUtils.damp(this.poseRoot.position.z, isLying ? -0.78 : 0, 5.2, dt);

    // Floating name label tracks head height cleanly (zero slicing through car doors!)
    const targetLabelY = isLying ? 0.88 : crouch ? 1.50 : duckForCar ? 1.66 : 2.15;
    this.labelSprite.position.y = THREE.MathUtils.damp(this.labelSprite.position.y, targetLabelY, 6.0, dt);

    // Compute target limb pose (blended smoothly every frame—no instant snaps or backward bending!)
    // Right-handed Three.js facing -Z:
    //  - hanging limb (0,-L,0): +X swings FORWARD (-Z), -X swings BACKWARD (+Z)
    //  - upright torso (0,+H,0): -X leans FORWARD (-Z), +X leans BACKWARD (+Z)
    let targetLLeg = 0;
    let targetRLeg = 0;
    let targetLKnee = 0;
    let targetRKnee = 0;
    let targetLArm = 0.06;
    let targetRArm = 0.06;
    let targetRArmZ = 0;
    let targetLArmZ = 0;
    let targetLFore = 0.14;
    let targetRFore = 0.14;
    let targetHipY = 0.80;
    let targetBodyY = 0.80;
    let targetBodyX = 0;
    let targetHeadX = 0;
    let targetHeadY = 0;
    let targetWrenchRoll = 0;
    let targetOilTilt = 0.65;
    let sparkScale = 0;
    let toolToShow: typeof activeTool = 'none';
    let showSparks = false;
    let showSpray = false;

    if (isWalking || this.walkBlend > 0.12) {
      this.walkPhase += dt * (2.6 + speed * 2.1);
      const swing = Math.sin(this.walkPhase) * 0.40 * this.walkBlend;
      if (duckForCar) {
        // Duck-walk cleanly when passing beneath a lifted car overhang
        targetHipY = 0.58 + Math.abs(Math.sin(this.walkPhase)) * 0.015 * this.walkBlend;
        targetLLeg = 0.62 + swing * 0.65;
        targetRLeg = 0.62 - swing * 0.65;
        targetLKnee = -0.82 - Math.max(0, -Math.sin(this.walkPhase + 0.5) * 0.28) * this.walkBlend;
        targetRKnee = -0.82 - Math.max(0, Math.sin(this.walkPhase + 0.5) * 0.28) * this.walkBlend;
        targetBodyX = -0.38;
        targetHeadX = -0.18;
      } else {
        targetLLeg = swing;
        targetRLeg = -swing;
        // Natural knee bend on the trailing/recovering leg
        targetLKnee = -Math.max(0, -Math.sin(this.walkPhase + 0.5) * 0.40) * this.walkBlend;
        targetRKnee = -Math.max(0, Math.sin(this.walkPhase + 0.5) * 0.40) * this.walkBlend;
        targetHipY = 0.80 + Math.abs(Math.sin(this.walkPhase)) * 0.016 * this.walkBlend;
        targetBodyX = -0.04 * this.walkBlend;
      }
      targetLArm = -swing * 0.48 + 0.06 * (1 - this.walkBlend);
      targetRArm = swing * 0.48 + 0.06 * (1 - this.walkBlend);
      targetLFore = 0.20 + Math.max(0, -swing) * 0.24;
      targetRFore = 0.20 + Math.max(0, swing) * 0.24;
      targetBodyY = targetHipY;
      toolToShow = active ? activeTool : 'none';
    } else if (isLying) {
      // Lying flat on back on the rolling creeper, reaching straight UP at the car's underside!
      this.workPhase += dt * 2.8;
      targetHipY = 0.80;
      targetBodyY = 0.80;
      targetBodyX = 0;
      // Slightly bent relaxed knees resting on the creeper
      targetLLeg = 0.26;
      targetRLeg = 0.20;
      targetLKnee = -0.52;
      targetRKnee = -0.44;
      // In poseRoot rotated +90 deg X, arm local -Z points STRAIGHT UP (+Y world!) toward the engine pan/exhaust
      if (activeTool === 'oil') {
        targetRArm = 0.34 + Math.sin(this.workPhase * 0.65) * 0.08;
        targetRFore = 1.25 + Math.cos(this.workPhase * 0.65) * 0.14;
        targetLArm = 0.28;
        targetLFore = 1.15;
        targetOilTilt = 0.35;
      } else {
        const ratchet = Math.sin(this.workPhase * 1.45);
        targetRArm = 0.36 + ratchet * 0.14;
        targetRFore = 1.22 + Math.cos(this.workPhase * 1.45) * 0.18;
        targetRArmZ = Math.sin(this.workPhase * 0.72) * 0.12;
        targetWrenchRoll = ratchet * 0.62;
        targetLArm = 0.32;
        targetLFore = 1.12;
        targetLArmZ = -0.08;
      }
      targetHeadX = -0.08;
      targetHeadY = Math.sin(this.workPhase * 0.5) * 0.12;
      toolToShow = activeTool;
      const sparkWave = Math.max(0, Math.sin(this.workPhase * 1.45) - 0.38) / 0.62;
      sparkScale = sparkWave * 1.05;
      showSparks = activeTool === 'wrench' && sparkScale > 0.08;
    } else {
      // Grounded one-knee kneel when servicing wheels/brakes, or ducked crouch under lifted car overhangs
      if (crouch) {
        targetHipY = 0.46;
        targetLLeg = 1.50;
        targetLKnee = -1.50;
        targetRLeg = -0.22;
        targetRKnee = -1.32;
        targetBodyX = -0.30;
      } else if (duckForCar) {
        targetHipY = 0.58;
        targetLLeg = 0.64;
        targetLKnee = -0.84;
        targetRLeg = 0.64;
        targetRKnee = -0.84;
        targetBodyX = -0.38;
      } else {
        targetHipY = 0.80;
        targetLLeg = 0;
        targetLKnee = 0;
        targetRLeg = 0;
        targetRKnee = 0;
        targetBodyX = active ? (this.currentPhase === 'working' ? -0.28 : -0.08) : 0;
      }

      if (active && this.currentPhase === 'working') {
        this.workPhase += dt * 3.0;
        if (activeTool === 'oil') {
          if (allowUnderOwnBay) {
            // Waiting crouched outside before lift finishes rising
            targetRArm = 0.92;
            targetRFore = 0.55;
            targetLArm = 0.72;
            targetLFore = 0.48;
            targetHeadX = -0.18;
            targetOilTilt = 0.4;
          } else {
            // Leaning over open engine bay pouring fresh oil smoothly
            const pourWave = 0.5 + 0.5 * Math.sin(this.workPhase * 0.55);
            targetRArm = 1.24 + pourWave * 0.08;
            targetRFore = 0.48 - pourWave * 0.10;
            targetLArm = 0.92;
            targetLFore = 0.52;
            targetOilTilt = 1.15 + pourWave * 0.55;
            targetHeadX = -0.26;
          }
        } else if (activeTool === 'spray') {
          // Smooth steady horizontal paint-gun passes across panels
          targetBodyX = -0.08;
          targetRArm = 1.18 + Math.sin(this.workPhase * 0.45) * 0.14;
          targetRArmZ = Math.sin(this.workPhase * 0.85) * 0.28;
          targetRFore = 0.28 + Math.cos(this.workPhase * 0.45) * 0.08;
          targetLArm = 0.34;
          targetLFore = 0.48;
          targetHeadY = Math.sin(this.workPhase * 0.85) * 0.18;
          targetHeadX = -0.06;
        } else {
          // Realistic two-handed ratcheting/tightening motion reaching into engine bay, door, or wheel hub
          const ratchet = Math.sin(this.workPhase * 1.45);
          targetRArm = (crouch ? 1.18 : 1.32) + ratchet * 0.16;
          targetRFore = 0.42 + Math.cos(this.workPhase * 1.45) * 0.22;
          targetRArmZ = 0.06 + Math.sin(this.workPhase * 0.72) * 0.10;
          targetWrenchRoll = ratchet * 0.58;
          // Left hand steadies the part or braces on the fender/hub
          targetLArm = (crouch ? 1.02 : 1.14) + Math.sin(this.workPhase * 0.6) * 0.04;
          targetLFore = crouch ? 0.38 : 0.48;
          targetLArmZ = -0.08;
          targetHeadX = crouch ? -0.14 : -0.26;
          targetHeadY = Math.sin(this.workPhase * 0.45) * 0.08;
        }
        targetBodyY = targetHipY + Math.sin(this.workPhase * 0.72) * 0.004;
        toolToShow = activeTool;
        const sparkWave = Math.max(0, Math.sin(this.workPhase * 1.45) - 0.35) / 0.65;
        sparkScale = sparkWave * 1.1;
        showSparks = activeTool === 'wrench' && sparkScale > 0.08;
        showSpray = activeTool === 'spray' && Math.sin(this.workPhase * 0.85) > -0.65;
      } else if (active && (this.currentPhase === 'diagnosing' || this.currentPhase === 'testing')) {
        this.workPhase += dt * 1.9;
        // Hold OBD-II tablet up with left hand and gently tap screen with right hand
        targetLArm = 0.84 + Math.sin(this.workPhase * 0.6) * 0.02;
        targetLFore = 0.92;
        targetRArm = 0.72 + Math.max(0, Math.sin(this.workPhase * 1.6)) * 0.16;
        targetRFore = 0.76;
        targetRArmZ = -0.18;
        targetBodyY = targetHipY;
        targetHeadX = -0.16;
        targetHeadY = Math.sin(this.workPhase * 0.55) * 0.16;
        toolToShow = 'scanner';
      } else {
        this.workPhase += dt * 1.3;
        targetLArm = 0.06;
        targetRArm = 0.06;
        targetLFore = 0.14;
        targetRFore = 0.14;
        targetBodyY = targetHipY + Math.sin(this.workPhase) * 0.004;
        targetHeadX = Math.sin(this.workPhase * 0.45) * 0.03;
        targetHeadY = Math.sin(this.workPhase * 0.3) * 0.09;
        toolToShow = 'none';
      }
    }

    const animLambda = 6.0;
    this.leftLegPivot.position.y = THREE.MathUtils.damp(this.leftLegPivot.position.y, targetHipY, animLambda, dt);
    this.rightLegPivot.position.y = THREE.MathUtils.damp(this.rightLegPivot.position.y, targetHipY, animLambda, dt);
    this.leftLegPivot.rotation.x = THREE.MathUtils.damp(this.leftLegPivot.rotation.x, targetLLeg, animLambda, dt);
    this.rightLegPivot.rotation.x = THREE.MathUtils.damp(this.rightLegPivot.rotation.x, targetRLeg, animLambda, dt);
    this.leftKneePivot.rotation.x = THREE.MathUtils.damp(this.leftKneePivot.rotation.x, targetLKnee, animLambda, dt);
    this.rightKneePivot.rotation.x = THREE.MathUtils.damp(this.rightKneePivot.rotation.x, targetRKnee, animLambda, dt);
    this.leftArmPivot.rotation.x = THREE.MathUtils.damp(this.leftArmPivot.rotation.x, targetLArm, animLambda, dt);
    this.leftArmPivot.rotation.z = THREE.MathUtils.damp(this.leftArmPivot.rotation.z, targetLArmZ, 5.5, dt);
    this.rightArmPivot.rotation.x = THREE.MathUtils.damp(this.rightArmPivot.rotation.x, targetRArm, animLambda, dt);
    this.rightArmPivot.rotation.z = THREE.MathUtils.damp(this.rightArmPivot.rotation.z, targetRArmZ, 5.5, dt);
    this.leftForearmPivot.rotation.x = THREE.MathUtils.damp(this.leftForearmPivot.rotation.x, targetLFore, animLambda, dt);
    this.rightForearmPivot.rotation.x = THREE.MathUtils.damp(this.rightForearmPivot.rotation.x, targetRFore, animLambda, dt);
    this.wrenchGroup.rotation.z = THREE.MathUtils.damp(this.wrenchGroup.rotation.z, targetWrenchRoll, 8.0, dt);
    this.oilCanGroup.rotation.x = THREE.MathUtils.damp(this.oilCanGroup.rotation.x, targetOilTilt, 5.5, dt);
    this.sparkCluster.scale.setScalar(THREE.MathUtils.damp(this.sparkCluster.scale.x, sparkScale, 12.0, dt));
    this.bodyRoot.position.y = THREE.MathUtils.damp(this.bodyRoot.position.y, targetBodyY, animLambda, dt);
    this.bodyRoot.rotation.x = THREE.MathUtils.damp(this.bodyRoot.rotation.x, targetBodyX, 5.2, dt);
    this.headGroup.rotation.x = THREE.MathUtils.damp(this.headGroup.rotation.x, targetHeadX, 4.8, dt);
    this.headGroup.rotation.y = THREE.MathUtils.damp(this.headGroup.rotation.y, targetHeadY, 4.4, dt);
    showTool(toolToShow, showSparks, showSpray);

    this.drawLabel(shortName);

    return { desiredLiftHeight, desiredHoodOpen };
  }

  private dampAngle(a: number, b: number, lambda: number, dt: number): number {
    let diff = b - a;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    return a + diff * (1 - Math.exp(-lambda * dt));
  }

  public dispose() {
    this.labelTex.dispose();
    this.workwearTex.dispose();
    this.faceTex.dispose();
    this.shadowTex.dispose();
  }
}
