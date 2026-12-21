import * as THREE from 'three';
import { CameraMode } from './types';
import { createContactShadowTexture, createMechanicFaceTexture } from './textures';

export class PlayerController {
  public avatar = new THREE.Group();
  public yaw = 0; // looking along -Z initially
  public pitch = -0.18;
  public zoomDist = 4.6;
  public cameraMode: CameraMode = 'first';

  private bodyRoot!: THREE.Group;
  private headGroup!: THREE.Group;
  private leftLegPivot!: THREE.Group;
  private rightLegPivot!: THREE.Group;
  private leftKneePivot!: THREE.Group;
  private rightKneePivot!: THREE.Group;
  private leftBootPivot!: THREE.Group;
  private rightBootPivot!: THREE.Group;
  private leftArmPivot!: THREE.Group;
  private rightArmPivot!: THREE.Group;
  private leftForearmPivot!: THREE.Group;
  private rightForearmPivot!: THREE.Group;
  private wrenchGroup!: THREE.Group;
  private walkPhase = 0;

  private shadowTex: THREE.CanvasTexture;

  private inspectTarget = new THREE.Vector3(0, 1.1, -1.2);
  private inspectOffset = new THREE.Vector3(3.6, 1.6, 3.6);
  private inspectYaw = Math.PI * 0.25;
  private inspectPitch = 0.28;
  private inspectDist = 4.8;

  private readonly _camDesiredPos = new THREE.Vector3();
  private readonly _camDesiredLook = new THREE.Vector3();

  constructor() {
    this.shadowTex = createContactShadowTexture();
    this.buildAvatar();
  }

  private buildAvatar() {
    const overallsMat = new THREE.MeshStandardMaterial({ color: 0x1e40af, roughness: 0.78, metalness: 0.06 });
    const overallsDarkMat = new THREE.MeshStandardMaterial({ color: 0x172f7f, roughness: 0.84, metalness: 0.05 });
    const shirtMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.82 });
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xe5b899, roughness: 0.58 });
    const hairMat = new THREE.MeshStandardMaterial({ color: 0x2f2017, roughness: 0.88 });
    const bootMat = new THREE.MeshStandardMaterial({ color: 0x1b1f26, roughness: 0.76, metalness: 0.08 });
    const soleMat = new THREE.MeshStandardMaterial({ color: 0x0f1115, roughness: 0.92 });
    const gloveMat = new THREE.MeshStandardMaterial({ color: 0x262c36, roughness: 0.72, metalness: 0.1 });
    const leatherMat = new THREE.MeshStandardMaterial({ color: 0x452a1b, roughness: 0.78 });
    const capMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.68 });
    const chromeMat = new THREE.MeshStandardMaterial({ color: 0xd9dde2, metalness: 0.9, roughness: 0.18 });
    const padMat = new THREE.MeshStandardMaterial({ color: 0x1e242e, roughness: 0.86 });
    const accentMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.35, metalness: 0.25 });

    // Ground contact shadow disc
    const shadowDisc = new THREE.Mesh(
      new THREE.PlaneGeometry(1.0, 1.0),
      new THREE.MeshBasicMaterial({ map: this.shadowTex, transparent: true, depthWrite: false, opacity: 0.85 })
    );
    shadowDisc.rotation.x = -Math.PI / 2;
    shadowDisc.position.y = 0.014;
    this.avatar.add(shadowDisc);

    // Articulated 2-segment leg: hip -> thigh -> knee -> calf -> ankle/boot
    // Standing: hipY = 0.80, thigh = 0.36, calf = 0.32, boot sole bottom = -0.12 -> total = 0.80 (flush on floor y=0)
    const buildLeg = (side: -1 | 1) => {
      const hipPivot = new THREE.Group();
      hipPivot.position.set(side * 0.125, 0.80, 0);

      // Hip joint ball seals thigh smoothly into pelvis
      const hipJoint = new THREE.Mesh(new THREE.SphereGeometry(0.102, 12, 10), overallsMat);
      hipPivot.add(hipJoint);

      // Thigh
      const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.104, 0.09, 0.36, 12), overallsMat);
      thigh.position.set(0, -0.18, 0);
      thigh.castShadow = true;
      hipPivot.add(thigh);

      // Knee pivot at -0.36 below hip
      const kneePivot = new THREE.Group();
      kneePivot.position.set(0, -0.36, 0);
      hipPivot.add(kneePivot);

      const kneeJoint = new THREE.Mesh(new THREE.SphereGeometry(0.088, 10, 10), overallsMat);
      kneePivot.add(kneeJoint);

      // Reinforced knee pad on front (-Z)
      const kneePad = new THREE.Mesh(new THREE.BoxGeometry(0.135, 0.115, 0.048), padMat);
      kneePad.position.set(0, 0, -0.072);
      kneePivot.add(kneePad);

      // Calf
      const calf = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.072, 0.32, 12), overallsMat);
      calf.position.set(0, -0.16, 0);
      calf.castShadow = true;
      kneePivot.add(calf);

      // Cuff stripe
      const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.075, 0.032, 12), accentMat);
      cuff.position.set(0, -0.26, 0);
      kneePivot.add(cuff);

      // Boot pivot at ankle (-0.32 below knee)
      const bootPivot = new THREE.Group();
      bootPivot.position.set(0, -0.32, 0);
      kneePivot.add(bootPivot);

      const bootShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.074, 0.078, 0.08, 12), bootMat);
      bootShaft.position.set(0, -0.04, 0);
      bootShaft.castShadow = true;
      bootPivot.add(bootShaft);

      const bootBody = new THREE.Mesh(new THREE.CapsuleGeometry(0.064, 0.12, 6, 10), bootMat);
      bootBody.rotation.x = Math.PI / 2;
      bootBody.scale.set(1.04, 1.0, 0.82);
      bootBody.position.set(0, -0.068, -0.054);
      bootBody.castShadow = true;
      bootPivot.add(bootBody);

      const sole = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.028, 0.26), soleMat);
      sole.position.set(0, -0.106, -0.052);
      bootPivot.add(sole);

      return { hipPivot, kneePivot, bootPivot };
    };

    const leftLeg = buildLeg(-1);
    const rightLeg = buildLeg(1);
    this.leftLegPivot = leftLeg.hipPivot;
    this.leftKneePivot = leftLeg.kneePivot;
    this.leftBootPivot = leftLeg.bootPivot;
    this.rightLegPivot = rightLeg.hipPivot;
    this.rightKneePivot = rightLeg.kneePivot;
    this.rightBootPivot = rightLeg.bootPivot;
    this.avatar.add(this.leftLegPivot, this.rightLegPivot);

    // Body root at pelvis/hips height
    this.bodyRoot = new THREE.Group();
    this.bodyRoot.position.set(0, 0.80, 0);
    this.avatar.add(this.bodyRoot);

    // Pelvis bridging hips smoothly
    const pelvis = new THREE.Mesh(new THREE.CylinderGeometry(0.195, 0.205, 0.17, 16), overallsMat);
    pelvis.scale.set(1.12, 1.0, 0.72);
    pelvis.position.set(0, 0.04, 0);
    pelvis.castShadow = true;
    this.bodyRoot.add(pelvis);

    // Heavy leather tool belt + brass buckle + pouches
    const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.212, 0.212, 0.072, 16), leatherMat);
    belt.scale.set(1.14, 1.0, 0.74);
    belt.position.set(0, 0.095, 0);
    this.bodyRoot.add(belt);

    const buckle = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, 0.062, 0.025),
      new THREE.MeshStandardMaterial({ color: 0xd4a017, metalness: 0.85, roughness: 0.25 })
    );
    buckle.position.set(0, 0.095, -0.158);
    this.bodyRoot.add(buckle);

    [-0.215, 0.215].forEach((px, idx) => {
      const pouch = new THREE.Mesh(new THREE.BoxGeometry(0.078, 0.12, 0.12), leatherMat);
      pouch.position.set(px, 0.055, idx === 0 ? -0.02 : 0.02);
      this.bodyRoot.add(pouch);
    });

    // Tapered athletic shirt torso + denim overalls bib & straps (ZERO z-fighting!)
    const upperShirt = new THREE.Mesh(new THREE.CylinderGeometry(0.228, 0.192, 0.50, 16), shirtMat);
    upperShirt.scale.set(1.12, 1.0, 0.72);
    upperShirt.position.set(0, 0.36, 0);
    upperShirt.castShadow = true;
    this.bodyRoot.add(upperShirt);

    // Overalls bib on chest & back (slightly offset outside shirt radius so clean layers)
    const bibFront = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.32, 0.036), overallsMat);
    bibFront.position.set(0, 0.30, -0.148);
    this.bodyRoot.add(bibFront);

    const bibPocket = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.10, 0.022), overallsDarkMat);
    bibPocket.position.set(0, 0.34, -0.168);
    this.bodyRoot.add(bibPocket);

    const bibBack = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.26, 0.036), overallsMat);
    bibBack.position.set(0, 0.27, 0.148);
    this.bodyRoot.add(bibBack);

    const lowerWaistBand = new THREE.Mesh(new THREE.CylinderGeometry(0.205, 0.208, 0.14, 16), overallsMat);
    lowerWaistBand.scale.set(1.13, 1.0, 0.74);
    lowerWaistBand.position.set(0, 0.17, 0);
    this.bodyRoot.add(lowerWaistBand);

    // Overalls shoulder straps
    [-0.105, 0.105].forEach((sx) => {
      const strapFront = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.24, 0.032), overallsMat);
      strapFront.position.set(sx, 0.50, -0.132);
      strapFront.rotation.x = 0.22;
      this.bodyRoot.add(strapFront);

      const strapTop = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.036, 0.24), overallsMat);
      strapTop.position.set(sx, 0.612, 0);
      this.bodyRoot.add(strapTop);

      const strapBack = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.28, 0.032), overallsMat);
      strapBack.position.set(sx, 0.48, 0.135);
      strapBack.rotation.x = -0.16;
      this.bodyRoot.add(strapBack);

      // Brass snap buttons on front bib
      const button = new THREE.Mesh(
        new THREE.CylinderGeometry(0.015, 0.015, 0.012, 10),
        new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.85, roughness: 0.22 })
      );
      button.rotation.x = Math.PI / 2;
      button.position.set(sx, 0.43, -0.168);
      this.bodyRoot.add(button);
    });

    // Rounded shoulders bridging arms tightly into torso
    const shoulders = new THREE.Mesh(new THREE.CapsuleGeometry(0.105, 0.34, 8, 12), shirtMat);
    shoulders.rotation.z = Math.PI / 2;
    shoulders.scale.set(1.0, 1.0, 1.12);
    shoulders.position.set(0, 0.555, 0);
    shoulders.castShadow = true;
    this.bodyRoot.add(shoulders);

    // Shirt collar at neckline
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.098, 0.12, 0.07, 14), shirtMat);
    collar.position.set(0, 0.615, 0);
    this.bodyRoot.add(collar);

    // Articulated 2-segment arm: shoulder -> upper arm -> elbow -> bare forearm -> gloved hand
    const buildArm = (side: -1 | 1) => {
      const shoulderPivot = new THREE.Group();
      shoulderPivot.position.set(side * 0.255, 0.55, 0);

      const shoulderCap = new THREE.Mesh(new THREE.SphereGeometry(0.088, 12, 10), shirtMat);
      shoulderCap.castShadow = true;
      shoulderPivot.add(shoulderCap);

      const upperArm = new THREE.Mesh(new THREE.CylinderGeometry(0.074, 0.064, 0.24, 12), shirtMat);
      upperArm.position.set(0, -0.12, 0);
      upperArm.castShadow = true;
      shoulderPivot.add(upperArm);

      const sleeveCuff = new THREE.Mesh(new THREE.TorusGeometry(0.064, 0.013, 6, 12), shirtMat);
      sleeveCuff.rotation.x = Math.PI / 2;
      sleeveCuff.position.set(0, -0.23, 0);
      shoulderPivot.add(sleeveCuff);

      const forearmPivot = new THREE.Group();
      forearmPivot.position.set(0, -0.245, 0);
      shoulderPivot.add(forearmPivot);

      const elbow = new THREE.Mesh(new THREE.SphereGeometry(0.056, 10, 8), skinMat);
      forearmPivot.add(elbow);

      const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.046, 0.23, 10), skinMat);
      forearm.position.set(0, -0.115, 0);
      forearm.castShadow = true;
      forearmPivot.add(forearm);

      if (side === -1) {
        const watch = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.024, 10), bootMat);
        watch.position.set(0, -0.205, 0);
        forearmPivot.add(watch);
      }

      // Dark mechanic work glove hand
      const gloveWrist = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.048, 0.04, 10), gloveMat);
      gloveWrist.position.set(0, -0.235, 0);
      forearmPivot.add(gloveWrist);

      const palm = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.085, 0.054), gloveMat);
      palm.position.set(0, -0.285, -0.004);
      palm.castShadow = true;
      forearmPivot.add(palm);

      const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.016, 0.038, 4, 6), gloveMat);
      thumb.position.set(-side * 0.034, -0.28, -0.024);
      thumb.rotation.z = side * 0.45;
      forearmPivot.add(thumb);

      return { shoulderPivot, forearmPivot };
    };

    const leftArm = buildArm(-1);
    const rightArm = buildArm(1);
    this.leftArmPivot = leftArm.shoulderPivot;
    this.leftForearmPivot = leftArm.forearmPivot;
    this.rightArmPivot = rightArm.shoulderPivot;
    this.rightForearmPivot = rightArm.forearmPivot;
    this.bodyRoot.add(this.leftArmPivot, this.rightArmPivot);

    // Chrome open-end wrench securely gripped INSIDE the right gloved hand palm
    this.wrenchGroup = new THREE.Group();
    this.wrenchGroup.position.set(0, -0.295, -0.02);
    const wrenchShaft = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.032, 0.30), chromeMat);
    wrenchShaft.position.set(0, 0, -0.10);
    this.wrenchGroup.add(wrenchShaft);
    const wrenchJaw = new THREE.Mesh(new THREE.TorusGeometry(0.034, 0.011, 6, 12, Math.PI * 1.45), chromeMat);
    wrenchJaw.rotation.y = Math.PI / 2;
    wrenchJaw.rotation.z = -0.35;
    wrenchJaw.position.set(0, 0, -0.26);
    this.wrenchGroup.add(wrenchJaw);
    this.wrenchGroup.visible = false;
    this.rightForearmPivot.add(this.wrenchGroup);

    // Neck + sculpted head with aligned ears & visor cap
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.078, 0.11, 12), skinMat);
    neck.position.set(0, 0.66, 0);
    this.bodyRoot.add(neck);

    this.headGroup = new THREE.Group();
    this.headGroup.position.set(0, 0.825, 0);
    this.bodyRoot.add(this.headGroup);

    const faceTex = createMechanicFaceTexture({
      skinHex: '#e5b899',
      hairHex: '#2f2017',
      eyeHex: '#3b6ea5',
      stubble: true,
      smile: 0.52,
    });
    const headMat = new THREE.MeshStandardMaterial({ map: faceTex, roughness: 0.56 });
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.155, 24, 20), headMat);
    head.rotation.y = Math.PI / 2;
    head.scale.set(0.98, 1.06, 0.94);
    head.castShadow = true;
    this.headGroup.add(head);

    // Ears positioned cleanly forward of the back hair cap so they never clip inside dark hair
    [-1, 1].forEach((side) => {
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.032, 8, 8), skinMat);
      ear.scale.set(0.52, 0.98, 0.78);
      ear.position.set(side * 0.146, -0.012, -0.008);
      this.headGroup.add(ear);
    });

    // Subtle back hair tucked under the cap
    const hairBack = new THREE.Mesh(
      new THREE.SphereGeometry(0.152, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.54),
      hairMat
    );
    hairBack.scale.set(0.95, 0.94, 0.98);
    hairBack.rotation.x = -0.36;
    hairBack.position.set(0, 0.018, 0.032);
    this.headGroup.add(hairBack);

    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.044, 10), skinMat);
    nose.rotation.x = -Math.PI / 2;
    nose.position.set(0, -0.01, -0.153);
    this.headGroup.add(nose);

    // Mechanic cap with curved visor & amber emblem
    const capDome = new THREE.Mesh(
      new THREE.SphereGeometry(0.163, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.52),
      capMat
    );
    capDome.scale.set(0.97, 1.0, 1.02);
    capDome.position.set(0, 0.044, 0);
    capDome.castShadow = true;
    this.headGroup.add(capDome);

    const visor = new THREE.Mesh(
      new THREE.CylinderGeometry(0.13, 0.14, 0.018, 16, 1, false, Math.PI * 0.65, Math.PI * 0.7),
      capMat
    );
    visor.position.set(0, 0.046, -0.09);
    visor.rotation.x = 0.08;
    visor.castShadow = true;
    this.headGroup.add(visor);

    const capButton = new THREE.Mesh(new THREE.SphereGeometry(0.016, 8, 6), accentMat);
    capButton.position.set(0, 0.205, 0);
    this.headGroup.add(capButton);

    const capPatch = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.038, 0.014), accentMat);
    capPatch.position.set(0, 0.096, -0.158);
    this.headGroup.add(capPatch);
  }

  public rotate(dx: number, dy: number, sensitivity = 1.0, invertY = false) {
    const sens = 0.0042 * sensitivity;
    const ySign = invertY ? -1 : 1;
    if (this.cameraMode === 'inspect') {
      this.inspectYaw -= dx * sens * 1.1;
      this.inspectPitch = THREE.MathUtils.clamp(this.inspectPitch + dy * sens * ySign, -0.45, 1.05);
    } else {
      this.yaw -= dx * sens;
      this.pitch = THREE.MathUtils.clamp(this.pitch - dy * sens * ySign, -0.95, 0.55);
    }
  }

  public zoom(deltaY: number) {
    if (this.cameraMode === 'inspect') {
      this.inspectDist = THREE.MathUtils.clamp(this.inspectDist + deltaY * 0.004, 1.35, 8.5);
    } else {
      this.zoomDist = THREE.MathUtils.clamp(this.zoomDist + deltaY * 0.004, 2.2, 10.0);
    }
  }

  public setInspectFocus(target: THREE.Vector3, yaw: number, pitch: number, dist: number) {
    this.inspectTarget.copy(target);
    this.inspectYaw = yaw;
    this.inspectPitch = pitch;
    this.inspectDist = dist;
    this.cameraMode = 'inspect';
  }

  public updateInspectTarget(target: THREE.Vector3) {
    this.inspectTarget.copy(target);
  }

  /**
   * Anatomically grounded one-knee kneeling mechanic animation facing the front-left wheel.
   * All joints pivot cleanly around true hip/knee/ankle/shoulder/elbow sockets so nothing stretches or clips.
   * Remember right-hand X rotation for limbs facing -Z:
   *  - hanging limb (0, -L, 0): +X swings FORWARD (-Z), -X swings BACKWARD (+Z)
   *  - upright torso (0, +H, 0): -X leans FORWARD (-Z), +X leans BACKWARD (+Z)
   */
  public setMenuRepairPose(x: number, z: number, facingYaw: number, elapsed: number) {
    this.avatar.visible = true;
    const breath = Math.sin(elapsed * 2.0);
    const wrenchCycle = Math.sin(elapsed * 3.1);
    const wrenchTorque = Math.sin(elapsed * 3.1 - 0.5);

    // Keep root flush on garage floor y=0
    this.avatar.position.set(x, 0, z);
    this.avatar.rotation.set(0, facingYaw, 0);

    // Pelvis lowered to grounded kneeling height (0.44m)
    const hipY = 0.44;
    this.leftLegPivot.position.set(-0.125, hipY, 0);
    this.rightLegPivot.position.set(0.125, hipY, 0);
    this.bodyRoot.position.set(0, hipY, 0);

    // Left leg: front thigh horizontal forward (+PI/2), shin straight down (-PI/2) -> sole sits flush at y=0.00!
    this.leftLegPivot.rotation.set(Math.PI / 2, 0.08, 0);
    this.leftKneePivot.rotation.set(-Math.PI / 2, 0, 0);
    this.leftBootPivot.rotation.set(0, 0, 0);

    // Right leg: thigh angled slightly back so knee pad kisses floor (y=0.088), shin folded straight back horizontally
    this.rightLegPivot.rotation.set(-0.21, -0.05, 0);
    this.rightKneePivot.rotation.set(-1.36, 0, 0);
    this.rightBootPivot.rotation.set(0.55, 0, 0);

    // Natural athletic forward torso lean with gentle breathing
    this.bodyRoot.rotation.set(-0.26 + breath * 0.025, 0.08, 0);

    // Head looks steadily at the front wheel hub with subtle focus sway
    this.headGroup.rotation.set(0.12 + breath * 0.02, -0.06 + Math.sin(elapsed * 0.85) * 0.08, 0);

    // Left arm rests calmly braced on the front left knee
    this.leftArmPivot.rotation.set(0.76, -0.10, -0.08);
    this.leftForearmPivot.rotation.set(0.42, 0, 0);

    // Right arm reaches cleanly toward the wheel lug nuts turning the open-end wrench
    this.rightArmPivot.rotation.set(1.22 + wrenchCycle * 0.14, 0.06, 0.06);
    this.rightForearmPivot.rotation.set(0.48 - wrenchCycle * 0.18, 0, 0);

    this.wrenchGroup.visible = true;
    this.wrenchGroup.rotation.set(wrenchTorque * 0.08, 0, wrenchCycle * 0.52);
  }

  public resetPose() {
    this.avatar.position.y = 0;
    this.avatar.rotation.set(0, this.yaw, 0);

    this.leftLegPivot.position.set(-0.125, 0.80, 0);
    this.leftLegPivot.rotation.set(0, 0, 0);
    this.leftKneePivot.rotation.set(0, 0, 0);
    this.leftBootPivot.rotation.set(0, 0, 0);

    this.rightLegPivot.position.set(0.125, 0.80, 0);
    this.rightLegPivot.rotation.set(0, 0, 0);
    this.rightKneePivot.rotation.set(0, 0, 0);
    this.rightBootPivot.rotation.set(0, 0, 0);

    this.bodyRoot.position.set(0, 0.80, 0);
    this.bodyRoot.rotation.set(0, 0, 0);
    this.headGroup.rotation.set(0, 0, 0);

    this.leftArmPivot.rotation.set(0, 0, 0);
    this.leftForearmPivot.rotation.set(0.12, 0, 0);
    this.rightArmPivot.rotation.set(0, 0, 0);
    this.rightForearmPivot.rotation.set(0.12, 0, 0);

    this.wrenchGroup.visible = false;
    this.wrenchGroup.rotation.set(0, 0, 0);
  }

  public updateAvatarAndCamera(
    camera: THREE.PerspectiveCamera,
    playerPos: THREE.Vector3,
    isMoving: boolean,
    isSprinting: boolean,
    dt: number,
    garageExpanded: boolean,
    insideMaxX?: number,
    headBob = true
  ) {
    this.avatar.position.set(playerPos.x, playerPos.y - 0.9, playerPos.z);
    this.avatar.rotation.y = this.yaw;
    // Always keep player body hidden in first-person and vehicle inspection modes
    this.avatar.visible = false;

    // Procedural walk animation phase (drives subtle first-person head-bob)
    if (isMoving) {
      const freq = isSprinting ? 13 : 8.5;
      this.walkPhase += dt * freq;
      const swing = Math.sin(this.walkPhase) * (isSprinting ? 0.52 : 0.34);
      this.leftLegPivot.rotation.x = swing;
      this.rightLegPivot.rotation.x = -swing;
      this.leftKneePivot.rotation.x = -Math.max(0, -Math.sin(this.walkPhase + 0.5) * 0.45);
      this.rightKneePivot.rotation.x = -Math.max(0, Math.sin(this.walkPhase + 0.5) * 0.45);
      this.leftArmPivot.rotation.x = -swing * 0.72;
      this.rightArmPivot.rotation.x = swing * 0.72;
      this.leftForearmPivot.rotation.x = 0.25 + Math.max(0, -swing) * 0.35;
      this.rightForearmPivot.rotation.x = 0.25 + Math.max(0, swing) * 0.35;
    } else {
      this.leftLegPivot.rotation.x = THREE.MathUtils.damp(this.leftLegPivot.rotation.x, 0, 10, dt);
      this.rightLegPivot.rotation.x = THREE.MathUtils.damp(this.rightLegPivot.rotation.x, 0, 10, dt);
      this.leftKneePivot.rotation.x = THREE.MathUtils.damp(this.leftKneePivot.rotation.x, 0, 10, dt);
      this.rightKneePivot.rotation.x = THREE.MathUtils.damp(this.rightKneePivot.rotation.x, 0, 10, dt);
      this.leftArmPivot.rotation.x = THREE.MathUtils.damp(this.leftArmPivot.rotation.x, 0, 10, dt);
      this.rightArmPivot.rotation.x = THREE.MathUtils.damp(this.rightArmPivot.rotation.x, 0, 10, dt);
      this.leftForearmPivot.rotation.x = THREE.MathUtils.damp(this.leftForearmPivot.rotation.x, 0.14, 10, dt);
      this.rightForearmPivot.rotation.x = THREE.MathUtils.damp(this.rightForearmPivot.rotation.x, 0.14, 10, dt);
    }

    const insideX = insideMaxX ?? (garageExpanded ? 13.6 : 7.4);

    if (this.cameraMode === 'inspect') {
      const cx = this.inspectTarget.x + Math.sin(this.inspectYaw) * Math.cos(this.inspectPitch) * this.inspectDist;
      const cy = Math.max(0.32, this.inspectTarget.y + Math.sin(this.inspectPitch) * this.inspectDist);
      const cz = this.inspectTarget.z + Math.cos(this.inspectYaw) * Math.cos(this.inspectPitch) * this.inspectDist;
      this._camDesiredPos.set(cx, cy, cz);

      // Keep inspection camera strictly inside garage walls and below hanging fluorescent lamps
      if (this.inspectTarget.z < 5.6 && this.inspectTarget.z > -7.8 && this.inspectTarget.x > -7.8 && this.inspectTarget.x < insideX) {
        this._camDesiredPos.x = THREE.MathUtils.clamp(this._camDesiredPos.x, -7.35, insideX);
        this._camDesiredPos.z = THREE.MathUtils.clamp(this._camDesiredPos.z, -7.35, 5.4);
        this._camDesiredPos.y = THREE.MathUtils.clamp(this._camDesiredPos.y, 0.32, 4.75);
      }

      this._camDesiredLook.copy(this.inspectTarget);
      this.inspectOffset.copy(this._camDesiredPos);
    } else {
      // Strictly first-person camera at natural eye height with gentle walking head-bob
      const bob = headBob && isMoving ? Math.sin(this.walkPhase) * (isSprinting ? 0.042 : 0.026) : 0;
      const eyeY = playerPos.y + 0.72 + bob;
      this._camDesiredPos.set(playerPos.x, eyeY, playerPos.z);
      const lookDist = 6;
      this._camDesiredLook.set(
        playerPos.x - Math.sin(this.yaw) * Math.cos(this.pitch) * lookDist,
        eyeY + Math.sin(this.pitch) * lookDist,
        playerPos.z - Math.cos(this.yaw) * Math.cos(this.pitch) * lookDist
      );
    }

    const dampK = this.cameraMode === 'inspect' ? 9.5 : 24;
    camera.position.x = THREE.MathUtils.damp(camera.position.x, this._camDesiredPos.x, dampK, dt);
    camera.position.y = THREE.MathUtils.damp(camera.position.y, this._camDesiredPos.y, dampK, dt);
    camera.position.z = THREE.MathUtils.damp(camera.position.z, this._camDesiredPos.z, dampK, dt);
    camera.lookAt(this._camDesiredLook);
  }

  public dispose() {
    this.shadowTex.dispose();
  }
}
