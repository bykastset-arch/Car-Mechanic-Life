import * as THREE from 'three';
import {
  createAsphaltTexture,
  createAtomicBannerTexture,
  createBuildingFacadeTexture,
  createCardboardTexture,
  createDiagnosticScreenTexture,
  createDrainGrateTexture,
  createGarageFloorThemeTexture,
  createGarageMuralTexture,
  createGarageWallThemeTexture,
  createGrassTexture,
  createLiftDecalTexture,
  createLightGlareTexture,
  createNoSmokingTexture,
  createOilDrumTexture,
  createPegboardTexture,
  createRacePosterTexture,
  createRollupDoorTexture,
  createShopStatusSignTexture,
  createSidewalkPaverTexture,
  createSignTexture,
  createSunShaftTexture,
  createTimberTexture,
  GarageThemeStyle,
} from './textures';
import muralCustomUrl from '../assets/images/garage_mural_custom_1797844084082.jpg';
import posterRaceUrl from '../assets/images/garage_poster_race_1797844085014.jpg';
import bannerOilUrl from '../assets/images/garage_banner_oil_1797844085216.jpg';
import posterSafetyUrl from '../assets/images/garage_poster_safety_1797844084115.jpg';
import { VEHICLE_ARCHETYPES } from './catalog';
import { PedestrianSystem, TrafficObstacle, TrafficSignalState } from './PedestrianSystem';
import { animateSeatedPerson, createSeatedPerson, SeatedPersonHandle } from './SeatedPerson';
import { GarageFault, VehicleInstance, WeatherType, WheelCorner } from './types';
import { VehicleFactory, VehicleVisualHandle } from './VehicleFactory';

export interface LiftRig {
  index: number;
  x: number;
  z: number;
  group: THREE.Group;
  carriageLeft: THREE.Group;
  carriageRight: THREE.Group;
  currentHeight: number;
  targetHeight: number;
  vehicleMount: THREE.Group;
}

export class GarageWorld {
  public group = new THREE.Group();
  public interactiveMeshes: THREE.Object3D[] = [];
  public lifts: LiftRig[] = [];
  public garageDoor!: THREE.Mesh;
  private extraBayDoors: THREE.Mesh[] = [];
  public doorCurrentY = 2.0;
  public doorTargetY = 2.0;
  public rightWall!: THREE.Mesh;
  public expandedBayGroup!: THREE.Group;
  public bay3Group!: THREE.Group;
  public bay4Group!: THREE.Group;
  public bay5Group!: THREE.Group;
  public equipmentShopGroup!: THREE.Group;
  public studioLedLights: THREE.PointLight[] = [];
  public studioLedStrips: THREE.Mesh[] = [];
  public streetLights: THREE.PointLight[] = [];
  public streetLampBulbs: THREE.Mesh[] = [];
  public streetLampGlares: THREE.Sprite[] = [];
  public ledGlareSprites: THREE.Sprite[] = [];
  public sunShaftMeshes: THREE.Mesh[] = [];
  public rainPoints!: THREE.LineSegments;
  private rainDrops: { x: number; y: number; z: number; speed: number }[] = [];
  private roofZones: { xMin: number; xMax: number; zMin: number; zMax: number; y: number }[] = [];
  private garageRoofZone = { xMin: -8.3, xMax: 8.3, zMin: -8.3, zMax: 6.3, y: 6.1 };
  private equipShopRoofZone = { xMin: 19.2, xMax: 28.8, zMin: -7.8, zMax: 1.8, y: 5.0 };
  public trafficCars: {
    mesh: THREE.Group;
    speed: number;
    currentSpeed: number;
    maxSpeed: number;
    dir: 1 | -1;
    z: number;
    width: number;
    length: number;
    wheelRadius: number;
    wheels?: Record<WheelCorner, THREE.Group>;
    glareSprites: THREE.Sprite[];
    headSprites: THREE.Sprite[];
    tailSprites: THREE.Sprite[];
    occupants: SeatedPersonHandle[];
    handle?: VehicleVisualHandle;
  }[] = [];
  private signalState: TrafficSignalState = 'car_green';
  private signalTimer = 0;
  private signalLensMats = {
    red: [] as THREE.MeshStandardMaterial[],
    yellow: [] as THREE.MeshStandardMaterial[],
    green: [] as THREE.MeshStandardMaterial[],
    pedRed: [] as THREE.MeshStandardMaterial[],
    pedGreen: [] as THREE.MeshStandardMaterial[],
    redGlares: [] as THREE.Sprite[],
    yellowGlares: [] as THREE.Sprite[],
    greenGlares: [] as THREE.Sprite[],
  };
  private faultMarkerGroup = new THREE.Group();
  private faultMarkers = new Map<string, THREE.Group>();
  public pedestrians!: PedestrianSystem;
  private shopStatusMat!: THREE.MeshStandardMaterial;
  private shopStatusOpenTex!: THREE.CanvasTexture;
  private shopStatusClosedTex!: THREE.CanvasTexture;
  private shopStatusGlare!: THREE.Sprite;
  private garageEntryLights: THREE.PointLight[] = [];
  private garageEntryBulbs: THREE.Mesh[] = [];
  private streetShopWinMats: THREE.MeshStandardMaterial[] = [];
  private streetShopSignMats: THREE.MeshStandardMaterial[] = [];
  private isShopOpenState = true;

  private maxAniso: number;
  private doorMat!: THREE.MeshStandardMaterial;
  private garageWallMat!: THREE.MeshStandardMaterial;
  private mainFloorMat!: THREE.MeshStandardMaterial;
  private extFloorEntries: { mat: THREE.MeshStandardMaterial; bayStartX: number; bayWidth: number }[] = [];
  private extWallEntries: { mat: THREE.MeshStandardMaterial; bayStartX: number; bayWidth: number }[] = [];
  private baySteelMat!: THREE.MeshStandardMaterial;
  private bayDarkSteelMat!: THREE.MeshStandardMaterial;
  private bayRoofMat!: THREE.MeshStandardMaterial;
  private baySkylightMat!: THREE.MeshPhysicalMaterial;
  private accentStripeMats: THREE.MeshStandardMaterial[] = [];
  private bayLights: THREE.PointLight[] = [];
  private liftPostMats: THREE.MeshStandardMaterial[] = [];
  private liftArmMats: THREE.MeshStandardMaterial[] = [];
  private wallThemeTextures = new Map<GarageThemeStyle, THREE.CanvasTexture>();
  private floorThemeTextures = new Map<GarageThemeStyle, THREE.CanvasTexture>();
  private extFloorTexCache = new Map<string, THREE.CanvasTexture>();
  private extWallTexCache = new Map<string, THREE.CanvasTexture>();
  private currentGarageStyle: GarageThemeStyle | null = null;
  private _trafficSnapshot: { x: number; z: number; dir: 1 | -1; len: number }[] = [];
  private lastSignalVisualKey = '';
  private lastBulbNight: boolean | null = null;
  private warmGlareTex!: THREE.CanvasTexture;
  private coolGlareTex!: THREE.CanvasTexture;
  private sunShaftTex!: THREE.CanvasTexture;

  // Parking slot coordinates (x, z, yaw) outside the garage (expanded for high-tier garages)
  public readonly parkSlots: [number, number, number][] = [
    [-8.5, 13.5, 0],
    [-3.5, 13.5, 0],
    [3.5, 13.5, 0],
    [8.5, 13.5, 0],
    [13.5, 13.5, 0],
    [18.5, 13.5, 0],
    [23.5, 13.5, 0],
    [28.5, 13.5, 0],
  ];

  public readonly zones = {
    computer: { x: -4.3, z: -3.5 },
    workbench: { x: 6.4, z: -2.0 },
    cabinet: { x: 6.8, z: -6.9 },
    compressor: { x: 6.8, z: -4.5 },
    warehouse: { x: -21, z: 2.2 },
    shop: { x: 24, z: 2.2 },
    partsStore: { x: 0, z: 40.8 },
  };

  constructor(maxAnisotropy: number) {
    this.maxAniso = maxAnisotropy;
    this.warmGlareTex = createLightGlareTexture('#ffffff', 'rgba(255,238,196,0.52)', 'rgba(255,220,150,0)');
    this.coolGlareTex = createLightGlareTexture('#ffffff', 'rgba(232,244,255,0.48)', 'rgba(200,228,255,0)');
    this.sunShaftTex = createSunShaftTexture();
    this.buildTerrainAndRoads();
    this.buildTrafficLights();
    this.buildGarage();
    this.buildExteriorBuildings();
    this.buildCityAndFoliage();
    this.buildStreetLights();
    this.buildRain();
    this.group.add(this.faultMarkerGroup);
  }

  private registerInteractive(obj: THREE.Object3D, id: string, title: string, subtitle: string, actionHint: string) {
    obj.userData.interactive = {
      kind: 'world_object',
      id,
      title,
      subtitle,
      actionHint,
    };
    this.interactiveMeshes.push(obj);
  }

  private buildTerrainAndRoads() {
    const grassTex = createGrassTexture(this.maxAniso);
    const asphaltTex = createAsphaltTexture(this.maxAniso);

    const terrain = new THREE.Mesh(
      new THREE.PlaneGeometry(520, 460),
      new THREE.MeshStandardMaterial({ map: grassTex, roughness: 0.96, metalness: 0.0 })
    );
    terrain.rotation.x = -Math.PI / 2;
    terrain.position.y = -0.05;
    terrain.receiveShadow = true;
    this.group.add(terrain);

    const lot = new THREE.Mesh(
      new THREE.BoxGeometry(78, 0.08, 36),
      new THREE.MeshStandardMaterial({ map: asphaltTex, roughness: 0.85, metalness: 0.05 })
    );
    lot.position.set(5, -0.02, 7.5);
    lot.receiveShadow = true;
    this.group.add(lot);

    const lineMat = new THREE.MeshBasicMaterial({ color: 0xf59e0b, polygonOffset: true, polygonOffsetFactor: -1 });
    this.parkSlots.forEach(([sx, sz]) => {
      [-1.55, 1.55].forEach((ox) => {
        const stripe = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 5.2), lineMat);
        stripe.rotation.x = -Math.PI / 2;
        stripe.position.set(sx + ox, 0.03, sz);
        this.group.add(stripe);
      });
    });

    // Long continuous main avenue stretching far into the distant city horizon
    const road = new THREE.Mesh(
      new THREE.BoxGeometry(440, 0.09, 12),
      new THREE.MeshStandardMaterial({ map: asphaltTex, roughness: 0.90, metalness: 0.03 })
    );
    road.position.set(0, -0.015, 29);
    road.receiveShadow = true;
    this.group.add(road);

    const whiteMat = new THREE.MeshBasicMaterial({ color: 0xf1f5f9, transparent: true, opacity: 0.85 });
    for (let x = -204; x <= 204; x += 6) {
      const dash = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 0.18), whiteMat);
      dash.rotation.x = -Math.PI / 2;
      dash.position.set(x, 0.04, 29);
      this.group.add(dash);
    }

    const sidewalkTex = createSidewalkPaverTexture(this.maxAniso);
    const sidewalkMat = new THREE.MeshStandardMaterial({
      map: sidewalkTex,
      roughness: 0.92,
      metalness: 0.02,
    });

    // Continuous north sidewalk & curb extending far east and west
    const curb = new THREE.Mesh(
      new THREE.BoxGeometry(400, 0.14, 1.2),
      new THREE.MeshStandardMaterial({ color: 0xbcae9f, roughness: 0.9 })
    );
    curb.position.set(2, 0.04, 22.8);
    curb.receiveShadow = true;
    this.group.add(curb);

    const northFarWalk = new THREE.Mesh(
      new THREE.BoxGeometry(400, 0.1, 4.6),
      sidewalkMat
    );
    northFarWalk.position.set(0, 0.005, 20.6);
    northFarWalk.receiveShadow = true;
    this.group.add(northFarWalk);

    // Opposite city sidewalk across the road (Auto Parts Store side)
    const farSidewalk = new THREE.Mesh(
      new THREE.BoxGeometry(400, 0.11, 10.5),
      sidewalkMat
    );
    farSidewalk.position.set(0, 0.015, 40.3);
    farSidewalk.receiveShadow = true;
    this.group.add(farSidewalk);

    const farCurb = new THREE.Mesh(
      new THREE.BoxGeometry(400, 0.15, 0.9),
      new THREE.MeshStandardMaterial({ color: 0x6f7680, roughness: 0.9 })
    );
    farCurb.position.set(0, 0.045, 35.15);
    farCurb.receiveShadow = true;
    this.group.add(farCurb);

    // Concrete plaza pad under and around the Auto Parts Store
    const storePlaza = new THREE.Mesh(
      new THREE.BoxGeometry(28, 0.09, 17.5),
      new THREE.MeshStandardMaterial({ map: asphaltTex, color: 0x717984, roughness: 0.88 })
    );
    storePlaza.position.set(0, 0.01, 45.2);
    storePlaza.receiveShadow = true;
    this.group.add(storePlaza);

    // Cross-streets & outer avenues forming a full city district
    [-98, -38, 50, 106].forEach((cx) => {
      const crossRoad = new THREE.Mesh(
        new THREE.BoxGeometry(9.5, 0.085, 210),
        new THREE.MeshStandardMaterial({ map: asphaltTex, roughness: 0.84, metalness: 0.05 })
      );
      crossRoad.position.set(cx, -0.02, 22);
      crossRoad.receiveShadow = true;
      this.group.add(crossRoad);
      for (let z = -76; z <= 118; z += 6) {
        if (Math.abs(z - 29) < 7) continue;
        const cd = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 2.8), whiteMat);
        cd.rotation.x = -Math.PI / 2;
        cd.position.set(cx, 0.032, z);
        this.group.add(cd);
      }
    });

    // Crisp zebra crosswalk leading straight from garage entrance to Auto Parts Store
    const zebraMat = new THREE.MeshBasicMaterial({ color: 0xf1f5f9, polygonOffset: true, polygonOffsetFactor: -1 });
    for (let z = 24.1; z <= 33.9; z += 1.2) {
      const stripe = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 0.56), zebraMat);
      stripe.rotation.x = -Math.PI / 2;
      stripe.position.set(0, 0.042, z);
      this.group.add(stripe);
    }

    // White stop lines across both lanes at the main crosswalk & flanking intersections
    const stopLineDefs: Array<[number, number]> = [
      [-4.2, 31.8],
      [4.2, 26.2],
      [-43.2, 31.8],
      [-32.8, 26.2],
      [44.8, 31.8],
      [55.2, 26.2],
    ];
    stopLineDefs.forEach(([sx, sz]) => {
      const stopLine = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 5.4), zebraMat);
      stopLine.rotation.x = -Math.PI / 2;
      stopLine.position.set(sx, 0.043, sz);
      this.group.add(stopLine);
    });

    // Yellow tactile warning curb strips at crosswalk entrances
    const tactileMat = new THREE.MeshBasicMaterial({ color: 0xfacc15, polygonOffset: true, polygonOffsetFactor: -1 });
    [23.38, 34.62].forEach((tz) => {
      const strip = new THREE.Mesh(new THREE.PlaneGeometry(3.9, 0.42), tactileMat);
      strip.rotation.x = -Math.PI / 2;
      strip.position.set(0, 0.118, tz);
      this.group.add(strip);
    });

    // Flanking pedestrian steel guardrails guiding walkers strictly onto the zebra crosswalk
    const railMetal = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.72, roughness: 0.38 });
    const railReflect = new THREE.MeshStandardMaterial({ color: 0xf8fafc, emissive: 0x475569, emissiveIntensity: 0.18, roughness: 0.35 });
    const buildGuardrail = (xStart: number, xEnd: number, z: number) => {
      const len = xEnd - xStart;
      const cx = (xStart + xEnd) / 2;
      const postCount = Math.max(2, Math.round(len / 1.5) + 1);
      for (let i = 0; i < postCount; i++) {
        const px = xStart + (len * i) / (postCount - 1);
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.042, 0.92, 8), railMetal);
        post.position.set(px, 0.52, z);
        post.castShadow = true;
        this.group.add(post);
      }
      const topBar = new THREE.Mesh(new THREE.BoxGeometry(len, 0.055, 0.055), railMetal);
      topBar.position.set(cx, 0.92, z);
      this.group.add(topBar);
      const midBar = new THREE.Mesh(new THREE.BoxGeometry(len, 0.04, 0.04), railMetal);
      midBar.position.set(cx, 0.54, z);
      this.group.add(midBar);
      const botBar = new THREE.Mesh(new THREE.BoxGeometry(len, 0.04, 0.04), railMetal);
      botBar.position.set(cx, 0.24, z);
      this.group.add(botBar);
      // Diagonal white reflective panels inside fence bays
      const bayCount = Math.max(1, Math.round(len / 1.5));
      for (let b = 0; b < bayCount; b++) {
        const bx = xStart + (len / bayCount) * (b + 0.5);
        const bar = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.062), railReflect);
        bar.position.set(bx, 0.92, z);
        this.group.add(bar);
      }
    };
    buildGuardrail(-9.6, -3.5, 23.15);
    buildGuardrail(3.5, 9.6, 23.15);
    buildGuardrail(-9.6, -3.5, 34.88);
    buildGuardrail(3.5, 9.6, 34.88);

    // Pedestrian crossing signs on both sides of the road
    const signPoleMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.72, roughness: 0.36 });
    const crossSignTex = createSignTexture('ПЕРЕХОД', 'АВТОЗАПЧАСТИ', '#1d4ed8', '#f8fafc');
    const crossSignMat = new THREE.MeshStandardMaterial({ map: crossSignTex, roughness: 0.35 });
    [
      [-2.75, 22.8, Math.PI],
      [2.75, 35.2, 0],
    ].forEach(([px, pz, rotY]) => {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 3.25, 8), signPoleMat);
      pole.position.set(px, 1.62, pz);
      this.group.add(pole);
      const plate = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.45, 0.05), crossSignMat);
      plate.position.set(px, 3.12, pz);
      plate.rotation.y = rotY;
      this.group.add(plate);
    });

    // Delivery dock bay markings on east side of store (matches courier van start at x=8.2, z=39.2)
    const dockStripeMat = new THREE.MeshBasicMaterial({ color: 0xfacc15, polygonOffset: true, polygonOffsetFactor: -1 });
    [-2.1, 2.1].forEach((ox) => {
      const s = new THREE.Mesh(new THREE.PlaneGeometry(0.14, 5.2), dockStripeMat);
      s.rotation.x = -Math.PI / 2;
      s.position.set(8.2 + ox, 0.08, 39.2);
      this.group.add(s);
    });
    const dockBackLine = new THREE.Mesh(new THREE.PlaneGeometry(4.3, 0.14), dockStripeMat);
    dockBackLine.rotation.x = -Math.PI / 2;
    dockBackLine.position.set(8.2, 0.08, 41.8);
    this.group.add(dockBackLine);
  }

  private createPedIconTexture(mode: 'stop' | 'walk'): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#090d12';
    ctx.fillRect(0, 0, 128, 128);
    ctx.fillStyle = mode === 'stop' ? '#ef4444' : '#22c55e';
    ctx.strokeStyle = ctx.fillStyle;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Head
    ctx.beginPath();
    ctx.arc(64, 28, 12, 0, Math.PI * 2);
    ctx.fill();

    if (mode === 'stop') {
      // Standing silhouette
      ctx.fillRect(50, 44, 28, 36);
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.moveTo(46, 48);
      ctx.lineTo(40, 78);
      ctx.moveTo(82, 48);
      ctx.lineTo(88, 78);
      ctx.moveTo(57, 78);
      ctx.lineTo(57, 110);
      ctx.moveTo(71, 78);
      ctx.lineTo(71, 110);
      ctx.stroke();
    } else {
      // Walking silhouette
      ctx.lineWidth = 11;
      ctx.beginPath();
      ctx.moveTo(64, 44);
      ctx.lineTo(58, 76);
      // Arms
      ctx.moveTo(62, 50);
      ctx.lineTo(40, 68);
      ctx.moveTo(62, 50);
      ctx.lineTo(88, 62);
      // Legs striding
      ctx.moveTo(58, 76);
      ctx.lineTo(42, 110);
      ctx.moveTo(58, 76);
      ctx.lineTo(84, 108);
      ctx.stroke();
    }

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  private buildTrafficLights() {
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x262f3b, metalness: 0.72, roughness: 0.38 });
    const housingMat = new THREE.MeshStandardMaterial({ color: 0x111827, metalness: 0.45, roughness: 0.55 });
    const visorMat = new THREE.MeshStandardMaterial({
      color: 0x111827,
      metalness: 0.45,
      roughness: 0.55,
      side: THREE.DoubleSide,
    });
    const plinthMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.88 });
    const pedRedTex = this.createPedIconTexture('stop');
    const pedGreenTex = this.createPedIconTexture('walk');

    const buildVehicleHead = (parent: THREE.Object3D, x: number, y: number, z: number, rotY: number) => {
      const head = new THREE.Group();
      head.position.set(x, y, z);
      head.rotation.y = rotY;

      // Dark casing with rounded border rim
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.46, 1.24, 0.3), housingMat);
      box.castShadow = true;
      head.add(box);
      const trim = new THREE.Mesh(
        new THREE.BoxGeometry(0.5, 1.28, 0.04),
        new THREE.MeshStandardMaterial({ color: 0x374151, roughness: 0.5 })
      );
      trim.position.z = 0.14;
      head.add(trim);

      const addLens = (ly: number, colorHex: number, key: 'red' | 'yellow' | 'green') => {
        const mat = new THREE.MeshStandardMaterial({
          color: colorHex,
          emissive: colorHex,
          emissiveIntensity: key === 'green' ? 2.4 : 0.06,
          roughness: 0.18,
        });
        const lens = new THREE.Mesh(new THREE.CircleGeometry(0.145, 16), mat);
        lens.position.set(0, ly, 0.165);
        head.add(lens);

        // Visor hood arching cleanly over the top half of each lens
        const visor = new THREE.Mesh(
          new THREE.CylinderGeometry(0.162, 0.162, 0.19, 12, 1, true, Math.PI / 2, Math.PI),
          visorMat
        );
        visor.rotation.x = Math.PI / 2;
        visor.position.set(0, ly + 0.015, 0.245);
        head.add(visor);

        const glare = new THREE.Sprite(
          new THREE.SpriteMaterial({
            map: this.warmGlareTex,
            color: colorHex,
            blending: THREE.AdditiveBlending,
            transparent: true,
            opacity: key === 'green' ? 0.55 : 0,
            depthWrite: false,
          })
        );
        glare.position.set(0, ly, 0.24);
        glare.scale.set(0.95, 0.95, 1);
        head.add(glare);

        this.signalLensMats[key].push(mat);
        if (key === 'red') this.signalLensMats.redGlares.push(glare);
        if (key === 'yellow') this.signalLensMats.yellowGlares.push(glare);
        if (key === 'green') this.signalLensMats.greenGlares.push(glare);
      };

      addLens(0.38, 0xef4444, 'red');
      addLens(0.0, 0xfacc15, 'yellow');
      addLens(-0.38, 0x22c55e, 'green');
      parent.add(head);
    };

    const buildMast = (x: number, z: number, armDirZ: 1 | -1, facingRotY: number, isMain: boolean) => {
      const mast = new THREE.Group();
      mast.position.set(x, 0, z);

      const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.36, 10), plinthMat);
      plinth.position.y = 0.18;
      mast.add(plinth);

      const poleH = 5.4;
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.13, poleH, 12), poleMat);
      pole.position.y = poleH / 2;
      pole.castShadow = true;
      mast.add(pole);

      const armLen = isMain ? 3.5 : 2.9;
      const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.085, armLen, 10), poleMat);
      arm.rotation.x = Math.PI / 2;
      arm.position.set(0, 5.15, armDirZ * (armLen / 2));
      arm.castShadow = true;
      mast.add(arm);

      // Gusset brace between pole and arm
      const brace = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 1.35, 8), poleMat);
      brace.rotation.x = armDirZ * (Math.PI / 4);
      brace.position.set(0, 4.72, armDirZ * 0.52);
      mast.add(brace);

      // Overhead vehicle signal head suspended directly over the lane
      buildVehicleHead(mast, 0, 4.6, armDirZ * (armLen - 0.3), facingRotY);
      // Side pole repeater head for drivers stopped right underneath / close-up realism
      buildVehicleHead(mast, 0, 3.05, armDirZ * -0.18, facingRotY);

      this.group.add(mast);
    };

    // Main crosswalk signals (eastbound & westbound)
    buildMast(-3.15, 35.15, -1, -Math.PI / 2, true);
    buildMast(3.15, 22.85, 1, Math.PI / 2, true);

    // Flanking intersection signals synced to the same cycle
    buildMast(-42.2, 35.15, -1, -Math.PI / 2, false);
    buildMast(-33.8, 22.85, 1, Math.PI / 2, false);
    buildMast(45.8, 35.15, -1, -Math.PI / 2, false);
    buildMast(54.2, 22.85, 1, Math.PI / 2, false);

    // Eye-level Pedestrian Signal Heads mounted on crosswalk sign poles (facing across the street!)
    const buildPedSignal = (x: number, z: number, rotY: number) => {
      const boxG = new THREE.Group();
      boxG.position.set(x, 2.38, z);
      boxG.rotation.y = rotY;

      const body = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.72, 0.2), housingMat);
      body.castShadow = true;
      boxG.add(body);

      const redMat = new THREE.MeshStandardMaterial({
        map: pedRedTex,
        emissiveMap: pedRedTex,
        emissive: 0xef4444,
        emissiveIntensity: 2.2,
        roughness: 0.28,
      });
      const greenMat = new THREE.MeshStandardMaterial({
        map: pedGreenTex,
        emissiveMap: pedGreenTex,
        emissive: 0x22c55e,
        emissiveIntensity: 0.04,
        roughness: 0.28,
      });
      const topPanel = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.28), redMat);
      topPanel.position.set(0, 0.165, 0.106);
      boxG.add(topPanel);

      const botPanel = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.28), greenMat);
      botPanel.position.set(0, -0.165, 0.106);
      boxG.add(botPanel);

      this.signalLensMats.pedRed.push(redMat);
      this.signalLensMats.pedGreen.push(greenMat);
      this.group.add(boxG);
    };

    // North pole faces +Z (toward south curb walkers) & South pole faces -Z (toward north curb walkers)
    buildPedSignal(-2.75, 22.8, 0);
    buildPedSignal(2.75, 35.2, Math.PI);
  }

  private buildGarage() {
    const floorMaps = createGarageFloorThemeTexture('starter', this.maxAniso);
    const starterWallTex = createGarageWallThemeTexture('starter', this.maxAniso);
    const timberTex = createTimberTexture(this.maxAniso);
    const rollupMaps = createRollupDoorTexture(this.maxAniso);
    const drainTex = createDrainGrateTexture(this.maxAniso);
    const boxTex = createCardboardTexture(this.maxAniso);
    const pegTex = createPegboardTexture();

    this.wallThemeTextures.set('starter', starterWallTex);
    this.floorThemeTextures.set('starter', floorMaps);

    const wallMat = new THREE.MeshStandardMaterial({ map: starterWallTex, roughness: 0.9, metalness: 0.04 });
    const steelMat = new THREE.MeshStandardMaterial({ color: 0x5c4f42, metalness: 0.72, roughness: 0.42 });
    const darkSteelMat = new THREE.MeshStandardMaterial({ color: 0x2c241d, metalness: 0.78, roughness: 0.36 });
    const timberMat = new THREE.MeshStandardMaterial({ map: timberTex, roughness: 0.86, metalness: 0.02 });
    const redMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, metalness: 0.45, roughness: 0.32 });
    this.garageWallMat = wallMat;
    this.baySteelMat = steelMat;
    this.bayDarkSteelMat = darkSteelMat;
    this.bayRoofMat = new THREE.MeshStandardMaterial({ color: 0x3b352f, roughness: 0.8, metalness: 0.22 });
    this.baySkylightMat = new THREE.MeshPhysicalMaterial({
      color: 0x9ca3af,
      roughness: 0.18,
      metalness: 0.12,
      transparent: true,
      opacity: 0.4,
      side: THREE.DoubleSide,
    });
    const whiteLineMat = new THREE.MeshBasicMaterial({
      color: 0xd8dee6,
      transparent: true,
      opacity: 0.82,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    });

    // Garage floor (clean satin-matte epoxy/concrete — no colored bumpMap fringing or Z-fighting seam!)
    this.mainFloorMat = new THREE.MeshStandardMaterial({
      map: floorMaps,
      roughness: 0.86,
      metalness: 0.04,
      envMapIntensity: 0.44,
    });
    const floor = new THREE.Mesh(new THREE.BoxGeometry(16.0, 0.12, 14.4), this.mainFloorMat);
    floor.position.set(0, -0.02, -1);
    floor.receiveShadow = true;
    this.group.add(floor);

    // Crisp White Painted Bay Rectangles & Drainage Grates (staggered Y prevents overlap shimmer!)
    [-1.85, 1.85].forEach((ox) => {
      const strip = new THREE.Mesh(new THREE.PlaneGeometry(0.11, 6.6), whiteLineMat);
      strip.rotation.x = -Math.PI / 2;
      strip.position.set(ox, 0.048, -1.2);
      this.group.add(strip);
    });
    [-4.5, 2.1].forEach((oz) => {
      const cross = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 0.11), whiteLineMat);
      cross.rotation.x = -Math.PI / 2;
      cross.position.set(0, 0.0485, oz);
      this.group.add(cross);
    });
    // Side bay white line markings
    const sideLine = new THREE.Mesh(new THREE.PlaneGeometry(0.11, 8.5), whiteLineMat);
    sideLine.rotation.x = -Math.PI / 2;
    sideLine.position.set(-4.8, 0.048, -1.2);
    this.group.add(sideLine);

    // Recessed Slotted Metallic Drainage Channel Grate running across bay
    const drainMat = new THREE.MeshStandardMaterial({
      map: drainTex,
      roughness: 0.48,
      metalness: 0.72,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    });
    const drainMain = new THREE.Mesh(new THREE.PlaneGeometry(9.2, 0.28), drainMat);
    drainMain.rotation.x = -Math.PI / 2;
    drainMain.position.set(-0.2, 0.0465, -1.2);
    drainMain.receiveShadow = true;
    this.group.add(drainMain);

    const drainLeft = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 7.6), drainMat);
    drainLeft.rotation.x = -Math.PI / 2;
    drainLeft.position.set(-4.6, 0.0452, 0.4);
    drainLeft.receiveShadow = true;
    this.group.add(drainLeft);

    // Walls (Back, Left, Right, Front with opening) — exact 16.0m width butts cleanly against Bay #2
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(16.0, 5.8, 0.4), wallMat);
    backWall.position.set(0, 2.9, -8);
    backWall.castShadow = true;
    backWall.receiveShadow = true;
    this.group.add(backWall);

    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.4, 5.8, 14.4), wallMat);
    leftWall.position.set(-8, 2.9, -1);
    leftWall.castShadow = true;
    leftWall.receiveShadow = true;
    this.group.add(leftWall);

    this.rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.4, 5.8, 14.4), wallMat);
    this.rightWall.position.set(8, 2.9, -1);
    this.rightWall.castShadow = true;
    this.rightWall.receiveShadow = true;
    this.group.add(this.rightWall);

    const frontLeft = new THREE.Mesh(new THREE.BoxGeometry(4.6, 5.8, 0.4), wallMat);
    frontLeft.position.set(-5.7, 2.9, 6);
    frontLeft.castShadow = true;
    frontLeft.receiveShadow = true;
    this.group.add(frontLeft);

    const frontRight = new THREE.Mesh(new THREE.BoxGeometry(4.6, 5.8, 0.4), wallMat);
    frontRight.position.set(5.7, 2.9, 6);
    frontRight.castShadow = true;
    frontRight.receiveShadow = true;
    this.group.add(frontRight);

    const lintel = new THREE.Mesh(new THREE.BoxGeometry(6.8, 2.0, 0.45), wallMat);
    lintel.position.set(0, 4.8, 6);
    lintel.castShadow = true;
    this.group.add(lintel);

    // Steel Pilasters / Structural I-Beam Columns along Left Wall
    [-7.8, -1.6, 3.8].forEach((pz) => {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.32, 5.8, 0.36), darkSteelMat);
      col.position.set(-7.75, 2.9, pz);
      col.castShadow = true;
      this.group.add(col);
    });

    // Two Decorative Corrugated Roll-up Doors on Left Interior Wall (like screenshot!)
    const rollupMat = new THREE.MeshStandardMaterial({
      map: rollupMaps.map,
      bumpMap: rollupMaps.bumpMap,
      bumpScale: 0.06,
      metalness: 0.62,
      roughness: 0.42,
    });
    [-4.6, 1.0].forEach((dz) => {
      const panel = new THREE.Mesh(new THREE.BoxGeometry(0.18, 3.6, 3.8), rollupMat);
      panel.position.set(-7.76, 1.85, dz);
      panel.receiveShadow = true;
      this.group.add(panel);
      // Roll drum housing above door
      const hood = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.42, 4.0), darkSteelMat);
      hood.position.set(-7.7, 3.78, dz);
      this.group.add(hood);
    });

    // Rusted & Red Oil Drums beside Left Roll-Up Doors
    const drumRedTex = createOilDrumTexture('#7c2d12');
    const drumDarkTex = createOilDrumTexture('#2d3138');
    [
      [-7.1, 3.2, drumRedTex],
      [-7.1, 2.52, drumDarkTex],
    ].forEach(([dx, dz, dtex]) => {
      const drum = new THREE.Mesh(
        new THREE.CylinderGeometry(0.28, 0.28, 0.88, 18),
        new THREE.MeshStandardMaterial({ map: dtex as THREE.CanvasTexture, roughness: 0.68, metalness: 0.48 })
      );
      drum.position.set(dx as number, 0.44, dz as number);
      drum.castShadow = true;
      drum.receiveShadow = true;
      this.group.add(drum);
    });

    // Helper: crisp brushed-steel frame + photorealistic cropped poster texture (loads asynchronously over procedural fallback)
    const frameSteelMat = new THREE.MeshStandardMaterial({
      color: 0x1e242c,
      metalness: 0.72,
      roughness: 0.36,
    });
    const addFramedPoster = (
      w: number,
      h: number,
      x: number,
      y: number,
      z: number,
      rotY: number,
      fallbackTex: THREE.CanvasTexture,
      imgUrl?: string,
      crop?: { l: number; t: number; r: number; b: number },
      rough = 0.56
    ) => {
      const grp = new THREE.Group();
      grp.position.set(x, y, z);
      grp.rotation.y = rotY;
      const border = 0.065;
      const backFrame = new THREE.Mesh(
        new THREE.BoxGeometry(w + border * 2, h + border * 2, 0.036),
        frameSteelMat
      );
      backFrame.position.z = -0.02;
      grp.add(backFrame);

      const mat = new THREE.MeshStandardMaterial({
        map: fallbackTex,
        roughness: rough,
        metalness: 0.06,
      });
      const face = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
      grp.add(face);
      this.group.add(grp);

      if (imgUrl) {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => {
          const c = document.createElement('canvas');
          const cl = crop?.l ?? 0;
          const ct = crop?.t ?? 0;
          const cr = crop?.r ?? 0;
          const cb = crop?.b ?? 0;
          const sx = Math.round(img.width * cl);
          const sy = Math.round(img.height * ct);
          const sw = Math.max(16, Math.round(img.width * (1 - cl - cr)));
          const sh = Math.max(16, Math.round(img.height * (1 - ct - cb)));
          c.width = Math.min(1024, sw);
          c.height = Math.min(1024, sh);
          const ctx = c.getContext('2d');
          if (!ctx) return;
          ctx.drawImage(img, sx, sy, sw, sh, 0, 0, c.width, c.height);
          const tex = new THREE.CanvasTexture(c);
          tex.colorSpace = THREE.SRGBColorSpace;
          tex.anisotropy = this.maxAniso;
          mat.map = tex;
          mat.needsUpdate = true;
        };
        img.src = imgUrl;
      }
    };

    // High-resolution framed workshop posters & photorealistic banners
    const atomicTex = createAtomicBannerTexture();
    atomicTex.anisotropy = this.maxAniso;
    addFramedPoster(3.75, 1.32, -7.76, 4.7, -4.6, Math.PI / 2, atomicTex, undefined, undefined, 0.42);

    addFramedPoster(
      2.75,
      1.55,
      -7.76,
      4.72,
      1.0,
      Math.PI / 2,
      createRacePosterTexture(),
      posterRaceUrl,
      { l: 0.01, t: 0.01, r: 0.01, b: 0.01 },
      0.38
    );

    addFramedPoster(
      0.56,
      0.56,
      -7.76,
      2.15,
      -1.6,
      Math.PI / 2,
      createNoSmokingTexture(),
      posterSafetyUrl,
      { l: 0.165, t: 0.16, r: 0.155, b: 0.16 },
      0.46
    );

    // Back wall service door & banners
    const backDoor = new THREE.Mesh(
      new THREE.BoxGeometry(1.15, 2.25, 0.14),
      new THREE.MeshStandardMaterial({ color: 0x7f1d1d, roughness: 0.6, metalness: 0.2 })
    );
    backDoor.position.set(-1.2, 1.15, -7.76);
    this.group.add(backDoor);

    const backBannerTex = createSignTexture('MOTOR OIL · 5W-30', 'СИНТЕТИКА · ДИАГНОСТИКА · ШИНОМОНТАЖ', '#10151d', '#38bdf8');
    addFramedPoster(
      3.7,
      1.85,
      -4.2,
      4.65,
      -7.75,
      0,
      backBannerTex,
      bannerOilUrl,
      { l: 0.145, t: 0.088, r: 0.145, b: 0.095 },
      0.45
    );

    // Drifting sunlit dust motes floating inside the skylight bay
    const dustCount = 260;
    const dustPos = new Float32Array(dustCount * 3);
    for (let i = 0; i < dustCount; i++) {
      dustPos[i * 3] = (Math.random() - 0.5) * 14;
      dustPos[i * 3 + 1] = 0.8 + Math.random() * 5.2;
      dustPos[i * 3 + 2] = (Math.random() - 0.5) * 11 - 1;
    }
    const dustGeo = new THREE.BufferGeometry();
    dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
    const dustCanvas = document.createElement('canvas');
    dustCanvas.width = 32;
    dustCanvas.height = 32;
    const dustCtx = dustCanvas.getContext('2d');
    if (dustCtx) {
      const grad = dustCtx.createRadialGradient(16, 16, 1, 16, 16, 15);
      grad.addColorStop(0, 'rgba(255, 248, 224, 1)');
      grad.addColorStop(0.45, 'rgba(255, 245, 220, 0.65)');
      grad.addColorStop(1, 'rgba(255, 245, 220, 0)');
      dustCtx.fillStyle = grad;
      dustCtx.fillRect(0, 0, 32, 32);
    }
    const dustTex = new THREE.CanvasTexture(dustCanvas);
    const dustMat = new THREE.PointsMaterial({
      color: 0xfff5dc,
      map: dustTex,
      size: 0.075,
      transparent: true,
      opacity: 0.42,
      alphaTest: 0.01,
      depthWrite: false,
    });
    const dust = new THREE.Points(dustGeo, dustMat);
    dust.name = 'workshop_dust_motes';
    this.group.add(dust);

    addFramedPoster(
      4.65,
      2.35,
      5.2,
      5.15,
      -7.75,
      0,
      createGarageMuralTexture(),
      muralCustomUrl,
      { l: 0.105, t: 0.105, r: 0.105, b: 0.125 },
      0.52
    );

    // Front Motorized Roll-up Garage Door
    this.doorMat = new THREE.MeshStandardMaterial({
      map: rollupMaps.map,
      bumpMap: rollupMaps.bumpMap,
      bumpScale: 0.06,
      metalness: 0.65,
      roughness: 0.38,
    });
    this.garageDoor = new THREE.Mesh(new THREE.BoxGeometry(6.7, 3.8, 0.16), this.doorMat);
    this.garageDoor.position.set(0, 2.0, 5.95);
    this.garageDoor.castShadow = true;
    this.registerInteractive(
      this.garageDoor,
      'garage_door',
      'Ворота гаража',
      'Подъёмные секционные ворота',
      'E / ЛКМ — открыть или закрыть'
    );
    this.group.add(this.garageDoor);

    const signTex = createSignTexture('CAR MECHANIC LIFE', 'АВТОСЕРВИС · ДИАГНОСТИКА · ТЮНИНГ', '#11161f', '#f59e0b', 768, 168);
    const sign = new THREE.Mesh(
      new THREE.BoxGeometry(6.4, 1.4, 0.18),
      new THREE.MeshStandardMaterial({ map: signTex, emissive: 0xffffff, emissiveMap: signTex, emissiveIntensity: 0.25, roughness: 0.35, metalness: 0.2 })
    );
    sign.position.set(0, 5.3, 6.26);
    this.group.add(sign);

    // Illuminated 3D ОТКРЫТО / ЗАКРЫТО marquee sign above the main garage entrance
    this.shopStatusOpenTex = createShopStatusSignTexture(true);
    this.shopStatusClosedTex = createShopStatusSignTexture(false);
    this.shopStatusMat = new THREE.MeshStandardMaterial({
      map: this.shopStatusOpenTex,
      emissive: 0x22c55e,
      emissiveMap: this.shopStatusOpenTex,
      emissiveIntensity: 1.55,
      roughness: 0.28,
    });
    const statusHousing = new THREE.Mesh(
      new THREE.BoxGeometry(2.36, 0.56, 0.14),
      darkSteelMat
    );
    statusHousing.position.set(0, 4.24, 6.26);
    this.group.add(statusHousing);
    const statusFace = new THREE.Mesh(new THREE.PlaneGeometry(2.24, 0.48), this.shopStatusMat);
    statusFace.position.set(0, 4.24, 6.34);
    this.group.add(statusFace);
    this.shopStatusGlare = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.warmGlareTex,
        color: 0x22c55e,
        blending: THREE.AdditiveBlending,
        transparent: true,
        opacity: 0.35,
        depthWrite: false,
      })
    );
    this.shopStatusGlare.position.set(0, 4.24, 6.55);
    this.shopStatusGlare.scale.set(2.8, 0.95, 1);
    this.group.add(this.shopStatusGlare);

    // Warm facade wall sconces flanking the main garage door
    [-3.95, 3.95].forEach((lx) => {
      const fixture = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.32, 0.2), darkSteelMat);
      fixture.position.set(lx, 4.05, 6.22);
      this.group.add(fixture);
      const bulb = new THREE.Mesh(
        new THREE.BoxGeometry(0.18, 0.14, 0.12),
        new THREE.MeshStandardMaterial({ color: 0xfff7ed, emissive: 0xfde68a, emissiveIntensity: 0.25 })
      );
      bulb.position.set(lx, 3.96, 6.26);
      this.group.add(bulb);
      this.garageEntryBulbs.push(bulb);

      const pt = new THREE.PointLight(0xffdca8, 0, 14, 1.5);
      pt.position.set(lx, 3.8, 6.85);
      this.group.add(pt);
      this.garageEntryLights.push(pt);
    });

    // ===== PITCHED INDUSTRIAL SKYLIGHT ROOF WITH CASTING TRUSSES =====
    const roofY = 5.8;
    const ridgeY = 8.0;
    const roofLen = 14.8;
    const halfSpan = 8.4;
    const slopeLen = Math.hypot(halfSpan, ridgeY - roofY);
    const slopeAngle = Math.atan2(ridgeY - roofY, halfSpan);

    // Solid gable end triangles (back & front)
    const gableShape = new THREE.Shape();
    gableShape.moveTo(-halfSpan, 0);
    gableShape.lineTo(halfSpan, 0);
    gableShape.lineTo(0, ridgeY - roofY);
    gableShape.closePath();
    const gableGeo = new THREE.ExtrudeGeometry(gableShape, { depth: 0.35, bevelEnabled: false });
    const backGable = new THREE.Mesh(gableGeo, wallMat);
    backGable.position.set(0, roofY, -8.15);
    this.group.add(backGable);

    const frontGable = new THREE.Mesh(gableGeo, wallMat);
    frontGable.position.set(0, roofY, 5.85);
    this.group.add(frontGable);

    // Skylight glass panels (tinted & framed so roof reads solidly overhead)
    const skylightGlassMat = this.baySkylightMat;
    [-1, 1].forEach((side) => {
      const glassSlope = new THREE.Mesh(new THREE.PlaneGeometry(slopeLen, roofLen), skylightGlassMat);
      glassSlope.position.set(side * (halfSpan / 2), (roofY + ridgeY) / 2, -1);
      glassSlope.rotation.x = -Math.PI / 2;
      glassSlope.rotation.y = side * slopeAngle;
      // Note: castShadow FALSE on glass so sunlight pours right into the garage!
      glassSlope.castShadow = false;
      this.group.add(glassSlope);

      // Steel Roof Mullions & Purlins (castShadow TRUE => gorgeous crisscrossing skylight shadows on floor!)
      for (let z = -7.5; z <= 5.5; z += 2.6) {
        const rafter = new THREE.Mesh(new THREE.BoxGeometry(slopeLen, 0.22, 0.16), steelMat);
        rafter.position.set(side * (halfSpan / 2), (roofY + ridgeY) / 2 - 0.06, z);
        rafter.rotation.z = -side * slopeAngle;
        rafter.castShadow = true;
        this.group.add(rafter);
      }
      for (let t = 0.2; t <= 0.85; t += 0.22) {
        const px = side * halfSpan * t;
        const py = ridgeY - (ridgeY - roofY) * t;
        const purlin = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, roofLen), steelMat);
        purlin.position.set(px, py - 0.08, -1);
        purlin.castShadow = true;
        this.group.add(purlin);
      }
    });

    // Horizontal Tie Beams & Round HVAC Exhaust Ducting Pipes overhead
    [-6.2, -1.2, 3.6].forEach((tz) => {
      const beam = new THREE.Mesh(new THREE.BoxGeometry(16.0, 0.2, 0.18), steelMat);
      beam.position.set(0, 5.75, tz);
      beam.castShadow = true;
      this.group.add(beam);
    });
    const ductMat = new THREE.MeshStandardMaterial({ color: 0x6b7280, metalness: 0.72, roughness: 0.36 });
    [-2.5, 2.2].forEach((dx) => {
      const duct = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 14.2, 16), ductMat);
      duct.rotation.x = Math.PI / 2;
      duct.position.set(dx, 6.25, -1);
      duct.castShadow = true;
      this.group.add(duct);
    });

    // Suspended Industrial Fluorescent Light Fixtures on Rods (raised clear of inspection cameras)
    [-3.4, 0.0].forEach((lx) => {
      [-3.8, 1.4].forEach((lz) => {
        const housing = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.1, 2.5), darkSteelMat);
        housing.position.set(lx, 5.42, lz);
        this.group.add(housing);
        const stripMat = new THREE.MeshStandardMaterial({
          color: 0xffffff,
          emissive: 0xfff8eb,
          emissiveIntensity: 1.65,
          roughness: 0.15,
        });
        const strip = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.06, 2.38), stripMat);
        strip.position.set(lx, 5.35, lz);
        this.group.add(strip);
        this.studioLedStrips.push(strip);
        // Overhead soft additive glare halo sprite for realistic light bloom
        const ledHalo = new THREE.Sprite(
          new THREE.SpriteMaterial({
            map: this.warmGlareTex,
            blending: THREE.AdditiveBlending,
            transparent: true,
            opacity: 0.44,
            depthWrite: false,
          })
        );
        ledHalo.position.set(lx, 5.28, lz);
        ledHalo.scale.set(3.2, 2.2, 1);
        this.group.add(ledHalo);
        this.ledGlareSprites.push(ledHalo);
        // Suspension rods
        [-0.95, 0.95].forEach((rz) => {
          const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.36, 6), steelMat);
          rod.position.set(lx, 5.62, lz + rz);
          this.group.add(rod);
        });
      });
    });

    // Soft diagonal skylight sun shafts inside Bay #1 (fade at night & in rain)
    [-2.4, 0.8].forEach((sx, idx) => {
      const shaft = new THREE.Mesh(
        new THREE.PlaneGeometry(3.2, 6.8),
        new THREE.MeshBasicMaterial({
          map: this.sunShaftTex,
          blending: THREE.AdditiveBlending,
          transparent: true,
          opacity: 0.18,
          depthWrite: false,
          side: THREE.DoubleSide,
        })
      );
      shaft.position.set(sx, 3.1, -1.2 + idx * 1.4);
      shaft.rotation.z = -0.32;
      shaft.rotation.y = 0.25;
      this.group.add(shaft);
      this.sunShaftMeshes.push(shaft);
    });

    // Interior lights (balanced warm glow without harsh specular blowout on floor)
    const mainBayLight = new THREE.PointLight(0xfff4e0, 14, 24, 1.7);
    mainBayLight.position.set(-0.5, 4.7, -1.2);
    this.group.add(mainBayLight);
    this.studioLedLights.push(mainBayLight);

    const loftWorkLight = new THREE.PointLight(0xffe4b8, 11, 12, 1.75);
    loftWorkLight.position.set(6.0, 2.5, -2.5);
    this.group.add(loftWorkLight);
    this.studioLedLights.push(loftWorkLight);

    // ===== WOODEN MEZZANINE STORAGE LOFT (Right side, like screenshot!) =====
    const loftGroup = new THREE.Group();
    const loftDeckY = 2.95;
    // Platform deck
    const loftDeck = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.18, 9.8), timberMat);
    loftDeck.position.set(5.9, loftDeckY, -3.0);
    loftDeck.castShadow = true;
    loftDeck.receiveShadow = true;
    loftGroup.add(loftDeck);

    // Heavy Timber Support Posts + Diagonal Knee Braces
    [-7.4, -3.0, 1.4].forEach((pz) => {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.22, loftDeckY, 0.22), timberMat);
      post.position.set(3.95, loftDeckY / 2, pz);
      post.castShadow = true;
      post.receiveShadow = true;
      loftGroup.add(post);

      const brace = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.9, 0.14), timberMat);
      brace.position.set(4.25, loftDeckY - 0.38, pz);
      brace.rotation.z = -0.68;
      loftGroup.add(brace);
    });

    // Under-loft warm fluorescent tube light
    const loftTube = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.06, 2.8),
      new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff0cc, emissiveIntensity: 1.8 })
    );
    loftTube.position.set(5.8, loftDeckY - 0.12, -2.4);
    loftGroup.add(loftTube);
    const loftHalo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.warmGlareTex,
        blending: THREE.AdditiveBlending,
        transparent: true,
        opacity: 0.38,
        depthWrite: false,
      })
    );
    loftHalo.position.set(5.8, loftDeckY - 0.18, -2.4);
    loftHalo.scale.set(2.8, 1.8, 1);
    loftGroup.add(loftHalo);
    this.ledGlareSprites.push(loftHalo);

    // Stacked Cardboard Parts Boxes on Top of Mezzanine Loft!
    const boxMat = new THREE.MeshStandardMaterial({ map: boxTex, roughness: 0.9 });
    const boxCoords: [number, number, number, number, number, number][] = [
      [6.4, loftDeckY + 0.45, -6.5, 0.95, 0.72, 0.85],
      [6.3, loftDeckY + 1.15, -6.4, 0.82, 0.68, 0.78],
      [6.4, loftDeckY + 1.78, -6.45, 0.7, 0.58, 0.7],
      [5.2, loftDeckY + 0.45, -5.8, 0.88, 0.72, 0.8],
      [5.1, loftDeckY + 1.1, -5.85, 0.72, 0.6, 0.7],
      [6.2, loftDeckY + 0.45, -4.6, 1.0, 0.74, 0.9],
      [6.1, loftDeckY + 1.16, -4.5, 0.86, 0.68, 0.82],
      [6.4, loftDeckY + 0.42, -3.2, 0.9, 0.68, 0.9],
      [5.2, loftDeckY + 0.38, -2.6, 0.76, 0.58, 0.76],
      [6.4, loftDeckY + 0.48, -1.6, 0.98, 0.78, 0.86],
      [6.3, loftDeckY + 1.2, -1.5, 0.78, 0.65, 0.72],
      [5.1, loftDeckY + 0.38, -0.4, 0.82, 0.6, 0.76],
      [6.4, loftDeckY + 0.44, 0.4, 0.92, 0.72, 0.88],
      [6.2, loftDeckY + 1.1, 0.5, 0.74, 0.58, 0.74],
    ];
    boxCoords.forEach(([bx, by, bz, bw, bh, bd], i) => {
      const box = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), boxMat);
      box.position.set(bx, by, bz);
      box.rotation.y = ((i * 7) % 5 - 2) * 0.08;
      box.receiveShadow = true;
      loftGroup.add(box);
    });
    this.group.add(loftGroup);

    // ===== UNDER-LOFT WORKBENCH, PEGBOARD, SHELVES & COLORFUL OIL BOTTLES =====
    const bench = new THREE.Group();
    bench.position.set(6.9, 0, -2.4);
    const benchTop = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.1, 3.2), timberMat);
    benchTop.position.y = 0.92;
    benchTop.castShadow = true;
    benchTop.receiveShadow = true;
    bench.add(benchTop);
    const benchCabinet = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.86, 1.5), redMat);
    benchCabinet.position.set(0, 0.43, 0.6);
    benchCabinet.castShadow = true;
    bench.add(benchCabinet);
    const benchLeg = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.86, 0.15), darkSteelMat);
    benchLeg.position.set(0, 0.43, -1.2);
    bench.add(benchLeg);
    // Double-sided 3D framed pegboard bolted to the back edge of the workbench (visible from all 360°)
    const pegGroup = new THREE.Group();
    pegGroup.position.set(0.48, 0, 0);
    pegGroup.rotation.y = -Math.PI / 2;

    const pegMat = new THREE.MeshStandardMaterial({
      map: pegTex,
      color: 0xe6ebf0,
      roughness: 0.62,
      metalness: 0.22,
    });
    const pegPanel = new THREE.Mesh(
      new THREE.BoxGeometry(2.8, 1.1, 0.05),
      [darkSteelMat, darkSteelMat, darkSteelMat, darkSteelMat, pegMat, pegMat]
    );
    pegPanel.position.set(0, 1.66, 0);
    pegPanel.castShadow = true;
    pegPanel.receiveShadow = true;
    pegGroup.add(pegPanel);

    // Outer steel frame enclosing all 4 edges so the board has real depth from every angle
    const frameTop = new THREE.Mesh(new THREE.BoxGeometry(2.92, 0.065, 0.085), darkSteelMat);
    frameTop.position.set(0, 2.24, 0);
    frameTop.castShadow = true;
    pegGroup.add(frameTop);

    const frameBot = new THREE.Mesh(new THREE.BoxGeometry(2.92, 0.065, 0.085), darkSteelMat);
    frameBot.position.set(0, 1.08, 0);
    frameBot.castShadow = true;
    pegGroup.add(frameBot);

    [-1.43, 1.43].forEach((fx) => {
      const frameSide = new THREE.Mesh(new THREE.BoxGeometry(0.065, 1.1, 0.085), darkSteelMat);
      frameSide.position.set(fx, 1.66, 0);
      frameSide.castShadow = true;
      pegGroup.add(frameSide);
    });

    // Small double-sided tool tray lip along the bottom edge
    const pegTray = new THREE.Mesh(new THREE.BoxGeometry(2.76, 0.03, 0.16), darkSteelMat);
    pegTray.position.set(0, 1.1, 0);
    pegTray.receiveShadow = true;
    pegGroup.add(pegTray);

    // Sturdy vertical steel stanchion legs & bolted flanges anchored into the bench top (y = 0.97)
    [-1.18, 1.18].forEach((lx) => {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.07, 1.3, 0.075), darkSteelMat);
      post.position.set(lx, 1.62, 0);
      post.castShadow = true;
      pegGroup.add(post);

      const flange = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.03, 0.2), darkSteelMat);
      flange.position.set(lx, 0.985, 0);
      flange.receiveShadow = true;
      pegGroup.add(flange);
    });

    bench.add(pegGroup);

    this.registerInteractive(
      pegPanel,
      'workbench',
      'Рабочий стол и верстак',
      'Инструменты и расходники',
      'E / ЛКМ — открыть инвентарь'
    );
    this.registerInteractive(
      benchCabinet,
      'workbench',
      'Рабочий стол и верстак',
      'Инструменты и расходники',
      'E / ЛКМ — открыть инвентарь'
    );
    this.registerInteractive(
      benchTop,
      'workbench',
      'Рабочий стол и верстак',
      'Инструменты и расходники',
      'E / ЛКМ — открыть инвентарь'
    );
    this.group.add(bench);

    // Metal Shelving Rack packed with colorful oil bottles & green crates
    const shelfGroup = new THREE.Group();
    shelfGroup.position.set(5.4, 0, -6.9);
    const shelfMat = new THREE.MeshStandardMaterial({ color: 0x3b424c, metalness: 0.6, roughness: 0.5 });
    [0.12, 0.75, 1.38, 2.0].forEach((sy) => {
      const plank = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.05, 0.72), shelfMat);
      plank.position.y = sy;
      shelfGroup.add(plank);
    });
    [[-1.06, -0.32], [1.06, -0.32], [-1.06, 0.32], [1.06, 0.32]].forEach(([px, pz]) => {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.1, 0.06), shelfMat);
      post.position.set(px, 1.05, pz);
      shelfGroup.add(post);
    });
    // Colorful bottles/jugs/crates
    const bottleColors = [0xf59e0b, 0x2563eb, 0xdc2626, 0x10b981, 0xe2e8f0, 0x7c3aed];
    for (let s = 0; s < 3; s++) {
      for (let b = 0; b < 5; b++) {
        const bottle = new THREE.Mesh(
          new THREE.BoxGeometry(0.18, 0.28 + (b % 2) * 0.06, 0.16),
          new THREE.MeshStandardMaterial({ color: bottleColors[(s * 5 + b) % bottleColors.length], roughness: 0.38 })
        );
        bottle.position.set(-0.8 + b * 0.38, 0.29 + s * 0.63, 0.05);
        shelfGroup.add(bottle);
      }
    }
    this.registerInteractive(
      shelfGroup,
      'parts_cabinet',
      'Стеллаж с запчастями',
      'Масла, фильтры, жидкости',
      'E / ЛКМ — открыть магазин'
    );
    this.group.add(shelfGroup);

    // Red rolling tool cart near lift
    const cart = new THREE.Group();
    cart.position.set(-3.1, 0, 1.6);
    const cartBody = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.95, 0.56), redMat);
    cartBody.position.y = 0.56;
    cartBody.castShadow = true;
    cart.add(cartBody);
    for (let d = 0; d < 4; d++) {
      const handle = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.04, 0.04), steelMat);
      handle.position.set(0, 0.26 + d * 0.18, 0.30);
      cart.add(handle);
    }
    [[-0.38, -0.2], [0.38, -0.2], [-0.38, 0.2], [0.38, 0.2]].forEach(([wx, wz]) => {
      const wheel = new THREE.Mesh(
        new THREE.CylinderGeometry(0.08, 0.08, 0.05, 12),
        new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.9 })
      );
      wheel.rotation.x = Math.PI / 2;
      wheel.position.set(wx, 0.08, wz);
      cart.add(wheel);
    });
    this.registerInteractive(
      cartBody,
      'tool_cart',
      'Инструментальная тележка',
      'Ключи, гайковёрты и тестеры',
      'E / ЛКМ — открыть инвентарь'
    );
    this.group.add(cart);

    // Diagnostic Computer Stand
    const diagStand = new THREE.Group();
    diagStand.position.set(-4.3, 0, -3.5);
    const standBase = new THREE.Mesh(new THREE.BoxGeometry(0.85, 1.05, 0.65), darkSteelMat);
    standBase.position.y = 0.525;
    standBase.castShadow = true;
    diagStand.add(standBase);
    const screenFrame = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.54, 0.08), darkSteelMat);
    screenFrame.position.set(0, 1.42, -0.1);
    screenFrame.rotation.x = -0.18;
    diagStand.add(screenFrame);
    const screenTex = createDiagnosticScreenTexture();
    const screenFace = new THREE.Mesh(
      new THREE.PlaneGeometry(0.74, 0.46),
      new THREE.MeshStandardMaterial({ map: screenTex, emissiveMap: screenTex, emissive: 0xffffff, emissiveIntensity: 0.85 })
    );
    screenFace.position.set(0, 1.42, -0.055);
    screenFace.rotation.x = -0.18;
    diagStand.add(screenFace);
    this.registerInteractive(
      standBase,
      'diagnostic_pc',
      'Диагностический компьютер',
      'OBD-II сканер неисправностей',
      'E / ЛКМ — запустить диагностику'
    );
    this.registerInteractive(
      screenFace,
      'diagnostic_pc',
      'Диагностический компьютер',
      'OBD-II сканер неисправностей',
      'E / ЛКМ — запустить диагностику'
    );
    this.group.add(diagStand);

    // Air Compressor
    const compressor = new THREE.Group();
    compressor.position.set(6.8, 0, -4.5);
    const tank = new THREE.Mesh(
      new THREE.CylinderGeometry(0.26, 0.26, 0.95, 16),
      new THREE.MeshStandardMaterial({ color: 0x0284c7, metalness: 0.65, roughness: 0.3 })
    );
    tank.rotation.z = Math.PI / 2;
    tank.position.y = 0.45;
    tank.castShadow = true;
    compressor.add(tank);
    const pump = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.36, 0.34), darkSteelMat);
    pump.position.y = 0.85;
    compressor.add(pump);
    this.registerInteractive(
      tank,
      'compressor',
      'Воздушный компрессор',
      'Питание пневмоинструмента (8 бар)',
      'E / ЛКМ — открыть улучшения'
    );
    this.group.add(compressor);

    // Iconic Yellow Two-Post Hydraulic Lift #1!
    this.lifts.push(this.createLift(0, 0, -1.2));

    // Helper to build a full service bay extension (floor, markings, drain, walls, portal, roof, light, props)
    const buildBayExtension = (
      bayCenterX: number,
      bayWidth: number,
      bayNumber: number,
      signTitle: string,
      signSub: string,
      accentHex: string,
      cartColor: number
    ) => {
      const g = new THREE.Group();
      g.visible = false;

      const bayStartX = bayCenterX - bayWidth / 2;
      const extFloorTex = this.getWorldAlignedBayTexture(
        this.extFloorTexCache,
        'starter',
        floorMaps,
        bayStartX,
        bayWidth,
        4.0,
        4.0
      );
      const extFloorMat = new THREE.MeshStandardMaterial({
        map: extFloorTex,
        roughness: 0.86,
        metalness: 0.04,
        envMapIntensity: 0.44,
      });
      this.extFloorEntries.push({ mat: extFloorMat, bayStartX, bayWidth });
      const extFloor = new THREE.Mesh(new THREE.BoxGeometry(bayWidth, 0.12, 14.4), extFloorMat);
      extFloor.position.set(bayCenterX, -0.02, -1);
      extFloor.receiveShadow = true;
      g.add(extFloor);

      // Painted bay rectangle lines & drainage grate
      [-1.85, 1.85].forEach((ox) => {
        const strip = new THREE.Mesh(new THREE.PlaneGeometry(0.11, 6.6), whiteLineMat);
        strip.rotation.x = -Math.PI / 2;
        strip.position.set(bayCenterX + ox, 0.048, -1.2);
        g.add(strip);
      });
      [-4.5, 2.1].forEach((oz) => {
        const cross = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 0.11), whiteLineMat);
        cross.rotation.x = -Math.PI / 2;
        cross.position.set(bayCenterX, 0.0485, oz);
        g.add(cross);
      });
      const extDrain = new THREE.Mesh(new THREE.PlaneGeometry(bayWidth - 0.6, 0.28), drainMat);
      extDrain.rotation.x = -Math.PI / 2;
      extDrain.position.set(bayCenterX, 0.0465, -1.2);
      extDrain.receiveShadow = true;
      g.add(extDrain);

      // Back wall with world-aligned seamless UV mapping matching Bay #1
      const extWallTex = this.getWorldAlignedBayTexture(
        this.extWallTexCache,
        'starter',
        starterWallTex,
        bayStartX,
        bayWidth,
        8.0,
        1.0
      );
      const extWallMat = new THREE.MeshStandardMaterial({
        map: extWallTex,
        roughness: 0.9,
        metalness: 0.04,
      });
      this.extWallEntries.push({ mat: extWallMat, bayStartX, bayWidth });
      const extBack = new THREE.Mesh(new THREE.BoxGeometry(bayWidth, 5.8, 0.4), extWallMat);
      extBack.position.set(bayCenterX, 2.9, -8);
      extBack.castShadow = true;
      extBack.receiveShadow = true;
      g.add(extBack);

      // Front portal with wide open bay entrance so AI mechanics & cars are clearly visible!
      const pillarW = 0.85;
      const sideX = bayWidth / 2 - pillarW / 2;
      [-sideX, sideX].forEach((ox) => {
        const pillar = new THREE.Mesh(new THREE.BoxGeometry(pillarW, 5.8, 0.42), wallMat);
        pillar.position.set(bayCenterX + ox, 2.9, 6);
        pillar.castShadow = true;
        pillar.receiveShadow = true;
        g.add(pillar);
      });
      const extLintel = new THREE.Mesh(new THREE.BoxGeometry(bayWidth, 1.9, 0.44), wallMat);
      extLintel.position.set(bayCenterX, 4.85, 6);
      extLintel.castShadow = true;
      g.add(extLintel);

      // Side vertical guide tracks, interior roller drum, and animated sectional door for extra bay
      [-2.24, 2.24].forEach((tx) => {
        const track = new THREE.Mesh(new THREE.BoxGeometry(0.1, 3.9, 0.22), darkSteelMat);
        track.position.set(bayCenterX + tx, 1.95, 5.95);
        g.add(track);
      });
      const extDrum = new THREE.Mesh(new THREE.BoxGeometry(4.78, 0.44, 0.42), darkSteelMat);
      extDrum.position.set(bayCenterX, 4.16, 5.68);
      g.add(extDrum);
      const extDoor = new THREE.Mesh(new THREE.BoxGeometry(4.62, 3.85, 0.16), this.doorMat);
      extDoor.position.set(bayCenterX, 2.0, 5.95);
      extDoor.castShadow = true;
      this.registerInteractive(
        extDoor,
        'garage_door',
        'Ворота гаража',
        'Подъёмные секционные ворота',
        'E / ЛКМ — открыть или закрыть'
      );
      g.add(extDoor);
      this.extraBayDoors.push(extDoor);

      // Bay sign above portal
      const baySignTex = createSignTexture(signTitle, signSub, '#0f172a', accentHex);
      const baySign = new THREE.Mesh(
        new THREE.BoxGeometry(4.4, 1.05, 0.16),
        new THREE.MeshStandardMaterial({ map: baySignTex, roughness: 0.35, metalness: 0.2 })
      );
      baySign.position.set(bayCenterX, 5.05, 6.26);
      g.add(baySign);

      // Accent stripe along back interior wall
      const accentMat = new THREE.MeshStandardMaterial({
        color: accentHex,
        emissive: accentHex,
        emissiveIntensity: 0.55,
      });
      this.accentStripeMats.push(accentMat);
      const accentStrip = new THREE.Mesh(
        new THREE.BoxGeometry(bayWidth - 0.1, 0.18, 0.08),
        accentMat
      );
      accentStrip.position.set(bayCenterX, 3.6, -7.76);
      g.add(accentStrip);

      // Roof deck with framed skylight atrium, mullions, rafters & flush front fascia (zero inter-bay overlap)
      const extRoofL = new THREE.Mesh(new THREE.BoxGeometry(bayWidth, 0.34, 4.6), this.bayRoofMat);
      extRoofL.position.set(bayCenterX, 5.92, -5.8);
      g.add(extRoofL);
      const extRoofF = new THREE.Mesh(new THREE.BoxGeometry(bayWidth, 0.34, 4.6), this.bayRoofMat);
      extRoofF.position.set(bayCenterX, 5.92, 3.8);
      g.add(extRoofF);
      // Front fascia cap trim flush with adjacent bay roofs
      const frontFascia = new THREE.Mesh(new THREE.BoxGeometry(bayWidth, 0.36, 0.24), darkSteelMat);
      frontFascia.position.set(bayCenterX, 5.98, 6.18);
      g.add(frontFascia);
      const extSkylight = new THREE.Mesh(
        new THREE.PlaneGeometry(bayWidth, 5.0),
        this.baySkylightMat
      );
      extSkylight.rotation.x = -Math.PI / 2;
      extSkylight.position.set(bayCenterX, 5.88, -1.0);
      g.add(extSkylight);
      // Longitudinal & transverse mullions so ceiling lights clearly mount to a framed roof
      [-2.2, 0, 2.2].forEach((mx) => {
        const rafter = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.18, 5.4), darkSteelMat);
        rafter.position.set(bayCenterX + mx, 5.82, -1.0);
        g.add(rafter);
      });
      [-2.6, -1.0, 0.6].forEach((mz) => {
        const purlin = new THREE.Mesh(new THREE.BoxGeometry(bayWidth, 0.12, 0.12), steelMat);
        purlin.position.set(bayCenterX, 5.84, mz);
        g.add(purlin);
      });
      [-6.2, -1.2, 3.6].forEach((tz) => {
        const beam = new THREE.Mesh(new THREE.BoxGeometry(bayWidth, 0.22, 0.18), steelMat);
        beam.position.set(bayCenterX, 5.72, tz);
        beam.castShadow = true;
        g.add(beam);
      });

      // Overhead LED fixtures & interior bay light
      [-3.6, 1.4].forEach((lz) => {
        const housing = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.1, 2.4), darkSteelMat);
        housing.position.set(bayCenterX, 5.45, lz);
        g.add(housing);
        const strip = new THREE.Mesh(
          new THREE.BoxGeometry(0.24, 0.06, 2.28),
          new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xfff8eb, emissiveIntensity: 1.75, roughness: 0.15 })
        );
        strip.position.set(bayCenterX, 5.38, lz);
        g.add(strip);
        this.studioLedStrips.push(strip);
        const bayHalo = new THREE.Sprite(
          new THREE.SpriteMaterial({
            map: this.coolGlareTex,
            blending: THREE.AdditiveBlending,
            transparent: true,
            opacity: 0.42,
            depthWrite: false,
          })
        );
        bayHalo.position.set(bayCenterX, 5.30, lz);
        bayHalo.scale.set(3.1, 2.0, 1);
        g.add(bayHalo);
        this.ledGlareSprites.push(bayHalo);
      });
      const bayShaft = new THREE.Mesh(
        new THREE.PlaneGeometry(3.0, 6.6),
        new THREE.MeshBasicMaterial({
          map: this.sunShaftTex,
          blending: THREE.AdditiveBlending,
          transparent: true,
          opacity: 0.14,
          depthWrite: false,
          side: THREE.DoubleSide,
        })
      );
      bayShaft.position.set(bayCenterX + 0.3, 3.0, -1.0);
      bayShaft.rotation.z = -0.32;
      bayShaft.rotation.y = 0.2;
      g.add(bayShaft);
      this.sunShaftMeshes.push(bayShaft);
      const bayLight = new THREE.PointLight(0xf3f7ff, 13, 18, 1.7);
      bayLight.position.set(bayCenterX, 4.7, -1.2);
      bayLight.visible = false;
      g.add(bayLight);
      this.studioLedLights.push(bayLight);
      this.bayLights.push(bayLight);

      // Spare tire rack on back wall (grounded with steel legs, cradle rails & wall brackets)
      const rack = new THREE.Group();
      rack.position.set(bayCenterX - 1.3, 0, -7.2);
      const rackMat = new THREE.MeshStandardMaterial({ color: 0x374151, metalness: 0.6, roughness: 0.5 });
      const rackBarF = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.06, 0.06), rackMat);
      rackBarF.position.set(0, 0.85, 0.19);
      rackBarF.castShadow = true;
      rack.add(rackBarF);
      const rackBarB = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.06, 0.06), rackMat);
      rackBarB.position.set(0, 0.85, -0.19);
      rackBarB.castShadow = true;
      rack.add(rackBarB);
      const rackDeck = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.03, 0.42), rackMat);
      rackDeck.position.set(0, 0.83, 0);
      rack.add(rackDeck);
      // Four vertical legs grounded to the garage floor + side retention rails
      [[-1.07, -0.19], [1.07, -0.19], [-1.07, 0.19], [1.07, 0.19]].forEach(([lx, lz]) => {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.28, 0.06), rackMat);
        leg.position.set(lx, 0.64, lz);
        leg.castShadow = true;
        rack.add(leg);
      });
      [-1.07, 1.07].forEach((sx) => {
        const sideCross = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.05, 0.44), rackMat);
        sideCross.position.set(sx, 1.25, 0);
        rack.add(sideCross);
        // Wall anchor bracket connecting back posts to back wall (z = -7.78)
        const bracket = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.42), rackMat);
        bracket.position.set(sx, 1.08, -0.4);
        rack.add(bracket);
      });
      for (let t = 0; t < 4; t++) {
        const tire = new THREE.Mesh(
          new THREE.TorusGeometry(0.28, 0.11, 8, 16),
          new THREE.MeshStandardMaterial({ color: 0x16181d, roughness: 0.88 })
        );
        tire.rotation.y = Math.PI / 2;
        tire.position.set(-0.75 + t * 0.5, 1.15, 0);
        tire.castShadow = true;
        rack.add(tire);
      }
      g.add(rack);

      // Tool cabinet beside bay (grounded on 4 caster wheels)
      const extCart = new THREE.Mesh(
        new THREE.BoxGeometry(0.95, 0.92, 0.54),
        new THREE.MeshStandardMaterial({ color: cartColor, metalness: 0.48, roughness: 0.34 })
      );
      extCart.position.set(bayCenterX + 1.8, 0.52, -6.9);
      extCart.castShadow = true;
      g.add(extCart);
      const wheelMat = new THREE.MeshStandardMaterial({ color: 0x1a1e24, roughness: 0.85 });
      [[-0.38, -0.2], [0.38, -0.2], [-0.38, 0.2], [0.38, 0.2]].forEach(([wx, wz]) => {
        const caster = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.04, 10), wheelMat);
        caster.rotation.x = Math.PI / 2;
        caster.position.set(bayCenterX + 1.8 + wx, 0.055, -6.9 + wz);
        g.add(caster);
      });

      // Overhead bay number plaque on back wall
      const numTex = createSignTexture(`БОКС #${bayNumber}`, 'ПОДЪЁМНИК ДЛЯ МЕХАНИКА', '#111827', accentHex);
      const numPlaque = new THREE.Mesh(
        new THREE.BoxGeometry(2.8, 0.85, 0.1),
        new THREE.MeshStandardMaterial({ map: numTex, roughness: 0.4 })
      );
      numPlaque.position.set(bayCenterX, 4.45, -7.72);
      g.add(numPlaque);

      this.group.add(g);
      return g;
    };

    // Expanded Bay #2 (for "Двойной автосервис" — x = 8.0 .. 14.2)
    this.expandedBayGroup = buildBayExtension(11.1, 6.2, 2, 'БОКС 2 · СЕРВИС', 'МЕХАНИК · ТО', '#38bdf8', 0x0284c7);

    // Expanded Bay #3 (for "Автоцентр Профи" — x = 14.2 .. 20.4)
    this.bay3Group = buildBayExtension(17.3, 6.2, 3, 'БОКС 3 · ПРОФИ', 'МЕХАНИК · РЕМОНТ', '#10b981', 0x059669);

    // Expanded Bay #4 (for "Тюнинг-ателье Апекс" — x = 20.4 .. 26.6)
    this.bay4Group = buildBayExtension(23.5, 6.2, 4, 'БОКС 4 · АПЕКС', 'ТЮНИНГ · СПОРТ', '#f43f5e', 0xe11d48);

    // Expanded Bay #5 (for "Мега-Автоцентр Гранд" — x = 26.6 .. 32.8)
    this.bay5Group = buildBayExtension(29.7, 6.2, 5, 'БОКС 5 · ГРАНД', 'ФЛАГМАН · ТО', '#a855f7', 0x7c3aed);

    // Lift #2..#5 cleanly inside Bays #2..#5
    [
      [1, 11.1],
      [2, 17.3],
      [3, 23.5],
      [4, 29.7],
    ].forEach(([idx, lx]) => {
      const lift = this.createLift(idx, lx, -1.2);
      lift.group.visible = false;
      this.lifts.push(lift);
    });
  }

  private createLift(index: number, x: number, z: number): LiftRig {
    const group = new THREE.Group();
    group.position.set(x, 0, z);

    const liftDecalTex = createLiftDecalTexture();
    const yellowPostMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      map: liftDecalTex,
      metalness: 0.38,
      roughness: 0.32,
    });
    const yellowArmMat = new THREE.MeshStandardMaterial({
      color: 0xeab308,
      metalness: 0.42,
      roughness: 0.34,
    });
    this.liftPostMats.push(yellowPostMat);
    this.liftArmMats.push(yellowArmMat);
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x1a1e24, metalness: 0.68, roughness: 0.46 });
    const motorMat = new THREE.MeshStandardMaterial({ color: 0xd1d5db, metalness: 0.8, roughness: 0.28 });

    [-1.68, 1.68].forEach((px) => {
      // Heavy bolted baseplate
      const base = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.08, 0.72), yellowArmMat);
      base.position.set(px, 0.04, 0);
      group.add(base);

      // Anchor bolts
      [[-0.26, -0.28], [0.26, -0.28], [-0.26, 0.28], [0.26, 0.28]].forEach(([bx, bz]) => {
        const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.05, 6), darkMat);
        bolt.position.set(px + bx, 0.1, bz);
        group.add(bolt);
      });

      // Iconic Yellow GRUNTWERKZ Vertical Column
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.28, 3.8, 0.32), yellowPostMat);
      post.position.set(px, 1.9, 0);
      post.castShadow = true;
      post.receiveShadow = true;
      this.registerInteractive(
        post,
        `lift_${index}`,
        `Подъёмник GRUNTWERKZ #${index + 1}`,
        'Гидравлический двухстоечный подъёмник',
        'E / ЛКМ — управлять подъёмником'
      );
      group.add(post);
    });

    // Overhead hydraulic hose crossbar
    const topBar = new THREE.Mesh(new THREE.BoxGeometry(3.62, 0.16, 0.2), yellowArmMat);
    topBar.position.set(0, 3.72, 0);
    group.add(topBar);

    // Hydraulic pump cylinder & fluid tank on left post (matches screenshot!)
    const pumpMotor = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.42, 12), darkMat);
    pumpMotor.position.set(-1.92, 2.38, 0.05);
    group.add(pumpMotor);

    const fluidTank = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.38, 0.22), motorMat);
    fluidTank.position.set(-1.92, 1.98, 0.05);
    group.add(fluidTank);

    const ctrlBox = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.34, 0.18), motorMat);
    ctrlBox.position.set(-1.92, 1.38, 0.12);
    this.registerInteractive(
      ctrlBox,
      `lift_${index}`,
      `Пульт подъёмника #${index + 1}`,
      'Подъём / опускание автомобиля',
      'E / ЛКМ — поднять или опустить'
    );
    group.add(ctrlBox);

    // Heavy lifting carriages & swing arms tucked neatly UNDERNEATH chassis frame rails
    const carriageLeft = new THREE.Group();
    carriageLeft.position.set(-1.68, 0.08, 0);
    const armL1 = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.075, 0.11), darkMat);
    armL1.position.set(0.46, 0, 0.65);
    armL1.rotation.y = -0.45;
    carriageLeft.add(armL1);
    const armL2 = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.075, 0.11), darkMat);
    armL2.position.set(0.46, 0, -0.65);
    armL2.rotation.y = 0.45;
    carriageLeft.add(armL2);
    // Rubber lift pads
    [[0.85, 0.85], [0.85, -0.85]].forEach(([rx, rz]) => {
      const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.04, 12), darkMat);
      pad.position.set(rx, 0.05, rz);
      carriageLeft.add(pad);
    });
    group.add(carriageLeft);

    const carriageRight = new THREE.Group();
    carriageRight.position.set(1.68, 0.08, 0);
    const armR1 = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.075, 0.11), darkMat);
    armR1.position.set(-0.46, 0, 0.65);
    armR1.rotation.y = 0.45;
    carriageRight.add(armR1);
    const armR2 = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.075, 0.11), darkMat);
    armR2.position.set(-0.46, 0, -0.65);
    armR2.rotation.y = -0.45;
    carriageRight.add(armR2);
    [[-0.85, 0.85], [-0.85, -0.85]].forEach(([rx, rz]) => {
      const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.04, 12), darkMat);
      pad.position.set(rx, 0.05, rz);
      carriageRight.add(pad);
    });
    group.add(carriageRight);

    const vehicleMount = new THREE.Group();
    group.add(vehicleMount);

    this.group.add(group);
    return {
      index,
      x,
      z,
      group,
      carriageLeft,
      carriageRight,
      currentHeight: 0,
      targetHeight: 0,
      vehicleMount,
    };
  }

  private buildExteriorBuildings() {
    const hvacMatShared = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.55, metalness: 0.45 });
    const concretePlinthMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.88, metalness: 0.05 });
    const crateTexShared = createCardboardTexture(this.maxAniso);
    const crateMatShared = new THREE.MeshStandardMaterial({ map: crateTexShared, roughness: 0.86 });
    const darkFrameMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4, metalness: 0.55 });
    const warmWindowGlassMat = new THREE.MeshStandardMaterial({
      color: 0xbae6fd,
      emissive: 0xfef3c7,
      emissiveIntensity: 0.48,
      transparent: true,
      opacity: 0.42,
      roughness: 0.14,
      metalness: 0.35,
    });
    const warmBackMat = new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      emissive: 0xfde68a,
      emissiveIntensity: 0.34,
      roughness: 0.72,
    });

    const decorateSideStore = (
      parent: THREE.Group,
      interactiveId: string,
      title: string,
      subtitle: string,
      hint: string,
      accentHex: number,
      awningHex: number,
      signTitle: string,
      signSub: string,
      signAccent: string,
      isWarehouse: boolean
    ) => {
      // Concrete plinth
      const plinth = new THREE.Mesh(new THREE.BoxGeometry(9.6, 0.24, 9.6), concretePlinthMat);
      plinth.position.y = 0.12;
      plinth.receiveShadow = true;
      parent.add(plinth);

      // Main shell
      const body = new THREE.Mesh(
        new THREE.BoxGeometry(9, 4.4, 9),
        new THREE.MeshStandardMaterial({ color: isWarehouse ? 0x263241 : 0x232d3b, roughness: 0.72, metalness: 0.24 })
      );
      body.position.y = 2.4;
      body.castShadow = true;
      body.receiveShadow = true;
      this.registerInteractive(body, interactiveId, title, subtitle, hint);
      parent.add(body);

      // Parapet trim + rooftop HVAC
      const parapet = new THREE.Mesh(
        new THREE.BoxGeometry(9.35, 0.32, 9.35),
        new THREE.MeshStandardMaterial({ color: accentHex, roughness: 0.35, metalness: 0.45 })
      );
      parapet.position.y = 4.72;
      parent.add(parapet);
      const hvac = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.75, 1.2), hvacMatShared);
      hvac.position.set(isWarehouse ? -2.2 : 2.1, 5.2, -1.2);
      hvac.castShadow = true;
      parent.add(hvac);

      // Illuminated sign
      const sTex = createSignTexture(signTitle, signSub, '#0f172a', signAccent);
      const signMat = new THREE.MeshStandardMaterial({
        map: sTex,
        emissive: accentHex,
        emissiveMap: sTex,
        emissiveIntensity: 0.65,
        roughness: 0.3,
      });
      const sign = new THREE.Mesh(new THREE.BoxGeometry(7.2, 1.45, 0.24), signMat);
      sign.position.set(0, 3.85, 4.62);
      parent.add(sign);

      // Striped front awning
      const awning = new THREE.Mesh(
        new THREE.BoxGeometry(8.8, 0.14, 1.45),
        new THREE.MeshStandardMaterial({ color: awningHex, roughness: 0.45, metalness: 0.15 })
      );
      awning.position.set(0, 2.88, 5.12);
      awning.rotation.x = 0.22;
      awning.castShadow = true;
      parent.add(awning);
      for (let sx = -3.4; sx <= 3.4; sx += 1.36) {
        const stripe = new THREE.Mesh(
          new THREE.BoxGeometry(0.36, 0.16, 1.47),
          new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.5 })
        );
        stripe.position.set(sx, 2.89, 5.12);
        stripe.rotation.x = 0.22;
        parent.add(stripe);
      }

      // Glowing display windows + visible interior props (shelves/oil jugs or red tool chests/lift)
      [-2.2, 2.2].forEach((wx, wIdx) => {
        const back = new THREE.Mesh(new THREE.PlaneGeometry(3.1, 1.9), warmBackMat);
        back.position.set(wx, 1.45, 4.52);
        parent.add(back);

        if (isWarehouse) {
          const cols = [0xef4444, 0xf59e0b, 0x10b981, 0x3b82f6];
          for (let r = 0; r < 2; r++) {
            const shelf = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.06, 0.18), darkFrameMat);
            shelf.position.set(wx, 0.95 + r * 0.62, 4.54);
            parent.add(shelf);
            for (let b = 0; b < 4; b++) {
              const jug = new THREE.Mesh(
                new THREE.BoxGeometry(0.28, 0.36, 0.16),
                new THREE.MeshStandardMaterial({ color: cols[(b + r + wIdx) % cols.length], roughness: 0.35 })
              );
              jug.position.set(wx - 0.95 + b * 0.62, 1.18 + r * 0.62, 4.56);
              parent.add(jug);
            }
          }
        } else {
          const miniPostMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.4, roughness: 0.3 });
          [-0.6, 0.6].forEach((px) => {
            const mp = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.5, 0.16), miniPostMat);
            mp.position.set(wx + px, 1.25, 4.56);
            parent.add(mp);
          });
          const chest = new THREE.Mesh(
            new THREE.BoxGeometry(0.75, 0.65, 0.25),
            new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.35, metalness: 0.3 })
          );
          chest.position.set(wx, 0.85, 4.58);
          parent.add(chest);
        }

        const glass = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.0, 0.06), warmWindowGlassMat);
        glass.position.set(wx, 1.45, 4.58);
        this.registerInteractive(glass, interactiveId, title, subtitle, hint);
        parent.add(glass);
        const sill = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.1, 0.2), darkFrameMat);
        sill.position.set(wx, 0.42, 4.58);
        parent.add(sill);
      });

      // Center glass door
      const door = new THREE.Mesh(new THREE.BoxGeometry(1.1, 2.2, 0.08), warmWindowGlassMat);
      door.position.set(0, 1.35, 4.56);
      parent.add(door);

      // Exterior shipping crates / tires on plinth edge
      if (isWarehouse) {
        const box1 = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.56, 0.64), crateMatShared);
        box1.position.set(-3.6, 0.52, 5.2);
        box1.castShadow = true;
        parent.add(box1);
        const tireMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.88 });
        for (let t = 0; t < 3; t++) {
          const tire = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.11, 8, 16), tireMat);
          tire.rotation.x = Math.PI / 2;
          tire.position.set(3.6, 0.36 + t * 0.24, 5.15);
          parent.add(tire);
        }
      } else {
        const barrel = new THREE.Mesh(
          new THREE.CylinderGeometry(0.28, 0.28, 0.88, 12),
          new THREE.MeshStandardMaterial({ color: 0x1d4ed8, metalness: 0.45, roughness: 0.35 })
        );
        barrel.position.set(3.5, 0.68, 5.2);
        barrel.castShadow = true;
        parent.add(barrel);
      }

      // Emissive storefront glare halo (avoid extra distant PointLight shaders for FPS)
      const halo = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: this.coolGlareTex,
          color: accentHex,
          blending: THREE.AdditiveBlending,
          transparent: true,
          opacity: 0,
          depthWrite: false,
        })
      );
      halo.position.set(0, 3.85, 4.9);
      halo.scale.set(8.2, 2.8, 1);
      parent.add(halo);
      this.streetLampGlares.push(halo);
    };

    const wh = new THREE.Group();
    wh.position.set(-21, 0, -3);
    decorateSideStore(
      wh,
      'parts_shop_building',
      'Склад запчастей',
      'Масла, фильтры, тормоза, двигатели',
      'E / ЛКМ — открыть магазин',
      0x10b981,
      0x059669,
      'СКЛАД ЗАПЧАСТЕЙ',
      'МАСЛА · ФИЛЬТРЫ · ДЕТАЛИ',
      '#34d399',
      true
    );
    this.group.add(wh);

    const eq = new THREE.Group();
    eq.position.set(24, 0, -3);
    decorateSideStore(
      eq,
      'equipment_shop_building',
      'Магазин оборудования',
      'Подъёмники, гаражи, сканеры',
      'E / ЛКМ — улучшения и гаражи',
      0x3b82f6,
      0x2563eb,
      'ОБОРУДОВАНИЕ',
      'ПОДЪЁМНИКИ · ГАРАЖИ · ТЮНИНГ',
      '#60a5fa',
      false
    );
    this.equipmentShopGroup = eq;
    this.group.add(eq);

    // === AUTO PARTS STORE ACROSS THE ROAD (facing -Z toward garage doorway!) ===
    const store = new THREE.Group();
    store.position.set(0, 0, 46.5);

    const storeWallMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.72, metalness: 0.25 });
    const storeTrimMat = new THREE.MeshStandardMaterial({ color: 0x10b981, roughness: 0.35, metalness: 0.45 });
    const storeConcreteMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.88, metalness: 0.05 });

    // Concrete plinth & main store shell
    const storePlinth = new THREE.Mesh(new THREE.BoxGeometry(14.8, 0.26, 9.0), storeConcreteMat);
    storePlinth.position.y = 0.13;
    storePlinth.receiveShadow = true;
    store.add(storePlinth);

    const storeBody = new THREE.Mesh(new THREE.BoxGeometry(14.2, 5.0, 8.4), storeWallMat);
    storeBody.position.y = 2.7;
    storeBody.castShadow = true;
    storeBody.receiveShadow = true;
    this.registerInteractive(
      storeBody,
      'city_parts_store',
      'Магазин автозапчастей 24/7',
      'Заказ запчастей через дорогу с доставкой курьером',
      'E / ЛКМ — открыть магазин и заказать доставку'
    );
    store.add(storeBody);

    // Accent emerald roofline parapet band
    const storeParapet = new THREE.Mesh(new THREE.BoxGeometry(14.6, 0.38, 8.75), storeTrimMat);
    storeParapet.position.y = 5.32;
    store.add(storeParapet);

    // Rooftop AC units & vent box
    const hvacMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.55, metalness: 0.45 });
    [-4.2, 3.8].forEach((hx) => {
      const hvac = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.85, 1.3), hvacMat);
      hvac.position.set(hx, 5.85, 0.4);
      hvac.castShadow = true;
      store.add(hvac);
    });

    // Illuminated big roof sign visible straight through the garage doorway!
    const mainSignTex = createSignTexture('АВТОЗАПЧАСТИ 24/7', 'ЭКСПРЕСС-ДОСТАВКА В ГАРАЖ', '#06201a', '#34d399');
    const mainSignMat = new THREE.MeshStandardMaterial({
      map: mainSignTex,
      emissive: 0x10b981,
      emissiveMap: mainSignTex,
      emissiveIntensity: 0.85,
      roughness: 0.28,
    });
    const mainSign = new THREE.Mesh(new THREE.BoxGeometry(11.4, 1.95, 0.32), mainSignMat);
    mainSign.position.set(0, 6.45, -3.9);
    mainSign.rotation.y = Math.PI; // Faces -Z toward the garage!
    this.registerInteractive(
      mainSign,
      'city_parts_store',
      'Магазин автозапчастей 24/7',
      'Доставка курьером прямо к гаражу',
      'E / ЛКМ — заказать запчасти'
    );
    store.add(mainSign);

    // Soft emerald glare halo behind the roof sign
    const signGlare = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.coolGlareTex,
        color: 0x34d399,
        blending: THREE.AdditiveBlending,
        transparent: true,
        opacity: 0.34,
        depthWrite: false,
      })
    );
    signGlare.position.set(0, 6.45, -4.35);
    signGlare.scale.set(12.5, 4.2, 1);
    store.add(signGlare);
    this.streetLampGlares.push(signGlare);

    // Striped front awning shading the display windows
    const awningBase = new THREE.Mesh(
      new THREE.BoxGeometry(14.5, 0.16, 1.9),
      new THREE.MeshStandardMaterial({ color: 0x059669, roughness: 0.45, metalness: 0.15 })
    );
    awningBase.position.set(0, 3.35, -4.95);
    awningBase.rotation.x = -0.18;
    awningBase.castShadow = true;
    store.add(awningBase);

    for (let sx = -6.2; sx <= 6.2; sx += 1.55) {
      const stripe = new THREE.Mesh(
        new THREE.BoxGeometry(0.45, 0.18, 1.92),
        new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.5 })
      );
      stripe.position.set(sx, 3.36, -4.95);
      stripe.rotation.x = -0.18;
      store.add(stripe);
    }

    // Glowing display windows with visible shelves, oil bottles & tire stacks inside
    const windowGlowMat = new THREE.MeshStandardMaterial({
      color: 0xdbeafe,
      emissive: 0xfef3c7,
      emissiveIntensity: 0.22,
      transparent: true,
      opacity: 0.2,
      roughness: 0.08,
      metalness: 0.3,
    });
    const backWallInteriorMat = new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      emissive: 0xfde68a,
      emissiveIntensity: 0.38,
      roughness: 0.7,
    });
    [-4.1, 4.1].forEach((wx) => {
      const interiorBack = new THREE.Mesh(new THREE.PlaneGeometry(4.3, 2.2), backWallInteriorMat);
      interiorBack.position.set(wx, 1.55, -4.18);
      interiorBack.rotation.y = Math.PI;
      store.add(interiorBack);

      // Visible colorful oil bottles & boxes behind glass
      const bottleColors = [0xef4444, 0xf59e0b, 0x3b82f6, 0x10b981, 0xe2e8f0];
      for (let row = 0; row < 2; row++) {
        const shelf = new THREE.Mesh(
          new THREE.BoxGeometry(3.8, 0.08, 0.25),
          new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.6 })
        );
        shelf.position.set(wx, 0.95 + row * 0.72, -4.22);
        store.add(shelf);
        for (let b = 0; b < 5; b++) {
          const jug = new THREE.Mesh(
            new THREE.BoxGeometry(0.32, 0.42, 0.2),
            new THREE.MeshStandardMaterial({ color: bottleColors[(b + row * 2) % bottleColors.length], roughness: 0.35 })
          );
          jug.position.set(wx - 1.3 + b * 0.65, 1.2 + row * 0.72, -4.25);
          store.add(jug);
        }
      }

      const glass = new THREE.Mesh(new THREE.BoxGeometry(4.45, 2.35, 0.06), windowGlowMat);
      glass.position.set(wx, 1.55, -4.26);
      this.registerInteractive(
        glass,
        'city_parts_store',
        'Витрина автозапчастей',
        'Масла, фильтры, тормоза, кузовные детали',
        'E / ЛКМ — открыть каталог'
      );
      store.add(glass);

      const frame = new THREE.Mesh(
        new THREE.BoxGeometry(4.65, 0.12, 0.18),
        new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.4 })
      );
      frame.position.set(wx, 0.35, -4.24);
      store.add(frame);
    });

    // Center double entrance doors
    const doorGlass = new THREE.Mesh(
      new THREE.BoxGeometry(2.4, 2.45, 0.08),
      new THREE.MeshStandardMaterial({
        color: 0x93c5fd,
        emissive: 0xfde68a,
        emissiveIntensity: 0.45,
        transparent: true,
        opacity: 0.65,
        roughness: 0.1,
      })
    );
    doorGlass.position.set(0, 1.5, -4.25);
    this.registerInteractive(
      doorGlass,
      'city_parts_store',
      'Вход в магазин автозапчастей',
      'Заказ деталей с доставкой курьером',
      'E / ЛКМ — войти / заказать'
    );
    store.add(doorGlass);

    const doorFramePostMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.65, roughness: 0.35 });
    const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.5, 0.14), doorFramePostMat);
    mullion.position.set(0, 1.5, -4.26);
    store.add(mullion);

    // Side stacked tires & shipping boxes next to the loading dock
    const tireMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.88 });
    for (let i = 0; i < 4; i++) {
      const tire = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.13, 8, 16), tireMat);
      tire.rotation.x = Math.PI / 2;
      tire.position.set(-5.8, 0.4 + i * 0.25, -5.0);
      store.add(tire);
    }
    const crateTex = createCardboardTexture(this.maxAniso);
    const crateMat = new THREE.MeshStandardMaterial({ map: crateTex, roughness: 0.86 });
    [
      [5.9, 0.52, -5.1, 0.72, 0.52, 0.64],
      [6.65, 0.44, -5.0, 0.58, 0.44, 0.58],
      [6.1, 0.96, -5.05, 0.52, 0.38, 0.52],
    ].forEach(([cx, cy, cz, cw, ch, cd]) => {
      const box = new THREE.Mesh(new THREE.BoxGeometry(cw, ch, cd), crateMat);
      box.position.set(cx, cy, cz);
      box.castShadow = true;
      store.add(box);
    });

    // Warm entrance welcome point light (active softly by day, stronger at night)
    const storeLight = new THREE.PointLight(0xffe9b5, 8, 16, 1.5);
    storeLight.position.set(0, 3.0, -5.8);
    store.add(storeLight);
    this.streetLights.push(storeLight);

    this.group.add(store);
  }

  private buildCityAndFoliage() {
    // Sun-washed Mediterranean & European street palettes inspired by cnic.png!
    const facadeSpecs: [string, string, number, number][] = [
      ['#d97a26', '#f2b872', 5, 4], // 0: Vibrant warm ochre orange
      ['#c95c48', '#e6927c', 5, 4], // 1: Terracotta clay red
      ['#ebe3d5', '#fffaf0', 5, 4], // 2: Crisp Mediterranean white stucco
      ['#789c4d', '#a6c478', 5, 4], // 3: Sunlit olive lime green
      ['#d97589', '#f2adc0', 5, 4], // 4: Dusty coral rose pink
      ['#e3a65f', '#f5cfa0', 6, 4], // 5: Warm golden apricot sand
      ['#327a82', '#61a8b0', 6, 4], // 6: Coastal Mediterranean teal
      ['#b84f4a', '#de8682', 6, 4], // 7: Sun-baked crimson brick
      ['#dba484', '#f2ccb3', 5, 4], // 8: Soft peach plaster
      ['#49739c', '#7ea3c9', 6, 4], // 9: Bright Aegean slate blue
      ['#c79e63', '#e8ca9b', 6, 4], // 10: Honey limestone
      ['#ede9e1', '#d6cdc0', 6, 4], // 11: Warm ivory villa
    ];
    const facadeMats = facadeSpecs.map(([base, trim, r, c]) => {
      const tex = createBuildingFacadeTexture(base, trim, r, c, true);
      return new THREE.MeshStandardMaterial({
        map: tex,
        emissive: 0x1e293b,
        emissiveMap: tex,
        emissiveIntensity: 0.14,
        roughness: 0.88,
        metalness: 0.04,
      });
    });
    const balconyPanelColors = [
      0xf8fafc, 0xc26a52, 0x2f7d79, 0x4b5f7a, 0xd4a373, 0x6b8c71, 0x7c3f4c, 0xe2d6c3, 0x3f6b8e,
    ];
    const balconySlabMat = new THREE.MeshStandardMaterial({ color: 0x9aa3ad, roughness: 0.88 });
    const railMat = new THREE.MeshStandardMaterial({ color: 0x1e242c, metalness: 0.72, roughness: 0.35 });
    const roofMat = new THREE.MeshStandardMaterial({ color: 0x222831, roughness: 0.92, metalness: 0.1 });
    const hvacMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.55, metalness: 0.45 });
    const balconyGlassMat = new THREE.MeshPhysicalMaterial({
      color: 0xa5d8ff,
      transparent: true,
      opacity: 0.38,
      roughness: 0.12,
      metalness: 0.25,
    });
    const planterGreenMat = new THREE.MeshStandardMaterial({ color: 0x2f7d45, roughness: 0.92 });

    // Rich city blocks spanning deep east, west, north & south so the road NEVER ends in empty sky!
    // Keep x = -13..14, z = 35..52 completely clear for Auto Parts Store & courier route!
    const cityBuildings: [number, number, number, number, number, number][] = [
      // Core neighborhood blocks
      [-52, -28, 13, 19, 12, 0],
      [-28, -32, 15, 25, 11, 2],
      [-5, -36, 16, 21, 12, 1],
      [20, -34, 15, 28, 12, 5],
      [54, -26, 13, 18, 14, 3],
      [-56, 46, 16, 24, 14, 2],
      [-23, 48, 16, 17, 12, 1],
      [23, 48, 16, 19, 12, 4],
      [56, 46, 15, 23, 14, 0],
      [0, 66, 22, 26, 14, 5],
      [-28, 68, 18, 22, 12, 3],
      [28, 68, 18, 20, 12, 2],
      [62, 12, 12, 18, 22, 4],
      [-60, 10, 14, 21, 22, 0],
      // Extended West Avenue blocks (x = -80..-190)
      [-76, 10, 16, 22, 14, 1],
      [-78, 48, 18, 26, 14, 5],
      [-80, -26, 18, 30, 16, 4],
      [-118, 8, 18, 28, 16, 3],
      [-118, 50, 20, 24, 16, 0],
      [-118, -28, 20, 34, 18, 2],
      [-146, 9, 20, 32, 16, 5],
      [-146, 50, 22, 28, 16, 1],
      [-172, 12, 18, 38, 18, 4],
      [-172, 48, 18, 35, 18, 2],
      // Extended East Avenue blocks (x = 76..190)
      [82, 10, 16, 24, 14, 2],
      [84, 48, 18, 25, 14, 3],
      [84, -26, 18, 31, 16, 0],
      [124, 8, 18, 27, 16, 1],
      [124, 50, 20, 29, 16, 5],
      [124, -28, 20, 36, 18, 4],
      [152, 10, 20, 31, 16, 0],
      [152, 48, 22, 26, 16, 3],
      [178, 12, 18, 40, 18, 2],
      [178, 48, 18, 34, 18, 5],
      // Deep North & South background skyline rows
      [-105, -62, 24, 42, 18, 5],
      [-65, -66, 22, 38, 18, 2],
      [-20, -68, 24, 44, 18, 4],
      [25, -66, 22, 39, 18, 1],
      [70, -64, 24, 42, 18, 3],
      [115, -62, 24, 40, 18, 0],
      [-105, 86, 24, 38, 18, 1],
      [-60, 88, 22, 34, 18, 4],
      [-12, 92, 24, 42, 18, 0],
      [42, 90, 22, 36, 18, 5],
      [90, 88, 24, 40, 18, 2],
      [135, 86, 24, 38, 18, 3],
      // Horizon-closing end-of-road towers so street NEVER ends in flat empty sky!
      [-208, 29, 24, 52, 44, 4],
      [-212, 0, 20, 46, 28, 1],
      [-212, 58, 20, 44, 28, 3],
      [208, 29, 24, 54, 44, 5],
      [212, 0, 20, 45, 28, 2],
      [212, 58, 20, 48, 28, 0],
    ];

    cityBuildings.forEach(([x, z, w, h, d, mIdx], idx) => {
      // Register every building footprint as a rain-blocking roof
      this.roofZones.push({
        xMin: x - w * 0.5 - 0.35,
        xMax: x + w * 0.5 + 0.35,
        zMin: z - d * 0.5 - 0.35,
        zMax: z + d * 0.5 + 0.35,
        y: h + 0.5,
      });
      const bGroup = new THREE.Group();
      bGroup.position.set(x, -0.05, z);

      // Cycle across all 12 diverse facade palettes
      const paletteIdx = (mIdx * 2 + (idx % 3)) % facadeMats.length;
      const mat = facadeMats[paletteIdx];
      const tower = new THREE.Mesh(
        new THREE.BoxGeometry(w, h, d),
        [mat, mat, roofMat, roofMat, mat, mat]
      );
      tower.position.y = h / 2;
      tower.receiveShadow = true;
      bGroup.add(tower);

      const archType = idx % 4; // 0: residential balconies, 1: stepped penthouse, 2: brick cornice loft, 3: glass accent tower
      const parapet = new THREE.Mesh(
        new THREE.BoxGeometry(w + (archType === 2 ? 0.85 : 0.4), archType === 2 ? 0.85 : 0.55, d + (archType === 2 ? 0.85 : 0.4)),
        archType === 2 ? new THREE.MeshStandardMaterial({ color: 0xd6cfc2, roughness: 0.88 }) : roofMat
      );
      parapet.position.y = h + (archType === 2 ? 0.38 : 0.25);
      bGroup.add(parapet);

      // Stepped upper penthouse floor on select towers
      if (archType === 1 || h >= 30) {
        const phH = 3.2;
        const penthouse = new THREE.Mesh(
          new THREE.BoxGeometry(w * 0.62, phH, d * 0.58),
          [mat, mat, roofMat, roofMat, mat, mat]
        );
        penthouse.position.y = h + phH / 2 + 0.3;
        bGroup.add(penthouse);
      }

      // Glowing modern accent strip on office towers
      if (archType === 3) {
        const stripColors = [0x38bdf8, 0xfbbf24, 0x34d399, 0xa78bfa];
        const accentMat = new THREE.MeshStandardMaterial({
          color: stripColors[idx % stripColors.length],
          emissive: stripColors[idx % stripColors.length],
          emissiveIntensity: 1.25,
        });
        const strip = new THREE.Mesh(new THREE.BoxGeometry(w + 0.22, 0.24, d + 0.22), accentMat);
        strip.position.y = h + 0.08;
        bGroup.add(strip);
      }

      // Protruding multi-colored 3D balconies cleanly anchored above ground shops with steel brackets
      const nearStreet = Math.abs(x) < 115 && Math.abs(z - 29) < 52;
      if (nearStreet && (archType === 0 || archType === 2 || archType === 1) && h >= 17) {
        const balcColor = balconyPanelColors[idx % balconyPanelColors.length];
        const useGlassBalc = idx % 3 === 0;
        const balcPanelMat = useGlassBalc
          ? balconyGlassMat
          : new THREE.MeshStandardMaterial({ color: balcColor, roughness: 0.68, metalness: 0.12 });

        // Face toward ул. Центральная (z = 29)
        const faceSign = z < 29 ? 1 : -1;
        const faceZ = faceSign * (d / 2);
        const balcCols = w >= 15 ? [-w * 0.26, w * 0.26] : [0];
        const floorStep = 3.6;
        for (let fy = 6.6; fy < h - 2.6; fy += floorStep) {
          balcCols.forEach((bx, ci) => {
            if ((Math.round(fy) + ci + idx) % 5 === 0) return;
            const bw = w >= 15 ? 4.0 : 4.6;
            const bd = 1.15;
            const slab = new THREE.Mesh(new THREE.BoxGeometry(bw, 0.22, bd), balconySlabMat);
            slab.position.set(bx, fy, faceZ + faceSign * (bd / 2));
            bGroup.add(slab);

            // Twin dark steel structural support brackets anchored straight into the facade wall!
            [-bw * 0.36, bw * 0.36].forEach((sx) => {
              const strut = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.56, 0.12), railMat);
              strut.rotation.x = faceSign * 0.92;
              strut.position.set(bx + sx, fy - 0.24, faceZ + faceSign * 0.26);
              bGroup.add(strut);
            });

            const frontPanel = new THREE.Mesh(new THREE.BoxGeometry(bw, 0.85, 0.12), balcPanelMat);
            frontPanel.position.set(bx, fy + 0.5, faceZ + faceSign * (bd - 0.06));
            bGroup.add(frontPanel);

            const rail = new THREE.Mesh(new THREE.BoxGeometry(bw + 0.08, 0.08, 0.14), railMat);
            rail.position.set(bx, fy + 0.96, faceZ + faceSign * (bd - 0.06));
            bGroup.add(rail);

            // Side glass/metal guards
            [-bw / 2 + 0.05, bw / 2 - 0.05].forEach((sx) => {
              const sideG = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.85, bd), balcPanelMat);
              sideG.position.set(bx + sx, fy + 0.5, faceZ + faceSign * (bd / 2));
              bGroup.add(sideG);
            });

            // Occasional lush green balcony planter box!
            if ((Math.round(fy) + ci) % 2 === 0) {
              const shrub = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.34, 0.32), planterGreenMat);
              shrub.position.set(bx + (ci % 2 === 0 ? -0.9 : 0.9), fy + 1.05, faceZ + faceSign * (bd - 0.24));
              bGroup.add(shrub);
            }
          });
        }
      }

      const acBox = new THREE.Mesh(new THREE.BoxGeometry(w * 0.24, 1.1, d * 0.22), hvacMat);
      acBox.position.set(((idx % 2) * 2 - 1) * w * 0.22, h + (archType === 1 || h >= 30 ? 3.8 : 0.85), 0);
      bGroup.add(acBox);

      if (h >= 22) {
        const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.1, 4.8, 6), hvacMat);
        antenna.position.set(0, h + (archType === 1 || h >= 30 ? 5.6 : 2.5), 0);
        bGroup.add(antenna);
      }

      this.group.add(bGroup);
    });

    // 6 Brand-New Street-Level Storefronts lining both sides of ул. Центральная!
    const buildStreetShop = (
      x: number,
      z: number,
      rotY: number,
      width: number,
      title: string,
      subtitle: string,
      accentHex: string,
      bgHex: string,
      awningStripeHex: string,
      windowGlowHex: number,
      extraProps?: 'cafe' | 'tires' | 'market' | 'carwash' | 'pizza' | 'detailing'
    ) => {
      const shop = new THREE.Group();
      shop.position.set(x, 0.08, z);
      shop.rotation.y = rotY;

      const bodyMat = new THREE.MeshStandardMaterial({ color: bgHex, roughness: 0.72, metalness: 0.08 });
      const darkTrim = new THREE.MeshStandardMaterial({ color: 0x1e242e, roughness: 0.45, metalness: 0.58 });
      const woodMat = new THREE.MeshStandardMaterial({ color: 0x7c4a2d, roughness: 0.72 });
      const lightWoodMat = new THREE.MeshStandardMaterial({ color: 0xc28e5c, roughness: 0.68 });
      const chromeMat = new THREE.MeshStandardMaterial({ color: 0xd1d5db, metalness: 0.85, roughness: 0.22 });
      const floorTileMat = new THREE.MeshStandardMaterial({
        color: extraProps === 'carwash' ? 0xcbd5e1 : extraProps === 'detailing' ? 0x262c38 : 0xe7e0d6,
        roughness: extraProps === 'carwash' || extraProps === 'detailing' ? 0.28 : 0.78,
        metalness: extraProps === 'detailing' ? 0.12 : 0.02,
      });
      const interiorWallMat = new THREE.MeshStandardMaterial({
        color: extraProps === 'detailing' ? 0x1f2532 : extraProps === 'tires' ? 0x333c4a : 0xf1ebe2,
        roughness: 0.82,
      });
      const accentGlowMat = new THREE.MeshStandardMaterial({
        color: windowGlowHex,
        emissive: windowGlowHex,
        emissiveIntensity: 0.85,
        roughness: 0.25,
      });
      this.streetShopWinMats.push(accentGlowMat);

      const depth = 4.2;
      const zFront = 1.72;
      const zBack = zFront - depth;
      const zMid = (zFront + zBack) / 2;

      // Clean raised plinth + tiled interior floor slab
      const plinth = new THREE.Mesh(
        new THREE.BoxGeometry(width + 0.3, 0.34, depth + 0.45),
        new THREE.MeshStandardMaterial({ color: 0x3b4452, roughness: 0.9 })
      );
      plinth.position.set(0, 0.17, zMid);
      plinth.receiveShadow = true;
      shop.add(plinth);

      const floorMesh = new THREE.Mesh(new THREE.BoxGeometry(width - 0.3, 0.04, depth - 0.2), floorTileMat);
      floorMesh.position.set(0, 0.35, zMid);
      floorMesh.receiveShadow = true;
      shop.add(floorMesh);

      // Hollow open-front room structure (back wall, left/right side walls, roof, lower sill, upper lintel)
      const backWall = new THREE.Mesh(new THREE.BoxGeometry(width, 3.9, 0.24), bodyMat);
      backWall.position.set(0, 2.28, zBack + 0.12);
      backWall.castShadow = true;
      backWall.receiveShadow = true;
      shop.add(backWall);

      const backInner = new THREE.Mesh(new THREE.PlaneGeometry(width - 0.4, 3.55), interiorWallMat);
      backInner.position.set(0, 2.18, zBack + 0.25);
      shop.add(backInner);

      [-1, 1].forEach((side) => {
        const sWall = new THREE.Mesh(new THREE.BoxGeometry(0.24, 3.9, depth), bodyMat);
        sWall.position.set(side * (width / 2 - 0.12), 2.28, zMid);
        sWall.castShadow = true;
        sWall.receiveShadow = true;
        shop.add(sWall);

        const sInner = new THREE.Mesh(new THREE.PlaneGeometry(depth - 0.3, 3.55), interiorWallMat);
        sInner.position.set(side * (width / 2 - 0.25), 2.18, zMid);
        sInner.rotation.y = -side * (Math.PI / 2);
        shop.add(sInner);
      });

      const roofSlab = new THREE.Mesh(new THREE.BoxGeometry(width + 0.2, 0.35, depth + 0.2), bodyMat);
      roofSlab.position.set(0, 4.18, zMid);
      roofSlab.castShadow = true;
      shop.add(roofSlab);

      // Front facade header lintel above windows + low knee wall below glass
      const frontHeader = new THREE.Mesh(new THREE.BoxGeometry(width, 1.25, 0.24), bodyMat);
      frontHeader.position.set(0, 3.6, zFront);
      shop.add(frontHeader);

      const winW = (width - 2.6) / 2;
      const clearGlass = new THREE.MeshPhysicalMaterial({
        color: 0xdbeafe,
        transparent: true,
        opacity: 0.16,
        roughness: 0.05,
        metalness: 0.1,
      });

      [-winW / 2 - 0.9, winW / 2 + 0.9].forEach((wx) => {
        const knee = new THREE.Mesh(new THREE.BoxGeometry(winW + 0.12, 0.42, 0.22), bodyMat);
        knee.position.set(wx, 0.52, zFront);
        shop.add(knee);

        const glass = new THREE.Mesh(new THREE.PlaneGeometry(winW, 2.22), clearGlass);
        glass.position.set(wx, 1.85, zFront + 0.02);
        shop.add(glass);

        const frame = new THREE.Mesh(new THREE.BoxGeometry(winW + 0.14, 0.12, 0.16), darkTrim);
        frame.position.set(wx, 2.98, zFront + 0.04);
        shop.add(frame);
        const sill = new THREE.Mesh(new THREE.BoxGeometry(winW + 0.18, 0.14, 0.26), darkTrim);
        sill.position.set(wx, 0.72, zFront + 0.06);
        shop.add(sill);
        const vMullion = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.24, 0.08), darkTrim);
        vMullion.position.set(wx, 1.85, zFront + 0.04);
        shop.add(vMullion);
      });

      // Center glass door frame (see right inside!)
      [-0.74, 0.74].forEach((dx) => {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.62, 0.18), darkTrim);
        post.position.set(dx, 1.66, zFront + 0.02);
        shop.add(post);
      });
      const doorTop = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.14, 0.18), darkTrim);
      doorTop.position.set(0, 2.94, zFront + 0.02);
      shop.add(doorTop);
      const doorGlass = new THREE.Mesh(new THREE.PlaneGeometry(1.36, 2.48), clearGlass);
      doorGlass.position.set(0, 1.64, zFront + 0.04);
      shop.add(doorGlass);
      const doorHandle = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.42, 0.08), chromeMat);
      doorHandle.position.set(0.14, 1.38, zFront + 0.08);
      shop.add(doorHandle);

      // Warm ceiling LED light strips illuminating every shop interior cleanly
      [-width * 0.26, width * 0.26].forEach((lx) => {
        const ceiliLight = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.07, 0.34), accentGlowMat);
        ceiliLight.position.set(lx, 3.92, zMid + 0.15);
        shop.add(ceiliLight);
      });

      // ===== RICH UNIQUE 3D INTERIOR FOR EVERY SHOP =====
      if (extraProps === 'cafe') {
        // Long wooden espresso bar + gleaming coffee machine + pastry showcase + cozy indoor tables
        const counter = new THREE.Mesh(new THREE.BoxGeometry(4.4, 1.05, 0.9), woodMat);
        counter.position.set(-1.6, 0.88, zBack + 1.35);
        shop.add(counter);
        const counterTop = new THREE.Mesh(new THREE.BoxGeometry(4.5, 0.08, 0.98), lightWoodMat);
        counterTop.position.set(-1.6, 1.44, zBack + 1.35);
        shop.add(counterTop);

        // Espresso machine & cups on bar
        const espresso = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.56, 0.48), chromeMat);
        espresso.position.set(-2.5, 1.76, zBack + 1.35);
        shop.add(espresso);
        const hopper = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.1, 0.28, 10), darkTrim);
        hopper.position.set(-1.85, 1.62, zBack + 1.32);
        shop.add(hopper);

        // Illuminated glass pastry display case with golden croissants & cakes!
        const caseBase = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.65, 0.72), clearGlass);
        caseBase.position.set(-0.4, 1.78, zBack + 1.36);
        shop.add(caseBase);
        [0xf59e0b, 0xfbbf24, 0xec4899, 0x92400e].forEach((col, pi) => {
          const pastry = new THREE.Mesh(
            new THREE.CylinderGeometry(0.16, 0.18, 0.14, 10),
            new THREE.MeshStandardMaterial({ color: col, roughness: 0.6 })
          );
          pastry.position.set(-0.88 + pi * 0.32, 1.62, zBack + 1.36);
          shop.add(pastry);
        });

        // Menu board on rear wall
        const menuBoard = new THREE.Mesh(
          new THREE.BoxGeometry(3.8, 1.15, 0.08),
          new THREE.MeshStandardMaterial({ color: 0x181c22, roughness: 0.85 })
        );
        menuBoard.position.set(-1.6, 2.7, zBack + 0.3);
        shop.add(menuBoard);
        const menuText = new THREE.Mesh(new THREE.BoxGeometry(3.3, 0.72, 0.09), accentGlowMat);
        menuText.position.set(-1.6, 2.7, zBack + 0.31);
        shop.add(menuText);

        // Indoor window-side dining tables + cushioned chairs
        [1.8, 3.6].forEach((tx) => {
          const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.12, 0.74, 8), darkTrim);
          pole.position.set(tx, 0.74, zFront - 1.15);
          shop.add(pole);
          const tbl = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.52, 0.06, 14), lightWoodMat);
          tbl.position.set(tx, 1.12, zFront - 1.15);
          shop.add(tbl);
          [-0.65, 0.65].forEach((ox) => {
            const ch = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.48, 0.36), new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.65 }));
            ch.position.set(tx + ox, 0.6, zFront - 1.15);
            shop.add(ch);
          });
        });
      } else if (extraProps === 'tires') {
        // Tire shop: tall loaded steel tire racks, red wheel balancer machine, air compressor & service desk!
        const rackSteel = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.7, roughness: 0.35 });
        const redMach = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.38, metalness: 0.32 });
        const tireRubber = new THREE.MeshStandardMaterial({ color: 0x15181c, roughness: 0.9 });

        // Rear multi-bay tire rack loaded with tires and shiny alloy rims
        [-2.8, 2.8].forEach((rx) => {
          [-1.3, 1.3].forEach((px) => {
            const post = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.6, 0.1), rackSteel);
            post.position.set(rx + px, 1.65, zBack + 0.62);
            shop.add(post);
          });
          [1.05, 1.95].forEach((ry) => {
            const bar = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.07, 0.55), rackSteel);
            bar.position.set(rx, ry, zBack + 0.62);
            shop.add(bar);
            for (let t = 0; t < 5; t++) {
              const tMesh = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.1, 8, 14), tireRubber);
              tMesh.rotation.y = Math.PI / 2;
              tMesh.position.set(rx - 0.95 + t * 0.47, ry + 0.34, zBack + 0.62);
              shop.add(tMesh);
              if (ry > 1.5) {
                const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.14, 10), chromeMat);
                rim.rotation.z = Math.PI / 2;
                rim.position.set(rx - 0.95 + t * 0.47, ry + 0.34, zBack + 0.62);
                shop.add(rim);
              }
            }
          });
        });

        // Red wheel balancing machine prominently visible through right window
        const balancer = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.15, 0.8), redMach);
        balancer.position.set(2.4, 0.94, zFront - 1.35);
        shop.add(balancer);
        const balHood = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.36, 12, 1, false, 0, Math.PI), darkTrim);
        balHood.rotation.z = Math.PI / 2;
        balHood.position.set(1.75, 1.25, zFront - 1.35);
        shop.add(balHood);
        const spinTire = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.11, 8, 14), tireRubber);
        spinTire.rotation.y = Math.PI / 2;
        spinTire.position.set(1.75, 1.18, zFront - 1.35);
        shop.add(spinTire);

        // Blue air compressor & reception desk in left window
        const compTank = new THREE.Mesh(
          new THREE.CylinderGeometry(0.32, 0.32, 1.2, 12),
          new THREE.MeshStandardMaterial({ color: 0x2563eb, metalness: 0.45, roughness: 0.32 })
        );
        compTank.rotation.z = Math.PI / 2;
        compTank.position.set(-3.4, 0.72, zFront - 1.4);
        shop.add(compTank);
        const desk = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.02, 0.75), darkTrim);
        desk.position.set(-1.6, 0.86, zMid);
        shop.add(desk);
        const monitor = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.38, 0.06), accentGlowMat);
        monitor.position.set(-1.6, 1.62, zMid);
        shop.add(monitor);
      } else if (extraProps === 'market') {
        // Mini-Market: glass drink refrigerators on back wall, stocked grocery aisles, checkout counter!
        const coolMat = new THREE.MeshStandardMaterial({ color: 0xbae6fd, emissive: 0x7dd3fc, emissiveIntensity: 0.9, roughness: 0.2 });
        for (let f = 0; f < 3; f++) {
          const fx = -3.4 + f * 2.1;
          const fridge = new THREE.Mesh(new THREE.BoxGeometry(1.85, 2.35, 0.85), darkTrim);
          fridge.position.set(fx, 1.54, zBack + 0.65);
          shop.add(fridge);
          const insideGlow = new THREE.Mesh(new THREE.PlaneGeometry(1.58, 1.95), coolMat);
          insideGlow.position.set(fx, 1.58, zBack + 1.09);
          shop.add(insideGlow);
        }

        // Two stocked grocery gondolas packed with colorful goods
        const packColors = [0xef4444, 0x22c55e, 0xfacc15, 0x3b82f6, 0xf97316, 0xe879f9];
        [-2.8, 2.8].forEach((gx, gi) => {
          const gondola = new THREE.Mesh(new THREE.BoxGeometry(3.2, 1.55, 0.72), new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.65 }));
          gondola.position.set(gx, 1.12, zFront - 1.45);
          shop.add(gondola);
          for (let s = 0; s < 2; s++) {
            for (let b = 0; b < 7; b++) {
              const item = new THREE.Mesh(
                new THREE.BoxGeometry(0.32, 0.32, 0.26),
                new THREE.MeshStandardMaterial({ color: packColors[(b + s + gi * 2) % packColors.length], roughness: 0.55 })
              );
              item.position.set(gx - 1.25 + b * 0.42, 1.08 + s * 0.52, zFront - 1.05);
              shop.add(item);
            }
          }
        });

        // Checkout register counter near the entrance
        const checkDesk = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.96, 0.75), new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.6 }));
        checkDesk.position.set(0.1, 0.84, zBack + 1.9);
        shop.add(checkDesk);
        const reg = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.32, 0.35), darkTrim);
        reg.position.set(0.4, 1.48, zBack + 1.9);
        shop.add(reg);
      } else if (extraProps === 'carwash') {
        // Car wash bay: glowing cyan foam arch gantry, wet central floor lane, soap barrels & blower!
        const washArchMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.32, metalness: 0.4 });
        const neonCyan = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x38bdf8, emissiveIntensity: 1.6 });

        const wetStripe = new THREE.Mesh(
          new THREE.PlaneGeometry(4.4, depth - 0.5),
          new THREE.MeshStandardMaterial({ color: 0x1e3a5f, roughness: 0.14, metalness: 0.35 })
        );
        wetStripe.rotation.x = -Math.PI / 2;
        wetStripe.position.set(0, 0.38, zMid);
        shop.add(wetStripe);

        // Twin-column wash arch gantry inside bay
        [-2.1, 2.1].forEach((ax) => {
          const col = new THREE.Mesh(new THREE.BoxGeometry(0.36, 2.75, 0.55), washArchMat);
          col.position.set(ax, 1.72, zMid);
          shop.add(col);
          const brush = new THREE.Mesh(
            new THREE.CylinderGeometry(0.34, 0.34, 1.9, 12),
            new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.7 })
          );
          brush.position.set(ax * 0.72, 1.45, zMid);
          shop.add(brush);
        });
        const gantryTop = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.38, 0.62), washArchMat);
        gantryTop.position.set(0, 2.95, zMid);
        shop.add(gantryTop);
        const gantryLed = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.12, 0.65), neonCyan);
        gantryLed.position.set(0, 2.76, zMid);
        shop.add(gantryLed);

        // Chemical soap drums & yellow vacuum unit on sides
        [0x38bdf8, 0xfacc15, 0xec4899].forEach((col, bi) => {
          const barrel = new THREE.Mesh(
            new THREE.CylinderGeometry(0.28, 0.28, 0.92, 12),
            new THREE.MeshStandardMaterial({ color: col, roughness: 0.38, metalness: 0.2 })
          );
          barrel.position.set(-4.1 + bi * 0.68, 0.82, zMid);
          shop.add(barrel);
        });
        const vacuum = new THREE.Mesh(
          new THREE.CylinderGeometry(0.34, 0.36, 1.35, 12),
          new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.35 })
        );
        vacuum.position.set(3.9, 1.02, zFront - 1.35);
        shop.add(vacuum);
      } else if (extraProps === 'pizza') {
        // Pizzeria: glowing domed brick wood-fired oven, prep counter with pizza boxes, dining booths!
        const brickMat = new THREE.MeshStandardMaterial({ color: 0x9a3412, roughness: 0.88 });
        const fireMat = new THREE.MeshStandardMaterial({ color: 0xf97316, emissive: 0xff5a1f, emissiveIntensity: 2.2 });

        // Brick dome pizza oven centered against rear wall
        const ovenBase = new THREE.Mesh(new THREE.BoxGeometry(2.3, 1.1, 1.4), brickMat);
        ovenBase.position.set(-2.2, 0.9, zBack + 0.95);
        shop.add(ovenBase);
        const ovenDome = new THREE.Mesh(
          new THREE.SphereGeometry(1.12, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2),
          brickMat
        );
        ovenDome.position.set(-2.2, 1.42, zBack + 0.95);
        shop.add(ovenDome);
        const fireMouth = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.45, 0.14), fireMat);
        fireMouth.position.set(-2.2, 1.56, zBack + 1.66);
        shop.add(fireMouth);
        const chimney = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.22, 1.4, 10), darkTrim);
        chimney.position.set(-2.2, 2.85, zBack + 0.95);
        shop.add(chimney);

        // Prep counter with stacked pizza boxes
        const prepDesk = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.98, 0.85), woodMat);
        prepDesk.position.set(1.6, 0.84, zBack + 1.55);
        shop.add(prepDesk);
        for (let pb = 0; pb < 4; pb++) {
          const pBox = new THREE.Mesh(
            new THREE.BoxGeometry(0.56, 0.08, 0.56),
            new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.78 })
          );
          pBox.position.set(0.8, 1.38 + pb * 0.085, zBack + 1.55);
          shop.add(pBox);
        }

        // Red-cushioned dining tables in front windows
        [2.7, -3.5].forEach((tx) => {
          const tbl = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.74, 0.75), lightWoodMat);
          tbl.position.set(tx, 0.72, zFront - 1.15);
          shop.add(tbl);
          [-0.82, 0.82].forEach((bx) => {
            const booth = new THREE.Mesh(
              new THREE.BoxGeometry(0.45, 0.85, 0.78),
              new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.65 })
            );
            booth.position.set(tx + bx, 0.78, zFront - 1.15);
            shop.add(booth);
          });
        });
      } else if (extraProps === 'detailing') {
        // Detailing studio: luminous overhead hex-bar light frame, display showroom car hood pedestal & ceramic shelf!
        const purpleGlow = new THREE.MeshStandardMaterial({ color: 0xc084fc, emissive: 0xa855f7, emissiveIntensity: 1.55 });
        const whiteLed = new THREE.MeshStandardMaterial({ color: 0xf8fafc, emissive: 0xe0f2fe, emissiveIntensity: 1.4 });

        // Suspended geometric detailing light rig above display zone
        const rigFrame = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.08, 2.2), whiteLed);
        rigFrame.position.set(0, 3.35, zMid);
        shop.add(rigFrame);

        // Glossy showroom display pedestal + sculpted metallic-violet showcase car hood
        const podium = new THREE.Mesh(new THREE.CylinderGeometry(1.75, 1.9, 0.24, 24), darkTrim);
        podium.position.set(2.1, 0.48, zMid);
        shop.add(podium);
        const podiumRing = new THREE.Mesh(new THREE.TorusGeometry(1.82, 0.04, 8, 28), purpleGlow);
        podiumRing.rotation.x = Math.PI / 2;
        podiumRing.position.set(2.1, 0.6, zMid);
        shop.add(podiumRing);
        const showCar = new THREE.Mesh(
          new THREE.BoxGeometry(2.3, 0.62, 1.15),
          new THREE.MeshPhysicalMaterial({ color: 0x7e22ce, metalness: 0.75, roughness: 0.12, clearcoat: 1.0 })
        );
        showCar.position.set(2.1, 0.92, zMid);
        shop.add(showCar);

        // Product shelf of ceramic coating bottles & polishing buffers
        const shelfWall = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.2, 0.42), darkTrim);
        shelfWall.position.set(-2.6, 1.48, zBack + 0.55);
        shop.add(shelfWall);
        const bottleCols = [0xc084fc, 0x38bdf8, 0xfbbf24, 0xf8fafc];
        for (let r = 0; r < 3; r++) {
          for (let b = 0; b < 5; b++) {
            const bottle = new THREE.Mesh(
              new THREE.CylinderGeometry(0.08, 0.08, 0.3, 8),
              new THREE.MeshStandardMaterial({ color: bottleCols[(b + r) % 4], roughness: 0.25, metalness: 0.3 })
            );
            bottle.position.set(-3.6 + b * 0.5, 1.0 + r * 0.58, zBack + 0.8);
            shop.add(bottle);
          }
        }
      }

      // Striped awning canopy
      const awningCanvas = document.createElement('canvas');
      awningCanvas.width = 512;
      awningCanvas.height = 96;
      const actx = awningCanvas.getContext('2d')!;
      for (let i = 0; i < 10; i++) {
        actx.fillStyle = i % 2 === 0 ? awningStripeHex : '#f8fafc';
        actx.fillRect(i * 51.2, 0, 51.2, 96);
      }
      const awningTex = new THREE.CanvasTexture(awningCanvas);
      awningTex.colorSpace = THREE.SRGBColorSpace;
      awningTex.anisotropy = 8;
      const awning = new THREE.Mesh(
        new THREE.BoxGeometry(width + 0.2, 0.16, 1.48),
        new THREE.MeshStandardMaterial({ map: awningTex, roughness: 0.7 })
      );
      awning.position.set(0, 3.12, 2.36);
      awning.rotation.x = 0.28;
      shop.add(awning);

      // Razor-sharp aspect-matched storefront fascia sign (ZERO horizontal stretching!)
      const signW = width - 0.5;
      const signH = 1.02;
      const sTex = createSignTexture(title, subtitle, bgHex, accentHex, 1024, Math.round(1024 * (signH / signW)));
      const signMat = new THREE.MeshStandardMaterial({
        map: sTex,
        emissive: 0xffffff,
        emissiveMap: sTex,
        emissiveIntensity: 0.42,
        roughness: 0.3,
      });
      this.streetShopSignMats.push(signMat);
      const signBox = new THREE.Mesh(new THREE.BoxGeometry(signW, signH, 0.2), darkTrim);
      signBox.position.set(0, 3.82, 1.8);
      shop.add(signBox);
      const signFace = new THREE.Mesh(new THREE.PlaneGeometry(signW - 0.08, signH - 0.08), signMat);
      signFace.position.set(0, 3.82, 1.91);
      shop.add(signFace);

      // Accent LED bar under awning
      const ledBar = new THREE.Mesh(
        new THREE.BoxGeometry(width - 0.6, 0.08, 0.08),
        new THREE.MeshStandardMaterial({ color: accentHex, emissive: accentHex, emissiveIntensity: 1.5 })
      );
      ledBar.position.set(0, 2.9, 1.88);
      shop.add(ledBar);

      // Shop-specific street sidewalk props
      if (extraProps === 'cafe' || extraProps === 'pizza') {
        [-2.8, 2.8].forEach((tx) => {
          const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.12, 0.74, 8), darkTrim);
          leg.position.set(tx, 0.4, 2.75);
          shop.add(leg);
          const top = new THREE.Mesh(
            new THREE.CylinderGeometry(0.46, 0.46, 0.06, 12),
            new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.4 })
          );
          top.position.set(tx, 0.78, 2.75);
          shop.add(top);
          [-0.62, 0.62].forEach((cx) => {
            const chair = new THREE.Mesh(
              new THREE.BoxGeometry(0.32, 0.45, 0.32),
              new THREE.MeshStandardMaterial({ color: awningStripeHex, roughness: 0.65 })
            );
            chair.position.set(tx + cx, 0.28, 2.75);
            shop.add(chair);
          });
        });
      } else if (extraProps === 'tires') {
        const tireMat = new THREE.MeshStandardMaterial({ color: 0x181b20, roughness: 0.92 });
        [-3.2, -2.5].forEach((tx) => {
          for (let i = 0; i < 3; i++) {
            const t = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.11, 8, 14), tireMat);
            t.rotation.x = Math.PI / 2;
            t.position.set(tx, 0.16 + i * 0.22, 2.55);
            shop.add(t);
          }
        });
      } else if (extraProps === 'market') {
        const crateColors = [0xef4444, 0x22c55e, 0xfacc15];
        [-2.8, -2.1, 2.6].forEach((cx, ci) => {
          const crate = new THREE.Mesh(
            new THREE.BoxGeometry(0.55, 0.48, 0.55),
            new THREE.MeshStandardMaterial({ color: crateColors[ci % 3], roughness: 0.78 })
          );
          crate.position.set(cx, 0.32, 2.38);
          shop.add(crate);
        });
      } else if (extraProps === 'carwash') {
        const foamBar = new THREE.Mesh(
          new THREE.BoxGeometry(3.2, 0.18, 0.2),
          new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0ea5e9, emissiveIntensity: 1.6 })
        );
        foamBar.position.set(0, 2.75, 2.45);
        shop.add(foamBar);
      } else if (extraProps === 'detailing') {
        [-2.8, 2.8].forEach((px) => {
          const cone = new THREE.Mesh(
            new THREE.CylinderGeometry(0.08, 0.16, 0.48, 10),
            new THREE.MeshStandardMaterial({ color: 0xc084fc, emissive: 0x9333ea, emissiveIntensity: 0.8 })
          );
          cone.position.set(px, 0.3, 2.45);
          shop.add(cone);
        });
      }

      this.group.add(shop);
    };

    // South side facing north toward garage (cleanly behind z = 36.2 sidewalk!)
    buildStreetShop(-23, 41.8, Math.PI, 11.4, 'КОФЕ & ПЕКАРНЯ', 'ЭСПРЕССО · ВЫПЕЧКА', '#fde68a', '#3b2820', '#92400e', 0xfef3c7, 'cafe');
    buildStreetShop(23, 41.8, Math.PI, 11.4, 'ШИНОМОНТАЖ 24', 'БАЛАНСИРОВКА · ДИСКИ', '#fca5a5', '#1f2937', '#b91c1c', 0xe2e8f0, 'tires');
    buildStreetShop(-56, 40.8, Math.PI, 11.8, 'МИНИ-МАРКЕТ', 'ПРОДУКТЫ · НАПИТКИ', '#a7f3d0', '#163529', '#15803d', 0xfef9c3, 'market');
    buildStreetShop(56, 40.8, Math.PI, 11.8, 'АВТОМОЙКА', 'ПЕНА · ВОСК · ЭКСПРЕСС', '#bae6fd', '#0f2942', '#0284c7', 0x7dd3fc, 'carwash');
    // North side flanking the garage block facing south toward road (behind z = 21.8 sidewalk!)
    buildStreetShop(-60, 18.6, 0, 11.2, 'ПИЦЦЕРИЯ', 'ДРОВЯНАЯ ПЕЧЬ · ДОСТАВКА', '#fecaca', '#3b1c1c', '#dc2626', 0xfde68a, 'pizza');
    buildStreetShop(62, 18.6, 0, 10.6, 'ДЕТЕЙЛИНГ', 'КЕРАМИКА · ПОЛИРОВКА', '#e9d5ff', '#1e1b2e', '#7e22ce', 0xc4b5fd, 'detailing');

    // Distant highway overpasses framing both ends of ул. Центральная
    const concreteMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.88, metalness: 0.08 });
    [-166, 168].forEach((ox) => {
      const bridge = new THREE.Group();
      bridge.position.set(ox, 0, 29);
      const deck = new THREE.Mesh(new THREE.BoxGeometry(10, 1.35, 42), concreteMat);
      deck.position.y = 7.4;
      bridge.add(deck);
      [-1.0, 1.0].forEach((side) => {
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.85, 42), hvacMat);
        rail.position.set(side * 4.8, 8.35, 0);
        bridge.add(rail);
      });
      [-11.5, 11.5].forEach((pz) => {
        const pier = new THREE.Mesh(new THREE.BoxGeometry(4.2, 7.2, 2.2), concreteMat);
        pier.position.set(0, 3.6, pz);
        bridge.add(pier);
      });
      this.group.add(bridge);
    });

    // Distant rolling green hill ring closing the far skyline horizon softly
    const hillMat = new THREE.MeshStandardMaterial({ color: 0x26382f, roughness: 0.98 });
    for (let i = 0; i < 16; i++) {
      const ang = (i / 16) * Math.PI * 2;
      const dist = 232;
      const hill = new THREE.Mesh(
        new THREE.ConeGeometry(42 + (i % 3) * 14, 24 + (i % 4) * 9, 7),
        hillMat
      );
      hill.position.set(Math.cos(ang) * dist, 10, 22 + Math.sin(ang) * (dist * 0.72));
      hill.scale.set(1.6, 1, 0.9);
      this.group.add(hill);
    }

    // City bus shelter on far sidewalk west of Auto Parts Store
    const shelter = new THREE.Group();
    shelter.position.set(-13.5, 0.07, 37.0);
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.72, roughness: 0.35 });
    const glassMat = new THREE.MeshStandardMaterial({ color: 0x93c5fd, transparent: true, opacity: 0.35, roughness: 0.1 });
    [-1.7, 1.7].forEach((px) => {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.5, 0.1), frameMat);
      post.position.set(px, 1.25, 0.7);
      shelter.add(post);
      const bPost = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.5, 0.1), frameMat);
      bPost.position.set(px, 1.25, -0.7);
      shelter.add(bPost);
    });
    const shelterRoof = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.12, 1.8), frameMat);
    shelterRoof.position.set(0, 2.55, 0);
    shelter.add(shelterRoof);
    const shelterBack = new THREE.Mesh(new THREE.BoxGeometry(3.4, 2.0, 0.06), glassMat);
    shelterBack.position.set(0, 1.35, 0.72);
    shelter.add(shelterBack);
    const bench = new THREE.Mesh(
      new THREE.BoxGeometry(2.6, 0.12, 0.48),
      new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.78 })
    );
    bench.position.set(0, 0.48, 0.35);
    shelter.add(bench);
    this.group.add(shelter);

    // Sidewalk bench east of Auto Parts Store
    const eBench = new THREE.Mesh(
      new THREE.BoxGeometry(2.2, 0.12, 0.5),
      new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.78 })
    );
    eBench.position.set(13.2, 0.52, 37.8);
    this.group.add(eBench);
    [-0.9, 0.9].forEach((ox) => {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.45, 0.42), frameMat);
      leg.position.set(13.2 + ox, 0.25, 37.8);
      this.group.add(leg);
    });

    // Boulevard trees cleanly clear of garage doorway, crosswalk & courier route
    const treeCoords: [number, number][] = [];
    for (let x = -46; x <= 48; x += 10) {
      if (Math.abs(x - 2) < 12) continue;
      treeCoords.push([x, -18]);
    }
    for (let z = -14; z <= 18; z += 8) {
      treeCoords.push([-31, z]);
      treeCoords.push([35, z]);
    }
    // Extended boulevard trees stretching east and west down the avenue
    [-132, -112, -84, -68, -50, 62, 76, 92, 118, 138].forEach((tx) => {
      treeCoords.push([tx, 18.8]);
      treeCoords.push([tx + 5, 39.2]);
    });
    // Far-side trees flanking Auto Parts Store
    [-31, -21, 17, 29].forEach((tx) => treeCoords.push([tx, 39.2]));

    // Layered organic deciduous boulevard trees (tapered trunks + multi-sphere rich foliage crowns!)
    const trunkGeo = new THREE.CylinderGeometry(0.18, 0.32, 2.5, 10);
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x563d2d, roughness: 0.94 });
    const branchGeo = new THREE.CylinderGeometry(0.08, 0.14, 1.3, 7);
    const puffGeo = new THREE.SphereGeometry(1.0, 12, 10);
    const leafMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.86, metalness: 0.02 });

    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCoords.length);
    const branches = new THREE.InstancedMesh(branchGeo, trunkMat, treeCoords.length * 2);
    const crowns = new THREE.InstancedMesh(puffGeo, leafMat, treeCoords.length * 5);
    trunks.castShadow = true;
    crowns.castShadow = true;
    crowns.receiveShadow = true;

    const dummy = new THREE.Object3D();
    const color = new THREE.Color();
    const puffOffsets: Array<[number, number, number, number, number]> = [
      [0, 3.55, 0, 1.38, 0.04],       // main central crown
      [-0.75, 2.95, 0.42, 1.02, -0.02], // lower shaded left lobe
      [0.82, 3.1, -0.35, 1.08, 0.01],  // mid right lobe
      [-0.35, 3.35, -0.78, 0.94, 0.0], // rear lobe
      [0.28, 4.35, 0.25, 0.92, 0.07],  // bright sunlit apex
    ];

    treeCoords.forEach(([tx, tz], i) => {
      const s = 0.9 + (i % 5) * 0.08;
      const rot = i * 1.37;
      dummy.position.set(tx, 1.2 * s, tz);
      dummy.rotation.set(0, rot, 0);
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      trunks.setMatrixAt(i, dummy.matrix);

      // Two woody limbs angling up into the canopy
      [-1, 1].forEach((side, bi) => {
        const ang = rot + side * 1.1;
        dummy.position.set(tx + Math.cos(ang) * 0.34 * s, 2.35 * s, tz + Math.sin(ang) * 0.34 * s);
        dummy.rotation.set(Math.sin(ang) * 0.55, 0, -Math.cos(ang) * 0.55);
        dummy.scale.set(s, s, s);
        dummy.updateMatrix();
        branches.setMatrixAt(i * 2 + bi, dummy.matrix);
      });

      // Five overlapping foliage spheres for a soft organic tree silhouette
      const baseHue = 0.28 + (i % 4) * 0.022;
      puffOffsets.forEach(([ox, oy, oz, rad, lightDelta], pi) => {
        const cRot = Math.cos(rot);
        const sRot = Math.sin(rot);
        const rx = ox * cRot - oz * sRot;
        const rz = ox * sRot + oz * cRot;
        dummy.position.set(tx + rx * s, oy * s, tz + rz * s);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(rad * s * 1.05, rad * s * 0.88, rad * s);
        dummy.updateMatrix();
        crowns.setMatrixAt(i * 5 + pi, dummy.matrix);
        color.setHSL(baseHue, 0.44 + (pi === 4 ? 0.06 : 0), Math.min(0.48, 0.30 + (i % 3) * 0.03 + lightDelta));
        crowns.setColorAt(i * 5 + pi, color);
      });
    });
    trunks.computeBoundingSphere();
    branches.computeBoundingSphere();
    crowns.computeBoundingSphere();
    this.group.add(trunks, branches, crowns);

    // Subtle overhead street power cables spanning across ул. Центральная (matching cnic.png!)
    const cableMat = new THREE.LineBasicMaterial({ color: 0x1f2937, transparent: true, opacity: 0.65 });
    [-46, -24, 18, 42].forEach((cx) => {
      [-0.25, 0.25].forEach((ox) => {
        const pts: THREE.Vector3[] = [];
        const p0 = new THREE.Vector3(cx + ox, 9.6, 17);
        const p1 = new THREE.Vector3(cx + ox + 1.2, 10.2, 41);
        for (let s = 0; s <= 12; s++) {
          const t = s / 12;
          const v = new THREE.Vector3().lerpVectors(p0, p1, t);
          v.y -= Math.sin(t * Math.PI) * 1.1;
          pts.push(v);
        }
        const geo = new THREE.BufferGeometry().setFromPoints(pts);
        this.group.add(new THREE.Line(geo, cableMat));
      });
    });

    // Spawn walking male & female pedestrians strolling along sidewalks & crosswalk
    this.pedestrians = new PedestrianSystem();
    this.group.add(this.pedestrians.group);
  }

  private buildStreetLights() {
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x262c36, metalness: 0.75, roughness: 0.4 });
    const addLamp = (lx: number, lz: number, dirZ: 1 | -1) => {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 6.2, 8), poleMat);
      pole.position.set(lx, 3.1, lz);
      pole.castShadow = Math.abs(lx) <= 32;
      this.group.add(pole);

      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 1.4), poleMat);
      arm.position.set(lx, 6.1, lz + dirZ * 0.6);
      this.group.add(arm);

      const bulb = new THREE.Mesh(
        new THREE.BoxGeometry(0.35, 0.08, 0.5),
        new THREE.MeshStandardMaterial({ color: 0xfff7ed, emissive: 0xfde68a, emissiveIntensity: 0.2 })
      );
      bulb.position.set(lx, 6.02, lz + dirZ * 1.2);
      this.group.add(bulb);
      this.streetLampBulbs.push(bulb);

      // Keep real PointLights only on the 4 hero lamps near the garage & crosswalk to cut GPU shader cost
      if (Math.abs(lx) <= 14) {
        const light = new THREE.PointLight(0xffdfb0, 0, 26, 1.4);
        light.position.set(lx, 5.6, lz + dirZ * 1.2);
        this.group.add(light);
        this.streetLights.push(light);
      }

      const lampHalo = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: this.warmGlareTex,
          blending: THREE.AdditiveBlending,
          transparent: true,
          opacity: 0,
          depthWrite: false,
        })
      );
      lampHalo.position.set(lx, 5.95, lz + dirZ * 1.2);
      lampHalo.scale.set(4.6, 4.6, 1);
      this.group.add(lampHalo);
      this.streetLampGlares.push(lampHalo);
    };

    // Near side (garage side) stretching far down the avenue
    [-136, -108, -80, -52, -26, -8, 12, 30, 62, 92, 120, 146].forEach((lx) => addLamp(lx, 22.8, 1));
    // Far side (Auto Parts Store side)
    [-122, -94, -66, -22, -9, 10.5, 24, 58, 86, 114, 142].forEach((lx) => addLamp(lx, 35.4, -1));
  }

  public buildTrafficWithFactory(vf: VehicleFactory) {
    // Clear & dispose any prior traffic cars cleanly
    this.trafficCars.forEach((tc) => {
      this.group.remove(tc.mesh);
      if (tc.handle) vf.disposeVehicle(tc.handle);
    });
    this.trafficCars = [];

    const specs: { archId: string; color: string; dir: 1 | -1; startX: number; speed: number }[] = [
      { archId: 'corsa_gt3', color: '#dc2626', dir: 1, startX: -48, speed: 12.5 },
      { archId: 'solaris_next', color: '#e2e8f0', dir: -1, startX: 46, speed: 9.8 },
      { archId: 'bars_dakar', color: '#c2410c', dir: 1, startX: 12, speed: 8.6 },
      { archId: 'mustanger_v8', color: '#1e3a8a', dir: -1, startX: -12, speed: 11.4 },
      { archId: 'phantom_v12', color: '#eab308', dir: 1, startX: 78, speed: 13.8 },
      { archId: 'titan_cargo', color: '#334155', dir: -1, startX: 108, speed: 7.9 },
      { archId: 'volga_2400', color: '#0f766e', dir: 1, startX: -116, speed: 9.2 },
      { archId: 'lada_niva', color: '#b45309', dir: -1, startX: -84, speed: 8.4 },
    ];

    const emptySub = (key: VehicleInstance['subsystems']['engine']['key']) => ({
      key,
      label: key,
      condition: 100,
      targetFault: false,
      diagnosed: true,
      isHidden: false,
      repaired: true,
      requiredItemId: '',
      requiredToolId: '',
      faultDescription: '',
    });

    specs.forEach((spec, idx) => {
      const arch = VEHICLE_ARCHETYPES.find((a) => a.id === spec.archId) || VEHICLE_ARCHETYPES[0];
      const fakeVeh: VehicleInstance = {
        id: `traffic_${idx}`,
        archetypeId: arch.id,
        type: arch.type,
        brand: arch.brand,
        model: arch.model,
        year: 2024,
        mileage: 25000,
        color: spec.color,
        plate: `Т${100 + idx}АВ`,
        subsystems: {
          engine: emptySub('engine'),
          transmission: emptySub('transmission'),
          suspension: emptySub('suspension'),
          brakes: emptySub('brakes'),
          battery: emptySub('battery'),
          tires: emptySub('tires'),
          body: emptySub('body'),
          cooling: emptySub('cooling'),
          electronics: emptySub('electronics'),
        },
        hoodOpen: false,
        oilService: { oldOilDrained: true, filterReplaced: true, newOilFilled: true, level: 100, quality: 100 },
        brakeService: {
          wheelRemoved: { fl: false, fr: false, rl: false, rr: false },
          padsReplaced: { fl: true, fr: true, rl: true, rr: true },
        },
        engineRunning: true,
        liftIndex: null,
        parkSlot: 0,
        tested: true,
      };
      const handle: VehicleVisualHandle = vf.createVehicleVisual(fakeVeh);
      // Disable raycast interaction on passing traffic cars
      handle.interactiveMeshes.forEach((obj) => {
        delete obj.userData.interactive;
      });
      handle.group.traverse((child) => {
        if (child.userData.interactive) delete child.userData.interactive;
      });

      const glareSprites: THREE.Sprite[] = [];
      const headSprites: THREE.Sprite[] = [];
      const tailSprites: THREE.Sprite[] = [];
      // Headlight & taillight additive glow flares for dusk/night & braking realism
      [-arch.width * 0.34, arch.width * 0.34].forEach((ox) => {
        const hl = new THREE.Sprite(
          new THREE.SpriteMaterial({
            map: this.warmGlareTex,
            blending: THREE.AdditiveBlending,
            transparent: true,
            opacity: 0,
            depthWrite: false,
          })
        );
        hl.position.set(ox, arch.rideHeight + 0.38, arch.length * 0.5 + 0.14);
        hl.scale.set(1.6, 1.1, 1);
        handle.group.add(hl);
        glareSprites.push(hl);
        headSprites.push(hl);

        const tl = new THREE.Sprite(
          new THREE.SpriteMaterial({
            map: this.warmGlareTex,
            color: 0xef4444,
            blending: THREE.AdditiveBlending,
            transparent: true,
            opacity: 0,
            depthWrite: false,
          })
        );
        tl.position.set(ox, arch.rideHeight + 0.42, -arch.length * 0.5 - 0.12);
        tl.scale.set(1.15, 0.72, 1);
        handle.group.add(tl);
        glareSprites.push(tl);
        tailSprites.push(tl);
      });

      // Seated adult driver (and passenger on most cars) — full realistic height inside cabin!
      const baseOffsetY = arch.rideHeight - 0.14;
      const beltY = baseOffsetY + (arch.type === 'suv' || arch.type === 'truck' ? 0.76 : 0.64);
      const roofY = arch.rideHeight + arch.height * 0.78;
      const roofZ = arch.type === 'truck' ? arch.length * 0.06 : arch.type === 'suv' ? -0.35 : -0.22;
      // Match exact seat cushion top height in VehicleFactory (beltY - 0.24 + 0.06 = beltY - 0.18)
      const cushionTopY = beltY - 0.18;
      const availHeadroom = roofY - 0.08 - cushionTopY;
      // Person head top sits at ~0.68m above seat cushion at scale=1
      const fitScale = Math.min(0.95, Math.max(0.58, (availHeadroom - 0.05) / 0.68));
      const seatZ = roofZ + 0.05;

      const driverPalettes = [
        { gender: 'male' as const, jacket: 0x1e293b, shirt: 0xe2e8f0, skin: 0xe8be9e, hair: 0x2c1e16, hairStyle: 'short' as const, hat: 'cap' as const, hatColor: 0x0f172a, beard: true, sun: true },
        { gender: 'female' as const, jacket: 0xbe185d, shirt: 0xfce7f3, skin: 0xf0c9ab, hair: 0x4a2f1d, hairStyle: 'long' as const, hat: 'none' as const, hatColor: 0x1e293b, beard: false, sun: false },
        { gender: 'male' as const, jacket: 0x0f766e, shirt: 0xfef3c7, skin: 0xd9a782, hair: 0x1c1917, hairStyle: 'short' as const, hat: 'beanie' as const, hatColor: 0x1f2937, beard: false, sun: true },
        { gender: 'female' as const, jacket: 0x4338ca, shirt: 0xe0e7ff, skin: 0xecc4a8, hair: 0xb47d3e, hairStyle: 'ponytail' as const, hat: 'none' as const, hatColor: 0x1e293b, beard: false, sun: true },
        { gender: 'male' as const, jacket: 0x334155, shirt: 0xf8fafc, skin: 0xcfa07b, hair: 0x271c15, hairStyle: 'short' as const, hat: 'none' as const, hatColor: 0x111827, beard: true, sun: false },
        { gender: 'female' as const, jacket: 0x047857, shirt: 0xd1fae5, skin: 0xe5b895, hair: 0x7c2d12, hairStyle: 'bob' as const, hat: 'none' as const, hatColor: 0x1e293b, beard: false, sun: false },
      ];
      const passPalettes = [
        { gender: 'female' as const, jacket: 0xe11d48, shirt: 0xffe4e6, skin: 0xeec6a9, hair: 0xa16207, hairStyle: 'bob' as const, hat: 'none' as const, hatColor: 0x1e293b, beard: false, sun: false },
        { gender: 'male' as const, jacket: 0x1d4ed8, shirt: 0xe0f2fe, skin: 0xd8a680, hair: 0x1f1916, hairStyle: 'short' as const, hat: 'cap' as const, hatColor: 0x334155, beard: true, sun: true },
        { gender: 'female' as const, jacket: 0x7e22ce, shirt: 0xf3e8ff, skin: 0xe8bc9b, hair: 0x2c1e16, hairStyle: 'long' as const, hat: 'none' as const, hatColor: 0x1e293b, beard: false, sun: false },
        { gender: 'male' as const, jacket: 0xb45309, shirt: 0xfef3c7, skin: 0xcfa07b, hair: 0x3b281c, hairStyle: 'short' as const, hat: 'beanie' as const, hatColor: 0x0f172a, beard: false, sun: false },
      ];

      const occupants: SeatedPersonHandle[] = [];
      const dp = driverPalettes[idx % driverPalettes.length];
      const driver = createSeatedPerson({
        gender: dp.gender,
        skinColor: dp.skin,
        jacketColor: dp.jacket,
        shirtColor: dp.shirt,
        hairColor: dp.hair,
        hairStyle: dp.hairStyle,
        hatStyle: dp.hat,
        hatColor: dp.hatColor,
        beard: dp.beard,
        sunglasses: dp.sun,
        isDriver: true,
        scale: fitScale,
      });
      driver.group.position.set(-0.38, cushionTopY, seatZ);
      handle.group.add(driver.group);
      occupants.push(driver);

      // Front passenger in most passing cars (mixed male & female + varied animations!)
      const personalities: Array<'talk' | 'wave' | 'chill'> = ['talk', 'wave', 'chill'];
      if (idx % 3 !== 0) {
        const pp = passPalettes[idx % passPalettes.length];
        const passenger = createSeatedPerson({
          gender: pp.gender,
          skinColor: pp.skin,
          jacketColor: pp.jacket,
          shirtColor: pp.shirt,
          hairColor: pp.hair,
          hairStyle: pp.hairStyle,
          hatStyle: pp.hat,
          hatColor: pp.hatColor,
          beard: pp.beard,
          sunglasses: pp.sun,
          isDriver: false,
          personality: personalities[idx % personalities.length],
          scale: fitScale * (pp.gender === 'female' ? 0.96 : 1.0),
        });
        passenger.group.position.set(0.38, cushionTopY, seatZ);
        handle.group.add(passenger.group);
        occupants.push(passenger);
      }

      const z = spec.dir === 1 ? 31.8 : 26.2;
      // VehicleFactory vehicles face +Z forward
      handle.group.rotation.y = spec.dir === 1 ? Math.PI / 2 : -Math.PI / 2;
      handle.group.position.set(spec.startX, 0.02, z);
      this.group.add(handle.group);
      this.trafficCars.push({
        mesh: handle.group,
        speed: spec.speed,
        currentSpeed: spec.speed,
        maxSpeed: spec.speed,
        dir: spec.dir,
        z,
        width: arch.width,
        length: arch.length,
        wheelRadius: arch.wheelRadius,
        wheels: handle.wheels,
        glareSprites,
        headSprites,
        tailSprites,
        occupants,
        handle,
      });
    });
  }

  public syncFaultMarkers(faults: GarageFault[]) {
    const activeIds = new Set(faults.map((f) => f.id));
    this.faultMarkers.forEach((grp, id) => {
      if (!activeIds.has(id)) {
        this.faultMarkerGroup.remove(grp);
        this.faultMarkers.delete(id);
      }
    });

    faults.forEach((f) => {
      let grp = this.faultMarkers.get(f.id);
      if (!grp) {
        grp = new THREE.Group();
        const beaconMat = new THREE.MeshStandardMaterial({
          color: 0xef4444,
          emissive: 0xef4444,
          emissiveIntensity: 2.2,
          roughness: 0.25,
        });
        const cone = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), beaconMat);
        cone.position.y = 0.2;
        this.registerInteractive(
          cone,
          `garage_fault::${f.id}`,
          `Поломка: ${f.title}`,
          f.description,
          `E / ЛКМ — устранить ($${f.repairCost})`
        );
        grp.add(cone);

        const ring = new THREE.Mesh(
          new THREE.RingGeometry(0.32, 0.44, 24),
          new THREE.MeshBasicMaterial({ color: 0xf97316, side: THREE.DoubleSide, transparent: true, opacity: 0.85 })
        );
        ring.rotation.x = Math.PI / 2;
        ring.position.y = 0.2;
        grp.add(ring);

        const halo = new THREE.Sprite(
          new THREE.SpriteMaterial({
            map: this.warmGlareTex,
            color: 0xef4444,
            blending: THREE.AdditiveBlending,
            transparent: true,
            opacity: 0.72,
            depthWrite: false,
          })
        );
        halo.position.y = 0.2;
        halo.scale.set(1.5, 1.5, 1);
        grp.add(halo);

        this.faultMarkerGroup.add(grp);
        this.faultMarkers.set(f.id, grp);
      }
      grp.position.set(f.worldPos.x, f.worldPos.y, f.worldPos.z);
    });
  }

  private getRoofHeightAt(x: number, z: number): number {
    // Active garage roof (tracks expansions dynamically)
    const g = this.garageRoofZone;
    if (x >= g.xMin && x <= g.xMax && z >= g.zMin && z <= g.zMax) {
      return x <= 8.2 ? 8.1 : g.y;
    }
    // Movable equipment shop roof
    const e = this.equipShopRoofZone;
    if (x >= e.xMin && x <= e.xMax && z >= e.zMin && z <= e.zMax) {
      return e.y;
    }
    let maxRoof = 0;
    for (let i = 0; i < this.roofZones.length; i++) {
      const rz = this.roofZones[i];
      if (x >= rz.xMin && x <= rz.xMax && z >= rz.zMin && z <= rz.zMax && rz.y > maxRoof) {
        maxRoof = rz.y;
      }
    }
    return maxRoof;
  }

  private buildRain() {
    // Fixed roofs: warehouse, Auto Parts Store (+ awning), and all 6 street shops (+ awnings)
    this.roofZones.push(
      { xMin: -25.9, xMax: -16.1, zMin: -7.9, zMax: 2.1, y: 5.0 }, // Warehouse
      { xMin: -7.6, xMax: 7.6, zMin: 40.3, zMax: 51.3, y: 5.6 }, // Auto Parts Store
      { xMin: -28.9, xMax: -17.1, zMin: 38.9, zMax: 44.5, y: 4.5 }, // Cafe
      { xMin: 17.1, xMax: 28.9, zMin: 38.9, zMax: 44.5, y: 4.5 }, // Tire shop
      { xMin: -62.1, xMax: -49.9, zMin: 37.9, zMax: 43.5, y: 4.5 }, // Mini-market
      { xMin: 49.9, xMax: 62.1, zMin: 37.9, zMax: 43.5, y: 4.5 }, // Car wash
      { xMin: -65.8, xMax: -54.2, zMin: 15.8, zMax: 21.5, y: 4.5 }, // Pizzeria
      { xMin: 56.5, xMax: 67.5, zMin: 15.8, zMax: 21.5, y: 4.5 } // Detailing
    );

    const count = 1100;
    const positions = new Float32Array(count * 6);
    this.rainDrops = [];
    for (let i = 0; i < count; i++) {
      const x = -52 + Math.random() * 124;
      const z = -18 + Math.random() * 76;
      const roofY = this.getRoofHeightAt(x, z);
      const y = roofY + 0.8 + Math.random() * Math.max(4, 23 - roofY);
      const speed = 19 + Math.random() * 7;
      this.rainDrops.push({ x, y, z, speed });
      const idx = i * 6;
      positions[idx] = x;
      positions[idx + 1] = y;
      positions[idx + 2] = z;
      positions[idx + 3] = x + 0.04;
      positions[idx + 4] = y - 0.82;
      positions[idx + 5] = z;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.LineBasicMaterial({
      color: 0xaed4ff,
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
    });
    this.rainPoints = new THREE.LineSegments(geo, mat);
    this.rainPoints.visible = false;
    this.rainPoints.frustumCulled = false;
    this.group.add(this.rainPoints);
  }

  private getWorldAlignedBayTexture(
    cache: Map<string, THREE.CanvasTexture>,
    style: GarageThemeStyle,
    baseTex: THREE.CanvasTexture,
    bayStartX: number,
    bayWidth: number,
    tileWorldWidth: number,
    repeatY: number
  ): THREE.CanvasTexture {
    const key = `${style}:${bayStartX.toFixed(2)}:${bayWidth.toFixed(2)}`;
    const existing = cache.get(key);
    if (existing) return existing;
    const cloned = baseTex.clone();
    cloned.wrapS = THREE.RepeatWrapping;
    cloned.wrapT = THREE.RepeatWrapping;
    cloned.repeat.set(bayWidth / tileWorldWidth, repeatY);
    const rawOff = ((bayStartX - -8.0) / tileWorldWidth) % 1;
    cloned.offset.set(rawOff < 0 ? rawOff + 1 : rawOff, 0);
    cloned.colorSpace = THREE.SRGBColorSpace;
    cloned.anisotropy = Math.min(8, this.maxAniso);
    cloned.needsUpdate = true;
    cache.set(key, cloned);
    return cloned;
  }

  public setGarageTier(liftCount: number) {
    const showBay2 = liftCount >= 2;
    const showBay3 = liftCount >= 3;
    const showBay4 = liftCount >= 4;
    const showBay5 = liftCount >= 5;
    this.expandedBayGroup.visible = showBay2;
    this.bay3Group.visible = showBay3;
    this.bay4Group.visible = showBay4;
    this.bay5Group.visible = showBay5;
    const eastWall = showBay5 ? 32.8 : showBay4 ? 26.6 : showBay3 ? 20.4 : showBay2 ? 14.2 : 8;
    this.rightWall.position.x = eastWall;
    this.garageRoofZone.xMax = eastWall + 0.3;
    if (this.lifts[1]) this.lifts[1].group.visible = showBay2;
    if (this.lifts[2]) this.lifts[2].group.visible = showBay3;
    if (this.lifts[3]) this.lifts[3].group.visible = showBay4;
    if (this.lifts[4]) this.lifts[4].group.visible = showBay5;
    // Hide unused bay PointLights so WebGL evaluates fewer active lights
    [showBay2, showBay3, showBay4, showBay5].forEach((vis, i) => {
      if (this.bayLights[i]) this.bayLights[i].visible = vis;
    });
    const shopX = showBay5 ? 40.2 : showBay4 ? 34.4 : showBay3 ? 28.5 : 24;
    if (this.equipmentShopGroup) {
      this.equipmentShopGroup.position.x = shopX;
    }
    this.equipShopRoofZone.xMin = shopX - 4.9;
    this.equipShopRoofZone.xMax = shopX + 4.9;
    this.zones.shop.x = shopX;
  }

  public setGarageTheme(garageId: string, liftCount: number) {
    this.setGarageTier(liftCount);
    const styleMap: Record<string, GarageThemeStyle> = {
      garage_starter: 'starter',
      garage_double: 'double',
      garage_pro: 'pro',
      garage_tuning: 'tuning',
      garage_empire: 'empire',
    };
    const style: GarageThemeStyle = styleMap[garageId] || 'starter';
    if (style === this.currentGarageStyle) return;
    this.currentGarageStyle = style;

    let wallTex = this.wallThemeTextures.get(style);
    if (!wallTex) {
      wallTex = createGarageWallThemeTexture(style, this.maxAniso);
      this.wallThemeTextures.set(style, wallTex);
    }
    let floorMaps = this.floorThemeTextures.get(style);
    if (!floorMaps) {
      floorMaps = createGarageFloorThemeTexture(style, this.maxAniso);
      this.floorThemeTextures.set(style, floorMaps);
    }

    const themeSpec: Record<
      GarageThemeStyle,
      {
        doorTint: number;
        steel: number;
        darkSteel: number;
        roof: number;
        skylight: number;
        skylightOpacity: number;
        floorRough: number;
        floorMetal: number;
        wallRough: number;
        wallMetal: number;
        liftPost: number;
        liftArm: number;
        ledColor: number;
        accent: number;
      }
    > = {
      starter: {
        doorTint: 0xd6cfc2,
        steel: 0x5c4f42,
        darkSteel: 0x2c241d,
        roof: 0x3b352f,
        skylight: 0x9ca3af,
        skylightOpacity: 0.4,
        floorRough: 0.88,
        floorMetal: 0.03,
        wallRough: 0.92,
        wallMetal: 0.03,
        liftPost: 0xeab308,
        liftArm: 0xca8a04,
        ledColor: 0xffd399,
        accent: 0xf59e0b,
      },
      double: {
        doorTint: 0xcbd5e1,
        steel: 0x475569,
        darkSteel: 0x1e293b,
        roof: 0x334155,
        skylight: 0x94a3b8,
        skylightOpacity: 0.44,
        floorRough: 0.82,
        floorMetal: 0.05,
        wallRough: 0.84,
        wallMetal: 0.08,
        liftPost: 0x38bdf8,
        liftArm: 0x0284c7,
        ledColor: 0xf1f5f9,
        accent: 0x38bdf8,
      },
      pro: {
        doorTint: 0xe2e8f0,
        steel: 0x334155,
        darkSteel: 0x0f172a,
        roof: 0x1f2937,
        skylight: 0x64748b,
        skylightOpacity: 0.46,
        floorRough: 0.76,
        floorMetal: 0.06,
        wallRough: 0.72,
        wallMetal: 0.14,
        liftPost: 0x10b981,
        liftArm: 0x059669,
        ledColor: 0xe8fff6,
        accent: 0x10b981,
      },
      tuning: {
        doorTint: 0x334155,
        steel: 0x1f2937,
        darkSteel: 0x0b0f17,
        roof: 0x111827,
        skylight: 0x475569,
        skylightOpacity: 0.52,
        floorRough: 0.74,
        floorMetal: 0.07,
        wallRough: 0.62,
        wallMetal: 0.18,
        liftPost: 0xf43f5e,
        liftArm: 0xbe123c,
        ledColor: 0xffe4e6,
        accent: 0xf43f5e,
      },
      empire: {
        doorTint: 0x1e1b2e,
        steel: 0x312e81,
        darkSteel: 0x09090b,
        roof: 0x12101d,
        skylight: 0x6366f1,
        skylightOpacity: 0.48,
        floorRough: 0.68,
        floorMetal: 0.09,
        wallRough: 0.54,
        wallMetal: 0.22,
        liftPost: 0xa855f7,
        liftArm: 0xd97706,
        ledColor: 0xf3e8ff,
        accent: 0xa855f7,
      },
    };

    const spec = themeSpec[style];
    this.garageWallMat.map = wallTex;
    this.garageWallMat.roughness = spec.wallRough;
    this.garageWallMat.metalness = spec.wallMetal;
    this.garageWallMat.needsUpdate = true;

    this.extWallEntries.forEach(({ mat, bayStartX, bayWidth }) => {
      mat.map = this.getWorldAlignedBayTexture(
        this.extWallTexCache,
        style,
        wallTex,
        bayStartX,
        bayWidth,
        8.0,
        1.0
      );
      mat.roughness = spec.wallRough;
      mat.metalness = spec.wallMetal;
      mat.needsUpdate = true;
    });

    this.mainFloorMat.map = floorMaps;
    this.mainFloorMat.bumpMap = null;
    this.mainFloorMat.roughness = spec.floorRough;
    this.mainFloorMat.metalness = spec.floorMetal;
    this.mainFloorMat.needsUpdate = true;

    this.extFloorEntries.forEach(({ mat, bayStartX, bayWidth }) => {
      mat.map = this.getWorldAlignedBayTexture(
        this.extFloorTexCache,
        style,
        floorMaps,
        bayStartX,
        bayWidth,
        4.0,
        4.0
      );
      mat.bumpMap = null;
      mat.roughness = spec.floorRough;
      mat.metalness = spec.floorMetal;
      mat.needsUpdate = true;
    });

    this.doorMat.color.setHex(spec.doorTint);
    this.baySteelMat.color.setHex(spec.steel);
    this.bayDarkSteelMat.color.setHex(spec.darkSteel);
    this.bayRoofMat.color.setHex(spec.roof);
    this.baySkylightMat.color.setHex(spec.skylight);
    this.baySkylightMat.opacity = spec.skylightOpacity;

    this.liftPostMats.forEach((m) => m.color.setHex(spec.liftPost));
    this.liftArmMats.forEach((m) => m.color.setHex(spec.liftArm));
    this.accentStripeMats.forEach((m) => {
      m.color.setHex(spec.accent);
      m.emissive.setHex(spec.accent);
      m.emissiveIntensity = style === 'empire' ? 0.95 : style === 'tuning' ? 0.8 : 0.55;
    });
    this.studioLedLights.forEach((l) => l.color.setHex(spec.ledColor));
    this.studioLedStrips.forEach((s) => {
      (s.material as THREE.MeshStandardMaterial).emissive.setHex(spec.ledColor);
    });
  }

  public setLedUpgrade(upgraded: boolean) {
    this.studioLedLights.forEach((l) => {
      l.intensity = upgraded ? 18 : 13;
      l.decay = 1.75;
    });
    this.studioLedStrips.forEach((s) => {
      const m = s.material as THREE.MeshStandardMaterial;
      m.emissiveIntensity = upgraded ? 2.0 : 1.45;
    });
  }

  public setShopOpen(isOpen: boolean) {
    if (this.isShopOpenState === isOpen || !this.shopStatusMat) return;
    this.isShopOpenState = isOpen;
    const tex = isOpen ? this.shopStatusOpenTex : this.shopStatusClosedTex;
    this.shopStatusMat.map = tex;
    this.shopStatusMat.emissiveMap = tex;
    this.shopStatusMat.emissive.setHex(isOpen ? 0x22c55e : 0xef4444);
    this.shopStatusMat.needsUpdate = true;
    (this.shopStatusGlare.material as THREE.SpriteMaterial).color.setHex(isOpen ? 0x22c55e : 0xef4444);
  }

  public update(
    dt: number,
    isNight: boolean,
    weather: WeatherType,
    ledUpgraded: boolean,
    courierVanPos?: { x: number; z: number; yaw: number } | null,
    playerCarPos?: { x: number; z: number; yaw: number; halfX: number; halfZ: number } | null
  ) {
    this.doorCurrentY = THREE.MathUtils.damp(this.doorCurrentY, this.doorTargetY, 5.5, dt);
    this.garageDoor.position.y = this.doorCurrentY;
    const openFrac = THREE.MathUtils.clamp((this.doorCurrentY - 2.0) / 3.15, 0, 1);
    const extDoorScaleY = THREE.MathUtils.lerp(1.0, 0.12, openFrac);
    const extDoorY = THREE.MathUtils.lerp(2.0, 3.88, openFrac);
    this.extraBayDoors.forEach((d) => {
      d.scale.y = extDoorScaleY;
      d.position.y = extDoorY;
    });

    this.lifts.forEach((lift) => {
      lift.currentHeight = THREE.MathUtils.damp(lift.currentHeight, lift.targetHeight, 4.2, dt);
      lift.carriageLeft.position.y = 0.08 + lift.currentHeight;
      lift.carriageRight.position.y = 0.08 + lift.currentHeight;
      lift.vehicleMount.position.y = lift.currentHeight;
    });

    const dustObj = this.group.getObjectByName('workshop_dust_motes') as THREE.Points | undefined;
    if (dustObj) {
      dustObj.visible = weather !== 'rain' && !isNight;
      if (dustObj.visible) {
        dustObj.rotation.y += dt * 0.025;
        dustObj.position.y = Math.sin(performance.now() * 0.0004) * 0.15;
      }
    }

    // Authentic synchronized Russian traffic signal cycle
    const cycleDurations: Record<TrafficSignalState, number> = {
      car_green: 10.0,
      car_yellow: 3.0,
      ped_green: 6.8,
      ped_blink: 2.4,
      car_yellow_prep: 1.6,
    };
    this.signalTimer += dt;
    if (this.signalTimer >= cycleDurations[this.signalState]) {
      this.signalTimer = 0;
      const order: TrafficSignalState[] = [
        'car_green',
        'car_yellow',
        'ped_green',
        'ped_blink',
        'car_yellow_prep',
      ];
      this.signalState = order[(order.indexOf(this.signalState) + 1) % order.length];
    }

    const occTime = performance.now() * 0.001;
    const redOn =
      this.signalState === 'ped_green' ||
      this.signalState === 'ped_blink' ||
      this.signalState === 'car_yellow_prep';
    const yellowOn =
      this.signalState === 'car_yellow' || this.signalState === 'car_yellow_prep';
    const greenOn = this.signalState === 'car_green';
    const pedGreenOn =
      this.signalState === 'ped_green' ||
      (this.signalState === 'ped_blink' && Math.floor(occTime * 5.2) % 2 === 0);
    const pedRedOn = !pedGreenOn && this.signalState !== 'ped_blink';

    const signalKey = `${this.signalState}:${pedGreenOn ? 1 : 0}:${isNight ? 1 : 0}`;
    if (signalKey !== this.lastSignalVisualKey) {
      this.lastSignalVisualKey = signalKey;
      const glowBoost = isNight ? 3.0 : 2.1;
      const glareOp = isNight ? 0.85 : 0.42;
      this.signalLensMats.red.forEach((m) => (m.emissiveIntensity = redOn ? glowBoost : 0.06));
      this.signalLensMats.yellow.forEach((m) => (m.emissiveIntensity = yellowOn ? glowBoost : 0.06));
      this.signalLensMats.green.forEach((m) => (m.emissiveIntensity = greenOn ? glowBoost : 0.06));
      this.signalLensMats.redGlares.forEach((s) => ((s.material as THREE.SpriteMaterial).opacity = redOn ? glareOp : 0));
      this.signalLensMats.yellowGlares.forEach((s) => ((s.material as THREE.SpriteMaterial).opacity = yellowOn ? glareOp : 0));
      this.signalLensMats.greenGlares.forEach((s) => ((s.material as THREE.SpriteMaterial).opacity = greenOn ? glareOp : 0));
      this.signalLensMats.pedRed.forEach((m) => {
        m.emissiveIntensity = pedRedOn ? glowBoost : 0.02;
        m.color.setScalar(pedRedOn ? 1.0 : 0.16);
      });
      this.signalLensMats.pedGreen.forEach((m) => {
        m.emissiveIntensity = pedGreenOn ? glowBoost : 0.02;
        m.color.setScalar(pedGreenOn ? 1.0 : 0.16);
      });
    }

    // Read live pedestrian positions so cars ALWAYS yield to anyone inside the crosswalk
    const pedPositions = this.pedestrians ? this.pedestrians.getActorPositions() : [];

    // Compute oriented bounding half-extents for the delivery van if active
    let vanObs: TrafficObstacle | null = null;
    if (courierVanPos) {
      const c = Math.abs(Math.cos(courierVanPos.yaw));
      const s = Math.abs(Math.sin(courierVanPos.yaw));
      vanObs = {
        x: courierVanPos.x,
        z: courierVanPos.z,
        halfX: 0.98 * c + 2.4 * s,
        halfZ: 2.4 * c + 0.98 * s,
        dir: 0,
      };
    }

    // Compute oriented bounding half-extents for the player's car during test drive
    let playerCarObs: TrafficObstacle | null = null;
    if (playerCarPos) {
      const c = Math.abs(Math.cos(playerCarPos.yaw));
      const s = Math.abs(Math.sin(playerCarPos.yaw));
      playerCarObs = {
        x: playerCarPos.x,
        z: playerCarPos.z,
        halfX: playerCarPos.halfX * c + playerCarPos.halfZ * s,
        halfZ: playerCarPos.halfZ * c + playerCarPos.halfX * s,
        dir: 0,
      };
    }

    const eastStopLines = [-43.4, -4.4, 44.6];
    const westStopLines = [55.4, 4.4, -32.6];
    const loopLen = 336; // [-168, +168]

    // Reuse pre-allocated snapshot array to avoid per-frame GC allocations
    this._trafficSnapshot.length = this.trafficCars.length;
    for (let i = 0; i < this.trafficCars.length; i++) {
      const c = this.trafficCars[i];
      if (!this._trafficSnapshot[i]) {
        this._trafficSnapshot[i] = { x: c.mesh.position.x, z: c.z, dir: c.dir, len: c.length };
      } else {
        this._trafficSnapshot[i].x = c.mesh.position.x;
        this._trafficSnapshot[i].z = c.z;
        this._trafficSnapshot[i].dir = c.dir;
        this._trafficSnapshot[i].len = c.length;
      }
    }
    const snapshot = this._trafficSnapshot;

    const obstacles: TrafficObstacle[] = [];
    this.trafficCars.forEach((tc, idx) => {
      let targetSpeed = tc.maxSpeed;
      const myX = snapshot[idx].x;
      const frontX = myX + tc.dir * (tc.length * 0.5);

      // A) Obey traffic lights behind stop lines
      if (this.signalState !== 'car_green') {
        const lines = tc.dir === 1 ? eastStopLines : westStopLines;
        for (let l = 0; l < lines.length; l++) {
          const distToLine = (lines[l] - frontX) * tc.dir;
          if (distToLine > -0.7 && distToLine < 24.0) {
            if (distToLine <= 0.85) {
              targetSpeed = 0;
            } else {
              const safeV = Math.sqrt(Math.max(0, 2 * 6.4 * (distToLine - 0.55)));
              targetSpeed = Math.min(targetSpeed, safeV);
            }
            break;
          }
        }
      }

      // B) Yield strictly to any pedestrian crossing the road OR entering the crosswalk area
      for (let p = 0; p < pedPositions.length; p++) {
        const ped = pedPositions[p];
        const inCrosswalkCorridor =
          Math.abs(ped.x) < 2.8 &&
          Math.abs(ped.z - 29) < 7.5 &&
          this.signalState !== 'car_green';
        const nearLane = Math.abs(ped.z - tc.z) < tc.width * 0.5 + 2.1;
        if (nearLane || inCrosswalkCorridor) {
          const distAhead = (ped.x - frontX) * tc.dir;
          if (distAhead > -0.5 && distAhead < 16.5) {
            targetSpeed =
              distAhead < 5.2 ? 0 : Math.min(targetSpeed, Math.max(0, (distAhead - 3.2) * 1.35));
          }
        }
      }

      // C) Yield to delivery courier van when it crosses the road
      if (vanObs && Math.abs(vanObs.z - tc.z) < tc.width * 0.5 + vanObs.halfZ + 1.2) {
        const distAhead = (vanObs.x - vanObs.halfX * tc.dir - frontX) * tc.dir;
        if (distAhead > -1.0 && distAhead < 18.0) {
          targetSpeed =
            distAhead < 3.6 ? 0 : Math.min(targetSpeed, Math.max(0, (distAhead - 2.4) * 1.5));
        }
      }

      // C2) Yield strictly to the player's car during test drive (NEVER drive through the player!)
      if (playerCarObs && Math.abs(playerCarObs.z - tc.z) < tc.width * 0.5 + playerCarObs.halfZ + 0.85) {
        const distAhead = (playerCarObs.x - playerCarObs.halfX * tc.dir - frontX) * tc.dir;
        const overlappingX =
          Math.abs(playerCarObs.x - myX) < tc.length * 0.5 + playerCarObs.halfX + 0.8;
        if (overlappingX) {
          targetSpeed = 0;
          tc.currentSpeed = 0;
        } else if (distAhead > -1.5 && distAhead < 19.0) {
          targetSpeed =
            distAhead < 4.2 ? 0 : Math.min(targetSpeed, Math.max(0, (distAhead - 2.8) * 1.4));
        }
      }

      // D) Queue cleanly behind cars ahead in the same lane (NO overlapping cars!)
      for (let j = 0; j < snapshot.length; j++) {
        if (j === idx || snapshot[j].dir !== tc.dir) continue;
        const wrapDist = ((snapshot[j].x - myX) * tc.dir + loopLen) % loopLen;
        const bumperGap = wrapDist - (tc.length * 0.5 + snapshot[j].len * 0.5);
        if (bumperGap > -2 && bumperGap < 14.0) {
          if (bumperGap < 2.9) {
            targetSpeed = 0;
          } else {
            const followV = tc.maxSpeed * ((bumperGap - 2.9) / 11.1);
            targetSpeed = Math.min(targetSpeed, followV);
          }
        }
      }

      // Smooth braking (stronger) vs acceleration (gentle)
      const isBraking = targetSpeed < tc.currentSpeed - 0.15;
      const rate = isBraking ? 13.5 : 6.2;
      if (tc.currentSpeed < targetSpeed) {
        tc.currentSpeed = Math.min(targetSpeed, tc.currentSpeed + rate * dt);
      } else {
        tc.currentSpeed = Math.max(targetSpeed, tc.currentSpeed - rate * dt);
      }

      const dist = tc.currentSpeed * dt;
      tc.mesh.position.x += tc.dir * dist;
      if (tc.dir === 1 && tc.mesh.position.x > 168) tc.mesh.position.x = -168;
      if (tc.dir === -1 && tc.mesh.position.x < -168) tc.mesh.position.x = 168;

      if (tc.wheels && dist > 0.0001) {
        const rotStep = dist / Math.max(0.25, tc.wheelRadius);
        tc.wheels.fl.rotation.x += rotStep;
        tc.wheels.fr.rotation.x += rotStep;
        tc.wheels.rl.rotation.x += rotStep;
        tc.wheels.rr.rotation.x += rotStep;
      }
      tc.occupants.forEach((occ) => {
        animateSeatedPerson(occ, occTime);
      });

      const headTarget = isNight ? 0.68 : 0.14;
      tc.headSprites.forEach((sp) => {
        const m = sp.material as THREE.SpriteMaterial;
        m.opacity = THREE.MathUtils.damp(m.opacity, headTarget, 4, dt);
      });

      const brakeActive = isBraking || tc.currentSpeed < 0.8;
      const tailTarget = brakeActive ? 0.96 : isNight ? 0.56 : 0.12;
      const tailScaleX = brakeActive ? 1.65 : 1.15;
      const tailScaleY = brakeActive ? 1.05 : 0.72;
      tc.tailSprites.forEach((sp) => {
        const m = sp.material as THREE.SpriteMaterial;
        m.opacity = THREE.MathUtils.damp(m.opacity, tailTarget, 10, dt);
        sp.scale.set(
          THREE.MathUtils.damp(sp.scale.x, tailScaleX, 10, dt),
          THREE.MathUtils.damp(sp.scale.y, tailScaleY, 10, dt),
          1
        );
      });

      obstacles.push({
        x: tc.mesh.position.x,
        z: tc.z,
        halfX: tc.length * 0.5,
        halfZ: tc.width * 0.5,
        dir: tc.dir,
      });
    });

    if (vanObs) obstacles.push(vanObs);
    if (playerCarObs) obstacles.push(playerCarObs);

    if (this.pedestrians) {
      this.pedestrians.update(dt, occTime, obstacles, this.signalState);
    }

    // Pulse & rotate active garage equipment fault markers
    const tSec = performance.now() * 0.001;
    this.faultMarkers.forEach((grp) => {
      grp.rotation.y = tSec * 2.4;
      const first = grp.children[0];
      if (first) first.position.y = 0.22 + Math.sin(tSec * 5.2) * 0.1;
    });

    const streetTarget = isNight ? 32 : 0;
    this.streetLights.forEach((sl) => {
      if (Math.abs(sl.intensity - streetTarget) > 0.05) {
        sl.intensity = THREE.MathUtils.damp(sl.intensity, streetTarget, 3, dt);
      }
      sl.visible = sl.intensity > 0.08;
    });
    if (this.lastBulbNight !== isNight) {
      this.lastBulbNight = isNight;
      this.streetLampBulbs.forEach((b) => {
        (b.material as THREE.MeshStandardMaterial).emissiveIntensity = isNight ? 2.6 : 0.22;
      });
      this.garageEntryBulbs.forEach((b) => {
        (b.material as THREE.MeshStandardMaterial).emissiveIntensity = isNight ? 2.5 : 0.25;
      });
      if (this.shopStatusMat) {
        this.shopStatusMat.emissiveIntensity = isNight ? 2.2 : 1.4;
        (this.shopStatusGlare.material as THREE.SpriteMaterial).opacity = isNight ? 0.62 : 0.28;
      }
    }
    this.streetLampGlares.forEach((g) => {
      const m = g.material as THREE.SpriteMaterial;
      const target = isNight ? 0.72 : 0;
      if (Math.abs(m.opacity - target) > 0.01) {
        m.opacity = THREE.MathUtils.damp(m.opacity, target, 3.2, dt);
      }
      g.visible = m.opacity > 0.015;
    });

    // Warm facade garage entry sconces & glowing shop windows at night
    this.garageEntryLights.forEach((l) => {
      const target = isNight ? 20 : 0;
      if (Math.abs(l.intensity - target) > 0.05) {
        l.intensity = THREE.MathUtils.damp(l.intensity, target, 3.0, dt);
      }
      l.visible = l.intensity > 0.08;
    });
    const shopWinTarget = isNight ? 1.15 : 0.28;
    this.streetShopWinMats.forEach((m) => {
      if (Math.abs(m.emissiveIntensity - shopWinTarget) > 0.01) {
        m.emissiveIntensity = THREE.MathUtils.damp(m.emissiveIntensity, shopWinTarget, 2.5, dt);
      }
    });
    const shopSignTarget = isNight ? 1.35 : 0.36;
    this.streetShopSignMats.forEach((m) => {
      if (Math.abs(m.emissiveIntensity - shopSignTarget) > 0.01) {
        m.emissiveIntensity = THREE.MathUtils.damp(m.emissiveIntensity, shopSignTarget, 2.5, dt);
      }
    });

    const ledHaloTarget = isNight ? (ledUpgraded ? 0.72 : 0.56) : ledUpgraded ? 0.52 : 0.36;
    this.ledGlareSprites.forEach((g) => {
      const m = g.material as THREE.SpriteMaterial;
      m.opacity = THREE.MathUtils.damp(m.opacity, ledHaloTarget, 3, dt);
    });

    const shaftTarget = isNight ? 0 : weather === 'rain' ? 0.03 : weather === 'overcast' ? 0.08 : 0.17;
    this.sunShaftMeshes.forEach((sh) => {
      const m = sh.material as THREE.MeshBasicMaterial;
      m.opacity = THREE.MathUtils.damp(m.opacity, shaftTarget, 2.5, dt);
      sh.visible = m.opacity > 0.008;
    });

    const bayBoost = isNight ? (ledUpgraded ? 48 : 30) : ledUpgraded ? 32 : 20;
    this.studioLedLights.forEach((l) => {
      l.intensity = THREE.MathUtils.damp(l.intensity, bayBoost, 3, dt);
    });

    this.rainPoints.visible = weather === 'rain';
    if (weather === 'rain') {
      const attr = this.rainPoints.geometry.getAttribute('position') as THREE.BufferAttribute;
      const arr = attr.array as Float32Array;
      const streakLen = 0.85;
      for (let i = 0; i < this.rainDrops.length; i++) {
        const d = this.rainDrops[i];
        d.y -= d.speed * dt;
        const floorY = this.getRoofHeightAt(d.x, d.z);
        // Stop cleanly AT the roof height so zero streaks EVER enter the garage or buildings!
        if (d.y - streakLen < floorY) {
          d.x = -52 + Math.random() * 124;
          d.z = -18 + Math.random() * 76;
          d.y = 22 + Math.random() * 4;
        }
        const idx = i * 6;
        arr[idx] = d.x;
        arr[idx + 1] = d.y;
        arr[idx + 2] = d.z;
        arr[idx + 3] = d.x + 0.04;
        arr[idx + 4] = Math.max(floorY, d.y - streakLen);
        arr[idx + 5] = d.z;
      }
      attr.needsUpdate = true;
    }
  }
}
