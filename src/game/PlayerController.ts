import * as THREE from 'three';
import { CameraMode } from './types';
import { createMechanicFaceTexture } from './textures';

export class PlayerController {
  public avatar = new THREE.Group();
  public yaw = 0; // looking along -Z initially
  public pitch = -0.18;
  public zoomDist = 4.6;
  public cameraMode: CameraMode = 'first';

  private leftLeg!: THREE.Mesh;
  private rightLeg!: THREE.Mesh;
  private leftArm!: THREE.Mesh;
  private rightArm!: THREE.Mesh;
  private wrenchGroup!: THREE.Group;
  private walkPhase = 0;

  private inspectTarget = new THREE.Vector3(0, 1.1, -1.2);
  private inspectOffset = new THREE.Vector3(3.6, 1.6, 3.6);
  private inspectYaw = Math.PI * 0.25;
  private inspectPitch = 0.28;
  private inspectDist = 4.8;

  private readonly _camDesiredPos = new THREE.Vector3();
  private readonly _camDesiredLook = new THREE.Vector3();

  constructor() {
    this.buildAvatar();
  }

  private buildAvatar() {
    const overallsMat = new THREE.MeshStandardMaterial({ color: 0x1e40af, roughness: 0.78 });
    const shirtMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.8 });
    const skinMat = new THREE.MeshStandardMaterial({ color: 0xe5b899, roughness: 0.65 });
    const bootMat = new THREE.MeshStandardMaterial({ color: 0x1f242c, roughness: 0.85 });
    const capMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.7 });

    // Smooth sculpted legs
    const legGeo = new THREE.CapsuleGeometry(0.095, 0.48, 6, 10);
    this.leftLeg = new THREE.Mesh(legGeo, overallsMat);
    this.leftLeg.position.set(-0.13, 0.42, 0);
    this.avatar.add(this.leftLeg);

    this.rightLeg = new THREE.Mesh(legGeo, overallsMat);
    this.rightLeg.position.set(0.13, 0.42, 0);
    this.avatar.add(this.rightLeg);

    // Boots
    [-0.13, 0.13].forEach((lx) => {
      const boot = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.12, 0.26), bootMat);
      boot.position.set(lx, 0.06, -0.03);
      this.avatar.add(boot);
    });

    // Sculpted Torso
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.21, 0.34, 8, 12), overallsMat);
    torso.scale.set(1.08, 1.0, 0.68);
    torso.position.set(0, 1.06, 0);
    this.avatar.add(torso);

    // Accent collar shirt
    const chest = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.18, 12), shirtMat);
    chest.scale.set(1.05, 1.0, 0.72);
    chest.position.set(0, 1.32, 0);
    this.avatar.add(chest);

    // Tool belt
    const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.23, 0.08, 14), bootMat);
    belt.scale.set(1.06, 1.0, 0.70);
    belt.position.set(0, 0.80, 0);
    this.avatar.add(belt);

    // Smooth capsule arms
    const armGeo = new THREE.CapsuleGeometry(0.072, 0.40, 6, 10);
    this.leftArm = new THREE.Mesh(armGeo, shirtMat);
    this.leftArm.position.set(-0.30, 1.08, 0);
    this.avatar.add(this.leftArm);

    this.rightArm = new THREE.Mesh(armGeo, shirtMat);
    this.rightArm.position.set(0.30, 1.08, 0);
    this.avatar.add(this.rightArm);

    // Metallic wrench held in right hand during the title-screen wheel repair animation
    this.wrenchGroup = new THREE.Group();
    const steelMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, metalness: 0.85, roughness: 0.25 });
    const shaft = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.28, 0.016), steelMat);
    shaft.position.set(0, 0.14, 0);
    const jaw = new THREE.Mesh(new THREE.TorusGeometry(0.038, 0.012, 6, 12, Math.PI * 1.45), steelMat);
    jaw.position.set(0, 0.29, 0);
    jaw.rotation.z = Math.PI * 0.78;
    this.wrenchGroup.add(shaft, jaw);
    this.wrenchGroup.position.set(0, -0.22, -0.11);
    this.wrenchGroup.rotation.x = Math.PI * 0.42;
    this.wrenchGroup.visible = false;
    this.rightArm.add(this.wrenchGroup);

    // Head with detailed painted player face (aligned to -Z forward)
    const faceTex = createMechanicFaceTexture({
      skinHex: '#e5b899',
      hairHex: '#2f2017',
      eyeHex: '#3b6ea5',
      stubble: true,
      smile: 0.52,
    });
    const headMat = new THREE.MeshStandardMaterial({ map: faceTex, roughness: 0.56 });
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.18, 22, 18), headMat);
    head.rotation.y = Math.PI / 2;
    head.scale.set(0.98, 1.05, 0.94);
    head.position.set(0, 1.59, 0);
    this.avatar.add(head);

    [-1, 1].forEach((side) => {
      const ear = new THREE.Mesh(new THREE.SphereGeometry(0.036, 8, 8), skinMat);
      ear.scale.set(0.55, 1.0, 0.85);
      ear.position.set(side * 0.165, 1.58, 0.01);
      this.avatar.add(ear);
    });
    const nose = new THREE.Mesh(new THREE.ConeGeometry(0.022, 0.048, 8), skinMat);
    nose.rotation.x = -Math.PI / 2;
    nose.position.set(0, 1.575, -0.18);
    this.avatar.add(nose);

    // Mechanic Cap with curved visor & amber emblem
    const capDome = new THREE.Mesh(new THREE.SphereGeometry(0.19, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2), capMat);
    capDome.position.set(0, 1.63, 0);
    this.avatar.add(capDome);
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.024, 0.16), capMat);
    visor.position.set(0, 1.63, -0.18);
    this.avatar.add(visor);
    const patch = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, 0.04, 0.015),
      new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.35 })
    );
    patch.position.set(0, 1.69, -0.175);
    this.avatar.add(patch);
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

  public setMenuRepairPose(x: number, z: number, facingYaw: number, elapsed: number) {
    this.avatar.visible = true;
    // Lower whole body smoothly into a crouching/kneeling mechanic stance next to the wheel
    const bob = Math.sin(elapsed * 2.1) * 0.025;
    this.avatar.position.set(x, -0.34 + bob, z);
    this.avatar.rotation.set(0.22, facingYaw, 0);
    this.leftLeg.position.set(-0.13, 0.48, -0.12);
    this.leftLeg.rotation.x = -0.85;
    this.rightLeg.position.set(0.13, 0.42, 0.08);
    this.rightLeg.rotation.x = 0.72;
    // Left arm braces calmly on knee; right arm reaches toward the wheel turning a wrench
    this.leftArm.position.set(-0.28, 1.0, -0.12);
    this.leftArm.rotation.set(-0.75, 0, 0.14);
    const wrenchSweep = Math.sin(elapsed * 3.4) * 0.34;
    this.rightArm.position.set(0.24, 1.04, -0.22);
    this.rightArm.rotation.set(-1.35 + wrenchSweep * 0.45, 0.08, -0.25);
    this.wrenchGroup.visible = true;
    this.wrenchGroup.rotation.z = wrenchSweep;
  }

  public resetPose() {
    this.avatar.position.y = 0;
    this.avatar.rotation.x = 0;
    this.leftLeg.position.set(-0.13, 0.42, 0);
    this.leftLeg.rotation.x = 0;
    this.rightLeg.position.set(0.13, 0.42, 0);
    this.rightLeg.rotation.x = 0;
    this.leftArm.position.set(-0.30, 1.08, 0);
    this.leftArm.rotation.set(0, 0, 0);
    this.rightArm.position.set(0.30, 1.08, 0);
    this.rightArm.rotation.set(0, 0, 0);
    this.wrenchGroup.visible = false;
    this.wrenchGroup.rotation.z = 0;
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
      this.leftLeg.rotation.x = swing;
      this.rightLeg.rotation.x = -swing;
      this.leftArm.rotation.x = -swing * 0.85;
      this.rightArm.rotation.x = swing * 0.85;
    } else {
      this.leftLeg.rotation.x = THREE.MathUtils.damp(this.leftLeg.rotation.x, 0, 10, dt);
      this.rightLeg.rotation.x = THREE.MathUtils.damp(this.rightLeg.rotation.x, 0, 10, dt);
      this.leftArm.rotation.x = THREE.MathUtils.damp(this.leftArm.rotation.x, 0, 10, dt);
      this.rightArm.rotation.x = THREE.MathUtils.damp(this.rightArm.rotation.x, 0, 10, dt);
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
}
