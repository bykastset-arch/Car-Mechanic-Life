import * as THREE from 'three';
import { VEHICLE_ARCHETYPES } from './catalog';
import {
  createBrakeRotorTexture,
  createContactShadowTexture,
  createLicensePlateTexture,
  createLightGlareTexture,
  createRadiatorFinTexture,
  createTireBumpTexture,
  createTireTreadTexture,
  createValveCoverTexture,
} from './textures';
import { VehicleArchetype, VehicleInstance, WheelCorner } from './types';

export interface VehicleVisualHandle {
  group: THREE.Group;
  hoodPivot: THREE.Group;
  trunkPivot: THREE.Group;
  leftDoorPivot: THREE.Group;
  rightDoorPivot: THREE.Group;
  leftDoorMat: THREE.MeshPhysicalMaterial;
  wheels: Record<WheelCorner, THREE.Group>;
  wheelMeshes: Record<WheelCorner, THREE.Group>;
  wheelOffsets: Record<WheelCorner, number>;
  wheelTargetOffsets: Record<WheelCorner, number>;
  brakes: Record<WheelCorner, THREE.Mesh>;
  calipers: Record<WheelCorner, THREE.Mesh>;
  brakePads: Record<WheelCorner, THREE.Mesh>;
  engineGroup: THREE.Group;
  engineSubGroup: THREE.Group;
  valveCoverMesh: THREE.Mesh;
  engineBlockMat: THREE.MeshStandardMaterial;
  valveCoverMat: THREE.MeshStandardMaterial;
  batteryGroup: THREE.Group;
  batteryCaseMat: THREE.MeshStandardMaterial;
  batteryLedMat: THREE.MeshStandardMaterial;
  oilPanMesh: THREE.Mesh;
  oilPanMat: THREE.MeshStandardMaterial;
  oilDrainBolt: THREE.Mesh;
  oilFilterMesh: THREE.Mesh;
  oilFilterMat: THREE.MeshStandardMaterial;
  transmissionMesh: THREE.Mesh;
  transmissionMat: THREE.MeshStandardMaterial;
  coolingMesh: THREE.Mesh;
  coolingMat: THREE.MeshStandardMaterial;
  coolingFan: THREE.Group;
  electronicsMesh: THREE.Mesh;
  electronicsMat: THREE.MeshStandardMaterial;
  electronicsLedMat: THREE.MeshStandardMaterial;
  suspensionMeshes: Record<WheelCorner, THREE.Group>;
  suspensionSpringMats: Record<WheelCorner, THREE.MeshStandardMaterial>;
  headlights: THREE.Mesh[];
  taillights: THREE.Mesh[];
  bodyPaintMat: THREE.MeshPhysicalMaterial;
  bodyPaintMats: THREE.MeshPhysicalMaterial[];
  shadowPlane: THREE.Mesh;
  oilStream: THREE.Mesh;
  interactiveMeshes: THREE.Object3D[];
  partTargets: Map<string, THREE.Object3D>;
  partMaterials: Map<string, THREE.MeshStandardMaterial[]>;
  slotIndicators: Map<string, THREE.Mesh>;
  currentHoodAngle: number;
  targetHoodAngle: number;
  currentDoorAngle: number;
  targetDoorAngle: number;
  currentTrunkAngle: number;
  targetTrunkAngle: number;
  steeringWheelPivot: THREE.Group;
  cockpitEyeLocal: THREE.Vector3;
  arch: VehicleArchetype;
  ownedTextures?: THREE.Texture[];
}

function getLowerHullProfile(
  type: VehicleArchetype['type'],
  len: number,
  wheelBase: number,
  wheelRadius: number,
  rideHeight: number
): [number, number][] {
  // Front bay section (x > hl * 0.22) is recessed so opening the hood reveals the FULL engine bay with zero clipping.
  // Both wheel arches are carved out of the bottom edge so rotors, calipers & suspension struts are NEVER buried in the hull!
  const hl = len / 2;
  const baseOffsetY = rideHeight - 0.14;
  const botY = type === 'truck' ? 0.22 : type === 'suv' ? 0.18 : type === 'hatchback' ? 0.15 : 0.14;
  const frontTopY = type === 'truck' ? 0.38 : type === 'suv' ? 0.36 : type === 'hatchback' ? 0.32 : type === 'sports' ? 0.30 : 0.31;
  const rearTopY = type === 'suv' ? 0.80 : type === 'truck' ? 0.74 : type === 'sports' ? 0.68 : 0.66;
  const archR = wheelRadius + 0.08;
  const wcy = wheelRadius - baseOffsetY;
  const frontCx = wheelBase / 2;
  const rearCx = -wheelBase / 2;

  // Rear full trapezoidal/curved arch cutout
  const rearArchTop = Math.min(rearTopY - 0.08, wcy + archR);
  const fArchTop = Math.min(frontTopY - 0.04, wcy + archR * 0.85);

  const rearPts: [number, number][] = [
    [rearCx - archR, botY],
    [rearCx - archR * 0.72, rearArchTop],
    [rearCx + archR * 0.72, rearArchTop],
    [rearCx + archR, botY],
  ];
  const frontPts: [number, number][] = [
    [frontCx - archR, botY],
    [frontCx - archR * 0.72, fArchTop],
    [frontCx + archR * 0.72, fArchTop],
    [frontCx + archR, botY],
  ];

  // Carve a hollow cabin floor well between front firewall & rear bulkhead so interior cockpit view is wide open!
  const cabinRearX = Math.max(type === 'truck' ? -hl * 0.16 : -hl * 0.38, rearCx + archR + 0.06);
  const cabinFrontX = Math.min(hl * 0.22, frontCx - archR - 0.05);
  const floorTopY = botY + 0.10;
  const wellDrop = (deckTopY: number): [number, number][] => [
    [cabinFrontX, deckTopY],
    [cabinFrontX, floorTopY],
    [cabinRearX, floorTopY],
    [cabinRearX, deckTopY],
  ];

  switch (type) {
    case 'sports':
      return [
        [-hl, botY],
        ...rearPts,
        ...frontPts,
        [hl, 0.13],
        [hl + 0.04, frontTopY],
        [hl * 0.26, frontTopY],
        ...wellDrop(0.64),
        [-hl * 0.72, rearTopY],
        [-hl, 0.60],
        [-hl, botY],
      ];
    case 'suv':
      return [
        [-hl, botY],
        ...rearPts,
        ...frontPts,
        [hl, botY],
        [hl, frontTopY],
        [hl * 0.28, frontTopY],
        ...wellDrop(0.78),
        [-hl * 0.94, rearTopY],
        [-hl, botY],
      ];
    case 'truck':
      return [
        [-hl, botY],
        ...rearPts,
        ...frontPts,
        [hl, botY],
        [hl, frontTopY],
        [hl * 0.28, frontTopY],
        ...wellDrop(0.78),
        [-hl * 0.98, rearTopY],
        [-hl, botY],
      ];
    case 'hatchback':
      return [
        [-hl, botY],
        ...rearPts,
        ...frontPts,
        [hl, botY],
        [hl - 0.05, frontTopY],
        [hl * 0.26, frontTopY],
        ...wellDrop(0.65),
        [-hl * 0.90, rearTopY],
        [-hl, 0.54],
        [-hl, botY],
      ];
    case 'old_sedan':
    case 'modern_sedan':
    default:
      return [
        [-hl, botY],
        ...rearPts,
        ...frontPts,
        [hl, botY],
        [hl - 0.05, frontTopY],
        [hl * 0.26, frontTopY],
        ...wellDrop(0.63),
        [-hl * 0.74, rearTopY],
        [-hl, 0.58],
        [-hl, botY],
      ];
  }
}

export class VehicleFactory {
  private tireTex: THREE.CanvasTexture;
  private tireBumpTex: THREE.CanvasTexture;
  private rotorTex: THREE.CanvasTexture;
  private radiatorTex: THREE.CanvasTexture;
  private valveCoverTex: THREE.CanvasTexture;
  private shadowTex: THREE.CanvasTexture;
  private headlightGlareTex: THREE.CanvasTexture;
  private taillightGlareTex: THREE.CanvasTexture;
  private interiorTexCache = new Map<
    string,
    { gaugeTex: THREE.CanvasTexture; badgeTex: THREE.CanvasTexture; screenTex: THREE.CanvasTexture }
  >();

  constructor(maxAnisotropy: number) {
    this.tireTex = createTireTreadTexture(maxAnisotropy);
    this.tireBumpTex = createTireBumpTexture(maxAnisotropy);
    this.rotorTex = createBrakeRotorTexture(maxAnisotropy);
    this.radiatorTex = createRadiatorFinTexture(maxAnisotropy);
    this.valveCoverTex = createValveCoverTexture(maxAnisotropy);
    this.shadowTex = createContactShadowTexture();
    this.headlightGlareTex = createLightGlareTexture('#ffffff', 'rgba(255,246,214,0.62)', 'rgba(255,230,180,0)');
    this.taillightGlareTex = createLightGlareTexture('#ffe4e6', 'rgba(239,68,68,0.52)', 'rgba(220,38,38,0)');
  }

  public getArchetype(archetypeId: string): VehicleArchetype {
    return VEHICLE_ARCHETYPES.find((a) => a.id === archetypeId) || VEHICLE_ARCHETYPES[0];
  }

  public disposeVehicle(handle: VehicleVisualHandle) {
    const sharedTextures = new Set<THREE.Texture>([
      this.tireTex,
      this.tireBumpTex,
      this.rotorTex,
      this.radiatorTex,
      this.valveCoverTex,
      this.shadowTex,
      this.headlightGlareTex,
      this.taillightGlareTex,
    ]);
    this.interiorTexCache.forEach((c) => {
      sharedTextures.add(c.gaugeTex);
      sharedTextures.add(c.badgeTex);
      sharedTextures.add(c.screenTex);
    });
    const disposedMats = new Set<THREE.Material>();
    handle.group.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (mesh.geometry) mesh.geometry.dispose();
      const rawMat = mesh.material;
      const mats = Array.isArray(rawMat) ? rawMat : rawMat ? [rawMat] : [];
      for (const m of mats) {
        if (!disposedMats.has(m)) {
          disposedMats.add(m);
          const sm = m as THREE.MeshStandardMaterial;
          if (sm.map && !sharedTextures.has(sm.map)) sm.map.dispose();
          if (sm.emissiveMap && !sharedTextures.has(sm.emissiveMap)) sm.emissiveMap.dispose();
          m.dispose();
        }
      }
    });
    handle.ownedTextures?.forEach((t) => {
      if (!sharedTextures.has(t)) t.dispose();
    });
    handle.ownedTextures = [];
  }

  public dispose() {
    this.tireTex.dispose();
    this.tireBumpTex.dispose();
    this.rotorTex.dispose();
    this.radiatorTex.dispose();
    this.valveCoverTex.dispose();
    this.shadowTex.dispose();
    this.headlightGlareTex.dispose();
    this.taillightGlareTex.dispose();
    this.interiorTexCache.forEach((c) => {
      c.gaugeTex.dispose();
      c.badgeTex.dispose();
      c.screenTex.dispose();
    });
    this.interiorTexCache.clear();
  }

  public createVehicleVisual(vehicle: VehicleInstance): VehicleVisualHandle {
    const arch = this.getArchetype(vehicle.archetypeId);
    const group = new THREE.Group();
    group.name = `vehicle_${vehicle.id}`;
    const interactiveMeshes: THREE.Object3D[] = [];
    const partTargets = new Map<string, THREE.Object3D>();
    const partMaterials = new Map<string, THREE.MeshStandardMaterial[]>();
    const slotIndicators = new Map<string, THREE.Mesh>();
    const ownedTextures: THREE.Texture[] = [];

    const collectMats = (obj: THREE.Object3D): THREE.MeshStandardMaterial[] => {
      const list: THREE.MeshStandardMaterial[] = [];
      obj.traverse((child) => {
        if ((child as THREE.Mesh).isMesh) {
          const mat = (child as THREE.Mesh).material;
          if (mat instanceof THREE.MeshStandardMaterial) {
            list.push(mat);
          }
        }
      });
      return list;
    };

    const registerInteractive = (obj: THREE.Object3D, partId: string, label: string, subKey?: string) => {
      const meta = {
        kind: 'vehicle_part',
        vehicleId: vehicle.id,
        partId,
        label,
        subsystem: subKey,
      };
      obj.userData.interactive = meta;
      // Propagate interactive metadata to every child mesh so recursive raycasting hits EVERY sub-part directly!
      obj.traverse((child) => {
        if (!child.userData.interactive) {
          child.userData.interactive = meta;
        }
      });
      interactiveMeshes.push(obj);
      if (!partTargets.has(partId)) {
        partTargets.set(partId, obj);
        partMaterials.set(partId, collectMats(obj));
      }
    };

    const createSlotIndicator = (
      parent: THREE.Object3D,
      partId: string,
      label: string,
      subKey: string | undefined,
      w: number,
      h: number,
      d: number,
      x: number,
      y: number,
      z: number
    ) => {
      const mat = new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.28,
        wireframe: true,
        depthWrite: false,
      });
      const hit = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      hit.position.set(x, y, z);
      hit.visible = false;
      const meta = {
        kind: 'vehicle_part',
        vehicleId: vehicle.id,
        partId,
        label,
        subsystem: subKey,
        isSlot: true,
      };
      hit.userData.interactive = meta;
      parent.add(hit);
      interactiveMeshes.push(hit);
      slotIndicators.set(partId, hit);
    };

    // High-gloss metallic clearcoat paint with boosted studio environment reflections
    const bodyPaintMat = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(vehicle.color),
      metalness: vehicle.type === 'old_sedan' ? 0.56 : 0.80,
      roughness: vehicle.type === 'old_sedan' ? 0.22 : 0.14,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
      reflectivity: 1.0,
      envMapIntensity: 1.5,
    });

    const isCustomFlameTruck = vehicle.type === 'truck' && vehicle.color === '#18181b';
    if (isCustomFlameTruck) {
      const fCanvas = document.createElement('canvas');
      fCanvas.width = 512;
      fCanvas.height = 192;
      const fCtx = fCanvas.getContext('2d')!;
      fCtx.fillStyle = '#14171c';
      fCtx.fillRect(0, 0, 512, 192);
      const grad = fCtx.createLinearGradient(0, 0, 512, 0);
      grad.addColorStop(0, '#dc2626');
      grad.addColorStop(0.55, '#ea580c');
      grad.addColorStop(1, '#facc15');
      fCtx.fillStyle = grad;
      fCtx.beginPath();
      fCtx.moveTo(0, 192);
      fCtx.lineTo(0, 26);
      fCtx.quadraticCurveTo(185, 8, 270, 74);
      fCtx.quadraticCurveTo(335, 36, 420, 92);
      fCtx.quadraticCurveTo(465, 114, 512, 130);
      fCtx.lineTo(512, 192);
      fCtx.closePath();
      fCtx.fill();
      const flameTex = new THREE.CanvasTexture(fCanvas);
      flameTex.colorSpace = THREE.SRGBColorSpace;
      ownedTextures.push(flameTex);
      bodyPaintMat.map = flameTex;
      bodyPaintMat.color.setHex(0xffffff);
    }

    const darkTrimMat = new THREE.MeshStandardMaterial({
      color: 0x16191f,
      metalness: 0.28,
      roughness: 0.68,
    });
    const chromeMat = new THREE.MeshStandardMaterial({
      color: 0xe6edf5,
      metalness: 0.96,
      roughness: 0.1,
    });
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: 0x162436,
      metalness: 0.25,
      roughness: 0.06,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
      envMapIntensity: 1.2,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const interiorMat = new THREE.MeshStandardMaterial({
      color: 0x1d2128,
      roughness: 0.88,
      metalness: 0.05,
    });
    const seatMat = new THREE.MeshStandardMaterial({
      color: arch.type === 'sports' ? 0x3b1518 : 0x2a2f38,
      roughness: 0.85,
    });

    const baseOffsetY = arch.rideHeight - 0.14;
    const beltY = baseOffsetY + (arch.type === 'suv' || arch.type === 'truck' ? 0.76 : 0.64);
    const roofY = arch.rideHeight + arch.height * 0.78;
    const cabinW = arch.width * 0.84;

    // 1. Sculpted Lower Body Shell (leaves top clean & flat so hood NEVER clips!)
    const hullShape = new THREE.Shape();
    const hullPts = getLowerHullProfile(arch.type, arch.length, arch.wheelBase, arch.wheelRadius, arch.rideHeight);
    hullShape.moveTo(hullPts[0][0], hullPts[0][1]);
    for (let i = 1; i < hullPts.length; i++) hullShape.lineTo(hullPts[i][0], hullPts[i][1]);

    const hullDepth = arch.width - 0.18;
    const hullGeo = new THREE.ExtrudeGeometry(hullShape, {
      depth: hullDepth,
      bevelEnabled: true,
      bevelThickness: 0.08,
      bevelSize: 0.05,
      bevelSegments: 3,
    });
    hullGeo.translate(0, 0, -hullDepth / 2);
    hullGeo.rotateY(-Math.PI / 2);

    const bodyMeshMat = bodyPaintMat.clone();
    const bodyPaintMats: THREE.MeshPhysicalMaterial[] = [bodyPaintMat, bodyMeshMat];
    const bodyMesh = new THREE.Mesh(hullGeo, bodyMeshMat);
    bodyMesh.position.y = baseOffsetY;
    bodyMesh.castShadow = true;
    bodyMesh.receiveShadow = true;
    registerInteractive(bodyMesh, 'body', 'Кузов', 'body');
    group.add(bodyMesh);

    // 2. Clean Sculpted Cabin Roof + Pillars + Angled Windshield & Rear Glass (no boxy bricks!)
    const roofLen = arch.type === 'truck' ? arch.length * 0.25 : arch.type === 'suv' ? arch.length * 0.56 : arch.length * 0.34;
    const roofZ = arch.type === 'truck' ? arch.length * 0.06 : arch.type === 'suv' ? -0.35 : -0.22;
    const roofPanel = new THREE.Mesh(
      new THREE.BoxGeometry(cabinW * 0.94, 0.08, roofLen),
      bodyPaintMat
    );
    roofPanel.position.set(0, roofY, roofZ);
    roofPanel.castShadow = true;
    group.add(roofPanel);

    // Sloped Windshield (crisper low-opacity clear glass so cockpit driving view is bright & unobstructed)
    const windshieldMat = new THREE.MeshPhysicalMaterial({
      color: 0xaad4ff,
      metalness: 0.12,
      roughness: 0.04,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      envMapIntensity: 0.9,
      transparent: true,
      opacity: 0.18,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const wsTopZ = roofZ + roofLen / 2;
    const wsBotZ = wsTopZ + (arch.type === 'truck' || arch.type === 'suv' ? 0.42 : 0.62);
    const wsLen = Math.hypot(roofY - beltY, wsBotZ - wsTopZ);
    const wsAngle = Math.atan2(wsBotZ - wsTopZ, roofY - beltY);
    const windshield = new THREE.Mesh(
      new THREE.PlaneGeometry(cabinW * 0.9, wsLen),
      windshieldMat
    );
    windshield.position.set(0, (roofY + beltY) / 2, (wsTopZ + wsBotZ) / 2);
    windshield.rotation.x = -wsAngle;
    group.add(windshield);

    // A-Pillars
    [-1, 1].forEach((side) => {
      const aPillar = new THREE.Mesh(new THREE.BoxGeometry(0.065, wsLen, 0.07), bodyPaintMat);
      aPillar.position.set(side * (cabinW * 0.47), (roofY + beltY) / 2, (wsTopZ + wsBotZ) / 2);
      aPillar.rotation.x = -wsAngle;
      group.add(aPillar);
    });

    // Sloped Rear Glass
    const rgTopZ = roofZ - roofLen / 2;
    const rgBotZ = rgTopZ - (arch.type === 'suv' || arch.type === 'hatchback' ? 0.28 : 0.56);
    const rgLen = Math.hypot(roofY - beltY, rgTopZ - rgBotZ);
    const rgAngle = Math.atan2(rgTopZ - rgBotZ, roofY - beltY);
    const rearGlass = new THREE.Mesh(new THREE.PlaneGeometry(cabinW * 0.9, rgLen), glassMat);
    rearGlass.position.set(0, (roofY + beltY) / 2, (rgTopZ + rgBotZ) / 2);
    rearGlass.rotation.x = Math.PI + rgAngle;
    group.add(rearGlass);

    // C-Pillars
    [-1, 1].forEach((side) => {
      const cPillar = new THREE.Mesh(new THREE.BoxGeometry(0.075, rgLen, 0.08), bodyPaintMat);
      cPillar.position.set(side * (cabinW * 0.47), (roofY + beltY) / 2, (rgTopZ + rgBotZ) / 2);
      cPillar.rotation.x = rgAngle;
      group.add(cPillar);
    });

    // B-Pillars & subtle upper roof side rails connecting A-pillar to C-pillar
    const bPillarZ = wsBotZ - 0.1 - 1.05;
    [-1, 1].forEach((side) => {
      const bPillar = new THREE.Mesh(
        new THREE.BoxGeometry(0.055, Math.max(0.28, roofY - beltY), 0.085),
        darkTrimMat
      );
      bPillar.position.set(side * (cabinW * 0.475), (roofY + beltY) * 0.5, bPillarZ);
      group.add(bPillar);
    });

    // 3. Detailed Interior Cabin (dashboard, glowing gauges, infotainment, 3-spoke steering wheel with brand emblem, center console, shifter, sculpted seats, pedals, mirror)
    const cabinInterior = new THREE.Group();
    const trimMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.72, roughness: 0.28 });
    const leatherDarkMat = new THREE.MeshStandardMaterial({ color: 0x181c24, roughness: 0.58, metalness: 0.08 });
    const accentColorHex =
      arch.type === 'sports' ? '#f59e0b' : arch.type === 'suv' || arch.type === 'truck' ? '#10b981' : '#38bdf8';

    // Cached procedural interior textures per archetype (avoids redrawing 3 canvases & uploading 3 GPU textures on every spawn!)
    let cachedInterior = this.interiorTexCache.get(arch.id);
    if (!cachedInterior) {
      const gaugeCanvas = document.createElement('canvas');
      gaugeCanvas.width = 512;
      gaugeCanvas.height = 192;
      const gctx = gaugeCanvas.getContext('2d')!;
      gctx.fillStyle = '#090d14';
      gctx.fillRect(0, 0, 512, 192);
      const drawDial = (cx: number, cy: number, r: number, label: string, redline: boolean) => {
        gctx.strokeStyle = '#334155';
        gctx.lineWidth = 5;
        gctx.beginPath();
        gctx.arc(cx, cy, r, Math.PI * 0.72, Math.PI * 2.28);
        gctx.stroke();
        gctx.strokeStyle = redline ? '#ef4444' : '#38bdf8';
        gctx.lineWidth = 5;
        gctx.beginPath();
        gctx.arc(cx, cy, r, Math.PI * (redline ? 1.85 : 0.72), Math.PI * 2.28);
        gctx.stroke();
        for (let t = 0; t <= 8; t++) {
          const a = Math.PI * (0.72 + (t / 8) * 1.56);
          gctx.strokeStyle = redline && t >= 7 ? '#ef4444' : '#e2e8f0';
          gctx.lineWidth = 3;
          gctx.beginPath();
          gctx.moveTo(cx + Math.cos(a) * (r - 12), cy + Math.sin(a) * (r - 12));
          gctx.lineTo(cx + Math.cos(a) * (r - 3), cy + Math.sin(a) * (r - 3));
          gctx.stroke();
        }
        gctx.strokeStyle = '#f59e0b';
        gctx.lineWidth = 3;
        const needleA = Math.PI * (redline ? 1.15 : 0.85);
        gctx.beginPath();
        gctx.moveTo(cx, cy);
        gctx.lineTo(cx + Math.cos(needleA) * (r - 15), cy + Math.sin(needleA) * (r - 15));
        gctx.stroke();
        gctx.fillStyle = '#f8fafc';
        gctx.font = 'bold 18px sans-serif';
        gctx.textAlign = 'center';
        gctx.fillText(label, cx, cy + 36);
      };
      drawDial(105, 102, 62, 'RPM', true);
      drawDial(407, 102, 62, 'KM/H', false);
      gctx.fillStyle = '#e2e8f0';
      gctx.font = 'bold 28px monospace';
      gctx.textAlign = 'center';
      gctx.fillText('P · 0', 256, 98);
      gctx.fillStyle = accentColorHex;
      gctx.font = 'bold 15px sans-serif';
      gctx.fillText(arch.brand.toUpperCase(), 256, 128);
      const gTex = new THREE.CanvasTexture(gaugeCanvas);
      gTex.colorSpace = THREE.SRGBColorSpace;

      const badgeCanvas = document.createElement('canvas');
      badgeCanvas.width = 128;
      badgeCanvas.height = 128;
      const bctx = badgeCanvas.getContext('2d')!;
      bctx.fillStyle = '#0f172a';
      bctx.beginPath();
      bctx.arc(64, 64, 60, 0, Math.PI * 2);
      bctx.fill();
      bctx.strokeStyle = '#cbd5e1';
      bctx.lineWidth = 7;
      bctx.stroke();
      bctx.strokeStyle = accentColorHex;
      bctx.lineWidth = 4;
      bctx.beginPath();
      bctx.arc(64, 64, 46, 0, Math.PI * 2);
      bctx.stroke();
      bctx.fillStyle = '#f8fafc';
      bctx.font = 'bold 52px sans-serif';
      bctx.textAlign = 'center';
      bctx.textBaseline = 'middle';
      bctx.fillText(arch.brand.trim().slice(0, 1).toUpperCase(), 64, 67);
      const bTex = new THREE.CanvasTexture(badgeCanvas);
      bTex.colorSpace = THREE.SRGBColorSpace;

      const screenCanvas = document.createElement('canvas');
      screenCanvas.width = 256;
      screenCanvas.height = 160;
      const sctx = screenCanvas.getContext('2d')!;
      sctx.fillStyle = '#0c1320';
      sctx.fillRect(0, 0, 256, 160);
      sctx.strokeStyle = '#1e3a5f';
      sctx.lineWidth = 2;
      for (let x = 24; x < 256; x += 28) {
        sctx.beginPath();
        sctx.moveTo(x, 0);
        sctx.lineTo(x, 120);
        sctx.stroke();
      }
      sctx.strokeStyle = accentColorHex;
      sctx.lineWidth = 4;
      sctx.beginPath();
      sctx.moveTo(20, 100);
      sctx.quadraticCurveTo(95, 25, 165, 72);
      sctx.lineTo(230, 32);
      sctx.stroke();
      sctx.fillStyle = '#111a2b';
      sctx.fillRect(0, 122, 256, 38);
      sctx.fillStyle = '#e2e8f0';
      sctx.font = 'bold 16px sans-serif';
      sctx.textAlign = 'center';
      sctx.fillText(`${arch.brand} · ${arch.model}`, 128, 146);
      const sTex = new THREE.CanvasTexture(screenCanvas);
      sTex.colorSpace = THREE.SRGBColorSpace;

      cachedInterior = { gaugeTex: gTex, badgeTex: bTex, screenTex: sTex };
      this.interiorTexCache.set(arch.id, cachedInterior);
    }
    const { gaugeTex, badgeTex, screenTex } = cachedInterior;

    // Exterior lower side sills & rear quarter filler walls framing the hollowed cabin tub seamlessly
    const hlCabin = arch.length / 2;
    const rearArchFrontZ = -arch.wheelBase / 2 + (arch.wheelRadius + 0.08) + 0.06;
    const frontArchRearZ = arch.wheelBase / 2 - (arch.wheelRadius + 0.08) - 0.05;
    const cabRearZ = Math.max(arch.type === 'truck' ? -hlCabin * 0.16 : -hlCabin * 0.38, rearArchFrontZ);
    const cabFrontZ = Math.min(hlCabin * 0.22, frontArchRearZ);
    const cabSpan = Math.max(0.4, cabFrontZ - cabRearZ);
    const cabMidZ = (cabFrontZ + cabRearZ) * 0.5;
    const botYC = arch.type === 'truck' ? 0.22 : arch.type === 'suv' ? 0.18 : arch.type === 'hatchback' ? 0.15 : 0.14;
    const cabFloorWorldY = baseOffsetY + botYC + 0.11;
    const sillH = Math.max(0.14, beltY - 0.40 - (baseOffsetY + botYC));
    const doorRearEdgeZ = wsBotZ - 0.1 - 1.05;
    const qtrLen = doorRearEdgeZ - cabRearZ;

    // Dark carpeted cabin floor pan
    const carpetMat = new THREE.MeshStandardMaterial({ color: 0x11151c, roughness: 0.96, metalness: 0.02 });
    const cabinFloor = new THREE.Mesh(
      new THREE.BoxGeometry(cabinW * 0.98, 0.04, cabSpan + 0.25),
      carpetMat
    );
    cabinFloor.position.set(0, cabFloorWorldY, cabMidZ);
    cabinInterior.add(cabinFloor);

    // Side rocker sills + rear quarter wall behind doors so exterior stays 100% solid
    [-1, 1].forEach((side) => {
      const sillX = side * (arch.width / 2 - 0.055);
      const sill = new THREE.Mesh(new THREE.BoxGeometry(0.11, sillH, cabSpan + 0.1), bodyMeshMat);
      sill.position.set(sillX, baseOffsetY + botYC + sillH * 0.5, cabMidZ);
      cabinInterior.add(sill);
      if (qtrLen > 0.06) {
        const qtrH = Math.max(0.26, beltY - (baseOffsetY + botYC));
        const qtrWall = new THREE.Mesh(new THREE.BoxGeometry(0.085, qtrH, qtrLen + 0.08), bodyMeshMat);
        qtrWall.position.set(sillX, baseOffsetY + botYC + qtrH * 0.5, cabRearZ + qtrLen * 0.5);
        cabinInterior.add(qtrWall);
      }
      // Subtle rear quarter window glass connecting B-pillar to C-pillar
      if (arch.type !== 'truck' && bPillarZ - rgBotZ > 0.18) {
        const qWinTopFront = Math.min(bPillarZ - 0.03, wsTopZ);
        const qWinShape = new THREE.Shape();
        qWinShape.moveTo(rgBotZ + 0.04, beltY + 0.01);
        qWinShape.lineTo(bPillarZ - 0.03, beltY + 0.01);
        qWinShape.lineTo(qWinTopFront, roofY - 0.06);
        qWinShape.lineTo(rgTopZ + 0.03, roofY - 0.06);
        qWinShape.closePath();
        const qWinGeo = new THREE.ShapeGeometry(qWinShape);
        qWinGeo.rotateY(-Math.PI / 2);
        const qWinMesh = new THREE.Mesh(qWinGeo, glassMat);
        qWinMesh.position.x = side * (cabinW * 0.472);
        cabinInterior.add(qWinMesh);
      }
    });

    // Sculpted dashboard main beam + brushed metallic trim strip + upper cowl
    const dashZ = wsBotZ - 0.26;
    const dash = new THREE.Mesh(new THREE.BoxGeometry(cabinW * 0.92, 0.26, 0.44), interiorMat);
    dash.position.set(0, beltY - 0.08, dashZ);
    cabinInterior.add(dash);

    // Lower firewall panel behind dashboard/pedals so footwell never shows under the engine bay
    const firewall = new THREE.Mesh(new THREE.BoxGeometry(cabinW * 0.92, 0.42, 0.08), carpetMat);
    firewall.position.set(0, beltY - 0.36, dashZ + 0.20);
    cabinInterior.add(firewall);

    const dashUpper = new THREE.Mesh(new THREE.BoxGeometry(cabinW * 0.92, 0.06, 0.48), leatherDarkMat);
    dashUpper.position.set(0, beltY + 0.055, dashZ + 0.01);
    cabinInterior.add(dashUpper);

    const dashTrim = new THREE.Mesh(new THREE.BoxGeometry(cabinW * 0.88, 0.024, 0.03), trimMat);
    dashTrim.position.set(0, beltY - 0.06, dashZ - 0.225);
    cabinInterior.add(dashTrim);

    // Instrument cluster hood (binnacle) + glowing gauge screen facing driver (-Z)
    const driverX = -0.34;
    const binnacle = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 0.16), leatherDarkMat);
    binnacle.position.set(driverX, beltY + 0.055, dashZ - 0.14);
    cabinInterior.add(binnacle);

    const gauge = new THREE.Mesh(
      new THREE.PlaneGeometry(0.36, 0.135),
      new THREE.MeshStandardMaterial({
        map: gaugeTex,
        emissiveMap: gaugeTex,
        emissive: 0xffffff,
        emissiveIntensity: 0.88,
        roughness: 0.2,
      })
    );
    gauge.rotation.y = Math.PI;
    gauge.position.set(driverX, beltY + 0.035, dashZ - 0.228);
    cabinInterior.add(gauge);

    // Central infotainment touchscreen (offset cleanly away from the steering wheel) + AC vents
    const screenX = 0.08;
    const screenFrame = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.175, 0.03), leatherDarkMat);
    screenFrame.position.set(screenX, beltY + 0.055, dashZ - 0.22);
    cabinInterior.add(screenFrame);
    const infoScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(0.255, 0.15),
      new THREE.MeshStandardMaterial({
        map: screenTex,
        emissiveMap: screenTex,
        emissive: 0xffffff,
        emissiveIntensity: 0.72,
        roughness: 0.18,
      })
    );
    infoScreen.rotation.y = Math.PI;
    infoScreen.position.set(screenX, beltY + 0.055, dashZ - 0.237);
    cabinInterior.add(infoScreen);

    [-0.10, 0.26, 0.44].forEach((vx) => {
      const vent = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.042, 0.025), leatherDarkMat);
      vent.position.set(vx, beltY - 0.015, dashZ - 0.222);
      cabinInterior.add(vent);
    });

    // Steering Column & Rotating 3-Spoke Sport Steering Wheel with Brand Emblem
    const column = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.052, 0.28, 12), leatherDarkMat);
    column.rotation.x = Math.PI / 2 - 0.22;
    column.position.set(driverX, beltY - 0.02, dashZ - 0.26);
    cabinInterior.add(column);

    const steeringWheelPivot = new THREE.Group();
    steeringWheelPivot.position.set(driverX, beltY + 0.015, dashZ - 0.36);
    steeringWheelPivot.rotation.x = -0.28;

    // Thick leather rim
    const wheelRim = new THREE.Mesh(new THREE.TorusGeometry(0.165, 0.022, 12, 28), leatherDarkMat);
    steeringWheelPivot.add(wheelRim);

    // Top 12-o'clock centering marker stripe
    const topBand = new THREE.Mesh(
      new THREE.BoxGeometry(0.024, 0.048, 0.048),
      new THREE.MeshStandardMaterial({ color: accentColorHex, roughness: 0.45 })
    );
    topBand.position.set(0, 0.165, 0);
    steeringWheelPivot.add(topBand);

    // Three brushed aluminum spokes (left, right, bottom)
    const spokeL = new THREE.Mesh(new THREE.BoxGeometry(0.125, 0.032, 0.02), trimMat);
    spokeL.position.set(0.085, -0.01, -0.005);
    spokeL.rotation.z = -0.08;
    steeringWheelPivot.add(spokeL);
    const spokeR = new THREE.Mesh(new THREE.BoxGeometry(0.125, 0.032, 0.02), trimMat);
    spokeR.position.set(-0.085, -0.01, -0.005);
    spokeR.rotation.z = 0.08;
    steeringWheelPivot.add(spokeR);
    const spokeB = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.125, 0.022), trimMat);
    spokeB.position.set(0, -0.095, -0.005);
    steeringWheelPivot.add(spokeB);

    // Sculpted center airbag hub + crisp brand logo facing the driver (-Z)
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.062, 0.045, 20), leatherDarkMat);
    hub.rotation.x = Math.PI / 2;
    hub.position.set(0, 0, -0.01);
    steeringWheelPivot.add(hub);

    const badge = new THREE.Mesh(
      new THREE.CircleGeometry(0.046, 20),
      new THREE.MeshStandardMaterial({ map: badgeTex, metalness: 0.35, roughness: 0.25 })
    );
    badge.rotation.y = Math.PI;
    badge.position.set(0, 0, -0.034);
    steeringWheelPivot.add(badge);

    cabinInterior.add(steeringWheelPivot);

    // Driver footwell pedals (gas, brake, clutch)
    [-0.25, -0.36, -0.46].forEach((px, pi) => {
      const pedal = new THREE.Mesh(
        new THREE.BoxGeometry(pi === 0 ? 0.038 : 0.052, 0.09, 0.018),
        trimMat
      );
      pedal.position.set(px, beltY - 0.31, dashZ - 0.08);
      pedal.rotation.x = 0.45;
      cabinInterior.add(pedal);
    });

    // Interior rearview mirror suspended from upper windshield header
    const mirrorStem = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.08, 6), leatherDarkMat);
    mirrorStem.position.set(0, roofY - 0.08, wsTopZ - 0.04);
    cabinInterior.add(mirrorStem);
    const rvMirror = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.055, 0.022), leatherDarkMat);
    rvMirror.position.set(0, roofY - 0.125, wsTopZ - 0.045);
    cabinInterior.add(rvMirror);

    // Center Console, Gear Shifter, Cupholders & Armrest
    const consoleMesh = new THREE.Mesh(new THREE.BoxGeometry(0.27, 0.24, 1.05), interiorMat);
    consoleMesh.position.set(0, beltY - 0.23, roofZ + 0.16);
    cabinInterior.add(consoleMesh);

    const shiftBoot = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.058, 0.09, 10), leatherDarkMat);
    shiftBoot.position.set(0, beltY - 0.085, dashZ - 0.42);
    cabinInterior.add(shiftBoot);
    const shiftKnob = new THREE.Mesh(new THREE.SphereGeometry(0.032, 12, 10), trimMat);
    shiftKnob.position.set(0, beltY - 0.025, dashZ - 0.42);
    cabinInterior.add(shiftKnob);

    const armrest = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.075, 0.34), leatherDarkMat);
    armrest.position.set(0, beltY - 0.09, roofZ - 0.12);
    cabinInterior.add(armrest);

    [-0.06, 0.06].forEach((cx) => {
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.036, 0.02, 12), leatherDarkMat);
      cup.position.set(cx, beltY - 0.105, roofZ + 0.14);
      cabinInterior.add(cup);
    });

    // Sculpted Front Sport Bucket Seats (cushion + bolsters + backrest + winged shoulders + posts + headrest)
    const seatBaseZ = roofZ + 0.05;
    [-0.38, 0.38].forEach((sx) => {
      const cushion = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.12, 0.46), seatMat);
      cushion.position.set(sx, beltY - 0.24, seatBaseZ);
      cabinInterior.add(cushion);
      [-0.21, 0.21].forEach((bx) => {
        const bolster = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.16, 0.44), leatherDarkMat);
        bolster.position.set(sx + bx, beltY - 0.2, seatBaseZ);
        cabinInterior.add(bolster);
      });
      const backrest = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.5, 0.11), seatMat);
      backrest.position.set(sx, beltY + 0.02, seatBaseZ - 0.2);
      backrest.rotation.x = -0.18;
      cabinInterior.add(backrest);
      [-0.2, 0.2].forEach((bx) => {
        const wing = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.44, 0.14), leatherDarkMat);
        wing.position.set(sx + bx, beltY + 0.03, seatBaseZ - 0.16);
        wing.rotation.x = -0.18;
        cabinInterior.add(wing);
      });
      [-0.08, 0.08].forEach((px) => {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.1, 8), trimMat);
        post.position.set(sx + px, beltY + 0.29, seatBaseZ - 0.25);
        cabinInterior.add(post);
      });
      const headrest = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.14, 0.095), leatherDarkMat);
      headrest.position.set(sx, beltY + 0.36, seatBaseZ - 0.255);
      headrest.rotation.x = -0.08;
      cabinInterior.add(headrest);
    });

    // Rear bench seat (except compact 2-seat truck cab)
    if (arch.type !== 'truck') {
      const rearCushion = new THREE.Mesh(new THREE.BoxGeometry(cabinW * 0.82, 0.12, 0.42), seatMat);
      rearCushion.position.set(0, beltY - 0.22, rgBotZ + 0.32);
      cabinInterior.add(rearCushion);
      const rearBack = new THREE.Mesh(new THREE.BoxGeometry(cabinW * 0.82, 0.42, 0.12), seatMat);
      rearBack.position.set(0, beltY + 0.02, rgBotZ + 0.12);
      rearBack.rotation.x = -0.16;
      cabinInterior.add(rearBack);
    }

    // Exact driver's eye position inside cockpit (squarely behind the steering wheel & gauges with full road sightline)
    const cockpitEyeLocal = new THREE.Vector3(
      driverX,
      Math.min(roofY - 0.14, beltY + 0.255),
      steeringWheelPivot.position.z - 0.46
    );
    group.add(cabinInterior);

    // 4. Interactive Pivoting Left & Right Doors (flush sill-to-beltline panel + sloped full-height window glass & mirrors!)
    const leftDoorMat = bodyPaintMat.clone();
    const makeDoor = (side: -1 | 1) => {
      const pivot = new THREE.Group();
      const hingeX = side * (arch.width / 2 - 0.025);
      const hingeZ = wsBotZ - 0.1;
      const doorLen = 1.05;
      const doorBottomY = baseOffsetY + botYC + 0.02;
      const doorPanelH = Math.max(0.42, beltY + 0.01 - doorBottomY);
      const doorCenterY = doorBottomY + doorPanelH * 0.5;
      const winH = Math.max(0.26, roofY - beltY - 0.05);
      const aSlantBack = Math.min(doorLen * 0.52, Math.max(0.12, wsBotZ - wsTopZ - 0.06));
      pivot.position.set(hingeX, doorCenterY, hingeZ);

      const dMat = side === -1 ? leftDoorMat : bodyPaintMat;
      const panel = new THREE.Mesh(new THREE.BoxGeometry(0.065, doorPanelH, doorLen), dMat);
      panel.position.set(0, 0, -doorLen / 2);
      panel.castShadow = true;
      panel.receiveShadow = true;
      pivot.add(panel);

      // Subtle painted upper beltline trim molding
      const beltTrim = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.028, doorLen + 0.01), darkTrimMat);
      beltTrim.position.set(side * 0.002, doorPanelH * 0.5 - 0.01, -doorLen / 2);
      pivot.add(beltTrim);

      // Trapezoidal door window glass reaching cleanly from beltline up to the roof & matching A-pillar slope
      const winShape = new THREE.Shape();
      winShape.moveTo(-doorLen + 0.04, 0);
      winShape.lineTo(-0.04, 0);
      winShape.lineTo(-aSlantBack, winH);
      winShape.lineTo(-doorLen + 0.04, winH);
      winShape.closePath();
      const winGeo = new THREE.ShapeGeometry(winShape);
      winGeo.rotateY(-Math.PI / 2);
      const win = new THREE.Mesh(winGeo, glassMat);
      win.position.set(-side * 0.032, doorPanelH * 0.5, 0);
      pivot.add(win);

      // Thin upper window frame bar connecting top of window to B-pillar
      const topFrameLen = Math.max(0.24, doorLen - aSlantBack - 0.02);
      const topFrame = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.032, topFrameLen), darkTrimMat);
      topFrame.position.set(-side * 0.028, doorPanelH * 0.5 + winH - 0.01, -aSlantBack - topFrameLen * 0.5);
      pivot.add(topFrame);

      const handle = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.035, 0.14), chromeMat);
      handle.position.set(side * 0.038, doorPanelH * 0.5 - 0.11, -doorLen * 0.82);
      pivot.add(handle);

      const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.09, 0.12), dMat);
      mirror.position.set(side * 0.1, doorPanelH * 0.5 + 0.04, -0.18);
      pivot.add(mirror);

      if (side === -1) {
        registerInteractive(panel, 'door_left', 'Водительская дверь');
        createSlotIndicator(
          group,
          'door_left',
          'Проём водительской двери',
          undefined,
          0.14,
          doorPanelH + 0.04,
          doorLen,
          hingeX,
          doorCenterY,
          hingeZ - doorLen / 2
        );
      } else {
        registerInteractive(panel, 'doors', 'Двери салона');
      }
      group.add(pivot);
      return pivot;
    };
    const leftDoorPivot = makeDoor(-1);
    const rightDoorPivot = makeDoor(1);

    // 5. Bumpers, Grille, Chrome Headlights & Taillights
    const frontBumper = new THREE.Mesh(
      new THREE.BoxGeometry(arch.width * 0.98, 0.2, 0.2),
      arch.type === 'old_sedan' ? chromeMat : darkTrimMat
    );
    frontBumper.position.set(0, arch.rideHeight + 0.14, arch.length / 2 - 0.01);
    frontBumper.castShadow = true;
    group.add(frontBumper);

    const rearBumper = new THREE.Mesh(
      new THREE.BoxGeometry(arch.width * 0.98, 0.2, 0.2),
      arch.type === 'old_sedan' ? chromeMat : darkTrimMat
    );
    rearBumper.position.set(0, arch.rideHeight + 0.16, -arch.length / 2 + 0.01);
    rearBumper.castShadow = true;
    group.add(rearBumper);

    const grille = new THREE.Mesh(
      new THREE.BoxGeometry(arch.width * 0.56, 0.18, 0.08),
      new THREE.MeshStandardMaterial({ color: 0x0b0e13, metalness: 0.72, roughness: 0.42 })
    );
    grille.position.set(0, arch.rideHeight + 0.34, arch.length / 2 + 0.02);
    group.add(grille);

    const headlights: THREE.Mesh[] = [];
    const hlMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xfff5d6,
      emissiveIntensity: 0.52,
      roughness: 0.08,
      metalness: 0.18,
    });
    const amberMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xd97706,
      emissiveIntensity: 0.35,
      roughness: 0.2,
    });
    [-1, 1].forEach((side) => {
      if (arch.type === 'old_sedan' || arch.type === 'truck') {
        const bezel = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.024, 10, 18), chromeMat);
        bezel.position.set(side * (arch.width * 0.34), arch.rideHeight + 0.38, arch.length / 2 + 0.045);
        group.add(bezel);
      }
      const hl = new THREE.Mesh(
        arch.type === 'old_sedan' || arch.type === 'truck'
          ? new THREE.CylinderGeometry(0.102, 0.102, 0.08, 18)
          : new THREE.BoxGeometry(0.32, 0.12, 0.07),
        hlMat
      );
      if (arch.type === 'old_sedan' || arch.type === 'truck') hl.rotation.x = Math.PI / 2;
      hl.position.set(side * (arch.width * 0.34), arch.rideHeight + 0.38, arch.length / 2 + 0.03);
      group.add(hl);
      headlights.push(hl);

      // Realistic additive headlight flare sprite
      const hlGlare = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: this.headlightGlareTex,
          blending: THREE.AdditiveBlending,
          transparent: true,
          opacity: 0.58,
          depthWrite: false,
        })
      );
      hlGlare.position.set(side * (arch.width * 0.34), arch.rideHeight + 0.38, arch.length / 2 + 0.14);
      hlGlare.scale.set(0.75, 0.42, 1);
      group.add(hlGlare);

      const signal = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.06, 0.05), amberMat);
      signal.position.set(side * (arch.width * 0.34), arch.rideHeight + 0.25, arch.length / 2 + 0.05);
      group.add(signal);
    });

    const taillights: THREE.Mesh[] = [];
    const tlMat = new THREE.MeshStandardMaterial({
      color: 0x991b1b,
      emissive: 0xef4444,
      emissiveIntensity: 0.55,
      roughness: 0.20,
    });
    [-1, 1].forEach((side) => {
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.12, 0.07), tlMat);
      tl.position.set(side * (arch.width * 0.34), arch.rideHeight + 0.42, -arch.length / 2 - 0.02);
      group.add(tl);
      taillights.push(tl);

      const tlGlare = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: this.taillightGlareTex,
          blending: THREE.AdditiveBlending,
          transparent: true,
          opacity: 0.42,
          depthWrite: false,
        })
      );
      tlGlare.position.set(side * (arch.width * 0.34), arch.rideHeight + 0.42, -arch.length / 2 - 0.12);
      tlGlare.scale.set(0.65, 0.34, 1);
      group.add(tlGlare);
    });

    // Flared wheel arches on truck/old_sedan/suv
    if (arch.type === 'truck' || arch.type === 'old_sedan' || arch.type === 'suv') {
      const archGeo = new THREE.TorusGeometry(arch.wheelRadius + 0.075, 0.058, 8, 16, Math.PI);
      const flareMat = new THREE.MeshPhysicalMaterial({
        color: isCustomFlameTruck ? 0xb91c1c : new THREE.Color(vehicle.color),
        metalness: 0.62,
        roughness: 0.2,
        clearcoat: 1.0,
      });
      [
        [-arch.trackWidth / 2, arch.wheelBase / 2],
        [arch.trackWidth / 2, arch.wheelBase / 2],
        [-arch.trackWidth / 2, -arch.wheelBase / 2],
        [arch.trackWidth / 2, -arch.wheelBase / 2],
      ].forEach(([fx, fz]) => {
        const archMesh = new THREE.Mesh(archGeo, flareMat);
        archMesh.rotation.y = Math.PI / 2;
        archMesh.position.set(fx, arch.wheelRadius, fz);
        archMesh.castShadow = true;
        group.add(archMesh);
      });
    }

    // Sports / Racing / Rally Spoilers & Aero Kits
    const isRaceKit = ['corsa_gt3', 'phantom_v12', 'sprint_rally'].includes(arch.id);
    const isMuscleKit = arch.id === 'mustanger_v8';
    const isOffroadKit = ['bars_dakar', 'kedr_expedition', 'viking_offroad'].includes(arch.id);
    const hasStripes = ['corsa_gt3', 'phantom_v12', 'sprint_rally', 'mustanger_v8'].includes(arch.id);

    if (arch.type === 'sports' || isRaceKit) {
      const wingW = isRaceKit ? arch.width * 1.0 : arch.width * 0.9;
      const wingH = isRaceKit ? 0.32 : 0.22;
      const wing = new THREE.Mesh(new THREE.BoxGeometry(wingW, 0.048, 0.26), darkTrimMat);
      wing.position.set(0, beltY + wingH, -arch.length / 2 + 0.22);
      wing.castShadow = true;
      group.add(wing);
      // Sculpted GT endplates
      [-wingW / 2, wingW / 2].forEach((ex) => {
        const plate = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.22, 0.34), bodyPaintMat);
        plate.position.set(ex, beltY + wingH, -arch.length / 2 + 0.22);
        group.add(plate);
      });
      [-0.58, 0.58].forEach((px) => {
        const strut = new THREE.Mesh(new THREE.BoxGeometry(0.05, wingH, 0.14), darkTrimMat);
        strut.position.set(px, beltY + wingH / 2, -arch.length / 2 + 0.22);
        group.add(strut);
      });

      // Aggressive front splitter & aero side skirts
      const splitter = new THREE.Mesh(new THREE.BoxGeometry(arch.width * 1.02, 0.045, 0.28), darkTrimMat);
      splitter.position.set(0, arch.rideHeight - 0.01, arch.length / 2 + 0.06);
      group.add(splitter);
      [-1, 1].forEach((side) => {
        const skirt = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.06, arch.wheelBase * 0.72), darkTrimMat);
        skirt.position.set(side * (arch.width / 2 - 0.02), arch.rideHeight + 0.04, 0);
        group.add(skirt);
      });
    }

    // Luxury coupe subtle chrome lip spoiler
    if (arch.id === 'imperial_gt') {
      const lip = new THREE.Mesh(new THREE.BoxGeometry(arch.width * 0.78, 0.04, 0.11), chromeMat);
      lip.position.set(0, beltY + 0.06, -arch.length / 2 + 0.16);
      group.add(lip);
    }

    // Quad Rally Fog Lights on WRC Rally hatchback
    if (arch.id === 'sprint_rally') {
      const fogBar = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.06, 0.08), darkTrimMat);
      fogBar.position.set(0, arch.rideHeight + 0.34, arch.length / 2 + 0.09);
      group.add(fogBar);
      [-0.3, -0.1, 0.1, 0.3].forEach((fx) => {
        const fog = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.06, 14), hlMat);
        fog.rotation.x = Math.PI / 2;
        fog.position.set(fx, arch.rideHeight + 0.34, arch.length / 2 + 0.12);
        group.add(fog);
        const fg = new THREE.Sprite(
          new THREE.SpriteMaterial({
            map: this.headlightGlareTex,
            blending: THREE.AdditiveBlending,
            transparent: true,
            opacity: 0.45,
            depthWrite: false,
          })
        );
        fg.position.set(fx, arch.rideHeight + 0.34, arch.length / 2 + 0.19);
        fg.scale.set(0.45, 0.45, 1);
        group.add(fg);
      });
    }

    // Twin racing stripes along roof for GT3, Hyper, Rally, and Muscle cars
    if (hasStripes) {
      const stripeColor = vehicle.color.toLowerCase() === '#f8fafc' || vehicle.color.toLowerCase() === '#e2e8f0' ? 0xdc2626 : 0xf8fafc;
      const stripeMat = new THREE.MeshStandardMaterial({ color: stripeColor, roughness: 0.25, metalness: 0.15 });
      [-0.14, 0.14].forEach((sx) => {
        const rs = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.012, roofLen * 0.96), stripeMat);
        rs.position.set(sx, roofY + 0.045, roofZ);
        group.add(rs);
      });
    }

    // Off-Road Expedition / Dakar / Desert 4x4 Kits (bullbar, roof rack + LED light bar, spare wheel)
    if (isOffroadKit) {
      const barMat = new THREE.MeshStandardMaterial({ color: 0x1e222a, metalness: 0.72, roughness: 0.36 });
      // Heavy steel front bullbar
      const bullL = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.54, 10), barMat);
      bullL.position.set(-0.42, arch.rideHeight + 0.30, arch.length / 2 + 0.14);
      const bullR = bullL.clone();
      bullR.position.x = 0.42;
      const bullTop = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.0, 10), barMat);
      bullTop.rotation.z = Math.PI / 2;
      bullTop.position.set(0, arch.rideHeight + 0.54, arch.length / 2 + 0.14);
      const bullMid = bullTop.clone();
      bullMid.position.y = arch.rideHeight + 0.32;
      group.add(bullL, bullR, bullTop, bullMid);

      // Roof cargo rack + LED light bar
      const rack = new THREE.Mesh(new THREE.BoxGeometry(cabinW * 0.86, 0.06, roofLen * 0.82), barMat);
      rack.position.set(0, roofY + 0.09, roofZ);
      group.add(rack);
      const ledBar = new THREE.Mesh(
        new THREE.BoxGeometry(cabinW * 0.74, 0.06, 0.08),
        new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfef9c3, emissiveIntensity: 1.8 })
      );
      ledBar.position.set(0, roofY + 0.11, roofZ + roofLen * 0.44);
      group.add(ledBar);
      [-0.36, 0, 0.36].forEach((lx) => {
        const lg = new THREE.Sprite(
          new THREE.SpriteMaterial({
            map: this.headlightGlareTex,
            blending: THREE.AdditiveBlending,
            transparent: true,
            opacity: 0.48,
            depthWrite: false,
          })
        );
        lg.position.set(lx, roofY + 0.11, roofZ + roofLen * 0.54);
        lg.scale.set(0.55, 0.32, 1);
        group.add(lg);
      });

      // Rear-mounted full-size spare tire on off-road SUVs
      if (arch.type === 'suv') {
        const spare = new THREE.Mesh(
          new THREE.CylinderGeometry(arch.wheelRadius * 0.82, arch.wheelRadius * 0.82, arch.wheelWidth * 0.9, 20),
          new THREE.MeshStandardMaterial({ color: 0x16181d, roughness: 0.88 })
        );
        spare.rotation.x = Math.PI / 2;
        spare.position.set(0, arch.rideHeight + 0.58, -arch.length / 2 - 0.16);
        spare.castShadow = true;
        group.add(spare);
        const spareRim = new THREE.Mesh(
          new THREE.CylinderGeometry(arch.wheelRadius * 0.46, arch.wheelRadius * 0.46, arch.wheelWidth * 0.92, 16),
          chromeMat
        );
        spareRim.rotation.x = Math.PI / 2;
        spareRim.position.copy(spare.position);
        group.add(spareRim);
      }
    }

    // Classic Muscle hood scoop placeholder (attached to hoodPanel below via flag)
    void isMuscleKit;

    // License plates
    const plateTex = createLicensePlateTexture(vehicle.plate);
    ownedTextures.push(plateTex);
    const plateMat = new THREE.MeshStandardMaterial({ map: plateTex, roughness: 0.42 });
    const fPlate = new THREE.Mesh(new THREE.PlaneGeometry(0.50, 0.12), plateMat);
    fPlate.position.set(0, arch.rideHeight + 0.15, arch.length / 2 + 0.105);
    group.add(fPlate);
    const rPlate = new THREE.Mesh(new THREE.PlaneGeometry(0.50, 0.12), plateMat);
    rPlate.rotation.y = Math.PI;
    rPlate.position.set(0, arch.rideHeight + 0.20, -arch.length / 2 - 0.105);
    group.add(rPlate);

    // 6. Interactive Hinged Hood Panel (Flush over engine bay — ZERO clipping!)
    const hoodLen = Math.max(0.95, arch.length / 2 - wsBotZ - 0.04);
    const hoodW = arch.width * 0.84;
    const hoodHingeY = beltY + 0.03;
    const hoodPivot = new THREE.Group();
    hoodPivot.position.set(0, hoodHingeY, wsBotZ + 0.02);

    const hoodMat = bodyPaintMat.clone();
    bodyPaintMats.push(hoodMat);
    const hoodPanel = new THREE.Mesh(
      new THREE.BoxGeometry(hoodW, 0.055, hoodLen),
      hoodMat
    );
    hoodPanel.position.set(0, 0.015, hoodLen / 2);
    hoodPanel.castShadow = true;
    hoodPanel.receiveShadow = true;
    registerInteractive(hoodPanel, 'hood', 'Капот');
    hoodPivot.add(hoodPanel);
    // Add matching stripes or muscle shaker scoop directly onto the hinged hood!
    if (hasStripes) {
      const stripeColor = vehicle.color.toLowerCase() === '#f8fafc' || vehicle.color.toLowerCase() === '#e2e8f0' ? 0xdc2626 : 0xf8fafc;
      const stripeMat = new THREE.MeshStandardMaterial({ color: stripeColor, roughness: 0.25, metalness: 0.15 });
      [-0.14, 0.14].forEach((sx) => {
        const hs = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.014, hoodLen * 0.96), stripeMat);
        hs.position.set(sx, 0.046, hoodLen / 2);
        hoodPivot.add(hs);
      });
    }
    if (isMuscleKit) {
      const scoop = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.11, hoodLen * 0.42), darkTrimMat);
      scoop.position.set(0, 0.085, hoodLen * 0.42);
      hoodPivot.add(scoop);
      const intake = new THREE.Mesh(
        new THREE.BoxGeometry(0.34, 0.06, 0.04),
        new THREE.MeshStandardMaterial({ color: 0x090d16, metalness: 0.6, roughness: 0.4 })
      );
      intake.position.set(0, 0.09, hoodLen * 0.63);
      hoodPivot.add(intake);
    }
    group.add(hoodPivot);

    // Interactive Hinged Trunk Lid
    const trunkLen = Math.max(0.52, arch.length / 2 + rgBotZ - 0.08);
    const trunkPivot = new THREE.Group();
    trunkPivot.position.set(0, beltY + 0.03, rgBotZ);
    const trunkMat = bodyPaintMat.clone();
    bodyPaintMats.push(trunkMat);
    const trunkPanel = new THREE.Mesh(
      new THREE.BoxGeometry(arch.width * 0.82, 0.05, trunkLen),
      trunkMat
    );
    trunkPanel.position.set(0, 0.01, -trunkLen / 2);
    trunkPanel.castShadow = true;
    registerInteractive(trunkPanel, 'trunk', 'Багажник');
    trunkPivot.add(trunkPanel);
    group.add(trunkPivot);

    // 7. Recessed ULTRA-DETAILED Engine Bay (HIDDEN when hood is closed so zero clipping ever!)
    const engineGroup = new THREE.Group();
    engineGroup.position.set(0, hoodHingeY - 0.24, wsBotZ + hoodLen * 0.50);
    engineGroup.visible = vehicle.hoodOpen;

    const bayFloor = new THREE.Mesh(
      new THREE.BoxGeometry(hoodW * 0.94, 0.14, hoodLen * 0.92),
      new THREE.MeshStandardMaterial({ color: 0x0f1318, roughness: 0.9 })
    );
    bayFloor.position.set(0, -0.05, 0);
    engineGroup.add(bayFloor);

    // Outer Painted Side Fenders carved cleanly around the front wheel arch so brakes & suspension are 100% visible!
    const fenderBottomY = arch.wheelRadius + 0.12;
    const fenderArchTopY = Math.min(hoodHingeY - 0.09, arch.wheelRadius + 0.36);
    const fenderH = Math.max(0.16, hoodHingeY - fenderBottomY);
    const fenderW = Math.max(0.14, (arch.width - hoodW) / 2);
    const fZStart = wsBotZ - 0.07;
    const fZEnd = wsBotZ + hoodLen + 0.07;
    const fArchHalf = arch.wheelRadius + 0.06;
    const fRearEdge = Math.max(fZStart + 0.04, arch.wheelBase / 2 - fArchHalf);
    const fFrontEdge = Math.min(fZEnd - 0.04, arch.wheelBase / 2 + fArchHalf);
    [-1, 1].forEach((side) => {
      const fx = side * (hoodW / 2 + fenderW / 2);
      // Sleek upper fender eyebrow above wheel arch
      const lipH = Math.max(0.08, hoodHingeY - fenderArchTopY);
      const lip = new THREE.Mesh(
        new THREE.BoxGeometry(fenderW, lipH, fZEnd - fZStart),
        bodyMeshMat
      );
      lip.position.set(fx, fenderArchTopY + lipH / 2, (fZStart + fZEnd) / 2);
      lip.castShadow = true;
      lip.receiveShadow = true;
      group.add(lip);

      // Rear fender section behind front wheel arch
      const rearLen = fRearEdge - fZStart;
      if (rearLen > 0.04) {
        const rearPiece = new THREE.Mesh(
          new THREE.BoxGeometry(fenderW, fenderH, rearLen),
          bodyMeshMat
        );
        rearPiece.position.set(fx, fenderBottomY + fenderH / 2, fZStart + rearLen / 2);
        rearPiece.castShadow = true;
        rearPiece.receiveShadow = true;
        group.add(rearPiece);
      }

      // Front fender section ahead of front wheel arch
      const frontLen = fZEnd - fFrontEdge;
      if (frontLen > 0.04) {
        const frontPiece = new THREE.Mesh(
          new THREE.BoxGeometry(fenderW, fenderH, frontLen),
          bodyMeshMat
        );
        frontPiece.position.set(fx, fenderBottomY + fenderH / 2, fFrontEdge + frontLen / 2);
        frontPiece.castShadow = true;
        frontPiece.receiveShadow = true;
        group.add(frontPiece);
      }
    });
    // Sleek dark front radiator core support bar
    const coreSupport = new THREE.Mesh(
      new THREE.BoxGeometry(hoodW + 0.04, fenderH * 0.65, 0.08),
      darkTrimMat
    );
    coreSupport.position.set(0, baseOffsetY + 0.30 + fenderH * 0.32, arch.length / 2 - 0.06);
    group.add(coreSupport);

    // Inner fender walls & firewall trim
    [-hoodW * 0.44, hoodW * 0.44].forEach((fx) => {
      const apron = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.22, hoodLen * 0.88), darkTrimMat);
      apron.position.set(fx, 0.05, 0);
      engineGroup.add(apron);
    });

    // Engine Block + Ribbed Textured Valve Cover + Ignition Coils + Alternator + Intake Runners
    const engineSubGroup = new THREE.Group();
    engineSubGroup.position.set(0, 0.02, -0.02);
    const engineBlockMat = new THREE.MeshStandardMaterial({ color: 0x8d96a3, metalness: 0.86, roughness: 0.28 });
    const block = new THREE.Mesh(new THREE.BoxGeometry(0.50, 0.22, 0.56), engineBlockMat);
    engineSubGroup.add(block);

    const valveCoverMat = new THREE.MeshStandardMaterial({
      color: arch.type === 'sports' ? 0xdc2626 : 0x64748b,
      map: this.valveCoverTex,
      metalness: 0.72,
      roughness: 0.28,
    });
    const valveCoverMesh = new THREE.Mesh(new THREE.BoxGeometry(0.40, 0.085, 0.48), valveCoverMat);
    valveCoverMesh.position.set(0, 0.14, 0);
    engineSubGroup.add(valveCoverMesh);

    // 4 Ignition Coil Packs atop valve cover
    const coilMat = new THREE.MeshStandardMaterial({ color: 0x181c22, roughness: 0.55 });
    for (let c = 0; c < 4; c++) {
      const coil = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.04, 10), coilMat);
      coil.position.set(0.04, 0.195, -0.15 + c * 0.10);
      engineSubGroup.add(coil);
    }

    // 4 Chrome Intake Runners & Fuel Rail
    for (let r = 0; r < 4; r++) {
      const runner = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.24, 10), chromeMat);
      runner.rotation.z = Math.PI / 2;
      runner.position.set(-0.22, 0.10, -0.15 + r * 0.10);
      engineSubGroup.add(runner);
    }
    const fuelRail = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.44, 10), chromeMat);
    fuelRail.rotation.x = Math.PI / 2;
    fuelRail.position.set(-0.18, 0.135, 0);
    engineSubGroup.add(fuelRail);

    // Front Serpentine Pulleys & Belt
    const pulleyMat = new THREE.MeshStandardMaterial({ color: 0x1f242c, metalness: 0.8, roughness: 0.3 });
    [
      [0, 0.02, 0.30, 0.068],
      [0.14, 0.08, 0.30, 0.048],
      [-0.12, 0.07, 0.30, 0.044],
    ].forEach(([px, py, pz, pr]) => {
      const pulley = new THREE.Mesh(new THREE.CylinderGeometry(pr, pr, 0.032, 16), pulleyMat);
      pulley.rotation.x = Math.PI / 2;
      pulley.position.set(px, py, pz);
      engineSubGroup.add(pulley);
    });

    const oilCap = new THREE.Mesh(
      new THREE.CylinderGeometry(0.048, 0.048, 0.038, 12),
      new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.32 })
    );
    oilCap.position.set(-0.1, 0.195, 0.14);
    registerInteractive(oilCap, 'oil_cap', 'Заливная горловина масла');
    engineSubGroup.add(oilCap);

    registerInteractive(engineSubGroup, 'engine', 'Двигатель', 'engine');
    engineGroup.add(engineSubGroup);

    // Air Filter Intake Box & Tube (right front side)
    const airBox = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.16, 0.24), darkTrimMat);
    airBox.position.set(-0.46, 0.06, 0.22);
    engineGroup.add(airBox);
    const intakeTube = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.28, 10), darkTrimMat);
    intakeTube.rotation.z = Math.PI / 2;
    intakeTube.rotation.y = 0.28;
    intakeTube.position.set(-0.31, 0.11, 0.16);
    engineGroup.add(intakeTube);

    // Translucent Coolant Expansion Tank & Brake Fluid Reservoir
    const coolantTank = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.12, 0.14),
      new THREE.MeshStandardMaterial({ color: 0xfde047, transparent: true, opacity: 0.72, roughness: 0.25 })
    );
    coolantTank.position.set(0.46, 0.07, -0.18);
    engineGroup.add(coolantTank);
    const brakeRes = new THREE.Mesh(
      new THREE.CylinderGeometry(0.055, 0.055, 0.10, 12),
      new THREE.MeshStandardMaterial({ color: 0xfef3c7, transparent: true, opacity: 0.78, roughness: 0.2 })
    );
    brakeRes.position.set(-0.28, 0.10, -0.28);
    engineGroup.add(brakeRes);

    // Curved Upper Coolant Hose from Engine to Radiator
    const hoseMat = new THREE.MeshStandardMaterial({ color: 0x16191d, roughness: 0.75 });
    const hose = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.34, 8), hoseMat);
    hose.rotation.x = Math.PI / 2;
    hose.rotation.z = -0.22;
    hose.position.set(0.18, 0.11, hoodLen * 0.20);
    engineGroup.add(hose);

    // Battery with Terminals, Braided Cables & Live Charge LED Indicator
    const batteryGroup = new THREE.Group();
    batteryGroup.position.set(0.49, 0.08, 0.12);
    const batteryCaseMat = new THREE.MeshStandardMaterial({ color: 0x1b222c, roughness: 0.45, metalness: 0.15 });
    const batCase = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.18, 0.20), batteryCaseMat);
    batteryGroup.add(batCase);
    const posTerm = new THREE.Mesh(
      new THREE.CylinderGeometry(0.022, 0.022, 0.04, 10),
      new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.35 })
    );
    posTerm.position.set(0.06, 0.105, 0.04);
    batteryGroup.add(posTerm);
    const negTerm = new THREE.Mesh(
      new THREE.CylinderGeometry(0.022, 0.022, 0.04, 10),
      new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.35 })
    );
    negTerm.position.set(-0.06, 0.105, 0.04);
    batteryGroup.add(negTerm);
    const batteryLedMat = new THREE.MeshStandardMaterial({
      color: 0x10b981,
      emissive: 0x10b981,
      emissiveIntensity: 1.5,
      roughness: 0.2,
    });
    const batLed = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.016, 10), batteryLedMat);
    batLed.position.set(0, 0.095, -0.04);
    batteryGroup.add(batLed);
    registerInteractive(batteryGroup, 'battery', 'Аккумулятор 12V', 'battery');
    engineGroup.add(batteryGroup);

    // Battery braided red power cable routing to engine bay
    const posCable = new THREE.Mesh(
      new THREE.CylinderGeometry(0.012, 0.012, 0.32, 6),
      new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.65 })
    );
    posCable.rotation.z = Math.PI / 2;
    posCable.position.set(0.32, 0.12, 0.14);
    engineGroup.add(posCable);

    // Textured Aluminum Cooling Radiator + Spinning Fan Shroud
    const coolingMat = new THREE.MeshStandardMaterial({
      color: 0xb8c0cc,
      map: this.radiatorTex,
      metalness: 0.88,
      roughness: 0.28,
    });
    const coolingMesh = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.22, 0.07), coolingMat);
    coolingMesh.position.set(0, 0.05, hoodLen * 0.36);
    registerInteractive(coolingMesh, 'cooling', 'Радиатор охлаждения', 'cooling');
    engineGroup.add(coolingMesh);

    const coolingFan = new THREE.Group();
    coolingFan.position.set(0, 0.05, hoodLen * 0.31);
    const fanHub = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.025, 10), darkTrimMat);
    fanHub.rotation.x = Math.PI / 2;
    coolingFan.add(fanHub);
    for (let b = 0; b < 6; b++) {
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.16, 0.01), darkTrimMat);
      blade.rotation.z = (b / 6) * Math.PI * 2;
      coolingFan.add(blade);
    }
    engineGroup.add(coolingFan);

    // ECU Electronics Box with Heatsink Fins, Harness & Status LED
    const electronicsMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.55, roughness: 0.38 });
    const electronicsMesh = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.14, 0.22), electronicsMat);
    electronicsMesh.position.set(-0.49, 0.08, -0.05);
    const electronicsLedMat = new THREE.MeshStandardMaterial({
      color: 0x10b981,
      emissive: 0x10b981,
      emissiveIntensity: 1.6,
      roughness: 0.2,
    });
    const ecuLed = new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 10), electronicsLedMat);
    ecuLed.position.set(0.05, 0.075, 0.05);
    electronicsMesh.add(ecuLed);
    for (let f = -2; f <= 2; f++) {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.018, 0.014), chromeMat);
      fin.position.set(0, 0.078, f * 0.032 - 0.01);
      electronicsMesh.add(fin);
    }
    registerInteractive(electronicsMesh, 'electronics', 'Блок ЭБУ / Электроника', 'electronics');
    engineGroup.add(electronicsMesh);

    // Strut tower bar
    const strutBar = new THREE.Mesh(
      new THREE.BoxGeometry(hoodW * 0.86, 0.028, 0.045),
      new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.72, roughness: 0.25 })
    );
    strutBar.position.set(0, 0.19, -0.20);
    engineGroup.add(strutBar);

    // Empty-slot clickable mounting sockets under the hood (visible only when part is removed!)
    createSlotIndicator(engineGroup, 'engine', 'Двигатель', 'engine', 0.56, 0.32, 0.62, 0, 0.08, -0.02);
    createSlotIndicator(engineGroup, 'battery', 'Аккумулятор 12V', 'battery', 0.28, 0.22, 0.24, 0.49, 0.09, 0.12);
    createSlotIndicator(engineGroup, 'cooling', 'Радиатор охлаждения', 'cooling', 0.88, 0.24, 0.14, 0, 0.06, hoodLen * 0.35);
    createSlotIndicator(engineGroup, 'electronics', 'Блок ЭБУ / Электроника', 'electronics', 0.26, 0.18, 0.26, -0.49, 0.09, -0.05);

    group.add(engineGroup);

    // 8. Detailed Underbody Assembly (Blue oil pan + bolt, dual exhaust + cats + mufflers + tips, driveshaft, fuel tank, rear diff)
    const oilPanMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, metalness: 0.68, roughness: 0.30 });
    const oilPanMesh = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.15, 0.62), oilPanMat);
    oilPanMesh.position.set(0, arch.rideHeight - 0.07, arch.length * 0.28);
    registerInteractive(oilPanMesh, 'oil_pan', 'Масляный поддон / Слив масла');
    group.add(oilPanMesh);

    const oilDrainBolt = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.04, 6), chromeMat);
    oilDrainBolt.position.set(0, arch.rideHeight - 0.15, arch.length * 0.24);
    group.add(oilDrainBolt);

    const oilFilterMat = new THREE.MeshStandardMaterial({ color: 0x2563eb, metalness: 0.45, roughness: 0.35 });
    const oilFilterMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.064, 0.064, 0.16, 14), oilFilterMat);
    oilFilterMesh.position.set(0.28, arch.rideHeight - 0.04, arch.length * 0.30);
    registerInteractive(oilFilterMesh, 'oil_filter', 'Масляный фильтр');
    group.add(oilFilterMesh);

    const transmissionMat = new THREE.MeshStandardMaterial({ color: 0x7c8694, metalness: 0.84, roughness: 0.34 });
    const transmissionMesh = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.22, 0.72), transmissionMat);
    transmissionMesh.position.set(0, arch.rideHeight - 0.02, arch.length * 0.04);
    registerInteractive(transmissionMesh, 'transmission', 'Трансмиссия / КПП', 'transmission');
    group.add(transmissionMesh);
    createSlotIndicator(group, 'transmission', 'Трансмиссия / КПП', 'transmission', 0.50, 0.26, 0.76, 0, arch.rideHeight - 0.02, arch.length * 0.04);

    // Center Driveshaft & Rear Differential
    const driveshaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.048, 0.048, arch.wheelBase * 0.82, 12),
      new THREE.MeshStandardMaterial({ color: 0x3b424d, metalness: 0.82, roughness: 0.36 })
    );
    driveshaft.rotation.x = Math.PI / 2;
    driveshaft.position.set(0, arch.rideHeight - 0.03, -arch.wheelBase * 0.16);
    group.add(driveshaft);

    const rearDiff = new THREE.Mesh(
      new THREE.BoxGeometry(0.32, 0.22, 0.28),
      new THREE.MeshStandardMaterial({ color: 0x4b5563, metalness: 0.78, roughness: 0.42 })
    );
    rearDiff.position.set(0, arch.rideHeight - 0.04, -arch.wheelBase / 2);
    group.add(rearDiff);

    // Fuel Tank underneath rear floor
    const fuelTank = new THREE.Mesh(
      new THREE.BoxGeometry(0.76, 0.14, 0.56),
      new THREE.MeshStandardMaterial({ color: 0x1e242c, roughness: 0.72, metalness: 0.25 })
    );
    fuelTank.position.set(0, arch.rideHeight - 0.02, -arch.wheelBase * 0.28);
    group.add(fuelTank);

    // Dual Stainless Exhaust Pipes, Catalytic Converters, Rear Mufflers & Chrome Tips
    const exhaustMat = new THREE.MeshStandardMaterial({ color: 0xb0b8c4, metalness: 0.88, roughness: 0.26 });
    [-0.28, 0.28].forEach((ex) => {
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, arch.length * 0.76, 10), exhaustMat);
      pipe.rotation.x = Math.PI / 2;
      pipe.position.set(ex, arch.rideHeight - 0.08, -0.18);
      group.add(pipe);

      const cat = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.068, 0.34, 12), exhaustMat);
      cat.rotation.x = Math.PI / 2;
      cat.position.set(ex, arch.rideHeight - 0.08, 0.22);
      group.add(cat);

      const muffler = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.12, 0.42), exhaustMat);
      muffler.position.set(ex * 1.15, arch.rideHeight - 0.06, -arch.length * 0.38);
      group.add(muffler);

      const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.044, 0.18, 12), chromeMat);
      tip.rotation.x = Math.PI / 2;
      tip.position.set(ex * 1.15, arch.rideHeight - 0.04, -arch.length / 2 - 0.04);
      group.add(tip);
    });

    const oilStream = new THREE.Mesh(
      new THREE.CylinderGeometry(0.022, 0.032, 1.4, 8),
      new THREE.MeshStandardMaterial({ color: 0x1a1106, roughness: 0.18, metalness: 0.4 })
    );
    oilStream.position.set(0, arch.rideHeight - 0.8, arch.length * 0.28);
    oilStream.visible = false;
    group.add(oilStream);

    // 9. Wheels, Cross-Drilled Brakes, Visible Brake Pads, Lug Nuts, Control Arms & Coilover Suspension
    const wheelCoords: Record<WheelCorner, [number, number]> = {
      fl: [-arch.trackWidth / 2, arch.wheelBase / 2],
      fr: [arch.trackWidth / 2, arch.wheelBase / 2],
      rl: [-arch.trackWidth / 2, -arch.wheelBase / 2],
      rr: [arch.trackWidth / 2, -arch.wheelBase / 2],
    };
    const wheelLabels: Record<WheelCorner, string> = {
      fl: 'Переднее левое колесо',
      fr: 'Переднее правое колесо',
      rl: 'Заднее левое колесо',
      rr: 'Заднее правое колесо',
    };

    const wheels = {} as Record<WheelCorner, THREE.Group>;
    const wheelMeshes = {} as Record<WheelCorner, THREE.Group>;
    const wheelOffsets = { fl: 0, fr: 0, rl: 0, rr: 0 };
    const wheelTargetOffsets = { fl: 0, fr: 0, rl: 0, rr: 0 };
    const brakes = {} as Record<WheelCorner, THREE.Mesh>;
    const calipers = {} as Record<WheelCorner, THREE.Mesh>;
    const brakePads = {} as Record<WheelCorner, THREE.Mesh>;
    const suspensionMeshes = {} as Record<WheelCorner, THREE.Group>;
    const suspensionSpringMats = {} as Record<WheelCorner, THREE.MeshStandardMaterial>;

    const tireMat = new THREE.MeshStandardMaterial({
      color: 0x1c1e22,
      map: this.tireTex,
      bumpMap: this.tireBumpTex,
      bumpScale: 0.04,
      roughness: 0.86,
      metalness: 0.06,
    });
    const rimMat = new THREE.MeshStandardMaterial({
      color: 0xd8dee6,
      metalness: 0.94,
      roughness: 0.12,
    });

    (['fl', 'fr', 'rl', 'rr'] as WheelCorner[]).forEach((corner) => {
      const [wx, wz] = wheelCoords[corner];
      const side = wx < 0 ? -1 : 1;

      const hub = new THREE.Group();
      hub.position.set(wx, arch.wheelRadius, wz);
      group.add(hub);
      wheels[corner] = hub;

      // Cross-drilled & slotted brake rotor
      const rotor = new THREE.Mesh(
        new THREE.CylinderGeometry(arch.wheelRadius * 0.56, arch.wheelRadius * 0.56, 0.045, 24),
        new THREE.MeshStandardMaterial({
          color: 0xc0c7d1,
          map: this.rotorTex,
          metalness: 0.92,
          roughness: 0.24,
        })
      );
      rotor.rotation.z = Math.PI / 2;
      rotor.position.set(side * 0.02, 0, 0);
      registerInteractive(rotor, `brake_${corner}`, `Тормозной диск (${corner.toUpperCase()})`, 'brakes');
      hub.add(rotor);
      brakes[corner] = rotor;

      const caliper = new THREE.Mesh(
        new THREE.BoxGeometry(0.105, 0.19, 0.15),
        new THREE.MeshStandardMaterial({
          color: arch.type === 'sports' ? 0xdc2626 : 0x475569,
          metalness: 0.58,
          roughness: 0.30,
        })
      );
      caliper.position.set(side * 0.03, 0.04, arch.wheelRadius * 0.42);
      registerInteractive(caliper, `brake_${corner}`, `Суппорт и колодки (${corner.toUpperCase()})`, 'brakes');
      hub.add(caliper);
      calipers[corner] = caliper;

      // Visible physical brake pad block inside caliper (disappears when removed, turns green/ceramic when new!)
      const padMesh = new THREE.Mesh(
        new THREE.BoxGeometry(0.115, 0.13, 0.095),
        new THREE.MeshStandardMaterial({ color: 0x4b3621, roughness: 0.78 })
      );
      padMesh.position.set(side * 0.036, 0.04, arch.wheelRadius * 0.40);
      hub.add(padMesh);
      brakePads[corner] = padMesh;

      // Coilover Suspension Strut + Lower Wishbone Control Arm (clearly visible inside open arch!)
      const suspGroup = new THREE.Group();
      const suspX = wx - side * 0.06;
      const suspY = arch.wheelRadius + 0.14;
      suspGroup.position.set(suspX, suspY, wz);
      const damper = new THREE.Mesh(
        new THREE.CylinderGeometry(0.046, 0.046, 0.44, 12),
        new THREE.MeshStandardMaterial({ color: 0x22272f, metalness: 0.82, roughness: 0.32 })
      );
      const springMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, metalness: 0.45, roughness: 0.34 });
      suspensionSpringMats[corner] = springMat;
      const spring = new THREE.Mesh(new THREE.TorusGeometry(0.072, 0.018, 8, 18), springMat);
      spring.rotation.x = Math.PI / 2;
      suspGroup.add(damper);
      for (let i = -2; i <= 2; i++) {
        const coil = spring.clone();
        coil.position.y = i * 0.065;
        suspGroup.add(coil);
      }
      const controlArm = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.045, 0.12), darkTrimMat);
      controlArm.position.set(-side * 0.16, -0.20, 0);
      suspGroup.add(controlArm);

      registerInteractive(suspGroup, `suspension_${corner}`, `Стойка подвески (${corner.toUpperCase()})`, 'suspension');
      group.add(suspGroup);
      suspensionMeshes[corner] = suspGroup;
      createSlotIndicator(
        group,
        `suspension_${corner}`,
        `Стойка подвески (${corner.toUpperCase()})`,
        'suspension',
        0.26,
        0.48,
        0.26,
        suspX,
        suspY,
        wz
      );

      const wheelAssembly = new THREE.Group();
      const tire = new THREE.Mesh(
        new THREE.CylinderGeometry(arch.wheelRadius, arch.wheelRadius, arch.wheelWidth, 30),
        tireMat.clone()
      );
      tire.rotation.z = Math.PI / 2;
      tire.castShadow = true;
      tire.receiveShadow = true;
      wheelAssembly.add(tire);

      const rimBarrel = new THREE.Mesh(
        new THREE.CylinderGeometry(arch.wheelRadius * 0.65, arch.wheelRadius * 0.65, arch.wheelWidth + 0.015, 24),
        rimMat
      );
      rimBarrel.rotation.z = Math.PI / 2;
      wheelAssembly.add(rimBarrel);

      for (let s = 0; s < 5; s++) {
        const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.036, arch.wheelRadius * 1.18, 0.056), rimMat);
        spoke.rotation.x = (s / 5) * Math.PI;
        spoke.position.x = side * (arch.wheelWidth / 2 + 0.008);
        wheelAssembly.add(spoke);
      }
      // 5 chrome lug nuts
      for (let n = 0; n < 5; n++) {
        const ang = (n / 5) * Math.PI * 2;
        const lug = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.035, 6), chromeMat);
        lug.rotation.z = Math.PI / 2;
        lug.position.set(
          side * (arch.wheelWidth / 2 + 0.015),
          Math.sin(ang) * 0.075,
          Math.cos(ang) * 0.075
        );
        wheelAssembly.add(lug);
      }
      registerInteractive(wheelAssembly, `wheel_${corner}`, wheelLabels[corner], 'tires');
      hub.add(wheelAssembly);
      wheelMeshes[corner] = wheelAssembly;
      // Sleek outer mounting ring around the empty wheel arch so it NEVER covers or blocks the brake caliper/rotor!
      const wheelRingMat = new THREE.MeshBasicMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: 0.55,
        depthWrite: false,
      });
      const wheelRing = new THREE.Mesh(
        new THREE.TorusGeometry(arch.wheelRadius * 0.88, 0.024, 10, 28),
        wheelRingMat
      );
      wheelRing.rotation.y = Math.PI / 2;
      wheelRing.position.set(side * 0.04, 0, 0);
      wheelRing.visible = false;
      wheelRing.userData.interactive = {
        kind: 'vehicle_part',
        vehicleId: vehicle.id,
        partId: `wheel_${corner}`,
        label: wheelLabels[corner],
        subsystem: 'tires',
        isSlot: true,
      };
      hub.add(wheelRing);
      interactiveMeshes.push(wheelRing);
      slotIndicators.set(`wheel_${corner}`, wheelRing);
    });

    const shadowPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(arch.width + 0.9, arch.length + 0.9),
      new THREE.MeshBasicMaterial({
        map: this.shadowTex,
        transparent: true,
        depthWrite: false,
        opacity: 0.72,
      })
    );
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.y = 0.025;
    group.add(shadowPlane);

    return {
      group,
      hoodPivot,
      trunkPivot,
      leftDoorPivot,
      rightDoorPivot,
      wheels,
      wheelMeshes,
      wheelOffsets,
      wheelTargetOffsets,
      brakes,
      calipers,
      brakePads,
      engineGroup,
      engineSubGroup,
      valveCoverMesh,
      engineBlockMat,
      valveCoverMat,
      batteryGroup,
      batteryCaseMat,
      batteryLedMat,
      oilPanMesh,
      oilPanMat,
      oilDrainBolt,
      oilFilterMesh,
      oilFilterMat,
      transmissionMesh,
      transmissionMat,
      coolingMesh,
      coolingMat,
      coolingFan,
      electronicsMesh,
      electronicsMat,
      electronicsLedMat,
      suspensionMeshes,
      suspensionSpringMats,
      headlights,
      taillights,
      bodyPaintMat,
      bodyPaintMats,
      leftDoorMat,
      shadowPlane,
      oilStream,
      interactiveMeshes,
      partTargets,
      partMaterials,
      slotIndicators,
      currentHoodAngle: vehicle.hoodOpen ? -1.08 : 0,
      targetHoodAngle: vehicle.hoodOpen ? -1.08 : 0,
      currentDoorAngle: vehicle.doorsOpen ? 0.82 : 0,
      targetDoorAngle: vehicle.doorsOpen ? 0.82 : 0,
      currentTrunkAngle: vehicle.trunkOpen ? 0.92 : 0,
      targetTrunkAngle: vehicle.trunkOpen ? 0.92 : 0,
      steeringWheelPivot,
      cockpitEyeLocal,
      arch,
      ownedTextures,
    };
  }
}
