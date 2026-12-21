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

  private leftLegPivot: THREE.Group;
  private rightLegPivot: THREE.Group;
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
  private currentAction = 'Свободен';
  private currentPhase: EmployeeStatusSnapshot['phase'] = 'idle';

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
    const shadowDisc = new THREE.Mesh(
      new THREE.PlaneGeometry(0.95, 0.95),
      new THREE.MeshBasicMaterial({ map: this.shadowTex, transparent: true, depthWrite: false, opacity: 0.9 })
    );
    shadowDisc.rotation.x = -Math.PI / 2;
    shadowDisc.position.y = 0.015;
    this.group.add(shadowDisc);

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

    // Helper for building articulated legs pivoted at hip
    const buildLeg = (side: -1 | 1) => {
      const pivot = new THREE.Group();
      pivot.position.set(side * 0.12, 0.78, 0);

      // Thigh
      const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.092, 0.36, 12), overallsMat);
      thigh.position.set(0, -0.18, 0);
      thigh.castShadow = true;
      pivot.add(thigh);

      // Reinforced knee pad
      const knee = new THREE.Mesh(new THREE.BoxGeometry(0.145, 0.12, 0.05), padMat);
      knee.position.set(0, -0.36, -0.078);
      pivot.add(knee);
      const kneeJoint = new THREE.Mesh(new THREE.SphereGeometry(0.088, 10, 10), overallsMat);
      kneeJoint.position.set(0, -0.36, 0);
      pivot.add(kneeJoint);

      // Calf
      const calf = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.072, 0.32, 12), overallsMat);
      calf.position.set(0, -0.52, 0);
      calf.castShadow = true;
      pivot.add(calf);

      // Safety reflective cuff stripe
      const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.079, 0.076, 0.035, 12), stripeMat);
      cuff.position.set(0, -0.60, 0);
      pivot.add(cuff);

      // Lace-up work boot
      const bootShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.076, 0.08, 0.09, 12), bootMat);
      bootShaft.position.set(0, -0.69, 0);
      bootShaft.castShadow = true;
      pivot.add(bootShaft);

      const bootBody = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.12, 6, 10), bootMat);
      bootBody.rotation.x = Math.PI / 2;
      bootBody.scale.set(1.06, 1.0, 0.85);
      bootBody.position.set(0, -0.73, -0.055);
      bootBody.castShadow = true;
      pivot.add(bootBody);

      const sole = new THREE.Mesh(new THREE.BoxGeometry(0.145, 0.032, 0.27), soleMat);
      sole.position.set(0, -0.768, -0.052);
      pivot.add(sole);

      return pivot;
    };

    this.leftLegPivot = buildLeg(-1);
    this.rightLegPivot = buildLeg(1);
    this.group.add(this.leftLegPivot, this.rightLegPivot);

    // Body root (hips + torso + arms + head) for natural walk/work bounce
    this.bodyRoot = new THREE.Group();
    this.bodyRoot.position.set(0, 0.8, 0);
    this.group.add(this.bodyRoot);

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

    // Ears
    [-1, 1].forEach((side) => {
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.034, 8, 8), skinMat);
      ear.scale.set(0.55, 1.0, 0.85);
      ear.position.set(side * 0.145, -0.01, 0.01);
      this.headGroup.add(ear);
    });

    // Hair back & sideburns tucked under cap
    const hairBack = new THREE.Mesh(
      new THREE.SphereGeometry(0.156, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.62),
      hairMat
    );
    hairBack.scale.set(0.96, 1.0, 1.01);
    hairBack.position.set(0, 0.025, 0.025);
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

    // Compact floating status badge (NO "ИИ ·" prefix, proper 3D depthTest so badges don't bleed through!)
    this.labelCanvas = document.createElement('canvas');
    this.labelCanvas.width = 512;
    this.labelCanvas.height = 132;
    const ctx = this.labelCanvas.getContext('2d')!;
    this.labelCtx = ctx;
    this.labelTex = new THREE.CanvasTexture(this.labelCanvas);
    this.labelTex.colorSpace = THREE.SRGBColorSpace;
    this.labelSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.labelTex,
        transparent: true,
        depthTest: true,
        depthWrite: false,
      })
    );
    this.labelSprite.position.set(0, 2.24, 0);
    this.labelSprite.scale.set(1.46, 0.38, 1);
    this.group.add(this.labelSprite);

    this.drawLabel(shortName, 'Свободен · ждёт заказ', 0, false);
  }

  private drawLabel(shortName: string, action: string, progress: number, active: boolean) {
    const pct = Math.round(progress);
    const key = `${shortName}|${action}|${pct}|${active ? 1 : 0}`;
    if (key === this.lastLabelKey) return;
    this.lastLabelKey = key;

    const ctx = this.labelCtx;
    const w = this.labelCanvas.width;
    const h = this.labelCanvas.height;
    ctx.clearRect(0, 0, w, h);

    // Crisp rounded dark pill badge
    ctx.fillStyle = 'rgba(13, 18, 28, 0.90)';
    ctx.strokeStyle = active ? this.suitColor : 'rgba(148, 163, 184, 0.45)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(10, 10, w - 20, h - 20, 20);
    ctx.fill();
    ctx.stroke();

    // Accent dot + Name ONLY (no "ИИ" prefix)
    ctx.fillStyle = this.suitColor;
    ctx.beginPath();
    ctx.arc(40, 44, 10, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 34px system-ui, sans-serif';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillText(shortName, 64, 44);

    if (active) {
      ctx.fillStyle = '#facc15';
      ctx.font = 'bold 28px monospace';
      ctx.textAlign = 'right';
      ctx.fillText(`${pct}%`, w - 30, 44);
      ctx.textAlign = 'left';
    }

    // Action line
    ctx.fillStyle = active ? '#cbd5e1' : '#94a3b8';
    ctx.font = '23px system-ui, sans-serif';
    ctx.fillText(action.slice(0, 30), 28, active ? 78 : 84);

    if (active) {
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      ctx.beginPath();
      ctx.roundRect(28, 96, w - 56, 10, 5);
      ctx.fill();

      const fillW = Math.max(8, ((w - 56) * Math.min(100, Math.max(0, progress))) / 100);
      ctx.fillStyle = '#22c55e';
      ctx.beginPath();
      ctx.roundRect(28, 96, fillW, 10, 5);
      ctx.fill();
    }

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
    targetCarFootprint: { halfX: number; halfZ: number } | null = null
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

    // Exact standoffs computed from the actual car dimensions so mechanics never clip into bumpers or fenders
    const frontStand = Math.max(2.65, (targetCarFootprint?.halfZ ?? 2.45) + 0.16);
    const sideStand = Math.max(1.52, (targetCarFootprint?.halfX ?? 1.05) + 0.16);
    const paintRx = Math.max(1.78, (targetCarFootprint?.halfX ?? 1.05) + 0.28);
    const paintRz = Math.max(2.68, (targetCarFootprint?.halfZ ?? 2.45) + 0.28);
    let allowUnderOwnBay = false;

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
          targetX = bayCenter.x - 0.95;
          targetZ = bayCenter.z + 0.85;
          desiredLiftHeight = 1.62;
          desiredHoodOpen = false;
          activeTool = 'oil';
          allowUnderOwnBay = true;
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
          targetZ = bayCenter.z + 0.1;
          desiredLiftHeight = 0;
          desiredHoodOpen = false;
          activeTool = 'wrench';
        } else if (ot === 'paint_job' || ot === 'vip_detailing' || ot === 'body_restoration') {
          this.currentAction = 'Грунтование кузова (левая сторона)';
          const angle = p * 0.24;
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
          targetX = bayCenter.x + 1.05;
          targetZ = bayCenter.z - 0.1;
          desiredLiftHeight = 1.62;
          desiredHoodOpen = false;
          activeTool = 'wrench';
          allowUnderOwnBay = true;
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
          targetX = bayCenter.x + 0.95;
          targetZ = bayCenter.z + 1.05;
          desiredLiftHeight = 1.62;
          desiredHoodOpen = false;
          activeTool = 'wrench';
          allowUnderOwnBay = true;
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
          const angle = p * 0.28;
          targetX = bayCenter.x + Math.sin(angle) * paintRx;
          targetZ = bayCenter.z + Math.cos(angle) * paintRz;
          desiredLiftHeight = 0;
          desiredHoodOpen = false;
          activeTool = 'spray';
          if (order.vehicle.targetPaint) this.sprayMistMat.color.set(order.vehicle.targetPaint.hex);
        } else if (ot === 'door_replace') {
          this.currentAction = 'Навеска и затяжка новой двери';
          targetX = bayCenter.x - sideStand;
          targetZ = bayCenter.z + 0.15;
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
      if (allowUnderOwnBay) {
        const ownCar = carObstacles.find(
          (o) => Math.abs(o.x - bayCenter.x) < 0.2 && Math.abs(o.z - bayCenter.z) < 0.2
        );
        if (ownCar && ownCar.liftHeight < 1.35) {
          targetX = bayCenter.x + (targetX >= bayCenter.x ? sideStand : -sideStand);
        }
      }
    } else {
      this.currentPhase = 'idle';
      this.currentAction = 'Свободен · ждёт заказ';
    }

    const dx = targetX - this.group.position.x;
    const dz = targetZ - this.group.position.z;
    const dist = Math.hypot(dx, dz);
    const arriveDist = active ? 0.2 : 0.34;
    const isWalking = dist > arriveDist;

    const showTool = (t: typeof activeTool, workingSparks: boolean, spraying: boolean) => {
      this.wrenchGroup.visible = t === 'wrench';
      this.sparkCluster.visible = t === 'wrench' && workingSparks;
      this.scannerGroup.visible = t === 'scanner';
      this.oilCanGroup.visible = t === 'oil';
      this.sprayGunGroup.visible = t === 'spray';
      this.sprayMist.visible = t === 'spray' && spraying;
    };

    if (isWalking) {
      if (active) this.currentPhase = 'walking';
      const maxStep = Math.min(dist, 2.55 * dt);
      let vx = dx / dist;
      let vz = dz / dist;

      // Steer smoothly around any low car obstructing the direct walking path
      const nextX = this.group.position.x + vx * maxStep;
      const nextZ = this.group.position.z + vz * maxStep;
      for (let i = 0; i < carObstacles.length; i++) {
        const obs = carObstacles[i];
        if (obs.liftHeight >= 1.35) continue;
        if (Math.abs(nextX - obs.x) < obs.halfX && Math.abs(nextZ - obs.z) < obs.halfZ) {
          // Choose the shortest corridor side (front/back in Z or left/right in X) to walk around!
          const curRelX = this.group.position.x - obs.x;
          const curRelZ = this.group.position.z - obs.z;
          const penX = obs.halfX - Math.abs(curRelX);
          const penZ = obs.halfZ - Math.abs(curRelZ);
          if (penX < penZ) {
            // Slide along front/back in Z around the nose or rear bumper
            const detourZ = targetZ >= obs.z ? 1 : -1;
            const outX = curRelX >= 0 ? 1 : -1;
            vx = outX * 0.45;
            vz = detourZ * 0.9;
          } else {
            // Slide along left/right in X past the side doors
            const detourX = targetX >= obs.x ? 1 : -1;
            const outZ = curRelZ >= 0 ? 1 : -1;
            vx = detourX * 0.9;
            vz = outZ * 0.45;
          }
          const vLen = Math.hypot(vx, vz) || 1;
          vx /= vLen;
          vz /= vLen;
          break;
        }
      }

      this.group.position.x += vx * maxStep;
      this.group.position.z += vz * maxStep;
      const moveYaw = Math.atan2(-vx, -vz);
      this.group.rotation.y = this.dampAngle(this.group.rotation.y, moveYaw, 8, dt);

      this.walkPhase += dt * 9.5;
      const swing = Math.sin(this.walkPhase) * 0.52;
      this.leftLegPivot.rotation.x = swing;
      this.rightLegPivot.rotation.x = -swing;
      this.leftArmPivot.rotation.x = -swing * 0.55;
      this.rightArmPivot.rotation.x = swing * 0.55;
      this.leftForearmPivot.rotation.x = 0.25;
      this.rightForearmPivot.rotation.x = 0.25;
      this.bodyRoot.position.y = 0.8 + Math.abs(Math.sin(this.walkPhase)) * 0.035;
      this.bodyRoot.rotation.x = THREE.MathUtils.damp(this.bodyRoot.rotation.x, 0, 8, dt);
      this.headGroup.rotation.x = 0;
      showTool(active ? activeTool : 'none', false, false);
    } else {
      const fdx = lookX - this.group.position.x;
      const fdz = lookZ - this.group.position.z;
      const faceYaw = Math.atan2(-fdx, -fdz);
      this.group.rotation.y = this.dampAngle(this.group.rotation.y, faceYaw, 7, dt);

      const crouchHipAngle = crouch ? 0.55 : 0;
      const targetBodyY = crouch ? 0.56 : 0.8;
      this.leftLegPivot.rotation.x = THREE.MathUtils.damp(this.leftLegPivot.rotation.x, crouchHipAngle, 7, dt);
      this.rightLegPivot.rotation.x = THREE.MathUtils.damp(this.rightLegPivot.rotation.x, -crouchHipAngle * 0.35, 7, dt);
      this.bodyRoot.rotation.x = THREE.MathUtils.damp(this.bodyRoot.rotation.x, crouch ? 0.22 : active ? 0.08 : 0, 7, dt);

      if (active && this.currentPhase === 'working') {
        this.workPhase += dt * 8.5;
        if (activeTool === 'oil') {
          this.rightArmPivot.rotation.x = 1.05 + Math.sin(this.workPhase * 0.6) * 0.08;
          this.rightForearmPivot.rotation.x = 0.55;
          this.leftArmPivot.rotation.x = 0.55;
          this.leftForearmPivot.rotation.x = 0.45;
        } else if (activeTool === 'spray') {
          this.rightArmPivot.rotation.x = 0.92 + Math.sin(this.workPhase * 0.8) * 0.14;
          this.rightArmPivot.rotation.z = Math.sin(this.workPhase * 0.55) * 0.22;
          this.rightForearmPivot.rotation.x = 0.4;
          this.leftArmPivot.rotation.x = 0.3;
          this.leftForearmPivot.rotation.x = 0.35;
        } else {
          this.rightArmPivot.rotation.x = 0.82 + Math.sin(this.workPhase) * 0.24;
          this.rightArmPivot.rotation.z = THREE.MathUtils.damp(this.rightArmPivot.rotation.z, 0, 6, dt);
          this.rightForearmPivot.rotation.x = 0.72 + Math.cos(this.workPhase) * 0.35;
          this.leftArmPivot.rotation.x = 0.68;
          this.leftForearmPivot.rotation.x = 0.58;
        }
        this.bodyRoot.position.y = THREE.MathUtils.damp(
          this.bodyRoot.position.y,
          targetBodyY + Math.sin(this.workPhase * 1.6) * 0.018,
          8,
          dt
        );
        this.headGroup.rotation.x = -0.22;
        showTool(activeTool, Math.sin(this.workPhase * 3.1) > 0.52, Math.sin(this.workPhase * 1.2) > -0.2);
      } else if (active && (this.currentPhase === 'diagnosing' || this.currentPhase === 'testing')) {
        this.workPhase += dt * 3.2;
        this.leftArmPivot.rotation.x = 0.76 + Math.sin(this.workPhase) * 0.06;
        this.leftForearmPivot.rotation.x = 0.95;
        this.rightArmPivot.rotation.x = 0.42 + Math.cos(this.workPhase * 1.3) * 0.1;
        this.rightForearmPivot.rotation.x = 0.65;
        this.rightArmPivot.rotation.z = 0;
        this.bodyRoot.position.y = THREE.MathUtils.damp(this.bodyRoot.position.y, 0.8, 8, dt);
        this.headGroup.rotation.x = -0.16;
        showTool('scanner', false, false);
      } else {
        this.workPhase += dt * 2;
        this.leftArmPivot.rotation.x = THREE.MathUtils.damp(this.leftArmPivot.rotation.x, 0.06, 6, dt);
        this.rightArmPivot.rotation.x = THREE.MathUtils.damp(this.rightArmPivot.rotation.x, 0.06, 6, dt);
        this.rightArmPivot.rotation.z = THREE.MathUtils.damp(this.rightArmPivot.rotation.z, 0, 6, dt);
        this.leftForearmPivot.rotation.x = THREE.MathUtils.damp(this.leftForearmPivot.rotation.x, 0.14, 6, dt);
        this.rightForearmPivot.rotation.x = THREE.MathUtils.damp(this.rightForearmPivot.rotation.x, 0.14, 6, dt);
        this.bodyRoot.position.y = THREE.MathUtils.damp(
          this.bodyRoot.position.y,
          0.8 + Math.sin(this.workPhase) * 0.014,
          6,
          dt
        );
        this.headGroup.rotation.x = Math.sin(this.workPhase * 0.5) * 0.05;
        this.headGroup.rotation.y = Math.sin(this.workPhase * 0.35) * 0.16;
        showTool('none', false, false);
      }
    }

    const displayAction =
      isWalking && active ? `Идёт к П#${(order?.vehicle.liftIndex ?? 0) + 1}: ${this.currentAction}` : this.currentAction;
    this.drawLabel(shortName, displayAction.slice(0, 34), order?.assignedProgress || 0, active);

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
