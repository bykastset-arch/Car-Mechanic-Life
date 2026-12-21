import * as THREE from 'three';
import {
  createCardboardTexture,
  createContactShadowTexture,
  createCourierJacketTexture,
  createLightGlareTexture,
  createMechanicFaceTexture,
  createVanBrandingTexture,
} from './textures';
import { animateSeatedPerson, createSeatedPerson, SeatedPersonHandle } from './SeatedPerson';
import { DeliveryOrderItem, DeliveryStatusSnapshot } from './types';

interface Waypoint {
  x: number;
  z: number;
}

const DOCK_POS: Waypoint = { x: 8.2, z: 39.2 };
const STORE_EXIT_POS: Waypoint = { x: 0.0, z: 38.8 };
const ROAD_CROSS_POS: Waypoint = { x: 0.0, z: 29.0 };
const GARAGE_STOP_POS: Waypoint = { x: 0.0, z: 18.8 };
const DROP_INSIDE_POS: Waypoint = { x: 1.5, z: 4.2 };
const DROP_OUTSIDE_POS: Waypoint = { x: 0.0, z: 7.8 };
const STORE_RETURN_POS: Waypoint = { x: -8.2, z: 39.2 };

export class DeliveryCourier {
  public readonly group = new THREE.Group();
  public readonly vanGroup = new THREE.Group();
  public readonly courierGroup = new THREE.Group();
  public readonly droppedCrateGroup = new THREE.Group();

  private wheels: THREE.Mesh[] = [];
  private rearDoorLeft!: THREE.Group;
  private rearDoorRight!: THREE.Group;
  private beaconMat!: THREE.MeshStandardMaterial;
  private beaconGlare!: THREE.Sprite;
  private headlightGlares: THREE.Sprite[] = [];

  private leftLegPivot!: THREE.Group;
  private rightLegPivot!: THREE.Group;
  private leftKneePivot!: THREE.Group;
  private rightKneePivot!: THREE.Group;
  private leftArmPivot!: THREE.Group;
  private rightArmPivot!: THREE.Group;
  private leftForearmPivot!: THREE.Group;
  private rightForearmPivot!: THREE.Group;
  private bodyRoot!: THREE.Group;
  private carriedBoxGroup!: THREE.Group;
  private cabDriver!: SeatedPersonHandle;

  private labelCanvas: HTMLCanvasElement;
  private labelCtx: CanvasRenderingContext2D;
  private labelTex: THREE.CanvasTexture;
  private lastLabelKey = '';

  private vanTex: THREE.CanvasTexture;
  private boxTex: THREE.CanvasTexture;
  private jacketTex: THREE.CanvasTexture;
  private faceTex: THREE.CanvasTexture;
  private shadowTex: THREE.CanvasTexture;
  private amberGlareTex: THREE.CanvasTexture;
  private whiteGlareTex: THREE.CanvasTexture;

  private phase: DeliveryStatusSnapshot['phase'] = 'idle';
  private activeItems: DeliveryOrderItem[] = [];
  private queuedItems: DeliveryOrderItem[] = [];
  private phaseTimer = 0;
  private walkPhase = 0;
  private dropCrateTimer = 0;
  private routeStep = 0;
  private vanYaw = -Math.PI / 2;
  private doorAngle = 0;
  private targetDoorAngle = 0;
  private deliveredCallback: (items: DeliveryOrderItem[]) => void;

  constructor(maxAnisotropy: number, onDelivered: (items: DeliveryOrderItem[]) => void) {
    this.deliveredCallback = onDelivered;

    this.vanTex = createVanBrandingTexture();
    this.boxTex = createCardboardTexture(maxAnisotropy);
    this.jacketTex = createCourierJacketTexture();
    this.faceTex = createMechanicFaceTexture({
      skinHex: '#e6bc9d',
      hairHex: '#312319',
      eyeHex: '#2e6f40',
      stubble: true,
      smile: 0.72,
    });
    this.shadowTex = createContactShadowTexture();
    this.amberGlareTex = createLightGlareTexture('#fef08a', 'rgba(245,158,11,0.72)', 'rgba(245,158,11,0)');
    this.whiteGlareTex = createLightGlareTexture('#ffffff', 'rgba(255,248,214,0.62)', 'rgba(255,230,180,0)');

    this.labelCanvas = document.createElement('canvas');
    this.labelCanvas.width = 400;
    this.labelCanvas.height = 104;
    this.labelCtx = this.labelCanvas.getContext('2d')!;
    this.labelTex = new THREE.CanvasTexture(this.labelCanvas);
    this.labelTex.colorSpace = THREE.SRGBColorSpace;

    this.buildVan();
    this.buildCourierActor();
    this.buildDroppedCrate();

    this.vanGroup.position.set(DOCK_POS.x, 0, DOCK_POS.z);
    this.vanGroup.rotation.y = this.vanYaw;
    this.courierGroup.visible = false;
    this.droppedCrateGroup.visible = false;

    this.group.add(this.vanGroup, this.courierGroup, this.droppedCrateGroup);
    this.drawLabel('Курьер', 'Готов к выезду', 0, false);
  }

  private buildVan() {
    const bodyMat = new THREE.MeshPhysicalMaterial({
      color: 0xf1f5f9,
      metalness: 0.28,
      roughness: 0.22,
      clearcoat: 0.9,
      clearcoatRoughness: 0.08,
    });
    const sidePanelMat = new THREE.MeshStandardMaterial({
      map: this.vanTex,
      roughness: 0.34,
      metalness: 0.14,
    });
    const emeraldMat = new THREE.MeshStandardMaterial({ color: 0x059669, roughness: 0.36, metalness: 0.2 });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x181c24, roughness: 0.72, metalness: 0.3 });
    const rimMat = new THREE.MeshStandardMaterial({ color: 0xd1d5db, metalness: 0.85, roughness: 0.2 });

    // Contact shadow
    const shadow = new THREE.Mesh(
      new THREE.PlaneGeometry(3.0, 5.8),
      new THREE.MeshBasicMaterial({ map: this.shadowTex, transparent: true, depthWrite: false, opacity: 0.72 })
    );
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.y = 0.03;
    this.vanGroup.add(shadow);

    // Lower chassis frame & bumpers
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(2.04, 0.36, 4.95), darkMat);
    chassis.position.set(0, 0.56, 0);
    chassis.castShadow = true;
    this.vanGroup.add(chassis);

    const frontBumper = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.28, 0.22), darkMat);
    frontBumper.position.set(0, 0.52, 2.52);
    this.vanGroup.add(frontBumper);
    const rearBumper = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.28, 0.22), darkMat);
    rearBumper.position.set(0, 0.52, -2.52);
    this.vanGroup.add(rearBumper);

    // Cab & hood (facing +Z locally) — hollowed upper cabin so seated courier driver is visible!
    const cabLower = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.56, 1.48), emeraldMat);
    cabLower.position.set(0, 1.0, 1.42);
    cabLower.castShadow = true;
    this.vanGroup.add(cabLower);

    const cabRoof = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.12, 1.42), emeraldMat);
    cabRoof.position.set(0, 2.06, 1.38);
    cabRoof.castShadow = true;
    this.vanGroup.add(cabRoof);

    // Slim cab corner pillars (A-pillars & B-pillars)
    [-0.95, 0.95].forEach((px) => {
      const aPillar = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.84, 0.1), emeraldMat);
      aPillar.position.set(px, 1.66, 2.06);
      aPillar.rotation.x = -0.18;
      this.vanGroup.add(aPillar);

      const bPillar = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.84, 0.12), emeraldMat);
      bPillar.position.set(px, 1.66, 0.78);
      this.vanGroup.add(bPillar);
    });

    // Cab interior: dashboard, steering wheel & two seats
    const dash = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.28, 0.36), darkMat);
    dash.position.set(0, 1.24, 1.92);
    this.vanGroup.add(dash);

    const steering = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.026, 8, 18), darkMat);
    steering.position.set(-0.44, 1.38, 1.68);
    steering.rotation.x = -0.45;
    this.vanGroup.add(steering);

    const seatMat = new THREE.MeshStandardMaterial({ color: 0x262d38, roughness: 0.88 });
    [-0.44, 0.44].forEach((sx) => {
      const cushion = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.12, 0.46), seatMat);
      cushion.position.set(sx, 0.96, 1.26);
      this.vanGroup.add(cushion);
      const backrest = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.56, 0.12), seatMat);
      backrest.position.set(sx, 1.26, 1.0);
      backrest.rotation.x = -0.14;
      this.vanGroup.add(backrest);
    });

    // Seated courier driver (hidden when walking outside to drop the crate!)
    this.cabDriver = createSeatedPerson({
      gender: 'male',
      skinColor: 0xe8be9e,
      jacketColor: 0xea580c,
      shirtColor: 0x059669,
      pantsColor: 0x1e293b,
      hairColor: 0x2c1e16,
      hatStyle: 'cap',
      hatColor: 0x047857,
      beard: true,
      sunglasses: false,
      isDriver: true,
      scale: 1.15,
    });
    this.cabDriver.group.position.set(-0.44, 1.14, 1.24);
    this.vanGroup.add(this.cabDriver.group);

    const hood = new THREE.Mesh(new THREE.BoxGeometry(1.96, 0.56, 0.82), emeraldMat);
    hood.position.set(0, 0.98, 2.22);
    hood.castShadow = true;
    this.vanGroup.add(hood);

    const clearGlassMat = new THREE.MeshPhysicalMaterial({
      color: 0xcbe4f9,
      roughness: 0.08,
      metalness: 0.1,
      transparent: true,
      opacity: 0.32,
      side: THREE.DoubleSide,
    });

    const windshield = new THREE.Mesh(new THREE.PlaneGeometry(1.78, 0.78), clearGlassMat);
    windshield.position.set(0, 1.66, 2.08);
    windshield.rotation.x = -0.18;
    this.vanGroup.add(windshield);

    [-1, 1].forEach((side) => {
      const sideWin = new THREE.Mesh(new THREE.PlaneGeometry(1.18, 0.72), clearGlassMat);
      sideWin.position.set(side * 0.98, 1.66, 1.42);
      sideWin.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
      this.vanGroup.add(sideWin);
    });

    // Branded Cargo Box
    const cargoRoof = new THREE.Mesh(new THREE.BoxGeometry(2.14, 0.14, 3.24), bodyMat);
    cargoRoof.position.set(0, 2.52, -0.84);
    cargoRoof.castShadow = true;
    this.vanGroup.add(cargoRoof);

    const cargoFloor = new THREE.Mesh(new THREE.BoxGeometry(2.12, 0.14, 3.24), darkMat);
    cargoFloor.position.set(0, 0.78, -0.84);
    this.vanGroup.add(cargoFloor);

    const cargoFront = new THREE.Mesh(new THREE.BoxGeometry(2.12, 1.72, 0.12), bodyMat);
    cargoFront.position.set(0, 1.66, 0.72);
    this.vanGroup.add(cargoFront);

    [-1, 1].forEach((side) => {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.72, 3.24), sidePanelMat);
      wall.position.set(side * 1.02, 1.66, -0.84);
      wall.castShadow = true;
      wall.receiveShadow = true;
      this.vanGroup.add(wall);
    });

    // Stacked interior parcel boxes visible when rear doors swing open!
    const crateMat = new THREE.MeshStandardMaterial({ map: this.boxTex, roughness: 0.88 });
    [
      [-0.4, 1.12, -1.65, 0.65, 0.52, 0.65],
      [0.42, 1.08, -1.55, 0.58, 0.46, 0.58],
      [-0.35, 1.6, -1.72, 0.52, 0.44, 0.52],
    ].forEach(([bx, by, bz, bw, bh, bd]) => {
      const c = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), crateMat);
      c.position.set(bx, by, bz);
      this.vanGroup.add(c);
    });

    // Articulated Rear Double Doors
    const buildRearDoor = (side: -1 | 1) => {
      const pivot = new THREE.Group();
      pivot.position.set(side * 1.02, 1.66, -2.44);
      const panel = new THREE.Mesh(new THREE.BoxGeometry(0.98, 1.68, 0.08), bodyMat);
      panel.position.set(-side * 0.49, 0, 0);
      panel.castShadow = true;
      pivot.add(panel);
      const handle = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.18, 0.06), darkMat);
      handle.position.set(-side * 0.84, -0.1, -0.05);
      pivot.add(handle);
      return pivot;
    };
    this.rearDoorLeft = buildRearDoor(-1);
    this.rearDoorRight = buildRearDoor(1);
    this.vanGroup.add(this.rearDoorLeft, this.rearDoorRight);

    // Rooftop Amber Courier Beacon + Additive Glare
    this.beaconMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.4,
      roughness: 0.18,
    });
    const beacon = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.16, 12), this.beaconMat);
    beacon.position.set(0, 2.66, 0.25);
    this.vanGroup.add(beacon);

    this.beaconGlare = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.amberGlareTex,
        blending: THREE.AdditiveBlending,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      })
    );
    this.beaconGlare.position.set(0, 2.72, 0.25);
    this.beaconGlare.scale.set(1.8, 1.8, 1);
    this.vanGroup.add(this.beaconGlare);

    // Headlights + additive flares
    const hlMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xfff5d6,
      emissiveIntensity: 1.4,
    });
    [-0.72, 0.72].forEach((hx) => {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.16, 0.06), hlMat);
      hl.position.set(hx, 0.88, 2.62);
      this.vanGroup.add(hl);

      const glare = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: this.whiteGlareTex,
          blending: THREE.AdditiveBlending,
          transparent: true,
          opacity: 0.45,
          depthWrite: false,
        })
      );
      glare.position.set(hx, 0.88, 2.72);
      glare.scale.set(1.0, 0.6, 1);
      this.vanGroup.add(glare);
      this.headlightGlares.push(glare);
    });

    // Wheels
    const tireMat = new THREE.MeshStandardMaterial({ color: 0x181a1f, roughness: 0.88 });
    [
      [-0.98, 1.55],
      [0.98, 1.55],
      [-0.98, -1.55],
      [0.98, -1.55],
    ].forEach(([wx, wz]) => {
      const wMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.39, 0.39, 0.26, 20), tireMat);
      wMesh.rotation.z = Math.PI / 2;
      wMesh.position.set(wx, 0.39, wz);
      wMesh.castShadow = true;
      const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.28, 12), rimMat);
      wMesh.add(rim);
      this.vanGroup.add(wMesh);
      this.wheels.push(wMesh);
    });
  }

  private buildCourierActor() {
    const shadowDisc = new THREE.Mesh(
      new THREE.PlaneGeometry(0.95, 0.95),
      new THREE.MeshBasicMaterial({ map: this.shadowTex, transparent: true, depthWrite: false, opacity: 0.88 })
    );
    shadowDisc.rotation.x = -Math.PI / 2;
    shadowDisc.position.y = 0.02;
    this.courierGroup.add(shadowDisc);

    const jacketMat = new THREE.MeshStandardMaterial({ map: this.jacketTex, roughness: 0.72 });
    const pantsMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.84 });
    const bootMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.76 });
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xe6bc9d, roughness: 0.56 });
    const capMat = new THREE.MeshStandardMaterial({ color: 0x059669, roughness: 0.65 });
    const headMat = new THREE.MeshStandardMaterial({ map: this.faceTex, roughness: 0.56 });

    const buildLeg = (side: -1 | 1) => {
      const p = new THREE.Group();
      p.position.set(side * 0.12, 0.80, 0);
      const hip = new THREE.Mesh(new THREE.SphereGeometry(0.092, 10, 8), pantsMat);
      p.add(hip);
      const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.096, 0.082, 0.36, 10), pantsMat);
      thigh.position.y = -0.18;
      thigh.castShadow = true;
      p.add(thigh);

      const kneePivot = new THREE.Group();
      kneePivot.position.y = -0.36;
      p.add(kneePivot);
      const knee = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), pantsMat);
      kneePivot.add(knee);
      const calf = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.068, 0.34, 10), pantsMat);
      calf.position.y = -0.17;
      calf.castShadow = true;
      kneePivot.add(calf);
      const boot = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.10, 0.24), bootMat);
      boot.position.set(0, -0.39, -0.04);
      boot.castShadow = true;
      kneePivot.add(boot);
      return { hipPivot: p, kneePivot };
    };
    const lLeg = buildLeg(-1);
    const rLeg = buildLeg(1);
    this.leftLegPivot = lLeg.hipPivot;
    this.leftKneePivot = lLeg.kneePivot;
    this.rightLegPivot = rLeg.hipPivot;
    this.rightKneePivot = rLeg.kneePivot;
    this.courierGroup.add(this.leftLegPivot, this.rightLegPivot);

    this.bodyRoot = new THREE.Group();
    this.bodyRoot.position.y = 0.80;
    this.courierGroup.add(this.bodyRoot);

    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.19, 0.56, 14), jacketMat);
    torso.scale.set(1.1, 1.0, 0.72);
    torso.rotation.y = Math.PI;
    torso.position.y = 0.34;
    torso.castShadow = true;
    this.bodyRoot.add(torso);

    const buildArm = (side: -1 | 1) => {
      const p = new THREE.Group();
      p.position.set(side * 0.25, 0.54, 0);
      const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 8), jacketMat);
      p.add(shoulder);
      const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.058, 0.23, 10), jacketMat);
      upper.position.y = -0.115;
      upper.castShadow = true;
      p.add(upper);

      const forePivot = new THREE.Group();
      forePivot.position.y = -0.23;
      p.add(forePivot);
      const elbow = new THREE.Mesh(new THREE.SphereGeometry(0.056, 8, 8), jacketMat);
      forePivot.add(elbow);
      const lower = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.048, 0.22, 10), jacketMat);
      lower.position.y = -0.11;
      lower.castShadow = true;
      forePivot.add(lower);
      const hand = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 8), skinMat);
      hand.position.y = -0.24;
      forePivot.add(hand);
      return { armPivot: p, forePivot };
    };
    const lArm = buildArm(-1);
    const rArm = buildArm(1);
    this.leftArmPivot = lArm.armPivot;
    this.leftForearmPivot = lArm.forePivot;
    this.rightArmPivot = rArm.armPivot;
    this.rightForearmPivot = rArm.forePivot;
    this.bodyRoot.add(this.leftArmPivot, this.rightArmPivot);

    // Carried cardboard parcel box
    this.carriedBoxGroup = new THREE.Group();
    const cMat = new THREE.MeshStandardMaterial({ map: this.boxTex, roughness: 0.88 });
    const mainBox = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.32, 0.38), cMat);
    mainBox.castShadow = true;
    const topBox = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.2, 0.28), cMat);
    topBox.position.set(0.03, 0.26, -0.02);
    topBox.castShadow = true;
    this.carriedBoxGroup.add(mainBox, topBox);
    this.carriedBoxGroup.position.set(0, 0.32, -0.38);
    this.bodyRoot.add(this.carriedBoxGroup);

    // Head with detailed painted face oriented to -Z forward
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.15, 22, 18), headMat);
    head.rotation.y = Math.PI / 2;
    head.scale.set(0.98, 1.06, 0.94);
    head.position.set(0, 0.82, 0);
    head.castShadow = true;
    this.bodyRoot.add(head);

    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.044, 8), skinMat);
    nose.rotation.x = -Math.PI / 2;
    nose.position.set(0, 0.81, -0.15);
    this.bodyRoot.add(nose);

    const cap = new THREE.Mesh(
      new THREE.SphereGeometry(0.158, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.52),
      capMat
    );
    cap.position.set(0, 0.86, 0);
    this.bodyRoot.add(cap);
    const visor = new THREE.Mesh(
      new THREE.CylinderGeometry(0.125, 0.135, 0.018, 14, 1, false, Math.PI * 0.65, Math.PI * 0.7),
      capMat
    );
    visor.position.set(0, 0.86, -0.085);
    this.bodyRoot.add(visor);

    const badge = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: this.labelTex, transparent: true, depthTest: true, depthWrite: false })
    );
    badge.position.set(0, 2.2, 0);
    badge.scale.set(1.52, 0.4, 1);
    this.courierGroup.add(badge);
  }

  private buildDroppedCrate() {
    const cMat = new THREE.MeshStandardMaterial({ map: this.boxTex, roughness: 0.88 });
    const b1 = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.36, 0.44), cMat);
    b1.position.y = 0.18;
    b1.castShadow = true;
    const b2 = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.24, 0.34), cMat);
    b2.position.set(0.06, 0.48, -0.04);
    b2.rotation.y = 0.18;
    b2.castShadow = true;
    this.droppedCrateGroup.add(b1, b2);
    this.droppedCrateGroup.position.set(DROP_INSIDE_POS.x + 0.5, 0, DROP_INSIDE_POS.z);
  }

  private drawLabel(name: string, action: string, progress: number, active: boolean) {
    const pct = Math.round(progress);
    const key = `${name}|${action}|${pct}|${active ? 1 : 0}`;
    if (key === this.lastLabelKey) return;
    this.lastLabelKey = key;

    const ctx = this.labelCtx;
    const w = this.labelCanvas.width;
    const h = this.labelCanvas.height;
    ctx.clearRect(0, 0, w, h);

    ctx.fillStyle = 'rgba(13, 18, 28, 0.9)';
    ctx.strokeStyle = active ? '#10b981' : 'rgba(148,163,184,0.45)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(8, 8, w - 16, h - 16, 18);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#10b981';
    ctx.beginPath();
    ctx.arc(34, 38, 9, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 28px system-ui, sans-serif';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillText(name, 54, 38);

    if (active) {
      ctx.fillStyle = '#facc15';
      ctx.font = 'bold 24px monospace';
      ctx.textAlign = 'right';
      ctx.fillText(`${pct}%`, w - 26, 38);
      ctx.textAlign = 'left';
    }

    ctx.fillStyle = '#cbd5e1';
    ctx.font = '21px system-ui, sans-serif';
    ctx.fillText(action.slice(0, 28), 24, active ? 68 : 72);

    if (active) {
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      ctx.beginPath();
      ctx.roundRect(24, 82, w - 48, 8, 4);
      ctx.fill();
      ctx.fillStyle = '#10b981';
      ctx.beginPath();
      ctx.roundRect(24, 82, Math.max(8, ((w - 48) * Math.min(100, progress)) / 100), 8, 4);
      ctx.fill();
    }
    this.labelTex.needsUpdate = true;
  }

  public enqueueOrder(items: DeliveryOrderItem[]) {
    const mergeInto = (target: DeliveryOrderItem[]) => {
      items.forEach((item) => {
        const existing = target.find((e) => e.itemId === item.itemId);
        if (existing) existing.qty += item.qty;
        else target.push({ ...item });
      });
    };

    if (this.phase === 'idle') {
      mergeInto(this.activeItems);
      this.phase = 'loading';
      this.phaseTimer = 1.4;
      this.routeStep = 0;
      this.vanGroup.position.set(DOCK_POS.x, 0, DOCK_POS.z);
      this.vanYaw = -Math.PI / 2;
      this.vanGroup.rotation.y = this.vanYaw;
    } else if (this.phase === 'loading' || this.phase === 'driving_to_garage') {
      mergeInto(this.activeItems);
    } else {
      mergeInto(this.queuedItems);
    }
  }

  public flushAllPending(): DeliveryOrderItem[] {
    const all = [...this.activeItems, ...this.queuedItems];
    this.activeItems = [];
    this.queuedItems = [];
    this.phase = 'idle';
    this.courierGroup.visible = false;
    this.targetDoorAngle = 0;
    this.vanGroup.position.set(DOCK_POS.x, 0, DOCK_POS.z);
    this.vanYaw = -Math.PI / 2;
    this.vanGroup.rotation.y = this.vanYaw;
    return all;
  }

  public getPendingItems(): DeliveryOrderItem[] {
    return [...this.activeItems, ...this.queuedItems].map((i) => ({ ...i }));
  }

  public getFocusTarget(): THREE.Vector3 {
    if (this.courierGroup.visible) {
      return new THREE.Vector3(this.courierGroup.position.x, 1.3, this.courierGroup.position.z);
    }
    return new THREE.Vector3(this.vanGroup.position.x, 1.4, this.vanGroup.position.z);
  }

  public getStatus(): DeliveryStatusSnapshot {
    const progressMap: Record<DeliveryStatusSnapshot['phase'], number> = {
      idle: 0,
      loading: 12,
      driving_to_garage: 38,
      unloading: 56,
      walking_in: 76,
      delivering: 92,
      walking_back: 100,
      returning: 100,
    };
    const textMap: Record<DeliveryStatusSnapshot['phase'], string> = {
      idle: 'Ожидание заказа',
      loading: 'Погрузка в магазине',
      driving_to_garage: 'Фургон едет через дорогу',
      unloading: 'Выгрузка коробок у гаража',
      walking_in: 'Курьер несёт запчасти',
      delivering: 'Передача заказа на склад',
      walking_back: 'Возвращается к фургону',
      returning: 'Фургон едет в магазин',
    };
    const etaMap: Record<DeliveryStatusSnapshot['phase'], number> = {
      idle: 0,
      loading: 11,
      driving_to_garage: 7,
      unloading: 5,
      walking_in: 3,
      delivering: 1,
      walking_back: 0,
      returning: 0,
    };
    return {
      active: this.phase !== 'idle',
      phase: this.phase,
      statusText: textMap[this.phase],
      etaSeconds: etaMap[this.phase],
      progress: progressMap[this.phase],
      items: this.activeItems.map((i) => ({ ...i })),
      vanPos: { x: this.vanGroup.position.x, z: this.vanGroup.position.z },
      courierPos: {
        x: this.courierGroup.visible ? this.courierGroup.position.x : this.vanGroup.position.x,
        z: this.courierGroup.visible ? this.courierGroup.position.z : this.vanGroup.position.z,
      },
      queuedCount: this.queuedItems.reduce((sum, q) => sum + q.qty, 0),
    };
  }

  private moveVanToward(target: Waypoint, speed: number, dt: number): boolean {
    const dx = target.x - this.vanGroup.position.x;
    const dz = target.z - this.vanGroup.position.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 0.25) return true;
    const step = Math.min(dist, speed * dt);
    this.vanGroup.position.x += (dx / dist) * step;
    this.vanGroup.position.z += (dz / dist) * step;
    const targetYaw = Math.atan2(dx, dz);
    this.vanYaw = this.dampAngle(this.vanYaw, targetYaw, 5.5, dt);
    this.vanGroup.rotation.y = this.vanYaw;
    this.wheels.forEach((w) => {
      w.rotation.x += step * 2.5;
    });
    return false;
  }

  private moveCourierToward(target: Waypoint, speed: number, dt: number): boolean {
    const dx = target.x - this.courierGroup.position.x;
    const dz = target.z - this.courierGroup.position.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 0.16) return true;
    const step = Math.min(dist, speed * dt);
    this.courierGroup.position.x += (dx / dist) * step;
    this.courierGroup.position.z += (dz / dist) * step;
    const yaw = Math.atan2(-dx, -dz);
    this.courierGroup.rotation.y = this.dampAngle(this.courierGroup.rotation.y, yaw, 9, dt);

    this.walkPhase += dt * 9.5;
    const swing = Math.sin(this.walkPhase) * 0.50;
    this.leftLegPivot.rotation.x = swing;
    this.rightLegPivot.rotation.x = -swing;
    this.leftKneePivot.rotation.x = -Math.max(0, -Math.sin(this.walkPhase + 0.5) * 0.45);
    this.rightKneePivot.rotation.x = -Math.max(0, Math.sin(this.walkPhase + 0.5) * 0.45);
    if (this.carriedBoxGroup.visible) {
      this.leftArmPivot.rotation.x = 0.72;
      this.rightArmPivot.rotation.x = 0.72;
      this.leftForearmPivot.rotation.x = 0.75;
      this.rightForearmPivot.rotation.x = 0.75;
      this.bodyRoot.rotation.x = -0.06;
    } else {
      this.leftArmPivot.rotation.x = -swing * 0.52;
      this.rightArmPivot.rotation.x = swing * 0.52;
      this.leftForearmPivot.rotation.x = 0.2 + Math.max(0, -swing) * 0.28;
      this.rightForearmPivot.rotation.x = 0.2 + Math.max(0, swing) * 0.28;
      this.bodyRoot.rotation.x = -0.04;
    }
    this.bodyRoot.position.y = 0.80 + Math.abs(Math.sin(this.walkPhase)) * 0.028;
    return false;
  }

  public update(dt: number, elapsed: number, garageDoorOpen: boolean, isNight: boolean) {
    // Animate rear doors smoothly
    this.doorAngle = THREE.MathUtils.damp(this.doorAngle, this.targetDoorAngle, 6, dt);
    this.rearDoorLeft.rotation.y = -this.doorAngle;
    this.rearDoorRight.rotation.y = this.doorAngle;

    // Fade briefly visible delivered crate next to garage entrance
    if (this.dropCrateTimer > 0) {
      this.dropCrateTimer -= dt;
      this.droppedCrateGroup.visible = true;
      if (this.dropCrateTimer <= 0) this.droppedCrateGroup.visible = false;
    }

    // Headlight & amber beacon glow
    const active = this.phase !== 'idle';
    const flash = active ? (Math.sin(elapsed * 10) > 0 ? 1 : 0.18) : 0;
    this.beaconMat.emissiveIntensity = active ? 0.5 + flash * 1.9 : 0.2;
    (this.beaconGlare.material as THREE.SpriteMaterial).opacity = active ? flash * 0.72 : 0;
    const hlOpacity = isNight || active ? (isNight ? 0.68 : 0.34) : 0.12;
    this.headlightGlares.forEach((g) => {
      (g.material as THREE.SpriteMaterial).opacity = hlOpacity;
    });

    // Show seated courier driver inside cab whenever he is not walking outside
    if (this.cabDriver) {
      this.cabDriver.group.visible = !this.courierGroup.visible;
      if (this.cabDriver.group.visible) {
        animateSeatedPerson(this.cabDriver, elapsed);
      }
    }

    const dropGoal = garageDoorOpen ? DROP_INSIDE_POS : DROP_OUTSIDE_POS;

    if (this.phase === 'loading') {
      this.phaseTimer -= dt;
      if (this.phaseTimer <= 0) {
        this.phase = 'driving_to_garage';
        this.routeStep = 0;
      }
    } else if (this.phase === 'driving_to_garage') {
      const path = [STORE_EXIT_POS, ROAD_CROSS_POS, GARAGE_STOP_POS];
      if (this.moveVanToward(path[this.routeStep], 8.2, dt)) {
        this.routeStep++;
        if (this.routeStep >= path.length) {
          this.phase = 'unloading';
          this.phaseTimer = 1.05;
          this.targetDoorAngle = 1.85;
        }
      }
    } else if (this.phase === 'unloading') {
      this.phaseTimer -= dt;
      if (this.phaseTimer <= 0) {
        this.courierGroup.visible = true;
        this.courierGroup.position.set(this.vanGroup.position.x, 0, this.vanGroup.position.z - 2.9);
        this.carriedBoxGroup.visible = true;
        this.phase = 'walking_in';
      }
    } else if (this.phase === 'walking_in') {
      if (this.moveCourierToward(dropGoal, 4.4, dt)) {
        this.phase = 'delivering';
        this.phaseTimer = 0.9;
        this.carriedBoxGroup.visible = false;
        this.droppedCrateGroup.position.set(dropGoal.x + 0.52, 0, dropGoal.z);
        this.dropCrateTimer = 7.5;
        this.leftLegPivot.rotation.x = 0;
        this.rightLegPivot.rotation.x = 0;
        this.leftKneePivot.rotation.x = 0;
        this.rightKneePivot.rotation.x = 0;
        this.leftArmPivot.rotation.x = 0.2;
        this.rightArmPivot.rotation.x = 0.2;
        this.leftForearmPivot.rotation.x = 0.16;
        this.rightForearmPivot.rotation.x = 0.16;
        this.bodyRoot.rotation.x = 0;

        // Credit parts to player inventory!
        if (this.activeItems.length > 0) {
          const delivered = [...this.activeItems];
          this.activeItems = [];
          this.deliveredCallback(delivered);
        }
      }
    } else if (this.phase === 'delivering') {
      this.phaseTimer -= dt;
      if (this.phaseTimer <= 0) {
        this.phase = 'walking_back';
      }
    } else if (this.phase === 'walking_back') {
      const backTarget = { x: this.vanGroup.position.x, z: this.vanGroup.position.z - 2.9 };
      if (this.moveCourierToward(backTarget, 4.8, dt)) {
        this.courierGroup.visible = false;
        this.targetDoorAngle = 0;
        this.phase = 'returning';
        this.routeStep = 0;
      }
    } else if (this.phase === 'returning') {
      const path = [ROAD_CROSS_POS, STORE_RETURN_POS, DOCK_POS];
      if (this.moveVanToward(path[this.routeStep], 9.0, dt)) {
        this.routeStep++;
        if (this.routeStep >= path.length) {
          if (this.queuedItems.length > 0) {
            this.activeItems = [...this.queuedItems];
            this.queuedItems = [];
            this.phase = 'loading';
            this.phaseTimer = 1.2;
          } else {
            this.phase = 'idle';
          }
          this.vanYaw = -Math.PI / 2;
          this.vanGroup.rotation.y = this.vanYaw;
        }
      }
    }

    const st = this.getStatus();
    this.drawLabel('Курьер', st.statusText, st.progress, st.active);
  }

  private dampAngle(a: number, b: number, lambda: number, dt: number): number {
    let diff = b - a;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    return a + diff * (1 - Math.exp(-lambda * dt));
  }

  public dispose() {
    this.vanTex.dispose();
    this.boxTex.dispose();
    this.jacketTex.dispose();
    this.faceTex.dispose();
    this.shadowTex.dispose();
    this.amberGlareTex.dispose();
    this.whiteGlareTex.dispose();
    this.labelTex.dispose();
  }
}
