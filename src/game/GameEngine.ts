import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { AudioSystem } from './AudioSystem';
import {
  GARAGE_DEFS,
  INITIAL_ACHIEVEMENTS,
  INITIAL_EMPLOYEES,
  INITIAL_INVENTORY,
  INITIAL_MISSIONS,
  SHOP_ITEMS,
  TOOL_ITEMS,
  UPGRADE_DEFS,
  VEHICLE_ARCHETYPES,
} from './catalog';
import { DeliveryCourier } from './DeliveryCourier';
import { CarObstacle, EmployeeActor, PostObstacle } from './EmployeeActor';
import { GarageWorld } from './GarageWorld';
import { generateCustomerOrder } from './OrderGenerator';
import { PhysicsSystem } from './PhysicsSystem';
import { PlayerController } from './PlayerController';
import { SaveSystem } from './SaveSystem';
import {
  AchievementDef,
  CameraMode,
  CustomerOrder,
  DeliveryOrderItem,
  EmployeeDef,
  EmployeeStatusSnapshot,
  FinanceEntry,
  GarageFault,
  GameSaveData,
  GameSettings,
  GameUISnapshot,
  HoverTarget,
  ManualRepairTarget,
  MinimapEntity,
  MissionDef,
  PlayerProgress,
  RepairStepStage,
  SubsystemKey,
  VehicleInstance,
  WeatherType,
  WheelCorner,
} from './types';
import { VehicleFactory, VehicleVisualHandle } from './VehicleFactory';

const _vec3 = new THREE.Vector3();
const _sunColor = new THREE.Color();
const _skyColor = new THREE.Color();
const _topNight = new THREE.Color(0x070d1a);
const _topDay = new THREE.Color();
const _topSunset = new THREE.Color(0x312e6e);
const _horNight = new THREE.Color(0x162238);
const _horDay = new THREE.Color();
const _horSunset = new THREE.Color(0xf59e56);
const _targetTop = new THREE.Color();
const _targetHor = new THREE.Color();
const _cloudDay = new THREE.Color();
const _cloudSet = new THREE.Color(0xfed7aa);
const _cloudNight = new THREE.Color(0x1e293b);

export class GameEngine {
  private container: HTMLElement;
  private onSnapshot: (snap: GameUISnapshot) => void;
  private onOpenPanel: (panel: 'orders' | 'shop' | 'inventory' | 'upgrades' | 'diagnostic' | 'pause') => void;

  private renderer!: THREE.WebGLRenderer;
  private scene!: THREE.Scene;
  private camera!: THREE.PerspectiveCamera;
  private sunLight!: THREE.DirectionalLight;
  private hemiLight!: THREE.HemisphereLight;
  private rimLight!: THREE.DirectionalLight;

  private isSoftwareGl = false;
  private frameId = 0;
  private lastTime = 0;
  private elapsed = 0;
  private disposed = false;

  private physics: PhysicsSystem;
  private garage!: GarageWorld;
  private player: PlayerController;
  private vehicleFactory!: VehicleFactory;
  public audio = new AudioSystem();

  private vehicleHandles = new Map<string, VehicleVisualHandle>();
  private employeeActors = new Map<string, EmployeeActor>();
  private courier!: DeliveryCourier;
  private raycaster = new THREE.Raycaster();
  private pointer = new THREE.Vector2(0, 0);
  private lastRaycastMs = 0;
  private isDragging = false;
  private dragMoved = false;
  private lastDragX = 0;
  private lastDragY = 0;
  private pointerDownX = 0;
  private pointerDownY = 0;
  private keys = new Set<string>();

  // Core game state
  private started = false;
  private day = 1;
  private timeMinutes = 540; // 09:00
  private weather: WeatherType = 'clear';
  private progress: PlayerProgress = this.createInitialProgress();
  private inventory: Record<string, number> = { ...INITIAL_INVENTORY };
  private upgrades: string[] = [];
  private ownedGarages: string[] = ['garage_starter'];
  private activeGarageId = 'garage_starter';
  private employees: EmployeeDef[] = structuredClone(INITIAL_EMPLOYEES);
  private garageFaults: GarageFault[] = [];
  private faultSpawnTimer = 260;
  private orders: CustomerOrder[] = [];
  private completedHistory: CustomerOrder[] = [];
  private finance: FinanceEntry[] = [];
  private missions: MissionDef[] = structuredClone(INITIAL_MISSIONS);
  private achievements: AchievementDef[] = structuredClone(INITIAL_ACHIEVEMENTS);
  private settings: GameSettings = {
    graphics: 'high',
    soundEnabled: true,
    soundVolume: 0.45,
    timeSpeed: 1,
    mouseSensitivity: 1.0,
    invertY: false,
    fov: 58,
    headBob: true,
    showMinimap: true,
    showCrosshairHints: true,
    showStaffTracker: true,
    autoDoorSchedule: true,
    autoSave: true,
  };

  private doorOpen = true;
  private wasShopOpen = true;
  private readonly openHour = 5;
  private readonly closeHour = 23;
  private skyUniforms!: {
    uTop: { value: THREE.Color };
    uHorizon: { value: THREE.Color };
    uSunDir: { value: THREE.Vector3 };
    uGlowColor: { value: THREE.Color };
    uGlowStrength: { value: number };
  };
  private sunMesh!: THREE.Mesh;
  private sunHalo!: THREE.Sprite;
  private moonMesh!: THREE.Mesh;
  private moonHalo!: THREE.Sprite;
  private starsPoints!: THREE.Points;
  private cloudsGroup!: THREE.Group;
  private cloudMat!: THREE.MeshBasicMaterial;
  private activeLiftIndex = 0;
  private inspectingVehicleId: string | null = null;
  private inspectingFocus = 'overview';
  private inspectLocalOffset = new THREE.Vector3(0, 0.85, 0);
  private highlightedPartId: string | null = null;
  private guidedSubsystem: SubsystemKey | 'oil' | 'paint' | 'door' | null = null;
  private tutorialDone = false;
  private tutorialStep = 0;
  private arrowBeacon!: THREE.Group;
  private activeHighlightedMats: THREE.MeshStandardMaterial[] = [];
  private activeHighlightedBaseEmissive: number[] = [];
  private hoverTarget: HoverTarget = { kind: 'none', id: '', title: '', subtitle: '', actionHint: '' };
  private toast: GameUISnapshot['toast'] = null;
  private toastCounter = 0;
  private snapshotAccum = 0;
  private autosaveAccum = 0;
  private weatherTimer = 75;
  private empNoFundsWarned = new Set<string>();

  // Test drive state
  private testDriving = false;
  private testDriveVehicleId: string | null = null;
  private testYaw = 0;
  private testSpeed = 0;
  private testSteerInput = 0;
  private testSteerAngle = 0;
  private testCamYaw = 0;
  private testCamLookOffset = 0;
  private testCamRoll = 0;
  private testCamPitch = 0;
  private testDriveOriginLiftIdx: number | null = null;
  private testDriveSavedLiftHeight = 0;
  private lastBumpSoundMs = 0;

  // Dedicated showcase car on title screen when saved lifts are empty
  private menuShowcaseHandle: VehicleVisualHandle | null = null;
  private menuShowcaseSavedLiftHeight: number | null = null;

  // Interactive manual bolt-by-bolt & drag repair workbench
  private manualRepairTarget: ManualRepairTarget | null = null;

  // Bound event listeners
  private onResizeBound = () => this.handleResize();
  private onKeyDownBound = (e: KeyboardEvent) => this.handleKeyDown(e);
  private onKeyUpBound = (e: KeyboardEvent) => this.handleKeyUp(e);
  private onPointerDownBound = (e: PointerEvent) => this.handlePointerDown(e);
  private onPointerMoveBound = (e: PointerEvent) => this.handlePointerMove(e);
  private onPointerUpBound = (e: PointerEvent) => this.handlePointerUp(e);
  private onWheelBound = (e: WheelEvent) => this.handleWheel(e);

  constructor(
    container: HTMLElement,
    onSnapshot: (snap: GameUISnapshot) => void,
    onOpenPanel: (panel: 'orders' | 'shop' | 'inventory' | 'upgrades' | 'diagnostic' | 'pause') => void
  ) {
    this.container = container;
    this.onSnapshot = onSnapshot;
    this.onOpenPanel = onOpenPanel;

    this.physics = new PhysicsSystem();
    this.player = new PlayerController();

    this.initRenderer();
    this.initScene();
    this.loadOrInitGame(false);
    this.bindEvents();
    this.emitSnapshot();

    this.lastTime = performance.now();
    this.tick();
  }

  private createInitialProgress(): PlayerProgress {
    return {
      level: 1,
      xp: 0,
      xpToNext: 250,
      money: 850,
      totalEarned: 0,
      totalSpent: 0,
      rating: 4.5,
      reviewsCount: 0,
      positiveReviews: 0,
      carsRepaired: 0,
      diagnosticsDone: 0,
      oilChangesDone: 0,
      brakesDone: 0,
      partsReplaced: 0,
    };
  }

  private initRenderer() {
    this.isSoftwareGl = (() => {
      try {
        const gl = document.createElement('canvas').getContext('webgl2');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param));
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(this.container.clientWidth || window.innerWidth, this.container.clientHeight || window.innerHeight);

    this.renderer.domElement.style.touchAction = 'none';
    this.renderer.domElement.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      this.showToast('Контекст WebGL временно потерян — восстановление...', 'warn');
    });
    this.renderer.domElement.addEventListener('webglcontextrestored', () => {
      this.showToast('Графика восстановлена!', 'success');
      this.onResizeBound();
    });
    this.container.appendChild(this.renderer.domElement);
  }

  private initScene() {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0xb8d7f5);
    this.scene.fog = new THREE.FogExp2(0xb8d7f5, 0.0042);

    const aspect = (this.container.clientWidth || window.innerWidth) / (this.container.clientHeight || window.innerHeight);
    this.camera = new THREE.PerspectiveCamera(58, aspect, 0.15, 460);
    this.camera.position.set(11, 5.2, 16);
    this.camera.lookAt(0, 1.2, -1);

    // Zero-dependency RoomEnvironment for authentic PBR metal & car clearcoat reflections
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 1.18;
    pmrem.dispose();

    // Sunlit Mediterranean rig: crisp azure sky fill + warm stone ground bounce + golden sun key
    this.hemiLight = new THREE.HemisphereLight(0xb8dcff, 0x9a7b5c, 1.02);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff1cf, 3.15);
    this.sunLight.position.set(22, 32, 18);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    this.sunLight.shadow.camera.near = 2;
    this.sunLight.shadow.camera.far = 95;
    const d = 32;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.00035;
    this.sunLight.shadow.normalBias = 0.015;
    this.sunLight.shadow.radius = 2.4;
    this.scene.add(this.sunLight);

    this.rimLight = new THREE.DirectionalLight(0x9bc8ff, 0.85);
    this.rimLight.position.set(-20, 12, -18);
    this.scene.add(this.rimLight);

    this.buildSkyAndCelestials();

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.garage = new GarageWorld(maxAniso);
    this.scene.add(this.garage.group);

    this.vehicleFactory = new VehicleFactory(maxAniso);
    this.garage.buildTrafficWithFactory(this.vehicleFactory);
    this.scene.add(this.player.avatar);

    // Visual delivery courier driving from the Auto Parts Store across the road into the garage
    this.courier = new DeliveryCourier(maxAniso, (delivered: DeliveryOrderItem[]) => {
      if (delivered.length === 0) return;
      delivered.forEach((d) => {
        this.inventory[d.itemId] = (this.inventory[d.itemId] || 0) + d.qty;
      });
      const summary = delivered.map((d) => `${d.name} × ${d.qty}`).join(', ');
      this.audio.playCash();
      this.showToast(`Курьер доставил: ${summary}`, 'success');
      this.saveGame(true);
      this.emitSnapshot();
    });
    this.scene.add(this.courier.group);

    // 3D Floating Directional Arrow Beacon pointing directly at guided/faulty car parts
    this.arrowBeacon = new THREE.Group();
    const arrowMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.8,
      roughness: 0.25,
    });
    const cone = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.30, 14), arrowMat);
    cone.rotation.x = Math.PI;
    cone.position.y = 0.15;
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.26, 10), arrowMat);
    stem.position.y = 0.42;
    this.arrowBeacon.add(cone, stem);
    this.arrowBeacon.visible = false;
    this.scene.add(this.arrowBeacon);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }
  }

  public loadOrInitGame(forceNew: boolean) {
    // Discard pending courier deliveries cleanly on reset/reload (saved state restores inventory directly)
    this.courier?.flushAllPending();
    // Clear existing vehicles
    this.removeMenuShowcaseVehicle();
    this.vehicleHandles.forEach((h) => h.group.parent?.remove(h.group));
    this.vehicleHandles.clear();

    const saved = forceNew ? null : SaveSystem.load();
    if (saved) {
      this.day = saved.day;
      this.timeMinutes = saved.timeMinutes;
      this.weather = saved.weather;
      this.progress = saved.progress;
      this.inventory = saved.inventory;
      this.upgrades = saved.upgrades;
      const savedEmps = saved.employees || [];
      this.employees = INITIAL_EMPLOYEES.map((def) => {
        const match = savedEmps.find((e) => e.id === def.id);
        return match ? { ...def, ...match } : structuredClone(def);
      });
      this.garageFaults = saved.garageFaults ? [...saved.garageFaults] : [];
      this.ownedGarages = saved.ownedGarages && saved.ownedGarages.length > 0 ? [...saved.ownedGarages] : ['garage_starter'];
      if (!this.ownedGarages.includes('garage_starter')) this.ownedGarages.unshift('garage_starter');
      // Migrate legacy upgrades cleanly into owned garages
      if (this.upgrades.includes('upgrade_second_lift') && !this.ownedGarages.includes('garage_double')) {
        this.ownedGarages.push('garage_double');
      }
      if (this.upgrades.includes('upgrade_garage_expand') && !this.ownedGarages.includes('garage_pro')) {
        this.ownedGarages.push('garage_pro');
      }
      this.activeGarageId =
        saved.activeGarageId && this.ownedGarages.includes(saved.activeGarageId)
          ? saved.activeGarageId
          : this.ownedGarages.includes('garage_pro')
          ? 'garage_pro'
          : this.ownedGarages.includes('garage_double')
          ? 'garage_double'
          : 'garage_starter';
      this.orders = saved.orders;
      // Restore front wheels on legacy starter oil_change demo truck (where fl/fr were mistakenly hardcoded off)
      this.orders.forEach((o) => {
        if (
          o.orderType === 'oil_change' &&
          o.vehicle.model === 'Cargo Custom' &&
          (o.vehicle.brakeService.wheelRemoved.fl || o.vehicle.brakeService.wheelRemoved.fr) &&
          !o.vehicle.brakeService.padsRemoved?.fl &&
          !o.vehicle.brakeService.padsRemoved?.fr &&
          !o.vehicle.brakeService.padsReplaced.fl &&
          !o.vehicle.brakeService.padsReplaced.fr &&
          !o.vehicle.brakeService.wheelLoosened?.fl &&
          !o.vehicle.brakeService.wheelLoosened?.fr
        ) {
          o.vehicle.brakeService.wheelRemoved.fl = false;
          o.vehicle.brakeService.wheelRemoved.fr = false;
        }
      });
      this.completedHistory = saved.completedHistory || [];
      this.finance = saved.finance || [];
      this.missions = saved.missions || structuredClone(INITIAL_MISSIONS);
      this.achievements = saved.achievements || structuredClone(INITIAL_ACHIEVEMENTS);
      this.settings = { ...this.settings, ...saved.settings };
      this.doorOpen = saved.doorOpen ?? true;
      this.tutorialDone = saved.tutorialDone ?? false;
      this.tutorialStep = saved.tutorialStep ?? 0;
      saved.liftHeights?.forEach((h, i) => {
        if (this.garage.lifts[i]) this.garage.lifts[i].targetHeight = h;
      });
    } else {
      this.day = 1;
      this.timeMinutes = 540;
      this.weather = 'clear';
      this.progress = this.createInitialProgress();
      this.inventory = { ...INITIAL_INVENTORY };
      this.upgrades = [];
      this.ownedGarages = ['garage_starter'];
      this.activeGarageId = 'garage_starter';
      this.employees = structuredClone(INITIAL_EMPLOYEES);
      this.garageFaults = [];
      this.faultSpawnTimer = 260;
      this.completedHistory = [];
      this.finance = [
        {
          id: 'init_fin',
          day: 1,
          timeStr: '09:00',
          type: 'income',
          category: 'Стартовый капитал',
          description: 'Бюджет на запуск автомастерской',
          amount: 850,
        },
      ];
      this.missions = structuredClone(INITIAL_MISSIONS);
      this.achievements = structuredClone(INITIAL_ACHIEVEMENTS);
      this.doorOpen = true;
      this.tutorialDone = false;
      this.tutorialStep = 0;
      this.clearPartHighlight();
      this.guidedSubsystem = null;
      this.garage.lifts.forEach((l) => {
        l.targetHeight = 0;
        l.currentHeight = 0;
      });

      // Spawn starter orders: classic pickup raised on the yellow lift with all 4 wheels properly mounted
      const o1 = generateCustomerOrder(1, 0, 'oil_change');
      o1.status = 'in_bay';
      o1.vehicle.liftIndex = 0;
      o1.vehicle.archetypeId = 'titan_cargo';
      o1.vehicle.type = 'truck';
      o1.vehicle.brand = 'Титан';
      o1.vehicle.model = 'Cargo Custom';
      o1.vehicle.color = '#18181b';
      this.garage.lifts[0].targetHeight = 0;
      this.garage.lifts[0].currentHeight = 0;
      const o2 = generateCustomerOrder(1, 1, 'door_replace');
      const o3 = generateCustomerOrder(1, 2, 'paint_job');
      const o4 = generateCustomerOrder(1, 3, 'brake_service');
      this.orders = [o1, o2, o3, o4];
    }

    this.applyUpgradesToWorld();
    this.garage.doorTargetY = this.doorOpen ? 5.15 : 2.0;
    this.garage.doorCurrentY = this.garage.doorTargetY;
    this.physics.setDoorOpen(this.doorOpen);
    this.wasShopOpen = this.isShopOpen();
    this.garage.setShopOpen(this.wasShopOpen);
    this.audio.setConfig(this.settings.soundEnabled, this.settings.soundVolume);
    this.audio.setRain(this.weather === 'rain');
    this.camera.fov = this.settings.fov;
    this.camera.updateProjectionMatrix();

    this.orders.forEach((o) => this.mountVehicleForOrder(o));
    this.applyGraphicsQuality(this.settings.graphics);
    this.syncMissions();
    this.emitSnapshot();
  }

  public getActiveGarage() {
    return GARAGE_DEFS.find((g) => g.id === this.activeGarageId) || GARAGE_DEFS[0];
  }

  public getMaxEmployees(): number {
    return Math.max(0, this.getActiveGarage().liftCount - 1);
  }

  private ensureEmployeeActors() {
    this.employees.forEach((emp, i) => {
      let actor = this.employeeActors.get(emp.id);
      if (!actor) {
        actor = new EmployeeActor(emp);
        const home = this.getEmployeeHomePos(i);
        actor.group.position.set(home.x, 0, home.z);
        actor.group.visible = emp.hired;
        this.scene.add(actor.group);
        this.employeeActors.set(emp.id, actor);
      } else {
        actor.group.visible = emp.hired;
      }
    });
  }

  private getEmployeeHomePos(empIndex: number): { x: number; z: number } {
    const liftCount = this.getActiveGarage().liftCount;
    const extraBays = Math.max(1, liftCount - 1);
    const assignedLiftIdx = liftCount >= 2 ? 1 + (empIndex % extraBays) : 0;
    const slotOnBay = Math.floor(empIndex / extraBays);
    const lift = this.garage.lifts[assignedLiftIdx] || this.garage.lifts[0];
    // Place idle mechanics at clear, distinct stations in front of their assigned bay
    const xOffsets = [-1.8, 1.8, 0.0, -1.9, 1.9];
    const zOffsets = [3.2, 3.2, 4.5, 4.7, 4.7];
    const ox = xOffsets[slotOnBay % xOffsets.length];
    const oz = zOffsets[slotOnBay % zOffsets.length];
    const eastWall = liftCount >= 5 ? 32.8 : liftCount >= 4 ? 26.6 : liftCount >= 3 ? 20.4 : liftCount >= 2 ? 14.2 : 8.0;
    return {
      x: THREE.MathUtils.clamp(lift.x + ox, -6.8, eastWall - 1.0),
      z: THREE.MathUtils.clamp(lift.z + oz, -6.7, 4.9),
    };
  }

  private relocateIdleEmployees() {
    this.employees.forEach((emp, i) => {
      if (!emp.hired || emp.activeOrderId) return;
      const actor = this.employeeActors.get(emp.id);
      if (!actor) return;
      const home = this.getEmployeeHomePos(i);
      actor.group.position.set(home.x, 0, home.z);
    });
  }

  private applyUpgradesToWorld() {
    const activeGarage = this.getActiveGarage();
    this.garage.setGarageTheme(activeGarage.id, activeGarage.liftCount);
    this.physics.setGarageTier(activeGarage.liftCount);
    this.garage.setLedUpgrade(this.upgrades.includes('upgrade_led_lighting'));
    this.garage.syncFaultMarkers(this.garageFaults);
    this.ensureEmployeeActors();
  }

  public applyGraphicsQuality(q: GameSettings['graphics']) {
    this.settings.graphics = q;
    if (this.isSoftwareGl) return;
    if (q === 'low') {
      this.renderer.setPixelRatio(1);
      this.renderer.shadowMap.enabled = false;
      this.sunLight.castShadow = false;
    } else if (q === 'medium') {
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.25));
      this.renderer.shadowMap.enabled = true;
      this.sunLight.castShadow = true;
    } else {
      this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      this.renderer.shadowMap.enabled = true;
      this.sunLight.castShadow = true;
    }
  }

  private mountVehicleForOrder(order: CustomerOrder) {
    const v = order.vehicle;
    let handle = this.vehicleHandles.get(v.id);
    if (!handle) {
      handle = this.vehicleFactory.createVehicleVisual(v);
      this.vehicleHandles.set(v.id, handle);
    }

    if (v.liftIndex !== null && this.garage.lifts[v.liftIndex]) {
      const lift = this.garage.lifts[v.liftIndex];
      lift.vehicleMount.add(handle.group);
      handle.group.position.set(0, 0, 0);
      handle.group.rotation.set(0, 0, 0);
    } else {
      this.scene.add(handle.group);
      const slot = this.garage.parkSlots[v.parkSlot % this.garage.parkSlots.length];
      handle.group.position.set(slot[0], 0, slot[1]);
      handle.group.rotation.set(0, slot[2], 0);
    }
    this.syncVehicleVisuals(v);
  }

  private clearPartHighlight() {
    this.activeHighlightedMats.forEach((m, i) => {
      m.emissive.setHex(this.activeHighlightedBaseEmissive[i] ?? 0x000000);
      m.emissiveIntensity = 0;
    });
    this.activeHighlightedMats = [];
    this.activeHighlightedBaseEmissive = [];
    this.highlightedPartId = null;
    if (this.arrowBeacon) this.arrowBeacon.visible = false;
  }

  public highlightPart(vehicleId: string, partId: string | null) {
    this.clearPartHighlight();
    if (!partId) return;
    const h = this.vehicleHandles.get(vehicleId);
    if (!h) return;
    this.highlightedPartId = partId;
    const mats = h.partMaterials.get(partId) || [];
    mats.forEach((m) => {
      this.activeHighlightedMats.push(m);
      this.activeHighlightedBaseEmissive.push(m.emissive.getHex());
    });
    this.emitSnapshot();
  }

  public clearGuidance() {
    this.clearPartHighlight();
    this.guidedSubsystem = null;
    this.emitSnapshot();
  }

  private isHighlightedPartCompleted(v: VehicleInstance, partId: string): boolean {
    if (partId === 'oil_pan') return !!v.oilService.oldOilDrained;
    if (partId === 'oil_filter') return !!v.oilService.filterReplaced;
    if (partId === 'oil_cap') return !!v.oilService.newOilFilled;
    if (partId === 'door_left') return !v.doorService?.damaged || v.doorService.stage === 'verified';
    if (partId === 'body') {
      return this.guidedSubsystem === 'paint'
        ? !!v.targetPaint?.painted
        : !!v.subsystems.body?.repaired;
    }
    if (partId.startsWith('brake_')) {
      const c = partId.slice(6) as WheelCorner;
      return !!v.brakeService.padsReplaced[c] && !!(v.brakeService.caliperAssembled?.[c]);
    }
    if (partId.startsWith('suspension_')) {
      return !!v.subsystems.suspension?.repaired;
    }
    if (partId.startsWith('wheel_')) {
      const c = partId.slice(6) as WheelCorner;
      if (this.guidedSubsystem === 'tires') return !!v.subsystems.tires?.repaired && !v.brakeService.wheelRemoved[c];
      if (this.guidedSubsystem === 'brakes') return !!v.subsystems.brakes?.repaired && !v.brakeService.wheelRemoved[c];
      if (this.guidedSubsystem === 'suspension') return !!v.subsystems.suspension?.repaired && !v.brakeService.wheelRemoved[c];
      return false;
    }
    const sub = v.subsystems[partId as SubsystemKey];
    if (sub) return !!sub.repaired;
    return false;
  }

  private syncVehicleVisuals(v: VehicleInstance) {
    const h = this.vehicleHandles.get(v.id);
    if (!h) return;
    h.targetHoodAngle = v.hoodOpen ? -1.08 : 0;
    h.targetDoorAngle = v.doorsOpen ? 0.82 : 0;
    h.targetTrunkAngle = v.trunkOpen ? 0.92 : 0;

    // 1. Body clearcoat & gloss condition (weathered matte when damaged -> mirror gloss when repaired!)
    const bodySub = v.subsystems.body;
    const bodyBad = bodySub.condition < 65 && !bodySub.repaired;
    h.bodyPaintMats.forEach((m) => {
      m.roughness = bodyBad ? 0.52 : 0.16;
      m.clearcoat = bodyBad ? 0.18 : 1.0;
    });

    // 2. Engine block & valve cover live repair stages
    const engSub = v.subsystems.engine;
    const engStage = engSub.stepStage || 'idle';
    const engBad = engSub.condition < 65 && !engSub.repaired;
    h.engineSubGroup.visible = engStage !== 'removed';
    h.valveCoverMesh.position.y = engStage === 'unbolted' ? 0.23 : 0.14;
    if (engBad) {
      h.engineBlockMat.color.setHex(0x4b4742);
      h.engineBlockMat.roughness = 0.68;
      h.valveCoverMat.color.setHex(0x3f3730);
      h.valveCoverMat.roughness = 0.62;
    } else {
      h.engineBlockMat.color.setHex(0xa8b3c2);
      h.engineBlockMat.roughness = 0.22;
      h.valveCoverMat.color.setHex(h.arch.type === 'sports' ? 0xdc2626 : 0x8ea0b5);
      h.valveCoverMat.roughness = 0.24;
    }

    // 3. Battery visual state & charge LED
    const batSub = v.subsystems.battery;
    const batBad = batSub.condition < 65 && !batSub.repaired;
    h.batteryGroup.visible = (batSub.stepStage || 'idle') !== 'removed';
    h.batteryCaseMat.color.setHex(batBad ? 0x3f3b36 : 0x151b24);
    h.batteryCaseMat.roughness = batBad ? 0.85 : 0.32;
    h.batteryLedMat.color.setHex(batBad ? 0xef4444 : 0x10b981);
    h.batteryLedMat.emissive.setHex(batBad ? 0xef4444 : 0x10b981);

    // 4. Cooling radiator condition
    const coolSub = v.subsystems.cooling;
    const coolBad = coolSub.condition < 65 && !coolSub.repaired;
    h.coolingMesh.visible = (coolSub.stepStage || 'idle') !== 'removed';
    h.coolingMat.color.setHex(coolBad ? 0x6b6a52 : 0xd0d7e2);
    h.coolingMat.roughness = coolBad ? 0.72 : 0.22;

    // 5. ECU / Electronics box & live fault LED
    const ecuSub = v.subsystems.electronics;
    const ecuBad = ecuSub.condition < 65 && !ecuSub.repaired;
    h.electronicsMesh.visible = (ecuSub.stepStage || 'idle') !== 'removed';
    h.electronicsMat.color.setHex(ecuBad ? 0x2d2420 : 0x3b495c);
    h.electronicsMat.roughness = ecuBad ? 0.82 : 0.30;
    h.electronicsLedMat.color.setHex(ecuBad ? 0xef4444 : 0x10b981);
    h.electronicsLedMat.emissive.setHex(ecuBad ? 0xef4444 : 0x10b981);

    // 6. Oil filter, oil pan & drain bolt (underbody visual proof!)
    h.oilFilterMat.color.setHex(v.oilService.filterReplaced ? 0x2563eb : 0x332b24);
    h.oilFilterMat.roughness = v.oilService.filterReplaced ? 0.28 : 0.86;
    h.oilDrainBolt.position.y = v.oilService.oldOilDrained && !v.oilService.newOilFilled ? h.arch.rideHeight - 0.22 : h.arch.rideHeight - 0.15;
    h.oilPanMat.color.setHex(v.oilService.newOilFilled ? 0x1d4ed8 : v.oilService.oldOilDrained ? 0x1e293b : 0x172b52);

    // 7. Transmission housing underbody condition
    const trSub = v.subsystems.transmission;
    const trBad = trSub.condition < 65 && !trSub.repaired;
    h.transmissionMesh.visible = (trSub.stepStage || 'idle') !== 'removed';
    h.transmissionMat.color.setHex(trBad ? 0x3b3530 : 0x9aa6b5);
    h.transmissionMat.roughness = trBad ? 0.78 : 0.26;

    // 8. Suspension springs, cross-drilled brake rotors, calipers, & physical brake pads
    const suspSub = v.subsystems.suspension;
    const suspBad = suspSub.condition < 65 && !suspSub.repaired;
    (['fl', 'fr', 'rl', 'rr'] as WheelCorner[]).forEach((c) => {
      const removed = v.brakeService.wheelRemoved[c];
      const loosened = v.brakeService.wheelLoosened?.[c] ?? false;
      const padsRemoved = v.brakeService.padsRemoved?.[c] ?? false;
      const padsNew = v.brakeService.padsReplaced[c];

      h.wheelTargetOffsets[c] = removed ? 0.55 : loosened ? 0.08 : 0;

      const brakeMat = h.brakes[c].material as THREE.MeshStandardMaterial;
      if (v.subsystems.brakes.condition < 50 && !padsNew) {
        brakeMat.color.setHex(0x7c553b);
        brakeMat.roughness = 0.72;
      } else {
        brakeMat.color.setHex(0xd2d8e2);
        brakeMat.roughness = 0.20;
      }

      const calMat = h.calipers[c].material as THREE.MeshStandardMaterial;
      if (padsNew || v.subsystems.brakes.repaired) {
        calMat.color.setHex(0x10b981);
      }

      // Show physical brake pad disappearing when removed and turning fresh ceramic when installed!
      h.brakePads[c].visible = !(padsRemoved && !padsNew);
      const padMat = h.brakePads[c].material as THREE.MeshStandardMaterial;
      padMat.color.setHex(padsNew ? 0x16a34a : v.subsystems.brakes.condition < 55 ? 0x452c1c : 0x52525b);

      // Suspension coilover spring state
      h.suspensionSpringMats[c].color.setHex(suspBad ? 0x5c3c28 : 0xf59e0b);
      h.suspensionSpringMats[c].roughness = suspBad ? 0.85 : 0.28;
      h.suspensionMeshes[c].visible = (suspSub.stepStage || 'idle') !== 'removed';
    });

    // 9. Body paint color sync + Damaged / Removed Left Door visual states
    h.bodyPaintMats.forEach((m) => {
      m.color.set(v.color);
    });
    const dSvc = v.doorService;
    const doorDamaged = Boolean(dSvc?.damaged);
    const doorStage = dSvc?.stage || 'idle';
    const doorSlot = h.slotIndicators.get('door_left');
    h.leftDoorPivot.visible = !(doorDamaged && doorStage === 'removed');
    if (doorSlot) doorSlot.visible = doorDamaged && doorStage === 'removed';
    if (doorDamaged && (doorStage === 'idle' || doorStage === 'unbolted')) {
      h.leftDoorMat.color.setHex(0x6b5142); // Matte rusty primer showing damaged door!
      h.leftDoorMat.roughness = 0.94;
      h.leftDoorMat.metalness = 0.08;
    } else {
      h.leftDoorMat.color.set(v.color);
      h.leftDoorMat.roughness = 0.16;
      h.leftDoorMat.metalness = v.type === 'old_sedan' ? 0.52 : 0.78;
    }

    // 10. Pulsing empty-slot mounting sockets (visible ONLY when part is removed!)
    (['engine', 'battery', 'cooling', 'electronics', 'transmission'] as SubsystemKey[]).forEach((k) => {
      const slot = h.slotIndicators.get(k);
      if (slot) slot.visible = (v.subsystems[k].stepStage || 'idle') === 'removed';
    });
    const suspRemoved = (suspSub.stepStage || 'idle') === 'removed';
    (['fl', 'fr', 'rl', 'rr'] as WheelCorner[]).forEach((c) => {
      const sSlot = h.slotIndicators.get(`suspension_${c}`);
      if (sSlot) sSlot.visible = suspRemoved;
      const wSlot = h.slotIndicators.get(`wheel_${c}`);
      if (wSlot) {
        wSlot.visible = v.brakeService.wheelRemoved[c];
      }
    });

    h.shadowPlane.visible = v.liftIndex === null || (this.garage.lifts[v.liftIndex]?.currentHeight || 0) < 0.15;
  }

  private ensureMenuShowcaseVehicle() {
    const hasBayCar = this.orders.some((o) => o.vehicle.liftIndex !== null && this.vehicleHandles.has(o.vehicle.id));
    if (hasBayCar) {
      this.removeMenuShowcaseVehicle();
      return;
    }
    const lift0 = this.garage.lifts[0];
    if (!lift0) return;
    if (!this.menuShowcaseHandle) {
      const demoOrd = generateCustomerOrder(1, 0, 'oil_change');
      const v = demoOrd.vehicle;
      v.archetypeId = 'apex_gt';
      v.type = 'sports';
      v.brand = 'Apex';
      v.model = 'GT Coupe';
      v.color = '#c81e1e';
      v.plate = 'GT-001';
      v.hoodOpen = false;
      v.trunkOpen = false;
      v.brakeService.wheelRemoved = { fl: false, fr: false, rl: false, rr: false };
      const handle = this.vehicleFactory.createVehicleVisual(v);
      handle.group.position.set(0, 0, 0);
      handle.group.rotation.set(0, 0, 0);
      lift0.vehicleMount.add(handle.group);
      this.menuShowcaseHandle = handle;
    }
    if (this.menuShowcaseSavedLiftHeight === null) {
      this.menuShowcaseSavedLiftHeight = lift0.targetHeight;
    }
    lift0.targetHeight = 0;
    lift0.currentHeight = 0;
  }

  private removeMenuShowcaseVehicle() {
    if (this.menuShowcaseHandle) {
      this.menuShowcaseHandle.group.parent?.remove(this.menuShowcaseHandle.group);
      this.menuShowcaseHandle = null;
    }
    if (this.menuShowcaseSavedLiftHeight !== null && this.garage.lifts[0]) {
      this.garage.lifts[0].targetHeight = this.menuShowcaseSavedLiftHeight;
      this.menuShowcaseSavedLiftHeight = null;
    }
  }

  private getMenuHeroPose(): {
    carX: number;
    carZ: number;
    wheelX: number;
    wheelZ: number;
    crouchX: number;
    crouchZ: number;
    standX: number;
    standZ: number;
    facingYaw: number;
    lookYaw: number;
  } {
    const heroOrd =
      this.orders.find((o) => o.vehicle.liftIndex === 0 && this.vehicleHandles.has(o.vehicle.id)) ||
      this.orders.find((o) => o.vehicle.liftIndex !== null && this.vehicleHandles.has(o.vehicle.id));
    const h = heroOrd ? this.vehicleHandles.get(heroOrd.vehicle.id) : this.menuShowcaseHandle;
    const liftIdx = heroOrd?.vehicle.liftIndex ?? 0;
    const lift = this.garage.lifts[liftIdx] || this.garage.lifts[0];
    const carX = lift ? lift.x : 0;
    const carZ = lift ? lift.z : -1.2;
    const halfW = h ? h.arch.width * 0.5 : 0.96;
    const frontZ = h ? h.arch.wheelBase * 0.45 : 1.35;
    // Left-front wheel side (clear of left lift post)
    const wheelX = carX - halfW;
    const wheelZ = carZ + frontZ;
    const crouchX = wheelX - 0.62;
    const crouchZ = wheelZ + 0.08;
    const standX = wheelX - 0.92;
    const standZ = wheelZ + 0.36;
    // Player avatar & camera forward is -Z -> yaw = atan2(-(dx), -(dz))
    const facingYaw = Math.atan2(-(wheelX - crouchX), -(wheelZ - crouchZ));
    const lookYaw = Math.atan2(-(carX - standX), -(carZ + frontZ * 0.35 - standZ));
    return { carX, carZ, wheelX, wheelZ, crouchX, crouchZ, standX, standZ, facingYaw, lookYaw };
  }

  public startGame(newGame = false) {
    this.audio.unlock();
    this.audio.playClick();
    this.removeMenuShowcaseVehicle();
    if (newGame) {
      SaveSystem.clear();
      this.loadOrInitGame(true);
    }
    this.started = true;
    this.player.resetPose();
    this.player.avatar.visible = false;
    this.player.cameraMode = 'first';
    const hero = this.getMenuHeroPose();
    this.physics.playerBody.position.set(hero.standX, 0.9, hero.standZ);
    this.physics.playerBody.velocity.set(0, 0, 0);
    this.player.yaw = hero.lookYaw;
    this.player.pitch = -0.14;
    this.emitSnapshot();
  }

  public saveGame(silent = false) {
    const savedInventory = { ...this.inventory };
    this.courier?.getPendingItems().forEach((item) => {
      savedInventory[item.itemId] = (savedInventory[item.itemId] || 0) + item.qty;
    });
    const data: GameSaveData = {
      version: 1,
      savedAt: Date.now(),
      day: this.day,
      timeMinutes: this.timeMinutes,
      weather: this.weather,
      progress: this.progress,
      inventory: savedInventory,
      upgrades: this.upgrades,
      employees: this.employees,
      orders: this.orders,
      completedHistory: this.completedHistory.slice(0, 40),
      finance: this.finance.slice(0, 60),
      missions: this.missions,
      achievements: this.achievements,
      settings: this.settings,
      liftHeights: this.garage.lifts.map((l) => l.targetHeight),
      doorOpen: this.doorOpen,
      tutorialDone: this.tutorialDone,
      tutorialStep: this.tutorialStep,
      ownedGarages: [...this.ownedGarages],
      activeGarageId: this.activeGarageId,
      garageFaults: [...this.garageFaults],
    };
    const ok = SaveSystem.save(data);
    if (!silent) {
      this.showToast(ok ? 'Игра сохранена' : 'Не удалось сохранить игру', ok ? 'success' : 'error');
    }
  }

  public showToast(text: string, kind: 'info' | 'success' | 'warn' | 'error' = 'info') {
    this.toast = { id: ++this.toastCounter, text, kind };
    this.emitSnapshot();
    const id = this.toast.id;
    window.setTimeout(() => {
      if (this.toast?.id === id) {
        this.toast = null;
        this.emitSnapshot();
      }
    }, 3400);
  }

  private addFinance(type: 'income' | 'expense', category: string, description: string, amount: number) {
    const entry: FinanceEntry = {
      id: `fin_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      day: this.day,
      timeStr: this.formatTime(this.timeMinutes),
      type,
      category,
      description,
      amount,
    };
    this.finance.unshift(entry);
    if (this.finance.length > 80) this.finance.pop();

    if (type === 'income') {
      this.progress.money += amount;
      this.progress.totalEarned += amount;
    } else {
      this.progress.money -= amount;
      this.progress.totalSpent += amount;
    }
    if (this.progress.money >= 3000) this.unlockAchievement('ach_rich');
  }

  private gainXp(amount: number) {
    const bonus = this.upgrades.includes('upgrade_pneumatic') ? 1.1 : 1.0;
    this.progress.xp += Math.round(amount * bonus);
    while (this.progress.xp >= this.progress.xpToNext) {
      this.progress.xp -= this.progress.xpToNext;
      this.progress.level += 1;
      this.progress.xpToNext = Math.round(this.progress.xpToNext * 1.4);
      this.showToast(`Новый уровень! Вы достигли ${this.progress.level} уровня`, 'success');
      this.audio.playCash();
    }
  }

  private unlockAchievement(id: string) {
    const ach = this.achievements.find((a) => a.id === id);
    if (ach && !ach.unlocked) {
      ach.unlocked = true;
      ach.unlockedDay = this.day;
      this.showToast(`Достижение: ${ach.title}`, 'success');
    }
  }

  private syncMissions() {
    const hiredCount = this.employees.filter((e) => e.hired).length;
    const liftsOwned = this.getActiveGarage().liftCount;
    const expanded = liftsOwned >= 3 || this.upgrades.includes('upgrade_garage_expand') ? 1 : 0;

    this.missions.forEach((m) => {
      if (m.metric === 'repairs_total') m.progress = this.progress.carsRepaired;
      if (m.metric === 'money_earned') m.progress = this.progress.totalEarned;
      if (m.metric === 'lifts_owned') m.progress = liftsOwned;
      if (m.metric === 'positive_reviews') m.progress = this.progress.positiveReviews;
      if (m.metric === 'garage_expanded') m.progress = expanded;
      if (m.metric === 'employees_hired') m.progress = hiredCount;
      if (m.metric === 'diagnostics_done') m.progress = this.progress.diagnosticsDone;
      if (m.metric === 'oil_changes') m.progress = this.progress.oilChangesDone;
      if (m.progress >= m.goal && !m.completed) {
        m.completed = true;
        this.showToast(`Задание выполнено: ${m.title}!`, 'success');
      }
    });
  }

  // ===== PUBLIC GAME ACTIONS =====

  public toggleCameraMode() {
    this.audio.unlock();
    this.audio.playClick();
    if (this.player.cameraMode === 'inspect') {
      this.exitInspectMode();
      return;
    }
    this.player.cameraMode = 'first';
    this.emitSnapshot();
  }

  public toggleDoor() {
    this.audio.unlock();
    this.doorOpen = !this.doorOpen;
    this.garage.doorTargetY = this.doorOpen ? 5.15 : 2.0;
    this.physics.setDoorOpen(this.doorOpen);
    this.audio.playDoor();
    this.showToast(this.doorOpen ? 'Ворота гаража открыты' : 'Ворота гаража закрыты', 'info');
    this.emitSnapshot();
  }

  public setLiftHeight(liftIndex: number, targetHeight: number) {
    this.audio.unlock();
    const lift = this.garage.lifts[liftIndex];
    if (!lift || !lift.group.visible) return;
    lift.targetHeight = THREE.MathUtils.clamp(targetHeight, 0, 1.85);
    this.audio.playLift();
    // If inspecting the vehicle on this lift, smoothly adjust camera focus
    if (this.inspectingVehicleId) {
      const ord = this.orders.find((o) => o.vehicle.id === this.inspectingVehicleId);
      if (ord && ord.vehicle.liftIndex === liftIndex) {
        this.focusInspectVehicle(ord.vehicle.id, lift.targetHeight > 0.9 ? 'underbody' : 'overview');
      }
    }
    this.emitSnapshot();
  }

  public bringOrderToLift(orderId: string, liftIndex?: number) {
    this.audio.unlock();
    const order = this.orders.find((o) => o.id === orderId);
    if (!order) return;

    if (order.status === 'waiting' && !this.isShopOpen()) {
      this.audio.playError();
      this.showToast('СТО закрыто (23:00–05:00). Новые заказы можно брать с 05:00!', 'warn');
      return;
    }

    const maxLifts = this.getActiveGarage().liftCount;
    let targetLift = liftIndex ?? 0;
    if (targetLift >= maxLifts) targetLift = 0;

    // Move any previous car off that lift back to parking
    this.orders.forEach((other) => {
      if (other.id !== order.id && other.vehicle.liftIndex === targetLift) {
        other.vehicle.liftIndex = null;
        if (other.status === 'in_bay') other.status = 'waiting';
        this.mountVehicleForOrder(other);
      }
    });

    order.vehicle.liftIndex = targetLift;
    order.status = 'in_bay';
    this.activeLiftIndex = targetLift;
    this.garage.lifts[targetLift].targetHeight = 0;
    this.mountVehicleForOrder(order);
    this.audio.playEngineStart();
    this.showToast(`${order.vehicle.brand} ${order.vehicle.model} загнан на подъёмник #${targetLift + 1}`, 'success');
    this.focusInspectVehicle(order.vehicle.id, 'overview');
    this.emitSnapshot();
  }

  public focusInspectVehicle(
    vehicleId: string,
    focus: 'overview' | 'engine' | 'underbody' | 'interior' | 'wheel_fl' | 'wheel_fr' | 'wheel_rl' | 'wheel_rr' = 'overview'
  ) {
    const order = this.orders.find((o) => o.vehicle.id === vehicleId);
    if (!order) return;
    const handle = this.vehicleHandles.get(vehicleId);
    if (!handle) return;

    this.inspectingVehicleId = vehicleId;
    this.inspectingFocus = focus;
    const worldPos = new THREE.Vector3();
    handle.group.getWorldPosition(worldPos);
    // Note: handle.group.getWorldPosition already includes current lift height!
    const lift = order.vehicle.liftIndex !== null ? this.garage.lifts[order.vehicle.liftIndex] : null;

    if (focus === 'engine') {
      // Lower the lift automatically when inspecting the engine bay so camera stays clear of ceiling & lamps
      if (lift && lift.targetHeight > 0.25) {
        lift.targetHeight = 0;
        this.audio.playLift();
      }
      order.vehicle.hoodOpen = true;
      this.syncVehicleVisuals(order.vehicle);
      if (this.tutorialStep === 0) this.advanceTutorial(1);
      this.inspectLocalOffset.set(0, 0.72, 1.38);
      this.player.setInspectFocus(
        new THREE.Vector3(worldPos.x + this.inspectLocalOffset.x, worldPos.y + this.inspectLocalOffset.y, worldPos.z + this.inspectLocalOffset.z),
        0.22,
        0.48,
        2.25
      );
    } else if (focus === 'underbody') {
      if (lift && lift.targetHeight < 1.3) {
        lift.targetHeight = 1.82;
        this.audio.playLift();
      }
      this.inspectLocalOffset.set(0, 0.16, 0.22);
      this.player.setInspectFocus(
        new THREE.Vector3(worldPos.x + this.inspectLocalOffset.x, worldPos.y + this.inspectLocalOffset.y, worldPos.z + this.inspectLocalOffset.z),
        Math.PI * 0.32,
        -0.32,
        3.05
      );
    } else if (focus === 'interior') {
      if (lift && lift.targetHeight > 0.35) {
        lift.targetHeight = 0;
        this.audio.playLift();
      }
      order.vehicle.doorsOpen = true;
      this.syncVehicleVisuals(order.vehicle);
      // Positioned rear-left INSIDE the lift columns looking straight through the open door at seats, wheel & dash
      this.inspectLocalOffset.set(0.05, 0.92, 0.14);
      this.player.setInspectFocus(
        new THREE.Vector3(worldPos.x + this.inspectLocalOffset.x, worldPos.y + this.inspectLocalOffset.y, worldPos.z + this.inspectLocalOffset.z),
        -Math.PI * 0.68,
        0.22,
        1.62
      );
    } else if (focus.startsWith('wheel_')) {
      const side = focus.endsWith('l') ? -1 : 1;
      const front = focus.includes('_f') ? 1 : -1;
      this.inspectLocalOffset.set(side * 0.88, 0.38, front * 1.28);
      this.player.setInspectFocus(
        new THREE.Vector3(worldPos.x + this.inspectLocalOffset.x, worldPos.y + this.inspectLocalOffset.y, worldPos.z + this.inspectLocalOffset.z),
        side * Math.PI * 0.5 + (front > 0 ? 0.18 * side : -0.18 * side),
        0.12,
        2.05
      );
    } else {
      const raised = lift ? lift.targetHeight > 0.9 : false;
      this.inspectLocalOffset.set(0, 0.82, 0);
      this.player.setInspectFocus(
        new THREE.Vector3(worldPos.x + this.inspectLocalOffset.x, worldPos.y + this.inspectLocalOffset.y, worldPos.z + this.inspectLocalOffset.z),
        Math.PI * 0.24,
        raised ? -0.04 : 0.22,
        4.7
      );
    }
    this.emitSnapshot();
  }

  public guideToFault(vehicleId: string, target: SubsystemKey | 'oil' | 'paint' | 'door') {
    const ord = this.orders.find((o) => o.vehicle.id === vehicleId);
    if (!ord) return;
    this.guidedSubsystem = target;

    if (target === 'paint') {
      this.focusInspectVehicle(vehicleId, 'overview');
      this.highlightPart(vehicleId, 'body');
      if (ord.vehicle.targetPaint) {
        this.showToast(`Нажмите на кузов, чтобы покрасить в «${ord.vehicle.targetPaint.name}»!`, 'info');
      }
      this.emitSnapshot();
      return;
    }

    if (target === 'door') {
      this.focusInspectVehicle(vehicleId, 'overview');
      this.highlightPart(vehicleId, 'door_left');
      this.showToast('Нажмите прямо на левую дверь (или пустой проём) для пошаговой замены!', 'info');
      this.emitSnapshot();
      return;
    }

    if (target === 'oil') {
      if (!ord.vehicle.oilService.oldOilDrained) {
        this.focusInspectVehicle(vehicleId, 'underbody');
        this.highlightPart(vehicleId, 'oil_pan');
      } else if (!ord.vehicle.oilService.filterReplaced) {
        this.focusInspectVehicle(vehicleId, 'underbody');
        this.highlightPart(vehicleId, 'oil_filter');
      } else {
        this.focusInspectVehicle(vehicleId, 'engine');
        this.highlightPart(vehicleId, 'oil_cap');
      }
      this.showToast('Следуйте пошаговой инструкции замены масла!', 'info');
      return;
    }

    if (target === 'brakes') {
      const corners: WheelCorner[] = ['fl', 'fr', 'rl', 'rr'];
      const cornerLabels: Record<WheelCorner, string> = { fl: 'ПЛ (FL)', fr: 'ПП (FR)', rl: 'ЗЛ (RL)', rr: 'ЗП (RR)' };
      const unassembled = corners.find((c) => ord.vehicle.brakeService.padsReplaced[c] && !(ord.vehicle.brakeService.caliperAssembled?.[c] ?? false));
      const nextCorner = unassembled || corners.find((c) => !ord.vehicle.brakeService.padsReplaced[c]) || 'fr';
      this.focusInspectVehicle(vehicleId, `wheel_${nextCorner}`);
      this.highlightPart(vehicleId, ord.vehicle.brakeService.wheelRemoved[nextCorner] ? `brake_${nextCorner}` : `wheel_${nextCorner}`);
      this.showToast(`Перейдите к колесу ${cornerLabels[nextCorner]} для замены колодок.`, 'info');
    } else if (target === 'suspension') {
      const corners: WheelCorner[] = ['fl', 'fr', 'rl', 'rr'];
      const removedCorner = corners.find((c) => ord.vehicle.brakeService.wheelRemoved[c]);
      if (removedCorner) {
        this.focusInspectVehicle(vehicleId, `wheel_${removedCorner}`);
        this.highlightPart(vehicleId, `suspension_${removedCorner}`);
        this.showToast('Нажмите прямо на стойку с пружиной над тормозным диском!', 'info');
      } else {
        this.focusInspectVehicle(vehicleId, 'wheel_fl');
        this.highlightPart(vehicleId, 'wheel_fl');
        this.showToast('Сначала снимите колесо (ПЛ), чтобы получить доступ к стойке подвески.', 'info');
      }
    } else if (target === 'tires') {
      const corners: WheelCorner[] = ['fl', 'fr', 'rl', 'rr'];
      const removedCorner = corners.find((c) => ord.vehicle.brakeService.wheelRemoved[c]);
      const nextCorner = removedCorner || 'fl';
      this.focusInspectVehicle(vehicleId, `wheel_${nextCorner}`);
      this.highlightPart(vehicleId, `wheel_${nextCorner}`);
    } else if (target === 'transmission') {
      this.focusInspectVehicle(vehicleId, 'underbody');
      this.highlightPart(vehicleId, 'transmission');
    } else if (target === 'body') {
      this.focusInspectVehicle(vehicleId, 'overview');
      this.highlightPart(vehicleId, 'body');
    } else {
      // engine, battery, cooling, electronics
      this.focusInspectVehicle(vehicleId, 'engine');
      this.highlightPart(vehicleId, target);
    }
    this.emitSnapshot();
  }

  public exitInspectMode() {
    this.clearPartHighlight();
    this.guidedSubsystem = null;
    this.inspectingVehicleId = null;
    this.inspectingFocus = 'overview';
    this.player.cameraMode = 'first';
    this.emitSnapshot();
  }

  public toggleHood(vehicleId: string) {
    const ord = this.orders.find((o) => o.vehicle.id === vehicleId);
    if (!ord) return;
    ord.vehicle.hoodOpen = !ord.vehicle.hoodOpen;
    this.syncVehicleVisuals(ord.vehicle);
    this.audio.playHood();
    if (ord.vehicle.hoodOpen && this.tutorialStep <= 1) this.advanceTutorial(2);
    this.showToast(ord.vehicle.hoodOpen ? 'Капот открыт' : 'Капот закрыт', 'info');
    this.emitSnapshot();
  }

  public toggleDoors(vehicleId: string) {
    const ord = this.orders.find((o) => o.vehicle.id === vehicleId);
    if (!ord) return;
    ord.vehicle.doorsOpen = !ord.vehicle.doorsOpen;
    this.syncVehicleVisuals(ord.vehicle);
    this.audio.playHood();
    this.showToast(ord.vehicle.doorsOpen ? 'Двери открыты' : 'Двери закрыты', 'info');
    this.emitSnapshot();
  }

  public toggleTrunk(vehicleId: string) {
    const ord = this.orders.find((o) => o.vehicle.id === vehicleId);
    if (!ord) return;
    ord.vehicle.trunkOpen = !ord.vehicle.trunkOpen;
    this.syncVehicleVisuals(ord.vehicle);
    this.audio.playHood();
    this.showToast(ord.vehicle.trunkOpen ? 'Багажник открыт' : 'Багажник закрыт', 'info');
    this.emitSnapshot();
  }

  public paintVehicle(vehicleId: string, hexColor?: string) {
    const ord = this.orders.find((o) => o.vehicle.id === vehicleId);
    if (!ord) return;
    const v = ord.vehicle;
    const chosenHex = hexColor || v.targetPaint?.hex;
    if (!chosenHex) return;
    if ((this.inventory['paint_spray_kit'] || 0) <= 0) {
      this.audio.playError();
      this.showToast('Нет автоэмали! Купите «Краскопульт и автоэмаль» ($95).', 'warn');
      return;
    }
    this.inventory['paint_spray_kit'] -= 1;
    v.color = chosenHex;
    const h = this.vehicleHandles.get(vehicleId);
    if (h) {
      h.bodyPaintMats.forEach((m) => {
        m.map = null;
        m.color.set(chosenHex);
        m.needsUpdate = true;
      });
    }
    if (v.targetPaint) {
      if (chosenHex.toLowerCase() === v.targetPaint.hex.toLowerCase()) {
        v.targetPaint.painted = true;
        this.gainXp(65);
        this.clearPartHighlight();
        if (this.guidedSubsystem === 'paint') this.guidedSubsystem = null;
        this.showToast(`Автомобиль перекрашен в цвет «${v.targetPaint.name}»! +65 XP`, 'success');
      } else {
        this.showToast(`Кузов перекрашен! Клиент просит цвет «${v.targetPaint.name}».`, 'info');
      }
    } else {
      if (this.highlightedPartId === 'body') this.clearPartHighlight();
      this.showToast('Кузов автомобиля успешно перекрашен!', 'success');
    }
    this.progress.partsReplaced += 1;
    this.audio.playOilPour();
    this.syncVehicleVisuals(v);
    this.emitSnapshot();
  }

  public advanceDoorServiceStep(vehicleId: string) {
    const ord = this.orders.find((o) => o.vehicle.id === vehicleId);
    if (!ord || !ord.vehicle.doorService?.damaged) return;
    const ds = ord.vehicle.doorService;
    if (ds.stage === 'idle') {
      ds.stage = 'unbolted';
      this.audio.playWrench();
      this.highlightPart(vehicleId, 'door_left');
      this.showToast('Петли водительской двери откручены! Нажмите ещё раз, чтобы снять дверь.', 'info');
    } else if (ds.stage === 'unbolted') {
      ds.stage = 'removed';
      this.audio.playImpactGun();
      this.highlightPart(vehicleId, 'door_left');
      this.showToast('Помятая дверь снята! Нажмите на проём двери, чтобы установить новую.', 'info');
    } else if (ds.stage === 'removed') {
      if ((this.inventory['door_panel_std'] || 0) <= 0) {
        this.audio.playError();
        this.showToast('Нет новой двери на складе! Купите «Новая дверь автомобиля» ($190).', 'warn');
        return;
      }
      this.inventory['door_panel_std'] -= 1;
      ds.stage = 'installed';
      this.progress.partsReplaced += 1;
      this.audio.playWrench();
      this.showToast('Новая дверь установлена! Нажмите ещё раз для проверки замка и зазоров.', 'success');
    } else if (ds.stage === 'installed') {
      ds.stage = 'verified';
      this.clearPartHighlight();
      if (this.guidedSubsystem === 'door') this.guidedSubsystem = null;
      this.gainXp(60);
      this.audio.playScanBeep();
      this.showToast('Водительская дверь заменена и проверена! +60 XP', 'success');
      this.syncMissions();
    }
    this.syncVehicleVisuals(ord.vehicle);
    this.emitSnapshot();
  }

  public loosenWheel(vehicleId: string, corner: WheelCorner) {
    const ord = this.orders.find((o) => o.vehicle.id === vehicleId);
    if (!ord) return;
    if (!this.inventory['tool_jack_impact']) {
      this.audio.playError();
      this.showToast('Нужен гайковёрт для ослабления гаек!', 'error');
      return;
    }
    if (!ord.vehicle.brakeService.wheelLoosened) {
      ord.vehicle.brakeService.wheelLoosened = { fl: false, fr: false, rl: false, rr: false };
    }
    ord.vehicle.brakeService.wheelLoosened[corner] = true;
    this.syncVehicleVisuals(ord.vehicle);
    this.audio.playImpactGun();
    this.highlightPart(vehicleId, `wheel_${corner}`);
    this.showToast(`Колёсные гайки (${corner.toUpperCase()}) ослаблены! Теперь снимите колесо.`, 'success');
    this.emitSnapshot();
  }

  public toggleWheel(vehicleId: string, corner: WheelCorner) {
    const ord = this.orders.find((o) => o.vehicle.id === vehicleId);
    if (!ord) return;
    if (!this.inventory['tool_jack_impact']) {
      this.audio.playError();
      this.showToast('Нужен гайковёрт для колёс!', 'error');
      return;
    }
    const removing = !ord.vehicle.brakeService.wheelRemoved[corner];
    if (removing && !(ord.vehicle.brakeService.wheelLoosened?.[corner])) {
      this.audio.playError();
      this.showToast(`Сначала ослабьте гайки колеса (${corner.toUpperCase()})!`, 'warn');
      return;
    }
    ord.vehicle.brakeService.wheelRemoved[corner] = removing;
    if (!removing && ord.vehicle.brakeService.wheelLoosened) {
      ord.vehicle.brakeService.wheelLoosened[corner] = false;
    }
    this.syncVehicleVisuals(ord.vehicle);
    this.audio.playImpactGun();
    this.highlightPart(vehicleId, removing ? `brake_${corner}` : null);
    this.showToast(
      removing
        ? `Колесо (${corner.toUpperCase()}) снято! Открыт доступ к тормозному суппорту.`
        : `Колесо (${corner.toUpperCase()}) установлено и затянуто.`,
      'success'
    );
    this.emitSnapshot();
  }

  public removeOldBrakePads(vehicleId: string, corner: WheelCorner) {
    const ord = this.orders.find((o) => o.vehicle.id === vehicleId);
    if (!ord) return;
    if (!ord.vehicle.brakeService.wheelRemoved[corner]) {
      this.showToast('Сначала снимите колесо!', 'warn');
      return;
    }
    if (!ord.vehicle.brakeService.padsRemoved) {
      ord.vehicle.brakeService.padsRemoved = { fl: false, fr: false, rl: false, rr: false };
    }
    ord.vehicle.brakeService.padsRemoved[corner] = true;
    this.syncVehicleVisuals(ord.vehicle);
    this.audio.playWrench();
    this.showToast(`Изношенные колодки (${corner.toUpperCase()}) сняты!`, 'info');
    this.emitSnapshot();
  }

  public assembleBrakeCaliper(vehicleId: string, corner: WheelCorner) {
    const ord = this.orders.find((o) => o.vehicle.id === vehicleId);
    if (!ord) return;
    if (!ord.vehicle.brakeService.padsReplaced[corner]) {
      this.showToast('Сначала установите новые колодки!', 'warn');
      return;
    }
    if (!ord.vehicle.brakeService.caliperAssembled) {
      ord.vehicle.brakeService.caliperAssembled = { fl: false, fr: false, rl: false, rr: false };
    }
    ord.vehicle.brakeService.caliperAssembled[corner] = true;
    this.syncVehicleVisuals(ord.vehicle);
    this.audio.playWrench();
    if (this.highlightedPartId === `brake_${corner}`) this.clearPartHighlight();
    if (ord.vehicle.subsystems.brakes.repaired && this.guidedSubsystem === 'brakes') {
      this.guidedSubsystem = null;
    }
    const doneCount = Object.values(ord.vehicle.brakeService.padsReplaced).filter(Boolean).length;
    if (doneCount < 2) {
      this.showToast(`Суппорт (${corner.toUpperCase()}) собран! Заменено ${doneCount}/2 — выберите другое колесо.`, 'success');
    } else {
      this.showToast(`Суппорт (${corner.toUpperCase()}) собран! Нажмите на кольцо ступицы, чтобы поставить колесо.`, 'success');
    }
    this.emitSnapshot();
  }

  public drainOil(vehicleId: string) {
    const ord = this.orders.find((o) => o.vehicle.id === vehicleId);
    if (!ord) return;
    if (ord.vehicle.liftIndex === null || this.garage.lifts[ord.vehicle.liftIndex].targetHeight < 1.0) {
      this.audio.playError();
      this.showToast('Сначала поднимите автомобиль на подъёмнике!', 'warn');
      return;
    }
    if (!this.inventory['tool_oil_drain']) {
      this.audio.playError();
      this.showToast('Нужен поддон для слива масла!', 'error');
      return;
    }
    ord.vehicle.oilService.oldOilDrained = true;
    ord.vehicle.oilService.level = 0;
    const h = this.vehicleHandles.get(vehicleId);
    if (h) {
      h.oilStream.visible = true;
      window.setTimeout(() => {
        if (h.oilStream) h.oilStream.visible = false;
      }, 1400);
    }
    if (this.highlightedPartId === 'oil_pan') {
      this.clearPartHighlight();
    }
    this.audio.playOilPour();
    this.showToast('Старое моторное масло слито', 'success');
    this.emitSnapshot();
  }

  public replaceOilFilter(vehicleId: string) {
    const ord = this.orders.find((o) => o.vehicle.id === vehicleId);
    if (!ord) return;
    if (!ord.vehicle.oilService.oldOilDrained) {
      this.showToast('Сначала слейте старое масло!', 'warn');
      return;
    }
    if ((this.inventory['filter_oil_std'] || 0) <= 0) {
      this.audio.playError();
      this.showToast('Нет масляного фильтра! Купите в магазине.', 'error');
      return;
    }
    this.inventory['filter_oil_std'] -= 1;
    ord.vehicle.oilService.filterReplaced = true;
    this.progress.partsReplaced += 1;
    if (this.highlightedPartId === 'oil_filter') {
      this.clearPartHighlight();
    }
    this.audio.playWrench();
    this.gainXp(25);
    this.showToast('Установлен новый масляный фильтр', 'success');
    this.emitSnapshot();
  }

  public fillNewOil(vehicleId: string) {
    const ord = this.orders.find((o) => o.vehicle.id === vehicleId);
    if (!ord) return;
    if (!ord.vehicle.oilService.filterReplaced) {
      this.showToast('Сначала замените масляный фильтр!', 'warn');
      return;
    }
    const reqOil = ord.vehicle.oilService.requiredOilItemId;
    const oilKey =
      reqOil === 'oil_sport_10w60'
        ? (this.inventory['oil_sport_10w60'] || 0) > 0
          ? 'oil_sport_10w60'
          : null
        : (this.inventory['oil_synthetic_5w30'] || 0) > 0
        ? 'oil_synthetic_5w30'
        : (this.inventory['oil_sport_10w60'] || 0) > 0
        ? 'oil_sport_10w60'
        : null;
    if (!oilKey) {
      this.audio.playError();
      this.showToast(
        reqOil === 'oil_sport_10w60'
          ? 'Для этого авто нужно гоночное масло 10W-60! Купите в магазине ($85).'
          : 'Нет моторного масла! Купите канистру в магазине.',
        'error'
      );
      return;
    }
    this.inventory[oilKey] -= 1;
    ord.vehicle.oilService.newOilFilled = true;
    ord.vehicle.oilService.level = 100;
    ord.vehicle.oilService.quality = 100;
    this.progress.oilChangesDone += 1;
    if (this.highlightedPartId === 'oil_cap' || this.highlightedPartId === 'oil_filter' || this.highlightedPartId === 'oil_pan') {
      this.clearPartHighlight();
    }
    if (this.guidedSubsystem === 'oil') {
      this.guidedSubsystem = null;
    }
    this.audio.playOilPour();
    this.gainXp(45);
    this.syncMissions();
    this.showToast(
      oilKey === 'oil_sport_10w60'
        ? 'Гоночное масло 10W-60 залито! ТО завершено.'
        : 'Свежее моторное масло залито! ТО завершено.',
      'success'
    );
    this.emitSnapshot();
  }

  public replaceAirFilter(vehicleId: string) {
    const ord = this.orders.find((o) => o.vehicle.id === vehicleId);
    if (!ord) return;
    const os = ord.vehicle.oilService;
    if (!os.airFilterNeeded || os.airFilterReplaced) {
      this.showToast('Воздушный фильтр уже в норме!', 'info');
      return;
    }
    if ((this.inventory['filter_air_std'] || 0) <= 0) {
      this.audio.playError();
      this.showToast('Нет воздушного фильтра AirGuard! Купите в магазине ($28).', 'error');
      return;
    }
    this.inventory['filter_air_std'] -= 1;
    os.airFilterReplaced = true;
    this.progress.partsReplaced += 1;
    this.audio.playWrench();
    this.gainXp(20);
    this.syncMissions();
    this.showToast('Установлен новый воздушный фильтр AirGuard! +20 XP', 'success');
    this.emitSnapshot();
  }

  public replaceBrakePads(vehicleId: string, corner: WheelCorner) {
    const ord = this.orders.find((o) => o.vehicle.id === vehicleId);
    if (!ord) return;
    if (!ord.vehicle.brakeService.wheelRemoved[corner]) {
      this.showToast(`Сначала снимите колесо (${corner.toUpperCase()})!`, 'warn');
      return;
    }
    if (ord.vehicle.brakeService.padsReplaced[corner]) {
      this.showToast('Тормозной узел на этом колесе уже заменён', 'info');
      return;
    }
    const reqBrakeItem = ord.vehicle.subsystems.brakes.requiredItemId || 'brake_pads_set';
    const isDisc = reqBrakeItem === 'brake_disc_set';
    const anyReplaced = Object.values(ord.vehicle.brakeService.padsReplaced).some(Boolean);
    if (!anyReplaced && (this.inventory[reqBrakeItem] || 0) <= 0) {
      this.audio.playError();
      this.showToast(
        isDisc
          ? 'Нет вентилируемого тормозного диска! Купите в магазине ($110).'
          : 'Нет комплекта тормозных колодок! Купите в магазине ($65).',
        'error'
      );
      return;
    }
    if (!anyReplaced) {
      this.inventory[reqBrakeItem] -= 1;
    }
    ord.vehicle.brakeService.padsReplaced[corner] = true;
    const count = Object.values(ord.vehicle.brakeService.padsReplaced).filter(Boolean).length;
    ord.vehicle.subsystems.brakes.condition = Math.min(100, 40 + count * 15);
    if (count >= 2) {
      ord.vehicle.subsystems.brakes.condition = 100;
      ord.vehicle.subsystems.brakes.repaired = true;
      this.progress.brakesDone += 1;
    }
    this.progress.partsReplaced += 1;
    this.syncVehicleVisuals(ord.vehicle);
    this.audio.playWrench();
    this.gainXp(30);
    this.showToast(
      isDisc
        ? `Вентилируемые тормозные диски заменены (${corner.toUpperCase()})`
        : `Тормозные колодки заменены (${corner.toUpperCase()})`,
      'success'
    );
    this.emitSnapshot();
  }

  public advanceSubsystemStep(vehicleId: string, key: SubsystemKey) {
    const ord = this.orders.find((o) => o.vehicle.id === vehicleId);
    if (!ord) return;
    const sub = ord.vehicle.subsystems[key];
    if (!sub) return;

    if (key === 'brakes') {
      this.guideToFault(vehicleId, 'brakes');
      return;
    }

    if (['engine', 'battery', 'cooling', 'electronics'].includes(key) && !ord.vehicle.hoodOpen) {
      ord.vehicle.hoodOpen = true;
      this.syncVehicleVisuals(ord.vehicle);
      this.audio.playHood();
    }

    const stage = sub.stepStage || 'idle';
    if (stage === 'idle') {
      sub.stepStage = 'unbolted';
      this.audio.playWrench();
      this.highlightPart(vehicleId, key);
      this.showToast(`${sub.label}: крепления / клеммы отключены!`, 'info');
    } else if (stage === 'unbolted') {
      sub.stepStage = 'removed';
      this.audio.playImpactGun();
      this.showToast(`${sub.label}: старая неисправная деталь снята!`, 'info');
    } else if (stage === 'removed') {
      if ((this.inventory[sub.requiredItemId] || 0) <= 0) {
        const shopItem = SHOP_ITEMS.find((s) => s.id === sub.requiredItemId);
        this.audio.playError();
        this.showToast(`Нет запчасти: ${shopItem?.name || sub.requiredItemId}. Купите её кнопкой ниже!`, 'warn');
        return;
      }
      this.inventory[sub.requiredItemId] -= 1;
      sub.stepStage = 'installed';
      sub.condition = 100;
      this.progress.partsReplaced += 1;
      this.audio.playWrench();
      this.showToast(`${sub.label}: новая деталь установлена! Осталась проверка.`, 'success');
      if (this.tutorialStep === 3) this.advanceTutorial(4);
    } else if (stage === 'installed') {
      sub.stepStage = 'verified';
      sub.repaired = true;
      sub.diagnosed = true;
      this.clearPartHighlight();
      if (this.guidedSubsystem === key) this.guidedSubsystem = null;
      this.gainXp(60);
      this.audio.playScanBeep();
      this.showToast(`${sub.label}: проверка пройдена! Узел полностью исправен.`, 'success');
      this.syncMissions();
    }
    this.syncVehicleVisuals(ord.vehicle);
    this.emitSnapshot();
  }

  public repairSubsystem(vehicleId: string, key: SubsystemKey) {
    this.advanceSubsystemStep(vehicleId, key);
  }

  // ===== MANUAL REPAIR WORKBENCH (bolts, drag remove/install, real 3D + inventory sync) =====

  public playClickSound() {
    this.audio.unlock();
    this.audio.playClick();
  }

  public playWrenchSound() {
    this.audio.unlock();
    this.audio.playWrench();
  }

  public playImpactSound() {
    this.audio.unlock();
    this.audio.playImpactGun();
  }

  public playErrorSound() {
    this.audio.unlock();
    this.audio.playError();
  }

  public openManualRepair(target: ManualRepairTarget) {
    const ord = this.orders.find((o) => o.vehicle.id === target.vehicleId);
    if (!ord) return;
    const v = ord.vehicle;

    if (target.kind === 'oil_pan') {
      if (v.oilService.oldOilDrained) {
        this.showToast('Старое масло уже слито!', 'info');
        return;
      }
      if (v.liftIndex === null || this.garage.lifts[v.liftIndex].targetHeight < 1.0) {
        this.audio.playError();
        this.showToast('Сначала поднимите автомобиль на подъёмнике!', 'warn');
        return;
      }
      if (!this.inventory['tool_oil_drain']) {
        this.audio.playError();
        this.showToast('Нужен поддон для слива масла!', 'error');
        return;
      }
    }

    if (target.kind === 'oil_filter') {
      if (!v.oilService.oldOilDrained) {
        this.audio.playError();
        this.showToast('Сначала слейте старое масло!', 'warn');
        return;
      }
      if (v.oilService.filterReplaced) {
        this.showToast('Масляный фильтр уже заменён!', 'info');
        return;
      }
    }

    if (target.kind === 'wheel' || target.kind === 'tires') {
      if (!this.inventory['tool_jack_impact']) {
        this.audio.playError();
        this.showToast('Нужен гайковёрт для колёс!', 'error');
        return;
      }
    }

    if (target.kind === 'air_filter') {
      if (!v.oilService.airFilterNeeded || v.oilService.airFilterReplaced) {
        this.showToast('Воздушный фильтр уже заменён!', 'info');
        return;
      }
    }

    if (['engine', 'battery', 'cooling', 'electronics', 'air_filter'].includes(target.kind) && !v.hoodOpen) {
      v.hoodOpen = true;
      this.syncVehicleVisuals(v);
      this.audio.playHood();
    }

    if (document.pointerLockElement) {
      document.exitPointerLock?.();
    }
    this.manualRepairTarget = target;
    this.audio.playClick();
    this.emitSnapshot();
  }

  public closeManualRepair() {
    if (!this.manualRepairTarget) return;
    this.manualRepairTarget = null;
    this.emitSnapshot();
  }

  public syncManualRepairStage(target: ManualRepairTarget, stage: RepairStepStage): boolean {
    const ord = this.orders.find((o) => o.vehicle.id === target.vehicleId);
    if (!ord) return false;
    const v = ord.vehicle;
    const corner: WheelCorner = target.corner ?? 'fl';

    if (target.kind === 'door') {
      const ds = v.doorService;
      if (!ds?.damaged) return false;
      if (stage === 'unbolted') {
        ds.stage = 'unbolted';
        this.audio.playWrench();
      } else if (stage === 'removed') {
        ds.stage = 'removed';
        this.audio.playImpactGun();
      } else if (stage === 'installed') {
        if ((this.inventory['door_panel_std'] || 0) <= 0) {
          this.audio.playError();
          this.showToast('Нет новой двери на складе! Купите «Новая дверь автомобиля».', 'warn');
          return false;
        }
        this.inventory['door_panel_std'] -= 1;
        ds.stage = 'installed';
        this.progress.partsReplaced += 1;
        this.audio.playWrench();
      } else if (stage === 'verified') {
        ds.stage = 'verified';
        this.clearPartHighlight();
        if (this.guidedSubsystem === 'door') this.guidedSubsystem = null;
        this.gainXp(60);
        this.audio.playScanBeep();
        this.showToast('Водительская дверь заменена и затянута! +60 XP', 'success');
        this.syncMissions();
      }
      this.syncVehicleVisuals(v);
      this.emitSnapshot();
      return true;
    }

    if (target.kind === 'oil_pan') {
      if (stage === 'verified') {
        this.drainOil(v.id);
        return true;
      }
      return true;
    }

    if (target.kind === 'oil_filter') {
      if (stage === 'installed') {
        if ((this.inventory['filter_oil_std'] || 0) <= 0) {
          this.audio.playError();
          this.showToast('Нет масляного фильтра! Купите в магазине.', 'warn');
          return false;
        }
        this.inventory['filter_oil_std'] -= 1;
        this.audio.playWrench();
        return true;
      }
      if (stage === 'verified') {
        v.oilService.filterReplaced = true;
        this.progress.partsReplaced += 1;
        if (this.highlightedPartId === 'oil_filter') {
          this.clearPartHighlight();
        }
        this.audio.playScanBeep();
        this.gainXp(25);
        this.showToast('Новый масляный фильтр установлен и затянут! +25 XP', 'success');
        this.syncVehicleVisuals(v);
        this.emitSnapshot();
      }
      return true;
    }

    if (target.kind === 'air_filter') {
      if (stage === 'installed') {
        if ((this.inventory['filter_air_std'] || 0) <= 0) {
          this.audio.playError();
          this.showToast('Нет воздушного фильтра AirGuard! Купите в магазине ($28).', 'warn');
          return false;
        }
        this.inventory['filter_air_std'] -= 1;
        this.audio.playWrench();
        return true;
      }
      if (stage === 'verified') {
        v.oilService.airFilterReplaced = true;
        this.progress.partsReplaced += 1;
        this.audio.playScanBeep();
        this.gainXp(20);
        this.syncMissions();
        this.showToast('Новый воздушный фильтр AirGuard установлен! +20 XP', 'success');
        this.syncVehicleVisuals(v);
        this.emitSnapshot();
      }
      return true;
    }

    if (target.kind === 'wheel') {
      if (!v.brakeService.wheelLoosened) {
        v.brakeService.wheelLoosened = { fl: false, fr: false, rl: false, rr: false };
      }
      if (stage === 'unbolted') {
        v.brakeService.wheelLoosened[corner] = true;
        this.audio.playImpactGun();
      } else if (stage === 'removed') {
        v.brakeService.wheelRemoved[corner] = true;
        this.audio.playImpactGun();
        this.highlightPart(v.id, `brake_${corner}`);
        this.showToast(`Колесо (${corner.toUpperCase()}) снято! Открыт доступ к суппорту.`, 'success');
      } else if (stage === 'installed') {
        v.brakeService.wheelRemoved[corner] = false;
        this.audio.playWrench();
      } else if (stage === 'verified') {
        v.brakeService.wheelRemoved[corner] = false;
        v.brakeService.wheelLoosened[corner] = false;
        this.clearPartHighlight();
        this.audio.playImpactGun();
        this.showToast(`Колесо (${corner.toUpperCase()}) установлено и затянуто!`, 'success');
      }
      this.syncVehicleVisuals(v);
      this.emitSnapshot();
      return true;
    }

    if (target.kind === 'brake') {
      if (!v.brakeService.padsRemoved) {
        v.brakeService.padsRemoved = { fl: false, fr: false, rl: false, rr: false };
      }
      if (!v.brakeService.caliperAssembled) {
        v.brakeService.caliperAssembled = { fl: false, fr: false, rl: false, rr: false };
      }
      if (stage === 'unbolted') {
        this.audio.playWrench();
      } else if (stage === 'removed') {
        v.brakeService.padsRemoved[corner] = true;
        this.audio.playWrench();
      } else if (stage === 'installed') {
        const reqBrakeItem = v.subsystems.brakes.requiredItemId || 'brake_pads_set';
        const isDisc = reqBrakeItem === 'brake_disc_set';
        const anyReplaced = Object.values(v.brakeService.padsReplaced).some(Boolean);
        if (!anyReplaced && (this.inventory[reqBrakeItem] || 0) <= 0) {
          this.audio.playError();
          this.showToast(
            isDisc
              ? 'Нет вентилируемого тормозного диска! Купите в магазине ($110).'
              : 'Нет комплекта тормозных колодок! Купите в магазине ($65).',
            'warn'
          );
          return false;
        }
        if (!anyReplaced) {
          this.inventory[reqBrakeItem] -= 1;
        }
        v.brakeService.padsReplaced[corner] = true;
        const count = Object.values(v.brakeService.padsReplaced).filter(Boolean).length;
        v.subsystems.brakes.condition = Math.min(100, 40 + count * 15);
        if (count >= 2) {
          v.subsystems.brakes.condition = 100;
          v.subsystems.brakes.repaired = true;
          this.progress.brakesDone += 1;
        }
        this.progress.partsReplaced += 1;
        this.audio.playWrench();
      } else if (stage === 'verified') {
        v.brakeService.caliperAssembled[corner] = true;
        if (this.highlightedPartId === `brake_${corner}`) {
          this.clearPartHighlight();
        }
        if (v.subsystems.brakes.repaired && this.guidedSubsystem === 'brakes') {
          this.guidedSubsystem = null;
        }
        this.gainXp(35);
        this.audio.playScanBeep();
        this.showToast(`Тормозной суппорт (${corner.toUpperCase()}) собран и затянут! +35 XP`, 'success');
        this.syncMissions();
      }
      this.syncVehicleVisuals(v);
      this.emitSnapshot();
      return true;
    }

    // Standard subsystems: cooling, battery, engine, suspension, transmission, electronics, body, tires
    const subKey = target.kind as SubsystemKey;
    const sub = v.subsystems[subKey];
    if (!sub) return false;

    if (stage === 'unbolted') {
      sub.stepStage = 'unbolted';
      if (subKey === 'tires') {
        if (!v.brakeService.wheelLoosened) {
          v.brakeService.wheelLoosened = { fl: false, fr: false, rl: false, rr: false };
        }
        v.brakeService.wheelLoosened[corner] = true;
      }
      this.audio.playWrench();
    } else if (stage === 'removed') {
      sub.stepStage = 'removed';
      if (subKey === 'tires') v.brakeService.wheelRemoved[corner] = true;
      this.audio.playImpactGun();
    } else if (stage === 'installed') {
      if ((this.inventory[sub.requiredItemId] || 0) <= 0) {
        const shopItem = SHOP_ITEMS.find((s) => s.id === sub.requiredItemId);
        this.audio.playError();
        this.showToast(`Нет запчасти: ${shopItem?.name || sub.requiredItemId}. Купите её кнопкой ниже!`, 'warn');
        return false;
      }
      this.inventory[sub.requiredItemId] -= 1;
      sub.stepStage = 'installed';
      sub.condition = 100;
      if (subKey === 'tires') v.brakeService.wheelRemoved[corner] = false;
      this.progress.partsReplaced += 1;
      this.audio.playWrench();
      if (this.tutorialStep === 3) this.advanceTutorial(4);
    } else if (stage === 'verified') {
      sub.stepStage = 'verified';
      sub.repaired = true;
      sub.diagnosed = true;
      sub.condition = 100;
      if (subKey === 'tires' && v.brakeService.wheelLoosened) {
        v.brakeService.wheelLoosened[corner] = false;
        v.brakeService.wheelRemoved[corner] = false;
      }
      this.clearPartHighlight();
      if (this.guidedSubsystem === subKey) this.guidedSubsystem = null;
      this.gainXp(60);
      this.audio.playScanBeep();
      this.showToast(`${sub.label}: болты затянуты, узел проверен! +60 XP`, 'success');
      this.syncMissions();
    }
    this.syncVehicleVisuals(v);
    this.emitSnapshot();
    return true;
  }

  public advanceTutorial(nextStep: number) {
    if (this.tutorialDone) return;
    if (nextStep > this.tutorialStep) {
      this.tutorialStep = nextStep;
      if (this.tutorialStep >= 5) {
        this.tutorialDone = true;
        this.gainXp(80);
        this.showToast('Обучение завершено! +80 XP', 'success');
      }
      this.emitSnapshot();
    }
  }

  public skipTutorial() {
    this.tutorialDone = true;
    this.tutorialStep = 5;
    this.saveGame(true);
    this.emitSnapshot();
  }

  public runDiagnosticScan(vehicleId: string) {
    const ord = this.orders.find((o) => o.vehicle.id === vehicleId);
    if (!ord) return;
    if (!this.inventory['tool_obd_scanner']) {
      this.audio.playError();
      this.showToast('Нужен OBD-II сканер!', 'error');
      return;
    }
    let foundHidden = 0;
    (Object.keys(ord.vehicle.subsystems) as SubsystemKey[]).forEach((k) => {
      const s = ord.vehicle.subsystems[k];
      if (s.isHidden && s.targetFault && !s.diagnosed) foundHidden++;
      s.diagnosed = true;
      s.isHidden = false;
    });
    ord.vehicle.scannedAt = Date.now();
    this.progress.diagnosticsDone += 1;
    if (this.tutorialStep <= 2) this.advanceTutorial(3);
    this.audio.playScanBeep();
    this.gainXp(this.upgrades.includes('upgrade_scanner_pro') ? 65 : 40);
    if (foundHidden > 0) this.unlockAchievement('ach_diag');
    this.syncMissions();
    this.showToast(
      foundHidden > 0
        ? `Диагностика завершена! Найдено скрытых неисправностей: ${foundHidden}`
        : 'Диагностика завершена. Все системы проверены.',
      'success'
    );
    this.emitSnapshot();
  }

  public playCutsceneSfx(kind: 'crash' | 'skid' | 'steam' | 'spark' | 'thud' | 'pop') {
    this.audio.playCutsceneSfx(kind);
  }

  public recordClientTalk(
    orderId: string,
    opts: { revealClue?: boolean; boostPatience?: number; tipBonus?: number }
  ): { revealedFaultLabel?: string } {
    const ord = this.orders.find((o) => o.id === orderId);
    if (!ord) return {};
    this.audio.unlock();
    this.audio.playClick();
    ord.talkedToClient = true;
    if (opts.boostPatience) {
      ord.patience = Math.min(100, (ord.patience || 80) + opts.boostPatience);
    }
    if (opts.tipBonus) {
      ord.dialogueTipBonus = Math.max(ord.dialogueTipBonus || 0, opts.tipBonus);
    }
    let revealedFaultLabel: string | undefined;
    if (opts.revealClue) {
      ord.clientClueRevealed = true;
      const hiddenKey = (Object.keys(ord.vehicle.subsystems) as SubsystemKey[]).find(
        (k) => ord.vehicle.subsystems[k].isHidden && ord.vehicle.subsystems[k].targetFault && !ord.vehicle.subsystems[k].diagnosed
      );
      if (hiddenKey) {
        ord.vehicle.subsystems[hiddenKey].diagnosed = true;
        ord.vehicle.subsystems[hiddenKey].isHidden = false;
        revealedFaultLabel = ord.vehicle.subsystems[hiddenKey].label;
        this.audio.playScanBeep();
        this.showToast(`Клиент подсказал неисправность: «${revealedFaultLabel}»!`, 'success');
      }
    }
    this.saveGame(false);
    this.emitSnapshot();
    return { revealedFaultLabel };
  }

  public testVehicleEngine(vehicleId: string) {
    const ord = this.orders.find((o) => o.vehicle.id === vehicleId);
    if (!ord) return;
    ord.vehicle.tested = true;
    ord.vehicle.engineRunning = true;
    this.audio.playEngineStart();
    this.showToast('Двигатель запущен и работает стабильно!', 'success');
    window.setTimeout(() => {
      if (this.disposed) return;
      ord.vehicle.engineRunning = false;
      this.emitSnapshot();
    }, 2400);
    this.emitSnapshot();
  }

  public toggleTestDrive(vehicleId?: string) {
    this.audio.unlock();
    if (this.testDriving) {
      this.testDriving = false;
      this.physics.stopTestDriveVehicle();
      this.audio.stopEngine();
      let exitCarX: number | null = null;
      let exitCarZ: number | null = null;
      let exitCarYaw = 0;
      let exitHalfW = 1.0;
      let exitIsOnLift = false;
      if (this.testDriveVehicleId) {
        const handle = this.vehicleHandles.get(this.testDriveVehicleId);
        if (handle) {
          handle.steeringWheelPivot.rotation.z = 0;
          exitHalfW = handle.arch.width * 0.5;
        }
        const ord = this.orders.find((o) => o.vehicle.id === this.testDriveVehicleId);
        if (ord) {
          ord.vehicle.tested = true;
          if (ord.vehicle.liftIndex !== null && this.garage.lifts[ord.vehicle.liftIndex]) {
            const lift = this.garage.lifts[ord.vehicle.liftIndex];
            // Keep car lowered on the floor right beside the player when stepping out
            lift.targetHeight = 0;
            lift.currentHeight = 0;
            exitCarX = lift.x;
            exitCarZ = lift.z;
            exitCarYaw = lift.group.rotation.y;
            exitIsOnLift = true;
          } else {
            const slot = this.garage.parkSlots[ord.vehicle.parkSlot % this.garage.parkSlots.length];
            exitCarX = slot[0];
            exitCarZ = slot[1];
            exitCarYaw = slot[2];
          }
          this.mountVehicleForOrder(ord);
        }
      }
      // Leave the player standing cleanly beside the driver's door facing the car
      if (exitCarX !== null && exitCarZ !== null) {
        const localSideX = -(exitHalfW + 0.92);
        const localSideZ = exitIsOnLift ? 1.15 : 0.35; // shift forward on lift to stay clear of left post
        const cos = Math.cos(exitCarYaw);
        const sin = Math.sin(exitCarYaw);
        const standX = exitCarX + localSideX * cos + localSideZ * sin;
        const standZ = exitCarZ - localSideX * sin + localSideZ * cos;
        this.physics.playerBody.position.set(standX, 0.9, standZ);
        this.physics.playerBody.velocity.set(0, 0, 0);
        this.resolvePlayerVehicleCollisions();
        const px = this.physics.playerBody.position.x;
        const pz = this.physics.playerBody.position.z;
        this.player.yaw = Math.atan2(-(exitCarX - px), -(exitCarZ - pz));
        this.player.pitch = -0.10;
      }
      this.testDriveOriginLiftIdx = null;
      this.testDriveVehicleId = null;
      this.testSteerInput = 0;
      this.testSteerAngle = 0;
      this.testCamYaw = 0;
      this.testCamLookOffset = 0;
      this.testCamRoll = 0;
      this.testCamPitch = 0;
      this.camera.up.set(0, 1, 0);
      this.camera.fov = this.settings.fov;
      this.camera.updateProjectionMatrix();
      this.player.cameraMode = 'first';
      this.showToast('Тест-драйв завершён. Вы вышли возле автомобиля.', 'info');
      this.emitSnapshot();
      return;
    }

    const vid = vehicleId || this.inspectingVehicleId || this.orders[0]?.vehicle.id;
    const ord = this.orders.find((o) => o.vehicle.id === vid);
    if (!ord) return;
    const handle = this.vehicleHandles.get(vid);
    if (!handle) return;

    this.inspectingVehicleId = null;
    this.testDriving = true;
    this.testDriveVehicleId = vid;
    this.testDriveOriginLiftIdx = ord.vehicle.liftIndex;
    const bayLiftIdx = ord.vehicle.liftIndex !== null && this.garage.lifts[ord.vehicle.liftIndex] ? ord.vehicle.liftIndex : 0;
    const bayLift = this.garage.lifts[bayLiftIdx];
    this.testDriveSavedLiftHeight = bayLift ? bayLift.targetHeight : 0;

    // Lower lift to floor & open garage door so player drives straight OUT from inside the bay!
    if (bayLift) {
      bayLift.targetHeight = 0;
      bayLift.currentHeight = 0;
    }
    this.doorOpen = true;
    this.garage.doorTargetY = 5.15;
    this.garage.doorCurrentY = 5.15;
    this.physics.setDoorOpen(true);

    const startX = bayLift ? bayLift.x : 0;
    const startZ = bayLift ? bayLift.z : -1.2;
    this.testYaw = 0; // Facing straight +Z out through the open garage doorway!
    this.testSpeed = 0;
    this.testSteerInput = 0;
    this.testSteerAngle = 0;
    this.testCamYaw = 0;
    this.testCamLookOffset = 0;
    this.testCamRoll = 0;
    this.testCamPitch = 0;
    handle.targetHoodAngle = 0;
    handle.currentHoodAngle = 0;
    handle.targetDoorAngle = 0;
    handle.currentDoorAngle = 0;
    handle.targetTrunkAngle = 0;
    handle.currentTrunkAngle = 0;
    handle.steeringWheelPivot.rotation.z = 0;

    this.player.avatar.visible = false;
    this.scene.add(handle.group);
    handle.group.position.set(startX, 0.04, startZ);
    handle.group.rotation.set(0, 0, 0);
    this.physics.startTestDriveVehicle(startX, startZ, 0);
    this.audio.playEngineStart();
    this.showToast('Тест-драйв от 1-го лица! Выезжайте из гаража: W/S/A/D · Esc — выйти', 'info');
    this.emitSnapshot();
  }

  public getOrderCompletionInfo(ord: CustomerOrder): { ready: boolean; missing: string[] } {
    const missing: string[] = [];
    const v = ord.vehicle;
    const needsOil =
      ord.orderType === 'oil_change' ||
      ord.orderType === 'full_service' ||
      Boolean(v.oilService.requiredOilItemId);
    if (needsOil) {
      if (!v.oilService.oldOilDrained) missing.push('Слить старое масло');
      if (!v.oilService.filterReplaced) missing.push('Заменить масляный фильтр');
      if (!v.oilService.newOilFilled) {
        missing.push(
          v.oilService.requiredOilItemId === 'oil_sport_10w60'
            ? 'Залить гоночное масло 10W-60'
            : 'Залить новое масло'
        );
      }
    }
    if (v.oilService.airFilterNeeded && !v.oilService.airFilterReplaced) {
      missing.push('Заменить воздушный фильтр');
    }
    (Object.keys(v.subsystems) as SubsystemKey[]).forEach((k) => {
      const s = v.subsystems[k];
      if (s.targetFault && s.condition < 70 && !s.repaired) {
        if (s.isHidden && !s.diagnosed) {
          missing.push(`Проверить (OBD-II): ${s.label}`);
        } else {
          missing.push(`Устранить: ${s.label}`);
        }
      }
    });
    if (v.doorService?.damaged && v.doorService.stage !== 'verified') {
      missing.push('Заменить водительскую дверь');
    }
    if (v.targetPaint && !v.targetPaint.painted) {
      missing.push(`Покрасить в цвет «${v.targetPaint.name}»`);
    }
    if (ord.orderType === 'brake_service') {
      const unassembled = (Object.keys(v.brakeService.padsReplaced) as WheelCorner[]).some(
        (c) => v.brakeService.padsReplaced[c] && !(v.brakeService.caliperAssembled?.[c] ?? true)
      );
      if (unassembled) missing.push('Собрать тормозной суппорт');
      const wheelsOn = (Object.values(v.brakeService.wheelRemoved) as boolean[]).every((rem) => !rem);
      if (!wheelsOn) missing.push('Установить снятые колёса обратно');
    }
    return { ready: missing.length === 0, missing };
  }

  public completeOrder(orderId: string) {
    const idx = this.orders.findIndex((o) => o.id === orderId);
    if (idx === -1) return;
    const ord = this.orders[idx];
    const check = this.getOrderCompletionInfo(ord);
    if (!check.ready) {
      this.audio.playError();
      this.showToast(`Не выполнено: ${check.missing[0]}`, 'warn');
      return;
    }

    const pneumBonus = this.upgrades.includes('upgrade_pneumatic') ? 1.15 : 1.0;
    const garageBonus = 1 + this.getActiveGarage().incomeBonusPct / 100;
    const testedBonus = ord.vehicle.tested ? 1.08 : 1.0;
    const dialogueBonus = ord.dialogueTipBonus || 0;
    const earned = Math.round(ord.laborPay * pneumBonus * garageBonus * testedBonus) + dialogueBonus;

    const ratingBoost = this.upgrades.includes('upgrade_led_lighting') ? 0.2 : 0;
    const finalRating = Math.min(5, Number((4.3 + Math.random() * 0.6 + ratingBoost).toFixed(1)));

    this.addFinance('income', 'Ремонт авто', `${ord.title} (${ord.vehicle.brand} ${ord.vehicle.model})`, earned);
    this.progress.carsRepaired += 1;
    this.progress.reviewsCount += 1;
    if (this.tutorialStep === 4) this.advanceTutorial(5);
    if (finalRating >= 4.0) this.progress.positiveReviews += 1;
    this.progress.rating = Number(
      ((this.progress.rating * (this.progress.reviewsCount - 1) + finalRating) / this.progress.reviewsCount).toFixed(2)
    );

    if (this.progress.carsRepaired === 1) this.unlockAchievement('ach_first');
    if (finalRating >= 4.9) this.unlockAchievement('ach_five_star');

    ord.status = 'completed';
    ord.completedDay = this.day;
    ord.earnedTotal = earned;
    ord.finalRating = finalRating;
    this.completedHistory.unshift(ord);

    // Free lift, remove vehicle mesh & dispose GPU buffers
    const handle = this.vehicleHandles.get(ord.vehicle.id);
    if (handle) {
      handle.group.parent?.remove(handle.group);
      this.vehicleFactory.disposeVehicle(handle);
      this.vehicleHandles.delete(ord.vehicle.id);
    }
    if (ord.vehicle.liftIndex !== null && this.garage.lifts[ord.vehicle.liftIndex]) {
      this.garage.lifts[ord.vehicle.liftIndex].targetHeight = 0;
    }
    if (this.inspectingVehicleId === ord.vehicle.id) {
      this.exitInspectMode();
    }

    this.empNoFundsWarned.delete(ord.id);
    this.orders.splice(idx, 1);
    this.gainXp(110);
    this.audio.playCash();
    this.showToast(`Заказ выполнен! +$${earned} · Оценка ${finalRating}★`, 'success');

    // Bring in a new client order ONLY while СТО is open (05:00–23:00)
    if (this.isShopOpen()) {
      const targetMax = this.getMaxActiveOrders();
      while (this.orders.length < targetMax) {
        this.spawnNextCustomerOrder();
      }
    } else {
      this.showToast('СТО закрыто — новые клиенты придут в 05:00.', 'info');
    }

    this.syncMissions();
    this.saveGame(true);
    this.emitSnapshot();
  }

  private getMaxActiveOrders(): number {
    const tier = this.getActiveGarage().liftCount;
    // Starter: 4, Double: 5, Pro: 6, Tuning «Апекс»: 7, Mega «Гранд»: 8
    return Math.min(this.garage.parkSlots.length, 3 + tier);
  }

  private spawnNextCustomerOrder() {
    const usedSlots = new Set(this.orders.map((o) => o.vehicle.parkSlot));
    let freeSlot = 0;
    for (let s = 0; s < this.garage.parkSlots.length; s++) {
      if (!usedSlots.has(s)) {
        freeSlot = s;
        break;
      }
    }
    const existingTypes = this.orders.map((o) => o.orderType);
    const garageTier = this.getActiveGarage().liftCount;
    const nextOrder = generateCustomerOrder(this.day, freeSlot, undefined, existingTypes, garageTier);
    this.orders.push(nextOrder);
    this.mountVehicleForOrder(nextOrder);
  }

  public isShopOpen(): boolean {
    const hour = (this.timeMinutes / 60) % 24;
    return hour >= this.openHour && hour < this.closeHour;
  }

  private applyShopHoursState(announce: boolean) {
    const open = this.isShopOpen();
    this.garage.setShopOpen(open);
    if (open === this.wasShopOpen) return;
    this.wasShopOpen = open;
    if (this.settings.autoDoorSchedule) {
      this.doorOpen = open;
      this.garage.doorTargetY = open ? 5.15 : 2.0;
      this.physics.setDoorOpen(open);
    }

    if (open) {
      const targetMax = this.getMaxActiveOrders();
      while (this.orders.length < targetMax) {
        this.spawnNextCustomerOrder();
      }
      if (announce) {
        this.showToast(
          this.settings.autoDoorSchedule
            ? 'СТО открыто (05:00). Ворота подняты — прибыли клиенты!'
            : 'СТО открыто (05:00). Прибыли новые клиенты!',
          'success'
        );
      }
    } else if (announce) {
      this.showToast('СТО закрыто (23:00). Новые заказы недоступны до 05:00 — можно доделать авто на подъёмниках.', 'warn');
    }
  }

  public toggleDayNight() {
    const hour = this.timeMinutes / 60;
    const isNightNow = hour < 6.5 || hour >= 19.5;
    if (isNightNow) {
      this.timeMinutes = 11 * 60 + 30; // Bright midday 11:30
    } else {
      this.timeMinutes = 23 * 60 + 15; // Atmospheric closed night 23:15
    }
    this.applyShopHoursState(false);
    this.updateDayNightLighting(this.timeMinutes / 60);
    this.showToast(isNightNow ? 'Установлен день (11:30)' : 'Установлена ночь (23:15)', 'info');
    this.emitSnapshot();
  }

  public setTimeSpeed(speed: number) {
    this.settings.timeSpeed = speed;
    this.emitSnapshot();
  }

  public buyShopItem(itemId: string, qty = 1, instant = false) {
    this.audio.unlock();
    const item = SHOP_ITEMS.find((s) => s.id === itemId);
    if (!item) return;
    const discount = this.upgrades.includes('upgrade_warehouse') ? 0.85 : 1.0;
    const total = Math.round(item.price * qty * discount);
    if (this.progress.money < total) {
      this.audio.playError();
      this.showToast('Недостаточно средств!', 'error');
      return;
    }
    this.addFinance('expense', 'Запчасти', `${item.name} × ${qty}`, total);
    if (instant) {
      this.inventory[itemId] = (this.inventory[itemId] || 0) + qty;
      this.audio.playCash();
      this.showToast(`Куплено: ${item.name} × ${qty}`, 'success');
    } else {
      this.courier.enqueueOrder([{ itemId, name: item.name, qty }]);
      this.audio.playCash();
      this.showToast(`Заказано: ${item.name} × ${qty}. Курьер выехал из магазина через дорогу!`, 'info');
    }
    this.emitSnapshot();
  }

  public buyUpgrade(upgradeId: string) {
    this.audio.unlock();
    const def = UPGRADE_DEFS.find((u) => u.id === upgradeId);
    if (!def || this.upgrades.includes(upgradeId)) return;
    if (this.progress.level < def.levelReq) {
      this.audio.playError();
      this.showToast(`Требуется уровень ${def.levelReq}!`, 'warn');
      return;
    }
    if (this.progress.money < def.cost) {
      this.audio.playError();
      this.showToast('Недостаточно средств!', 'error');
      return;
    }
    this.addFinance('expense', 'Улучшение гаража', def.name, def.cost);
    this.upgrades.push(upgradeId);
    // Keep garage tier purchases in sync with legacy upgrades
    if (upgradeId === 'upgrade_second_lift' && !this.ownedGarages.includes('garage_double')) {
      this.ownedGarages.push('garage_double');
      if (this.getActiveGarage().liftCount < 2) this.activeGarageId = 'garage_double';
    }
    if (upgradeId === 'upgrade_garage_expand' && !this.ownedGarages.includes('garage_pro')) {
      this.ownedGarages.push('garage_pro');
      this.activeGarageId = 'garage_pro';
    }
    this.applyUpgradesToWorld();
    if (upgradeId === 'upgrade_garage_expand') this.unlockAchievement('ach_expand');
    this.gainXp(120);
    this.audio.playCash();
    this.syncMissions();
    this.saveGame(true);
    this.showToast(`Установлено: ${def.name}!`, 'success');
    this.emitSnapshot();
  }

  public buyGarage(garageId: string) {
    this.audio.unlock();
    const def = GARAGE_DEFS.find((g) => g.id === garageId);
    if (!def) return;
    if (this.ownedGarages.includes(garageId)) {
      this.selectGarage(garageId);
      return;
    }
    if (this.progress.level < def.levelReq) {
      this.audio.playError();
      this.showToast(`Для гаража «${def.name}» требуется уровень ${def.levelReq}!`, 'warn');
      return;
    }
    if (this.progress.money < def.cost) {
      this.audio.playError();
      this.showToast(`Недостаточно средств! Нужно $${def.cost.toLocaleString('ru-RU')}`, 'error');
      return;
    }
    this.addFinance('expense', 'Покупка гаража', def.name, def.cost);
    this.ownedGarages.push(garageId);
    this.activeGarageId = garageId;
    if (def.liftCount >= 2 && !this.upgrades.includes('upgrade_second_lift')) {
      this.upgrades.push('upgrade_second_lift');
    }
    if (def.liftCount >= 3 && !this.upgrades.includes('upgrade_garage_expand')) {
      this.upgrades.push('upgrade_garage_expand');
      this.unlockAchievement('ach_expand');
    }
    this.applyUpgradesToWorld();
    this.relocateIdleEmployees();
    if (this.isShopOpen()) {
      const targetMax = this.getMaxActiveOrders();
      while (this.orders.length < targetMax) {
        this.spawnNextCustomerOrder();
      }
    }
    this.gainXp(def.liftCount >= 3 ? 220 : 150);
    this.audio.playCash();
    this.syncMissions();
    this.saveGame(true);
    this.showToast(
      `Открыт гараж «${def.name}» (${def.liftCount} подъёмн., мест для сотрудников: ${def.maxEmployees})!`,
      'success'
    );
    this.emitSnapshot();
  }

  public selectGarage(garageId: string) {
    this.audio.unlock();
    const def = GARAGE_DEFS.find((g) => g.id === garageId);
    if (!def || !this.ownedGarages.includes(garageId)) return;
    if (this.activeGarageId === garageId) return;

    const hiredCount = this.employees.filter((e) => e.hired).length;
    if (hiredCount > def.maxEmployees) {
      this.audio.playError();
      this.showToast(
        `В гараже «${def.name}» недостаточно подъёмников для ${hiredCount} сотрудников (нужно мин. ${hiredCount + 1}).`,
        'warn'
      );
      return;
    }

    this.activeGarageId = garageId;
    // Move any vehicles off removed lifts safely back to parking
    this.orders.forEach((ord) => {
      if (ord.vehicle.liftIndex !== null && ord.vehicle.liftIndex >= def.liftCount) {
        ord.vehicle.liftIndex = null;
        if (ord.status === 'in_bay') ord.status = 'waiting';
        if (ord.status === 'assigned') {
          const emp = this.employees.find((e) => e.id === ord.assignedEmployeeId);
          if (emp) emp.activeOrderId = null;
          ord.assignedEmployeeId = null;
          ord.status = 'waiting';
          ord.assignedProgress = 0;
        }
        this.mountVehicleForOrder(ord);
      }
    });
    this.applyUpgradesToWorld();
    this.relocateIdleEmployees();
    if (this.isShopOpen()) {
      const targetMax = this.getMaxActiveOrders();
      while (this.orders.length < targetMax) {
        this.spawnNextCustomerOrder();
      }
    }
    this.syncMissions();
    this.saveGame(true);
    this.audio.playClick();
    this.showToast(`Выбран гараж: ${def.name} (${def.liftCount} подъёмн.)`, 'info');
    this.emitSnapshot();
  }

  public hireEmployee(empId: string) {
    this.audio.unlock();
    const emp = this.employees.find((e) => e.id === empId);
    if (!emp || emp.hired) return;

    const activeGarage = this.getActiveGarage();
    const maxEmps = this.getMaxEmployees();
    const hiredCount = this.employees.filter((e) => e.hired).length;
    if (hiredCount >= maxEmps) {
      this.audio.playError();
      if (activeGarage.liftCount <= 1) {
        this.showToast(
          'В гараже только 1 подъёмник (для игрока)! Купите новый гараж на 2+ подъёмника во вкладке «Гараж».',
          'warn'
        );
      } else {
        this.showToast(
          `Все места для сотрудников заняты (${hiredCount}/${maxEmps}). Перейдите в гараж с большим числом подъёмников!`,
          'warn'
        );
      }
      return;
    }

    if (this.progress.money < emp.hireCost) {
      this.audio.playError();
      this.showToast('Недостаточно средств для найма!', 'error');
      return;
    }
    this.addFinance('expense', 'Найм персонала', `Контракт: ${emp.name}`, emp.hireCost);
    emp.hired = true;
    this.ensureEmployeeActors();
    this.unlockAchievement('ach_boss');
    this.gainXp(90);
    this.audio.playCash();
    this.syncMissions();
    this.saveGame(true);
    this.showToast(`Нанят механик: ${emp.name}! Он уже появился в гараже.`, 'success');
    this.emitSnapshot();
  }

  public fireEmployee(empId: string) {
    this.audio.unlock();
    const emp = this.employees.find((e) => e.id === empId && e.hired);
    if (!emp) return;
    if (emp.activeOrderId) {
      const ord = this.orders.find((o) => o.id === emp.activeOrderId);
      if (ord) {
        ord.status = ord.vehicle.liftIndex !== null ? 'in_bay' : 'waiting';
        ord.assignedEmployeeId = null;
        ord.assignedProgress = 0;
        this.empNoFundsWarned.delete(ord.id);
      }
      emp.activeOrderId = null;
    }
    emp.hired = false;
    this.ensureEmployeeActors();
    this.audio.playClick();
    this.showToast(`${emp.name} освобождён от работы.`, 'info');
    this.emitSnapshot();
  }

  // Hidden per-employee supplier discount (~20% ± a few %), intentionally never exposed in hiring UI
  private getEmployeeSecretDiscount(empId: string): number {
    const baseMap: Record<string, number> = {
      emp_1: 0.21,
      emp_2: 0.18,
      emp_3: 0.23,
      emp_4: 0.19,
      emp_5: 0.22,
    };
    const base = baseMap[empId] ?? 0.20;
    const jitter = (Math.random() - 0.5) * 0.05;
    return Math.min(0.25, Math.max(0.15, base + jitter));
  }

  private tryProcureEmployeeParts(emp: EmployeeDef, ord: CustomerOrder): boolean {
    if (ord.employeePartsPurchased) return true;
    const v = ord.vehicle;

    // Collect every part still needed to finish this order
    const neededIds: string[] = [];
    const needsOil =
      ord.orderType === 'oil_change' ||
      ord.orderType === 'full_service' ||
      Boolean(v.oilService.requiredOilItemId);
    if (needsOil) {
      if (!v.oilService.filterReplaced) neededIds.push('filter_oil_std');
      if (!v.oilService.newOilFilled) {
        if (v.oilService.requiredOilItemId === 'oil_sport_10w60') {
          neededIds.push('oil_sport_10w60');
        } else if ((this.inventory['oil_synthetic_5w30'] || 0) > 0) {
          neededIds.push('oil_synthetic_5w30');
        } else if ((this.inventory['oil_sport_10w60'] || 0) > 0) {
          neededIds.push('oil_sport_10w60');
        } else {
          neededIds.push('oil_synthetic_5w30');
        }
      }
    }
    if (v.oilService.airFilterNeeded && !v.oilService.airFilterReplaced) {
      neededIds.push('filter_air_std');
    }

    const anyPadsDone = Object.values(v.brakeService.padsReplaced).some(Boolean);
    (Object.keys(v.subsystems) as SubsystemKey[]).forEach((k) => {
      const s = v.subsystems[k];
      if (!s.targetFault || s.repaired || s.condition >= 70) return;
      if (s.stepStage === 'installed' || s.stepStage === 'verified') return;
      if (k === 'brakes' && anyPadsDone) return;
      neededIds.push(s.requiredItemId);
    });

    if (v.doorService?.damaged && v.doorService.stage !== 'installed' && v.doorService.stage !== 'verified') {
      neededIds.push('door_panel_std');
    }
    if (v.targetPaint && !v.targetPaint.painted) {
      neededIds.push('paint_spray_kit');
    }

    if (neededIds.length === 0) {
      ord.employeePartsPurchased = true;
      return true;
    }

    // Track stock consumption without mutating inventory until balance check succeeds
    const tempInv = { ...this.inventory };
    const fromStock: string[] = [];
    const toBuy: { id: string; name: string; price: number }[] = [];

    for (const itemId of neededIds) {
      if ((tempInv[itemId] || 0) > 0) {
        tempInv[itemId] -= 1;
        fromStock.push(itemId);
      } else {
        const shopItem = SHOP_ITEMS.find((s) => s.id === itemId);
        if (shopItem) {
          toBuy.push({ id: shopItem.id, name: shopItem.name, price: shopItem.price });
        }
      }
    }

    if (toBuy.length > 0) {
      const rawTotal = toBuy.reduce((sum, it) => sum + it.price, 0);
      const discount = this.getEmployeeSecretDiscount(emp.id);
      const discountedTotal = Math.max(1, Math.round(rawTotal * (1 - discount)));

      if (this.progress.money < discountedTotal) {
        if (!this.empNoFundsWarned.has(ord.id)) {
          this.empNoFundsWarned.add(ord.id);
          this.showToast(
            `${emp.name}: не хватает средств на запчасти ($${discountedTotal}) для ${v.brand} ${v.model}.`,
            'warn'
          );
          this.emitSnapshot();
        }
        return false;
      }

      this.inventory = tempInv;
      const summary =
        toBuy.length === 1
          ? toBuy[0].name
          : `${toBuy[0].name} и ещё ${toBuy.length - 1}`;
      this.addFinance(
        'expense',
        'Запчасти (персонал)',
        `${emp.name}: ${summary} (${v.brand} ${v.model})`,
        discountedTotal
      );
      this.empNoFundsWarned.delete(ord.id);
      ord.employeePartsPurchased = true;
      this.audio.playCash();
      this.showToast(
        `${emp.name} закупил запчасти для ${v.brand} ${v.model} (−$${discountedTotal})`,
        'info'
      );
      this.emitSnapshot();
      return true;
    }

    // All needed parts were already on warehouse shelves
    this.inventory = tempInv;
    this.empNoFundsWarned.delete(ord.id);
    ord.employeePartsPurchased = true;
    if (fromStock.length > 0) {
      this.showToast(`${emp.name} взял запчасти со склада для ${v.brand} ${v.model}`, 'info');
    }
    this.emitSnapshot();
    return true;
  }

  private getOrderRepairDurationSeconds(ord: CustomerOrder): number {
    const v = ord.vehicle;
    let totalSec = 18; // Lift handling, inspection, final check

    const needsOil =
      ord.orderType === 'oil_change' ||
      ord.orderType === 'full_service' ||
      Boolean(v.oilService.requiredOilItemId);
    if (needsOil) {
      totalSec += v.oilService.requiredOilItemId === 'oil_sport_10w60' ? 18 : 14;
    }
    if (v.oilService.airFilterNeeded && !v.oilService.airFilterReplaced) {
      totalSec += 7;
    }

    (Object.keys(v.subsystems) as SubsystemKey[]).forEach((k) => {
      const s = v.subsystems[k];
      if (!s.targetFault || s.repaired) return;
      const severity = Math.max(0.25, (100 - s.condition) / 100);
      const baseWeight =
        k === 'engine' || k === 'transmission' || k === 'body'
          ? 16
          : k === 'suspension' || k === 'brakes' || k === 'cooling' || k === 'tires'
          ? 11
          : 8;
      totalSec += baseWeight * (0.72 + severity * 0.72);
      if (s.isHidden && !s.diagnosed) totalSec += 5;
    });

    if (v.doorService?.damaged && v.doorService.stage !== 'verified') {
      totalSec += 18;
    }
    if (v.targetPaint && !v.targetPaint.painted) {
      totalSec += 20;
    }

    return Math.min(130, Math.max(30, totalSec));
  }

  public assignOrderToEmployee(orderId: string, empId: string) {
    const emp = this.employees.find((e) => e.id === empId && e.hired);
    const ord = this.orders.find((o) => o.id === orderId);
    if (!emp || !ord) return;
    if (ord.status === 'waiting' && !this.isShopOpen()) {
      this.audio.playError();
      this.showToast('СТО закрыто (23:00–05:00). Назначать новые заказы можно с 05:00!', 'warn');
      return;
    }
    if (emp.activeOrderId) {
      this.showToast(`${emp.name} уже занят другим заказом`, 'warn');
      return;
    }

    // Find a free lift bay (prefer lift >= 1 so lift #1 stays reserved for the player!)
    const liftCount = this.getActiveGarage().liftCount;
    const occupied = new Set<number>();
    this.orders.forEach((other) => {
      if (other.id !== ord.id && other.vehicle.liftIndex !== null) {
        occupied.add(other.vehicle.liftIndex);
      }
    });

    let targetLift: number | null = ord.vehicle.liftIndex;
    if (targetLift === null || targetLift >= liftCount || (targetLift === 0 && liftCount > 1 && !occupied.has(1))) {
      targetLift = null;
      for (let li = 1; li < liftCount; li++) {
        if (!occupied.has(li)) {
          targetLift = li;
          break;
        }
      }
      if (targetLift === null && !occupied.has(0)) {
        targetLift = 0;
      }
    }

    if (targetLift === null) {
      this.audio.playError();
      this.showToast('Нет свободного подъёмника для механика! Завершите ремонт на одном из боксов.', 'warn');
      return;
    }

    ord.vehicle.liftIndex = targetLift;
    ord.status = 'assigned';
    ord.assignedEmployeeId = emp.id;
    ord.assignedProgress = 0;
    emp.activeOrderId = ord.id;
    if (this.inspectingVehicleId === ord.vehicle.id) {
      this.exitInspectMode();
    }
    this.mountVehicleForOrder(ord);
    this.ensureEmployeeActors();
    this.audio.playClick();
    this.showToast(
      `${emp.name} принял «${ord.vehicle.brand} ${ord.vehicle.model}» на подъёмнике #${targetLift + 1}!`,
      'success'
    );
    this.emitSnapshot();
  }

  public focusOnEmployee(empId: string) {
    const emp = this.employees.find((e) => e.id === empId && e.hired);
    if (!emp) return;
    const actor = this.employeeActors.get(empId);
    if (!actor) return;
    this.audio.unlock();
    this.exitInspectMode();
    this.player.cameraMode = 'first';
    const targetX = actor.group.position.x;
    const targetZ = actor.group.position.z;
    const standX = Math.max(-6.5, targetX - 0.6);
    const standZ = Math.min(4.8, targetZ + 4.2);
    this.physics.playerBody.position.set(standX, 1.0, standZ);
    this.player.yaw = Math.atan2(-(targetX - standX), -(targetZ - standZ));
    this.player.pitch = -0.14;
    const ord = this.orders.find((o) => o.id === emp.activeOrderId);
    this.showToast(
      ord
        ? `${emp.name}: ${ord.vehicle.brand} ${ord.vehicle.model} (${Math.round(ord.assignedProgress)}%)`
        : `${emp.name} ожидает новый заказ`,
      'info'
    );
    this.emitSnapshot();
  }

  private spawnRandomGarageFault() {
    if (this.garageFaults.length >= 2) return;
    const liftCount = this.getActiveGarage().liftCount;
    const existingKinds = new Set(this.garageFaults.map((f) => f.kind));
    const candidates: GarageFault[] = [];

    if (!existingKinds.has('lift_hydraulic')) {
      const li = Math.floor(Math.random() * liftCount);
      const lift = this.garage.lifts[li];
      if (lift) {
        candidates.push({
          id: `fault_${Date.now()}_lift`,
          kind: 'lift_hydraulic',
          title: `Гидравлика подъёмника #${li + 1}`,
          description: `Падение давления в цилиндре — обслужите насос на стойке П#${li + 1}.`,
          repairCost: 110,
          targetLiftIndex: li,
          worldPos: { x: lift.x - 1.95, y: 2.8, z: lift.z + 0.1 },
        });
      }
    }
    if (!existingKinds.has('compressor_leak')) {
      candidates.push({
        id: `fault_${Date.now()}_comp`,
        kind: 'compressor_leak',
        title: 'Утечка воздуха в компрессоре',
        description: 'Снижено давление пневмоинструмента — замените уплотнение клапана.',
        repairCost: 85,
        worldPos: { x: this.garage.zones.compressor.x, y: 1.75, z: this.garage.zones.compressor.z },
      });
    }
    if (!existingKinds.has('scanner_cal')) {
      candidates.push({
        id: `fault_${Date.now()}_scan`,
        kind: 'scanner_cal',
        title: 'Сбой калибровки OBD-II стенда',
        description: 'Диагностический компьютер требует обновления и перезагрузки модулей.',
        repairCost: 70,
        worldPos: { x: this.garage.zones.computer.x, y: 2.05, z: this.garage.zones.computer.z },
      });
    }
    if (!existingKinds.has('led_flicker')) {
      candidates.push({
        id: `fault_${Date.now()}_led`,
        kind: 'led_flicker',
        title: 'Сгорел драйвер освещения',
        description: 'Мерцание светильников в боксе — требуется замена блока питания.',
        repairCost: 60,
        worldPos: { x: 0, y: 3.1, z: -4.2 },
      });
    }

    if (candidates.length === 0) return;
    const chosen = candidates[Math.floor(Math.random() * candidates.length)];
    this.garageFaults.push(chosen);
    this.garage.syncFaultMarkers(this.garageFaults);
    this.audio.playError();
    this.showToast(`Поломка в гараже: ${chosen.title}!`, 'warn');
    this.emitSnapshot();
  }

  public fixGarageFault(faultId: string) {
    const idx = this.garageFaults.findIndex((f) => f.id === faultId);
    if (idx === -1) return;
    const fault = this.garageFaults[idx];
    if (this.progress.money < fault.repairCost) {
      this.audio.playError();
      this.showToast(`Нужно $${fault.repairCost} для ремонта оборудования!`, 'error');
      return;
    }
    this.addFinance('expense', 'Ремонт гаража', fault.title, fault.repairCost);
    this.garageFaults.splice(idx, 1);
    this.garage.syncFaultMarkers(this.garageFaults);
    this.gainXp(55);
    this.audio.playCash();
    this.showToast(`Оборудование восстановлено: ${fault.title} (+55 XP)`, 'success');
    this.saveGame(true);
    this.emitSnapshot();
  }

  public focusOnGarageFault(faultId: string) {
    const fault = this.garageFaults.find((f) => f.id === faultId);
    if (!fault) return;
    this.audio.unlock();
    this.exitInspectMode();
    this.player.cameraMode = 'first';
    const standX = fault.worldPos.x;
    const standZ = Math.min(4.8, fault.worldPos.z + 3.2);
    this.physics.playerBody.position.set(standX, 1.0, standZ);
    this.resolvePlayerVehicleCollisions();
    this.player.yaw = Math.atan2(-(fault.worldPos.x - standX), -(fault.worldPos.z - standZ));
    this.player.pitch = -0.05;
    this.showToast(`Поломка: ${fault.title} — нажмите ЛКМ для ремонта ($${fault.repairCost})`, 'warn');
    this.emitSnapshot();
  }

  public focusOnCourier() {
    if (!this.courier) return;
    this.audio.unlock();
    this.exitInspectMode();
    this.player.cameraMode = 'first';
    const target = this.courier.getFocusTarget();
    const standX = target.z > 24 ? 5.2 : 1.8;
    const standZ = target.z > 24 ? 14.5 : Math.max(4.5, target.z - 5.2);
    this.physics.playerBody.position.set(standX, 1.0, standZ);
    this.resolvePlayerVehicleCollisions();
    this.player.yaw = Math.atan2(-(target.x - standX), -(target.z - standZ));
    this.player.pitch = -0.06;
    const st = this.courier.getStatus();
    this.showToast(
      st.active ? `${st.statusText}` : 'Фургон доставки ждёт заказы у магазина через дорогу.',
      'info'
    );
    this.emitSnapshot();
  }

  public claimMissionReward(missionId: string) {
    const m = this.missions.find((x) => x.id === missionId);
    if (!m || !m.completed || m.claimed) return;
    m.claimed = true;
    this.addFinance('income', 'Награда за задание', m.title, m.rewardMoney);
    this.gainXp(m.rewardXp);
    this.audio.playCash();
    this.showToast(`Награда получена: +$${m.rewardMoney} и +${m.rewardXp} XP`, 'success');
    this.emitSnapshot();
  }

  public updateSettings(patch: Partial<GameSettings>) {
    this.settings = { ...this.settings, ...patch };
    if (patch.graphics) this.applyGraphicsQuality(patch.graphics);
    if (patch.soundEnabled !== undefined || patch.soundVolume !== undefined) {
      this.audio.setConfig(this.settings.soundEnabled, this.settings.soundVolume);
    }
    if (patch.fov !== undefined) {
      this.camera.fov = this.settings.fov;
      this.camera.updateProjectionMatrix();
    }
    this.emitSnapshot();
  }

  public restartTutorial() {
    this.tutorialDone = false;
    this.tutorialStep = 0;
    this.saveGame(true);
    this.showToast('Обучение запущено с начала.', 'info');
    this.emitSnapshot();
  }

  private advanceDynamicWeather(announce: boolean) {
    const transitions: Record<WeatherType, WeatherType[]> = {
      clear: ['clear', 'overcast', 'overcast', 'rain'],
      overcast: ['clear', 'clear', 'rain', 'overcast'],
      rain: ['overcast', 'overcast', 'clear'],
    };
    const pool = transitions[this.weather];
    const next = pool[Math.floor(Math.random() * pool.length)];
    const changed = next !== this.weather;
    this.weather = next;
    this.weatherTimer = 65 + Math.random() * 55;
    this.audio.setRain(this.weather === 'rain');
    if (changed && announce) {
      const msg =
        next === 'rain'
          ? 'Погода изменилась: начался дождь.'
          : next === 'overcast'
          ? 'Погода изменилась: небо затянуло облаками.'
          : 'Погода прояснилась: вышло солнце.';
      this.showToast(msg, 'info');
    }
  }

  public skipToMorning() {
    this.day += 1;
    this.timeMinutes = this.openHour * 60; // 05:00
    this.processEndOfDay();
    this.applyShopHoursState(true);
    this.updateDayNightLighting(this.timeMinutes / 60);
    this.emitSnapshot();
  }

  private processEndOfDay() {
    // Pay daily salaries & garage rent
    const rent = this.upgrades.includes('upgrade_garage_expand') ? 110 : 65;
    this.addFinance('expense', 'Аренда', `Аренда мастерской (день ${this.day})`, rent);
    this.employees.filter((e) => e.hired).forEach((emp) => {
      this.addFinance('expense', 'Зарплата', `Выплата: ${emp.name}`, emp.salaryPerDay);
    });
    this.advanceDynamicWeather(false);
    this.showToast(`Наступил день ${this.day}. Списана аренда $${rent}`, 'info');
    this.saveGame(true);
  }

  // ===== EVENTS & RAYCASTING =====

  private bindEvents() {
    window.addEventListener('resize', this.onResizeBound);
    window.addEventListener('keydown', this.onKeyDownBound);
    window.addEventListener('keyup', this.onKeyUpBound);
    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.onPointerDownBound);
    window.addEventListener('pointermove', this.onPointerMoveBound);
    window.addEventListener('pointerup', this.onPointerUpBound);
    dom.addEventListener('wheel', this.onWheelBound, { passive: true });
    window.addEventListener('blur', () => this.keys.clear());
  }

  private handleResize() {
    if (this.disposed) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  private handleKeyDown(e: KeyboardEvent) {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
    this.keys.add(e.code);
    if (!this.started) return;

    if (e.code === 'KeyE') {
      if (this.hoverTarget.kind !== 'none') {
        this.activateTarget(this.hoverTarget);
      } else {
        this.interactNearestWorldObject();
      }
    } else if (e.code === 'Tab') {
      e.preventDefault();
      this.onOpenPanel('inventory');
    } else if (e.code === 'Escape') {
      if (this.manualRepairTarget) {
        this.closeManualRepair();
      } else if (this.testDriving) {
        this.toggleTestDrive();
      } else if (this.inspectingVehicleId) {
        this.exitInspectMode();
      } else {
        this.onOpenPanel('pause');
      }
    } else if (e.code === 'KeyV') {
      this.toggleCameraMode();
    }
  }

  private handleKeyUp(e: KeyboardEvent) {
    this.keys.delete(e.code);
  }

  public setVirtualKey(code: string, pressed: boolean) {
    if (pressed) {
      this.keys.add(code);
    } else {
      this.keys.delete(code);
    }
  }

  private handlePointerDown(e: PointerEvent) {
    this.audio.unlock();
    this.isDragging = true;
    this.dragMoved = false;
    this.pointerDownX = e.clientX;
    this.pointerDownY = e.clientY;
    this.lastDragX = e.clientX;
    this.lastDragY = e.clientY;
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  }

  private handlePointerMove(e: PointerEvent) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

    if (this.isDragging && this.started) {
      const dx = e.clientX - this.lastDragX;
      const dy = e.clientY - this.lastDragY;
      // Generous 8px tolerance so finger taps on phones register reliably
      if (Math.hypot(e.clientX - this.pointerDownX, e.clientY - this.pointerDownY) > 8) {
        this.dragMoved = true;
      }
      if (this.dragMoved) {
        this.player.rotate(dx, dy, this.settings.mouseSensitivity, this.settings.invertY);
      }
      this.lastDragX = e.clientX;
      this.lastDragY = e.clientY;
    }
  }

  private handlePointerUp(e: PointerEvent) {
    if (!this.isDragging) return;
    this.isDragging = false;
    if (!this.started || this.dragMoved || e.target !== this.renderer.domElement) return;
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    this.performRaycast();
    if (this.hoverTarget.kind !== 'none') {
      this.activateTarget(this.hoverTarget);
    }
  }

  private handleWheel(e: WheelEvent) {
    if (!this.started) return;
    this.player.zoom(e.deltaY);
  }

  private isObjectVisibleInTree(obj: THREE.Object3D): boolean {
    let cur: THREE.Object3D | null = obj;
    while (cur) {
      if (!cur.visible) return false;
      cur = cur.parent;
    }
    return true;
  }

  private getPartActionHint(v: VehicleInstance, partId: string, subKey?: SubsystemKey): { hint: string; subtitle: string } {
    const carTitle = `${v.brand} ${v.model}`;
    if (partId === 'hood') return { hint: v.hoodOpen ? 'Нажмите — закрыть капот' : 'Нажмите — открыть капот', subtitle: carTitle };
    if (partId === 'doors') return { hint: v.doorsOpen ? 'Нажмите — закрыть двери' : 'Нажмите — открыть двери', subtitle: carTitle };
    if (partId === 'door_left') {
      if (v.doorService?.damaged && v.doorService.stage !== 'verified') {
        const st = v.doorService.stage;
        if (st === 'idle') return { hint: 'Нажмите — открутить петли двери (1/4)', subtitle: 'Помятая дверь' };
        if (st === 'unbolted') return { hint: 'Нажмите — снять старую дверь (2/4)', subtitle: 'Помятая дверь' };
        if (st === 'removed') {
          const hasDoor = (this.inventory['door_panel_std'] || 0) > 0;
          return { hint: hasDoor ? 'Нажмите — установить новую дверь (3/4)' : 'Купите новую дверь ($190)', subtitle: 'Проём двери' };
        }
        return { hint: 'Нажмите — проверить замок и зазоры (4/4)', subtitle: 'Новая дверь' };
      }
      return { hint: v.doorsOpen ? 'Нажмите — закрыть двери' : 'Нажмите — открыть двери', subtitle: carTitle };
    }
    if (partId === 'body' && v.targetPaint && !v.targetPaint.painted && v.subsystems.body.condition >= 65) {
      const hasPaint = (this.inventory['paint_spray_kit'] || 0) > 0;
      return {
        hint: hasPaint ? `Нажмите — покрасить в «${v.targetPaint.name}»` : 'Купите автоэмаль ($95)',
        subtitle: carTitle,
      };
    }
    if (partId === 'trunk') return { hint: v.trunkOpen ? 'Нажмите — закрыть багажник' : 'Нажмите — открыть багажник', subtitle: carTitle };
    if (partId === 'oil_pan') {
      if (v.oilService.oldOilDrained) return { hint: 'Старое масло уже слито', subtitle: 'Обслуживание масла' };
      const raised = v.liftIndex !== null && (this.garage.lifts[v.liftIndex]?.targetHeight || 0) >= 1.0;
      return { hint: raised ? 'Нажмите — слить старое масло (1/3)' : 'Сначала поднимите авто на подъёмнике', subtitle: 'Обслуживание масла' };
    }
    if (partId === 'oil_filter') {
      if (v.oilService.filterReplaced) return { hint: 'Фильтр уже заменён', subtitle: 'Обслуживание масла' };
      return { hint: v.oilService.oldOilDrained ? 'Нажмите — заменить фильтр (2/3)' : 'Сначала слейте масло (поддон)', subtitle: 'Обслуживание масла' };
    }
    if (partId === 'oil_cap') {
      if (v.oilService.newOilFilled) return { hint: 'Свежее масло уже залито', subtitle: 'Обслуживание масла' };
      const oilLabel =
        v.oilService.requiredOilItemId === 'oil_sport_10w60'
          ? 'гоночное масло 10W-60'
          : 'свежее масло';
      return { hint: v.oilService.filterReplaced ? `Нажмите — залить ${oilLabel} (3/3)` : 'Сначала замените масляный фильтр', subtitle: 'Обслуживание масла' };
    }
    if (partId.startsWith('wheel_')) {
      const c = partId.split('_')[1] as WheelCorner;
      const removed = v.brakeService.wheelRemoved[c];
      const loosened = v.brakeService.wheelLoosened?.[c] ?? false;
      const tiresSub = v.subsystems.tires;
      const tiresStage = tiresSub?.stepStage || 'idle';
      const tiresVisible = tiresSub && !(tiresSub.isHidden && !tiresSub.diagnosed);
      const tiresBad = tiresVisible && (tiresSub.condition < 65 || (tiresStage !== 'idle' && !tiresSub.repaired));
      if (tiresBad) {
        if (tiresStage === 'installed') return { hint: 'Нажмите — проверить новые шины (4/4)', subtitle: `Колесо ${c.toUpperCase()}` };
        if (removed) {
          const hasTires = (this.inventory[tiresSub.requiredItemId] || 0) > 0;
          return {
            hint: hasTires ? 'Нажмите на кольцо — установить новые шины (3/4)' : 'Купите комплект шин на складе',
            subtitle: `Колесо ${c.toUpperCase()}`,
          };
        }
        return {
          hint: loosened ? 'Нажмите — снять колесо для замены шин (2/4)' : 'Нажмите — ослабить гайки (1/4)',
          subtitle: `Колесо ${c.toUpperCase()}`,
        };
      }
      const assembled = v.brakeService.caliperAssembled?.[c] ?? false;
      if (removed) return { hint: assembled ? 'Нажмите на кольцо — поставить колесо' : 'Нажмите на кольцо — вернуть колесо', subtitle: `Колесо ${c.toUpperCase()}` };
      return { hint: loosened ? 'Нажмите — снять колесо (2/6)' : 'Нажмите — ослабить гайки (1/6)', subtitle: `Колесо ${c.toUpperCase()}` };
    }
    if (partId.startsWith('brake_')) {
      const c = partId.split('_')[1] as WheelCorner;
      const removed = v.brakeService.wheelRemoved[c];
      const padsRemoved = v.brakeService.padsRemoved?.[c] ?? false;
      const padsNew = v.brakeService.padsReplaced[c];
      const assembled = v.brakeService.caliperAssembled?.[c] ?? false;
      if (!removed) return { hint: 'Сначала снимите колесо', subtitle: `Тормоза ${c.toUpperCase()}` };
      if (!padsRemoved && !padsNew) return { hint: 'Нажмите — снять старые колодки (3/6)', subtitle: `Тормоза ${c.toUpperCase()}` };
      if (!padsNew) {
        const reqBrakeItem = v.subsystems.brakes.requiredItemId || 'brake_pads_set';
        const isDisc = reqBrakeItem === 'brake_disc_set';
        const hasPart = (this.inventory[reqBrakeItem] || 0) > 0 || Object.values(v.brakeService.padsReplaced).some(Boolean);
        return {
          hint: hasPart
            ? isDisc
              ? 'Нажмите — поставить новые диски (4/6)'
              : 'Нажмите — поставить новые колодки (4/6)'
            : isDisc
            ? 'Купите тормозные диски ($110)'
            : 'Купите колодки на складе ($65)',
          subtitle: `Тормоза ${c.toUpperCase()}`,
        };
      }
      if (!assembled) return { hint: 'Нажмите — собрать суппорт (5/6)', subtitle: `Тормоза ${c.toUpperCase()}` };
      return { hint: 'Суппорт собран · нажмите на голубое кольцо колеса', subtitle: `Тормоза ${c.toUpperCase()}` };
    }
    const resolvedSubKey = (partId.startsWith('suspension_') ? 'suspension' : subKey) as SubsystemKey | undefined;
    if (resolvedSubKey && v.subsystems[resolvedSubKey]) {
      const sub = v.subsystems[resolvedSubKey];
      if (sub.isHidden && !sub.diagnosed) {
        return { hint: 'Нужна OBD-II диагностика', subtitle: carTitle };
      }
      const stage = sub.stepStage || 'idle';
      const needsRepair = sub.condition < 65 || (stage !== 'idle' && !sub.repaired);
      if (!needsRepair) {
        return { hint: 'Узел исправен', subtitle: carTitle };
      }
      if (stage === 'idle') return { hint: 'Нажмите — отключить крепления (1/4)', subtitle: sub.faultDescription };
      if (stage === 'unbolted') return { hint: 'Нажмите — снять старую деталь (2/4)', subtitle: sub.faultDescription };
      if (stage === 'removed') {
        const inStock = this.inventory[sub.requiredItemId] || 0;
        const part = SHOP_ITEMS.find((s) => s.id === sub.requiredItemId);
        return {
          hint: inStock > 0 ? 'Нажмите — установить новую деталь (3/4)' : `Нет на складе: ${part?.name || 'запчасть'}`,
          subtitle: 'Посадочное место',
        };
      }
      if (stage === 'installed') return { hint: 'Нажмите — проверить узел (4/4)', subtitle: carTitle };
    }
    return { hint: 'Нажмите — осмотреть / взаимодействовать', subtitle: carTitle };
  }

  private performRaycast() {
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const targets: THREE.Object3D[] = [...this.garage.interactiveMeshes];
    this.vehicleHandles.forEach((h) => targets.push(...h.interactiveMeshes));

    const hits = this.raycaster.intersectObjects(targets, true);
    const visibleHits = hits.filter(
      (hit) => hit.distance <= 18 && this.isObjectVisibleInTree(hit.object) && Boolean(hit.object.userData.interactive)
    );
    // Always prefer real brake/suspension parts over the outer wheel mounting ring (never let body override the ring!)
    let validHit = visibleHits[0];
    if (validHit?.object.userData.interactive?.isSlot && validHit.object.userData.interactive?.partId?.startsWith('wheel_')) {
      const realPartHit = visibleHits.find((h) => {
        const pid = h.object.userData.interactive?.partId || '';
        return (
          !h.object.userData.interactive?.isSlot &&
          (pid.startsWith('brake_') || pid.startsWith('suspension_')) &&
          h.distance - validHit!.distance < 0.85
        );
      });
      if (realPartHit) validHit = realPartHit;
    }

    if (!validHit) {
      if (this.hoverTarget.kind !== 'none') {
        this.hoverTarget = { kind: 'none', id: '', title: '', subtitle: '', actionHint: '' };
        this.renderer.domElement.style.cursor = 'default';
      }
      return;
    }

    const data = validHit.object.userData.interactive;

    if (data.kind === 'world_object') {
      this.hoverTarget = {
        kind: 'world_object',
        id: data.id,
        title: data.title,
        subtitle: data.subtitle,
        actionHint: data.actionHint,
      };
    } else if (data.kind === 'vehicle_part') {
      const ord = this.orders.find((o) => o.vehicle.id === data.vehicleId);
      const subKey = (data.partId?.startsWith('suspension_') ? 'suspension' : data.subsystem) as SubsystemKey | undefined;
      const sub = ord && subKey ? ord.vehicle.subsystems[subKey] : undefined;
      const cond = sub ? (sub.isHidden && !sub.diagnosed ? undefined : sub.condition) : undefined;
      const { hint, subtitle } = ord
        ? this.getPartActionHint(ord.vehicle, data.partId, subKey)
        : { hint: 'Нажмите — взаимодействовать', subtitle: 'Автомобиль' };
      this.hoverTarget = {
        kind: 'vehicle_part',
        id: `${data.vehicleId}::${data.partId}`,
        title: data.label,
        subtitle,
        condition: cond,
        actionHint: hint,
      };
    }
    this.renderer.domElement.style.cursor = 'pointer';
  }

  private interactNearestWorldObject() {
    const px = this.physics.playerBody.position.x;
    const pz = this.physics.playerBody.position.z;
    const dist = (ax: number, az: number) => Math.hypot(px - ax, pz - az);

    if (dist(this.garage.zones.computer.x, this.garage.zones.computer.z) < 3.2) {
      this.onOpenPanel('diagnostic');
    } else if (dist(0, -1.2) < 4.0) {
      const inBay = this.orders.find((o) => o.vehicle.liftIndex === 0);
      if (inBay) this.focusInspectVehicle(inBay.vehicle.id, 'overview');
      else this.onOpenPanel('orders');
    } else if (dist(this.garage.zones.workbench.x, this.garage.zones.workbench.z) < 3.0) {
      this.onOpenPanel('inventory');
    } else if (dist(this.garage.zones.cabinet.x, this.garage.zones.cabinet.z) < 3.0) {
      this.onOpenPanel('shop');
    } else if (dist(this.garage.zones.warehouse.x, this.garage.zones.warehouse.z) < 6.0) {
      this.onOpenPanel('shop');
    } else if (dist(this.garage.zones.partsStore.x, this.garage.zones.partsStore.z) < 6.5) {
      this.onOpenPanel('shop');
    } else if (dist(this.garage.zones.shop.x, this.garage.zones.shop.z) < 6.0) {
      this.onOpenPanel('upgrades');
    } else if (
      [0, 11.1, 17.3, 23.5, 29.7].some((dx, idx) => idx < this.getActiveGarage().liftCount && dist(dx, 6) < 3.6)
    ) {
      this.toggleDoor();
    }
  }

  private activateTarget(target: HoverTarget) {
    if (target.kind === 'world_object') {
      if (target.id === 'garage_door') this.toggleDoor();
      else if (target.id.startsWith('garage_fault::')) {
        const fid = target.id.split('::')[1];
        this.fixGarageFault(fid);
      }
      else if (target.id === 'diagnostic_pc') this.onOpenPanel('diagnostic');
      else if (target.id === 'workbench' || target.id === 'tool_cart') this.onOpenPanel('inventory');
      else if (
        target.id === 'parts_cabinet' ||
        target.id === 'parts_shop_building' ||
        target.id === 'city_parts_store'
      )
        this.onOpenPanel('shop');
      else if (target.id === 'compressor' || target.id === 'equipment_shop_building') this.onOpenPanel('upgrades');
      else if (target.id.startsWith('lift_')) {
        const li = Number(target.id.split('_')[1]);
        const inBay = this.orders.find((o) => o.vehicle.liftIndex === li);
        if (inBay) {
          const nextH = this.garage.lifts[li].targetHeight > 0.8 ? 0 : 1.82;
          this.setLiftHeight(li, nextH);
        } else {
          this.onOpenPanel('orders');
        }
      }
    } else if (target.kind === 'vehicle_part') {
      const [vehicleId, partId] = target.id.split('::');
      const ord = this.orders.find((o) => o.vehicle.id === vehicleId);
      if (!ord) return;

      if (partId === 'hood') {
        this.toggleHood(vehicleId);
      } else if (partId === 'doors') {
        this.toggleDoors(vehicleId);
      } else if (partId === 'door_left') {
        if (ord.vehicle.doorService?.damaged && ord.vehicle.doorService.stage !== 'verified') {
          this.openManualRepair({ vehicleId, kind: 'door' });
        } else {
          this.toggleDoors(vehicleId);
        }
      } else if (partId === 'trunk') {
        this.toggleTrunk(vehicleId);
      } else if (partId === 'oil_pan') {
        this.openManualRepair({ vehicleId, kind: 'oil_pan' });
      } else if (partId === 'oil_filter') {
        this.openManualRepair({ vehicleId, kind: 'oil_filter' });
      } else if (partId === 'oil_cap') {
        this.fillNewOil(vehicleId);
      } else if (partId.startsWith('wheel_')) {
        const c = partId.split('_')[1] as WheelCorner;
        const tiresSub = ord.vehicle.subsystems.tires;
        const tiresStage = tiresSub?.stepStage || 'idle';
        const tiresVisible = tiresSub && !(tiresSub.isHidden && !tiresSub.diagnosed);
        const tiresBad = tiresVisible && (tiresSub.condition < 65 || (tiresStage !== 'idle' && !tiresSub.repaired));
        this.openManualRepair({ vehicleId, kind: tiresBad ? 'tires' : 'wheel', corner: c });
      } else if (partId.startsWith('brake_')) {
        const c = partId.split('_')[1] as WheelCorner;
        if (!ord.vehicle.brakeService.wheelRemoved[c]) {
          this.openManualRepair({ vehicleId, kind: 'wheel', corner: c });
        } else if (!(ord.vehicle.brakeService.padsReplaced[c] && ord.vehicle.brakeService.caliperAssembled?.[c])) {
          this.openManualRepair({ vehicleId, kind: 'brake', corner: c });
        } else {
          this.showToast('Суппорт уже собран! Нажмите на кольцо ступицы, чтобы поставить колесо.', 'info');
        }
      } else {
        const subKey = (partId.startsWith('suspension_') ? 'suspension' : partId) as SubsystemKey;
        const sub = ord.vehicle.subsystems[subKey];
        if (!sub) {
          this.focusInspectVehicle(vehicleId, 'overview');
          return;
        }
        if (sub.isHidden && !sub.diagnosed) {
          this.audio.playError();
          this.showToast('Сначала выполните OBD-II диагностику!', 'warn');
          return;
        }
        const stage = sub.stepStage || 'idle';
        if (sub.condition < 65 || (stage !== 'idle' && !sub.repaired)) {
          this.openManualRepair(
            subKey === 'brakes'
              ? { vehicleId, kind: 'brake', corner: 'fl' }
              : { vehicleId, kind: subKey }
          );
        } else if (partId === 'body') {
          if (ord.vehicle.targetPaint && !ord.vehicle.targetPaint.painted) {
            this.paintVehicle(vehicleId, ord.vehicle.targetPaint.hex);
          } else {
            this.focusInspectVehicle(vehicleId, 'overview');
          }
        } else {
          this.showToast(`${sub.label}: узел исправен!`, 'info');
        }
      }
    }
  }

  // ===== MAIN LOOP =====

  private tick = () => {
    if (this.disposed) return;
    const now = performance.now();
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTime) / 1000));
    this.lastTime = now;
    this.elapsed += dt;

    this.updateSimulation(dt, now);
    this.renderer.render(this.scene, this.camera);

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private updateSimulation(dt: number, nowMs: number) {
    // Advance Day/Night cycle
    if (this.started && this.settings.timeSpeed > 0) {
      this.timeMinutes += dt * 1.8 * this.settings.timeSpeed;
      if (this.timeMinutes >= 1440) {
        this.timeMinutes -= 1440;
        this.day += 1;
        this.processEndOfDay();
      }
    }

    const hour = this.timeMinutes / 60;
    const isNight = hour < 6.5 || hour >= 19.5;
    if (this.started) {
      this.applyShopHoursState(true);
      this.weatherTimer -= dt * Math.max(1, this.settings.timeSpeed * 0.4);
      if (this.weatherTimer <= 0) {
        this.advanceDynamicWeather(true);
      }
    }
    this.updateDayNightLighting(hour);

    // Smooth hood, doors, trunk, wheel slide-out, engine bay clipping guard, & highlight pulse
    if (this.arrowBeacon) this.arrowBeacon.visible = false;
    this.vehicleHandles.forEach((h, vid) => {
      h.currentHoodAngle = THREE.MathUtils.damp(h.currentHoodAngle, h.targetHoodAngle, 7, dt);
      h.hoodPivot.rotation.x = h.currentHoodAngle;
      // Show recessed engine bay strictly when hood starts lifting (zero clipping when shut!)
      h.engineGroup.visible = h.currentHoodAngle < -0.04;

      h.currentDoorAngle = THREE.MathUtils.damp(h.currentDoorAngle, h.targetDoorAngle, 7, dt);
      // Swing doors OUTWARD away from cabin seats (left door +, right door -)
      h.leftDoorPivot.rotation.y = h.currentDoorAngle;
      h.rightDoorPivot.rotation.y = -h.currentDoorAngle;

      h.currentTrunkAngle = THREE.MathUtils.damp(h.currentTrunkAngle, h.targetTrunkAngle, 7, dt);
      h.trunkPivot.rotation.x = h.currentTrunkAngle;

      (['fl', 'fr', 'rl', 'rr'] as WheelCorner[]).forEach((c) => {
        const side = c.endsWith('l') ? -1 : 1;
        h.wheelOffsets[c] = THREE.MathUtils.damp(h.wheelOffsets[c], h.wheelTargetOffsets[c], 7.5, dt);
        h.wheelMeshes[c].position.x = side * h.wheelOffsets[c];
        h.wheelMeshes[c].visible = h.wheelOffsets[c] < 0.48;
      });

      const hlIntensity = isNight ? 2.4 : 0.42;
      h.headlights.forEach((m) => ((m.material as THREE.MeshStandardMaterial).emissiveIntensity = hlIntensity));
      h.taillights.forEach((m) => ((m.material as THREE.MeshStandardMaterial).emissiveIntensity = isNight ? 1.8 : 0.38));

      // Live cooling fan spin, subtle engine idle shake & pulsing fault LEDs under hood!
      const ordRef = this.orders.find((o) => o.vehicle.id === vid);
      if (ordRef && h.engineGroup.visible) {
        const running = ordRef.vehicle.engineRunning || (this.testDriving && this.testDriveVehicleId === vid);
        h.coolingFan.rotation.z += dt * (running ? 14 : 0.45);
        h.engineSubGroup.position.y = 0.02 + (running ? Math.sin(this.elapsed * 42) * 0.008 : 0);
        const ledPulse = 0.9 + Math.sin(this.elapsed * 6.5) * 0.7;
        if (ordRef.vehicle.subsystems.battery.condition < 65 && !ordRef.vehicle.subsystems.battery.repaired) {
          h.batteryLedMat.emissiveIntensity = ledPulse;
        } else {
          h.batteryLedMat.emissiveIntensity = 1.4;
        }
        if (ordRef.vehicle.subsystems.electronics.condition < 65 && !ordRef.vehicle.subsystems.electronics.repaired) {
          h.electronicsLedMat.emissiveIntensity = ledPulse;
        } else {
          h.electronicsLedMat.emissiveIntensity = 1.4;
        }
      }

      // Pulse visible empty-slot wireframe mounting sockets (emerald = part in stock, amber = missing, cyan = wheel)
      if (ordRef) {
        const slotOpacity = 0.30 + 0.28 * Math.sin(this.elapsed * 5.4);
        h.slotIndicators.forEach((slotMesh, slotKey) => {
          if (!slotMesh.visible) return;
          const mat = slotMesh.material as THREE.MeshBasicMaterial;
          mat.opacity = slotOpacity;
          if (slotKey.startsWith('wheel_')) {
            const tSub = ordRef.vehicle.subsystems.tires;
            const tNeeds = tSub && !(tSub.isHidden && !tSub.diagnosed) && tSub.condition < 65 && !tSub.repaired;
            if (tNeeds) {
              const hasTires = (this.inventory[tSub.requiredItemId] || 0) > 0;
              mat.color.setHex(hasTires ? 0x10b981 : 0xf59e0b);
            } else {
              mat.color.setHex(0x38bdf8);
            }
          } else if (slotKey === 'door_left') {
            const hasDoor = (this.inventory['door_panel_std'] || 0) > 0;
            mat.color.setHex(hasDoor ? 0x10b981 : 0xf59e0b);
          } else {
            const sk = (slotKey.startsWith('suspension_') ? 'suspension' : slotKey) as SubsystemKey;
            const sub = ordRef.vehicle.subsystems[sk];
            const hasPart = sub ? (this.inventory[sub.requiredItemId] || 0) > 0 : false;
            mat.color.setHex(hasPart ? 0x10b981 : 0xf59e0b);
          }
        });
      }

      // Floating 3D Arrow Beacon above active highlighted part (or its empty mounting socket when removed!)
      if (this.highlightedPartId && this.inspectingVehicleId === vid && this.arrowBeacon) {
        if (ordRef && this.isHighlightedPartCompleted(ordRef.vehicle, this.highlightedPartId)) {
          const donePart = this.highlightedPartId;
          this.clearPartHighlight();
          if (
            (donePart === 'oil_cap' && this.guidedSubsystem === 'oil') ||
            (donePart === 'door_left' && this.guidedSubsystem === 'door') ||
            (donePart === 'body' && this.guidedSubsystem === 'paint') ||
            (this.guidedSubsystem && this.guidedSubsystem === donePart)
          ) {
            this.guidedSubsystem = null;
          }
          this.emitSnapshot();
        } else {
          const slotObj = h.slotIndicators.get(this.highlightedPartId);
          const targetObj = slotObj?.visible ? slotObj : h.partTargets.get(this.highlightedPartId);
          if (targetObj) {
            targetObj.getWorldPosition(_vec3);
            this.arrowBeacon.position.set(_vec3.x, _vec3.y + 0.52 + Math.sin(this.elapsed * 5.2) * 0.1, _vec3.z);
            this.arrowBeacon.rotation.y = this.elapsed * 2.1;
            this.arrowBeacon.visible = true;
          }
        }
      }

      // Live-track the inspected vehicle as the hydraulic lift moves up or down
      if (this.inspectingVehicleId === vid && this.player.cameraMode === 'inspect') {
        h.group.getWorldPosition(_vec3);
        _vec3.add(this.inspectLocalOffset);
        this.player.updateInspectTarget(_vec3);
      }
    });

    // Pulsing emissive highlight on guided part
    if (this.activeHighlightedMats.length > 0) {
      const pulse = 0.5 + 0.45 * Math.sin(this.elapsed * 6);
      this.activeHighlightedMats.forEach((m) => {
        m.emissive.setHex(0xf59e0b);
        m.emissiveIntensity = pulse;
      });
    }

    // Garage world animations (door, lifts, traffic signals, yielding cars, pedestrians, rain)
    const vanPos = this.courier
      ? {
          x: this.courier.vanGroup.position.x,
          z: this.courier.vanGroup.position.z,
          yaw: this.courier.vanGroup.rotation.y,
        }
      : null;
    const testCarHandle =
      this.testDriving && this.testDriveVehicleId ? this.vehicleHandles.get(this.testDriveVehicleId) : null;
    const playerCarPos =
      this.testDriving && this.physics.testCarBody
        ? {
            x: this.physics.testCarBody.position.x,
            z: this.physics.testCarBody.position.z,
            yaw: this.testYaw,
            halfX: (testCarHandle?.arch.width ?? 1.9) * 0.52,
            halfZ: (testCarHandle?.arch.length ?? 4.4) * 0.51,
          }
        : null;
    this.garage.update(dt, isNight, this.weather, this.upgrades.includes('upgrade_led_lighting'), vanPos, playerCarPos);

    // Visual delivery courier van & walking driver
    this.courier?.update(dt, this.elapsed, this.doorOpen, isNight);

    // Garage equipment breakdown timer (rare: max 1 active fault, every ~5-9 minutes)
    if (this.started && this.tutorialDone && this.garageFaults.length < 1) {
      this.faultSpawnTimer -= dt;
      if (this.faultSpawnTimer <= 0) {
        this.faultSpawnTimer = 300 + Math.random() * 240;
        this.spawnRandomGarageFault();
      }
    }

    // Build solid AABBs for every vehicle currently on a lift so employees walk around cars & never clip inside
    const carObstacles: CarObstacle[] = [];
    const carFootprintByLift = new Map<number, { halfX: number; halfZ: number }>();
    for (let i = 0; i < this.orders.length; i++) {
      const o = this.orders[i];
      const li = o.vehicle.liftIndex;
      if (li === null) continue;
      const lift = this.garage.lifts[li];
      if (!lift || !lift.group.visible) continue;
      const arch = VEHICLE_ARCHETYPES.find((a) => a.id === o.vehicle.archetypeId) || VEHICLE_ARCHETYPES[0];
      const halfX = arch.width * 0.5 + 0.24;
      const halfZ = arch.length * 0.5 + 0.24;
      carObstacles.push({
        x: lift.x,
        z: lift.z,
        halfX,
        halfZ,
        liftHeight: lift.currentHeight,
      });
      carFootprintByLift.set(li, { halfX, halfZ });
    }

    const liftCountNow = this.getActiveGarage().liftCount;
    const liftXs = [0, 11.1, 17.3, 23.5, 29.7];
    const liftPosts: PostObstacle[] = [];
    for (let li = 0; li < liftCountNow && li < liftXs.length; li++) {
      const lx = liftXs[li];
      liftPosts.push(
        { x: lx - 1.74, z: -1.2, halfX: 0.42, halfZ: 0.36 },
        { x: lx + 1.68, z: -1.2, halfX: 0.36, halfZ: 0.36 }
      );
    }

    // Employee auto-repair ticks + visible 3D AI mechanic animation
    this.employees.forEach((emp, empIdx) => {
      const actor = this.employeeActors.get(emp.id);
      const ord = emp.hired && emp.activeOrderId ? this.orders.find((o) => o.id === emp.activeOrderId) : undefined;
      if (emp.hired && emp.activeOrderId && !ord) {
        emp.activeOrderId = null;
      }

      if (this.started && ord) {
        const faultPenalty = this.garageFaults.length > 0 ? 0.72 : 1.0;
        const baseDurationSec = this.getOrderRepairDurationSeconds(ord);
        const progressPerSec = 100 / Math.max(24, baseDurationSec / Math.max(0.4, emp.speed * faultPenalty));
        const nextProgress = Math.min(100, ord.assignedProgress + dt * progressPerSec);
        if (nextProgress >= 20 && !ord.employeePartsPurchased) {
          if (this.tryProcureEmployeeParts(emp, ord)) {
            ord.assignedProgress = nextProgress;
          } else {
            ord.assignedProgress = 20;
          }
        } else {
          ord.assignedProgress = nextProgress;
        }
        if (ord.assignedProgress >= 100) {
          // Auto mark all faults repaired & complete!
          ord.vehicle.oilService.oldOilDrained = true;
          ord.vehicle.oilService.filterReplaced = true;
          ord.vehicle.oilService.newOilFilled = true;
          if (ord.vehicle.oilService.airFilterNeeded) {
            ord.vehicle.oilService.airFilterReplaced = true;
          }
          (Object.keys(ord.vehicle.subsystems) as SubsystemKey[]).forEach((k) => {
            if (ord.vehicle.subsystems[k].targetFault) {
              ord.vehicle.subsystems[k].condition = emp.quality;
              ord.vehicle.subsystems[k].repaired = true;
              ord.vehicle.subsystems[k].diagnosed = true;
            }
          });
          if (ord.vehicle.doorService?.damaged) {
            ord.vehicle.doorService.stage = 'verified';
          }
          if (ord.vehicle.targetPaint) {
            ord.vehicle.targetPaint.painted = true;
            ord.vehicle.color = ord.vehicle.targetPaint.hex;
          }
          emp.activeOrderId = null;
          this.completeOrder(ord.id);
        }
      }

      if (actor) {
        const activeOrd = emp.hired && emp.activeOrderId ? this.orders.find((o) => o.id === emp.activeOrderId) : undefined;
        const lift = activeOrd && activeOrd.vehicle.liftIndex !== null ? this.garage.lifts[activeOrd.vehicle.liftIndex] : null;
        const bayCenter = lift ? { x: lift.x, z: lift.z } : null;
        const footprint =
          activeOrd && activeOrd.vehicle.liftIndex !== null
            ? carFootprintByLift.get(activeOrd.vehicle.liftIndex) ?? null
            : null;
        const res = actor.update(
          dt,
          emp,
          activeOrd,
          bayCenter,
          this.getEmployeeHomePos(empIdx),
          carObstacles,
          footprint,
          liftPosts
        );

        if (activeOrd && lift && this.inspectingVehicleId !== activeOrd.vehicle.id) {
          if (res.desiredLiftHeight !== null) {
            lift.targetHeight = res.desiredLiftHeight;
          }
          if (res.desiredHoodOpen !== null && activeOrd.vehicle.hoodOpen !== res.desiredHoodOpen) {
            activeOrd.vehicle.hoodOpen = res.desiredHoodOpen;
            this.syncVehicleVisuals(activeOrd.vehicle);
          }
        }
      }
    });

    // Live pairwise separation with gentle tangential sidestep + car AABB push-out + garage bounds clamp
    const activeActors: EmployeeActor[] = [];
    for (let i = 0; i < this.employees.length; i++) {
      const emp = this.employees[i];
      if (!emp.hired) continue;
      const actor = this.employeeActors.get(emp.id);
      if (actor && actor.group.visible) activeActors.push(actor);
    }
    const eastBound =
      (liftCountNow >= 5 ? 32.8 : liftCountNow >= 4 ? 26.6 : liftCountNow >= 3 ? 20.4 : liftCountNow >= 2 ? 14.2 : 8.0) -
      0.9;
    const MIN_EMP_DIST = 1.22;
    const sepFactor = Math.min(0.14, dt * 2.2);
    for (let i = 0; i < activeActors.length; i++) {
      for (let j = i + 1; j < activeActors.length; j++) {
        const actA = activeActors[i];
        const actB = activeActors[j];
        const a = actA.group.position;
        const b = actB.group.position;
        let dx = b.x - a.x;
        let dz = b.z - a.z;
        let d = Math.hypot(dx, dz);
        if (d < MIN_EMP_DIST) {
          if (d < 0.001) {
            dx = 1;
            dz = 0;
            d = 1;
          }
          const nx = dx / d;
          const nz = dz / d;
          const push = (MIN_EMP_DIST - d) * sepFactor;
          const aFixed = !actA.isWalkingNow() || actA.isLyingNow();
          const bFixed = !actB.isWalkingNow() || actB.isLyingNow();
          // Prefer moving only the walking mechanic around a stationary or lying colleague
          if (!aFixed && bFixed) {
            a.x -= nx * push * 2.0;
            a.z -= nz * push * 2.0;
          } else if (aFixed && !bFixed) {
            b.x += nx * push * 2.0;
            b.z += nz * push * 2.0;
          } else if (!aFixed && !bFixed) {
            a.x -= nx * push;
            a.z -= nz * push;
            b.x += nx * push;
            b.z += nz * push;
          } else if (d < 0.72 && !actA.isLyingNow() && !actB.isLyingNow()) {
            // Very gentle separation only if two stationary standing mechanics actually overlap
            a.x -= nx * push * 0.35;
            a.z -= nz * push * 0.35;
            b.x += nx * push * 0.35;
            b.z += nz * push * 0.35;
          }
        }
      }

      // Hard safety AABB clamp against low vehicles & hydraulic lift columns (soft steering already keeps clear)
      const p = activeActors[i].group.position;
      for (let k = 0; k < carObstacles.length; k++) {
        const obs = carObstacles[k];
        if (obs.liftHeight >= 1.32) continue;
        const relX = p.x - obs.x;
        const relZ = p.z - obs.z;
        const penX = obs.halfX - Math.abs(relX);
        const penZ = obs.halfZ - Math.abs(relZ);
        if (penX > 0 && penZ > 0) {
          if (penX < penZ) {
            p.x = obs.x + (relX >= 0 ? obs.halfX : -obs.halfX);
          } else {
            p.z = obs.z + (relZ >= 0 ? obs.halfZ : -obs.halfZ);
          }
        }
      }

      for (let pi = 0; pi < liftPosts.length; pi++) {
        const post = liftPosts[pi];
        const relX = p.x - post.x;
        const relZ = p.z - post.z;
        const penX = post.halfX - Math.abs(relX);
        const penZ = post.halfZ - Math.abs(relZ);
        if (penX > 0 && penZ > 0) {
          if (penX < penZ) {
            p.x = post.x + (relX >= 0 ? post.halfX : -post.halfX);
          } else {
            p.z = post.z + (relZ >= 0 ? post.halfZ : -post.halfZ);
          }
        }
      }

      p.x = THREE.MathUtils.clamp(p.x, -6.8, eastBound);
      p.z = THREE.MathUtils.clamp(p.z, -6.7, 4.9);
    }

    if (!this.started) {
      // Title-screen showcase: ensure a hero car is ALWAYS visible on the lift & frame cleanly clear of the red tool cart!
      this.ensureMenuShowcaseVehicle();
      const hero = this.getMenuHeroPose();
      this.player.setMenuRepairPose(hero.crouchX, hero.crouchZ, hero.facingYaw, this.elapsed);
      const sway = Math.sin(this.elapsed * 0.24) * 0.42;
      this.camera.position.set(hero.carX - 1.75 + sway, 1.48, hero.carZ + 4.45);
      this.camera.lookAt(hero.carX - 0.92, 0.82, hero.carZ + 0.15);
      return;
    }

    // Player movement / test drive physics
    if (this.testDriving && this.physics.testCarBody && this.testDriveVehicleId) {
      const accel = (this.keys.has('KeyW') || this.keys.has('ArrowUp') ? 1 : 0) - (this.keys.has('KeyS') || this.keys.has('ArrowDown') ? 1 : 0);
      const rawSteer = (this.keys.has('KeyA') || this.keys.has('ArrowLeft') ? 1 : 0) - (this.keys.has('KeyD') || this.keys.has('ArrowRight') ? 1 : 0);

      // Smooth progressive steering input (weighty turn-in, natural self-centering)
      const steerLambda = rawSteer !== 0 ? 4.0 : 5.6;
      this.testSteerInput = THREE.MathUtils.damp(this.testSteerInput, rawSteer, steerLambda, dt);
      if (Math.abs(this.testSteerInput) < 0.002 && rawSteer === 0) this.testSteerInput = 0;

      this.testSpeed = THREE.MathUtils.damp(this.testSpeed, accel * 14, accel !== 0 ? 2.2 : 1.9, dt);
      const absSpeed = Math.abs(this.testSpeed);
      if (absSpeed > 0.15) {
        // Speed-sensitive yaw rate: gentle at crawl speed, smooth & stable at cruising speed
        const lowSpeedRamp = THREE.MathUtils.clamp(absSpeed / 4.2, 0, 1);
        const highSpeedCalm = 1 - 0.30 * THREE.MathUtils.clamp((absSpeed - 4.0) / 10.0, 0, 1);
        const turnRate = 0.96 * lowSpeedRamp * highSpeedCalm;
        this.testYaw += this.testSteerInput * turnRate * dt * Math.sign(this.testSpeed);
      }
      // Steering wheel turns smoothly in sync with the actual wheel angle
      this.testSteerAngle = -this.testSteerInput * 1.18;

      const vx = Math.sin(this.testYaw) * this.testSpeed;
      const vz = Math.cos(this.testYaw) * this.testSpeed;
      this.physics.testCarBody.velocity.x = vx;
      this.physics.testCarBody.velocity.z = vz;
      this.physics.testCarBody.quaternion.setFromEuler(0, this.testYaw, 0);
      this.physics.step(dt);
      this.resolveTestDriveCarCollisions();

      const handle = this.vehicleHandles.get(this.testDriveVehicleId);
      if (handle) {
        const bp = this.physics.testCarBody.position;
        handle.group.position.set(bp.x, 0.04, bp.z);
        handle.group.rotation.y = this.testYaw;
        handle.steeringWheelPivot.rotation.z = this.testSteerAngle;

        // Spin all 4 wheel hubs as the car rolls out of the garage onto the road
        const wheelSpin = (this.testSpeed * dt) / Math.max(0.25, handle.arch.wheelRadius);
        (['fl', 'fr', 'rl', 'rr'] as WheelCorner[]).forEach((c) => {
          handle.wheelMeshes[c].rotation.x += wheelSpin;
        });

        // Steady FIRST-PERSON driver cockpit camera with smooth damped cornering yaw (zero bob/roll/pitch sway)
        this.testCamYaw = THREE.MathUtils.damp(this.testCamYaw, this.testYaw, 8.5, dt);
        this.testCamLookOffset = THREE.MathUtils.damp(this.testCamLookOffset, this.testSteerInput * 0.11, 3.6, dt);
        this.testCamRoll = 0;
        this.testCamPitch = 0;
        const speedNorm = Math.min(1, Math.abs(this.testSpeed) / 14);

        const targetFov = 64 + speedNorm * 6;
        if (Math.abs(this.camera.fov - targetFov) > 0.05) {
          this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 4.5, dt);
          this.camera.updateProjectionMatrix();
        }

        const sinY = Math.sin(this.testYaw);
        const cosY = Math.cos(this.testYaw);
        const eyeL = handle.cockpitEyeLocal;
        const eyeX = bp.x + eyeL.x * cosY + eyeL.z * sinY;
        const eyeY = 0.04 + eyeL.y;
        const eyeZ = bp.z - eyeL.x * sinY + eyeL.z * cosY;

        const lookYaw = this.testCamYaw + this.testCamLookOffset;
        const forwardX = Math.sin(lookYaw);
        const forwardZ = Math.cos(lookYaw);
        this.camera.up.set(0, 1, 0);

        this.camera.position.set(eyeX, eyeY, eyeZ);
        this.camera.lookAt(
          eyeX + forwardX * 14,
          eyeY - 0.10,
          eyeZ + forwardZ * 14
        );
      }
      this.audio.updateEngineDrive(true, this.testSpeed / 14);
    } else {
      let isMoving = false;
      const isSprinting = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight');
      if (this.player.cameraMode !== 'inspect') {
        const fwd = (this.keys.has('KeyW') || this.keys.has('ArrowUp') ? 1 : 0) - (this.keys.has('KeyS') || this.keys.has('ArrowDown') ? 1 : 0);
        const side = (this.keys.has('KeyD') || this.keys.has('ArrowRight') ? 1 : 0) - (this.keys.has('KeyA') || this.keys.has('ArrowLeft') ? 1 : 0);
        if (fwd !== 0 || side !== 0) {
          isMoving = true;
          const speed = isSprinting ? 9.6 : 5.6;
          const dirX = (-Math.sin(this.player.yaw) * fwd + Math.cos(this.player.yaw) * side);
          const dirZ = (-Math.cos(this.player.yaw) * fwd - Math.sin(this.player.yaw) * side);
          const len = Math.hypot(dirX, dirZ) || 1;
          this.physics.playerBody.velocity.x = (dirX / len) * speed;
          this.physics.playerBody.velocity.z = (dirZ / len) * speed;
        } else {
          this.physics.playerBody.velocity.x = 0;
          this.physics.playerBody.velocity.z = 0;
        }
      } else {
        this.physics.playerBody.velocity.x = 0;
        this.physics.playerBody.velocity.z = 0;
      }

      this.physics.playerBody.velocity.y = 0;
      this.physics.playerBody.position.y = 0.9;
      this.physics.step(dt);
      this.resolvePlayerVehicleCollisions();
      const bp = this.physics.playerBody.position;
      bp.y = 0.9;
      _vec3.set(bp.x, bp.y, bp.z);
      const activeLiftCount = this.getActiveGarage().liftCount;
      const insideMaxX =
        activeLiftCount >= 5
          ? 32.2
          : activeLiftCount >= 4
          ? 26.0
          : activeLiftCount >= 3
          ? 19.8
          : activeLiftCount >= 2
          ? 13.6
          : 7.4;
      this.player.updateAvatarAndCamera(
        this.camera,
        _vec3,
        isMoving,
        isSprinting,
        dt,
        activeLiftCount >= 2,
        insideMaxX,
        this.settings.headBob
      );
    }

    // Throttled raycasting for smooth hover tooltips
    if (nowMs - this.lastRaycastMs > 75 && !this.testDriving) {
      this.lastRaycastMs = nowMs;
      this.performRaycast();
    }

    // Periodic autosave (every 25s when enabled)
    if (this.settings.autoSave) {
      this.autosaveAccum += dt;
      if (this.autosaveAccum > 25) {
        this.autosaveAccum = 0;
        this.saveGame(true);
      }
    }

    // Emit React HUD snapshot at ~5.5 Hz (player actions emit immediately)
    this.snapshotAccum += dt;
    if (this.snapshotAccum > 0.18) {
      this.snapshotAccum = 0;
      this.emitSnapshot();
    }
  }

  private buildSkyAndCelestials() {
    this.skyUniforms = {
      uTop: { value: new THREE.Color(0x2e6ec9) },
      uHorizon: { value: new THREE.Color(0xb8d7f5) },
      uSunDir: { value: new THREE.Vector3(0.4, 0.7, 0.4).normalize() },
      uGlowColor: { value: new THREE.Color(0xffe0a8) },
      uGlowStrength: { value: 0.45 },
    };

    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: this.skyUniforms,
      vertexShader: `
        varying vec3 vWorldDir;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldDir = normalize(position);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 uTop;
        uniform vec3 uHorizon;
        uniform vec3 uSunDir;
        uniform vec3 uGlowColor;
        uniform float uGlowStrength;
        varying vec3 vWorldDir;
        void main() {
          float h = clamp(vWorldDir.y, 0.0, 1.0);
          vec3 col = mix(uHorizon, uTop, pow(h, 0.58));
          float sunDot = max(dot(normalize(vWorldDir), normalize(uSunDir)), 0.0);
          col += uGlowColor * pow(sunDot, 10.0) * uGlowStrength;
          col += uGlowColor * pow(sunDot, 140.0) * (uGlowStrength * 1.4);
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    const skyDome = new THREE.Mesh(new THREE.SphereGeometry(320, 32, 20), skyMat);
    this.scene.add(skyDome);

    // Helper: silky pure-circular radial corona texture (zero square edges!)
    const makeRoundGlowTex = (innerColor: string, midColor: string, outerColor: string) => {
      const canvas = document.createElement('canvas');
      canvas.width = 256;
      canvas.height = 256;
      const ctx = canvas.getContext('2d')!;
      ctx.clearRect(0, 0, 256, 256);
      const grad = ctx.createRadialGradient(128, 128, 4, 128, 128, 122);
      grad.addColorStop(0, innerColor);
      grad.addColorStop(0.24, midColor);
      grad.addColorStop(0.6, outerColor);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(128, 128, 126, 0, Math.PI * 2);
      ctx.fill();
      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      return tex;
    };

    // Helper: delicate silver lunar disc texture with subtle maria & craters
    const makeMoonTex = () => {
      const canvas = document.createElement('canvas');
      canvas.width = 256;
      canvas.height = 256;
      const ctx = canvas.getContext('2d')!;
      const bg = ctx.createRadialGradient(112, 108, 10, 128, 128, 130);
      bg.addColorStop(0, '#f8fbff');
      bg.addColorStop(0.75, '#e2e8f6');
      bg.addColorStop(1, '#c6d2ea');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, 256, 256);
      // Soft lunar maria patches
      const patches: Array<[number, number, number, string]> = [
        [98, 92, 34, 'rgba(155, 170, 198, 0.22)'],
        [146, 118, 28, 'rgba(148, 163, 192, 0.2)'],
        [120, 152, 24, 'rgba(158, 173, 200, 0.18)'],
        [82, 138, 18, 'rgba(150, 166, 194, 0.16)'],
        [164, 84, 15, 'rgba(160, 175, 202, 0.18)'],
        [136, 168, 12, 'rgba(140, 156, 186, 0.16)'],
      ];
      for (const [cx, cy, r, col] of patches) {
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fill();
      }
      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      return tex;
    };

    // Luminous pure warm-white Sun disc drawn over its soft golden corona (never tone-mapped dull grey!)
    this.sunMesh = new THREE.Mesh(
      new THREE.SphereGeometry(7.2, 32, 24),
      new THREE.MeshBasicMaterial({
        color: 0xfffef4,
        fog: false,
        toneMapped: false,
        transparent: true,
        opacity: 1,
        depthTest: true,
        depthWrite: false,
      })
    );
    this.sunMesh.renderOrder = 2;
    this.sunHalo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: makeRoundGlowTex('rgba(255,250,224,0.85)', 'rgba(255,222,138,0.34)', 'rgba(255,192,90,0.06)'),
        blending: THREE.AdditiveBlending,
        transparent: true,
        opacity: 0.92,
        depthTest: true,
        depthWrite: false,
        fog: false,
        toneMapped: false,
      })
    );
    this.sunHalo.scale.set(62, 62, 1);
    this.sunHalo.renderOrder = 1;
    this.sunMesh.add(this.sunHalo);
    this.scene.add(this.sunMesh);

    // Luminous silver Moon disc with subtle maria craters drawn over its cool blue halo
    this.moonMesh = new THREE.Mesh(
      new THREE.SphereGeometry(6.0, 32, 24),
      new THREE.MeshBasicMaterial({
        map: makeMoonTex(),
        color: 0xf4f8ff,
        fog: false,
        toneMapped: false,
        transparent: true,
        opacity: 1,
        depthTest: true,
        depthWrite: false,
      })
    );
    this.moonMesh.renderOrder = 2;
    this.moonHalo = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: makeRoundGlowTex('rgba(218,232,255,0.65)', 'rgba(147,197,253,0.24)', 'rgba(110,165,245,0.04)'),
        blending: THREE.AdditiveBlending,
        transparent: true,
        opacity: 0.85,
        depthTest: true,
        depthWrite: false,
        fog: false,
        toneMapped: false,
      })
    );
    this.moonHalo.scale.set(38, 38, 1);
    this.moonHalo.renderOrder = 1;
    this.moonMesh.add(this.moonHalo);
    this.scene.add(this.moonMesh);

    // Twinkling starfield emerging smoothly at dusk & night
    const starCount = 420;
    const starPos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const u = Math.random();
      const v = Math.random();
      const theta = u * Math.PI * 2;
      const phi = Math.acos(0.14 + v * 0.86); // upper sky hemisphere only
      const r = 285;
      starPos[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      starPos[i * 3 + 1] = r * Math.cos(phi);
      starPos[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
    const starMat = new THREE.PointsMaterial({
      color: 0xf8fafc,
      size: 1.55,
      sizeAttenuation: false,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      fog: false,
    });
    this.starsPoints = new THREE.Points(starGeo, starMat);
    this.scene.add(this.starsPoints);

    // Soft drifting stylized cloud clusters overhead
    this.cloudsGroup = new THREE.Group();
    this.cloudMat = new THREE.MeshBasicMaterial({
      color: 0xf8fafc,
      transparent: true,
      opacity: 0.72,
      fog: false,
    });
    for (let i = 0; i < 14; i++) {
      const cloud = new THREE.Group();
      const puffs = 3 + (i % 3);
      for (let p = 0; p < puffs; p++) {
        const mesh = new THREE.Mesh(new THREE.SphereGeometry(4.8 + (p % 2) * 2.2, 10, 8), this.cloudMat);
        mesh.position.set((p - puffs / 2) * 5.6, (p % 2) * 1.4, (p % 3 - 1) * 1.8);
        mesh.scale.set(1.35, 0.52, 0.95);
        cloud.add(mesh);
      }
      cloud.position.set(-180 + (i / 14) * 360, 68 + (i % 4) * 11, -120 + (i % 5) * 65);
      this.cloudsGroup.add(cloud);
    }
    this.scene.add(this.cloudsGroup);
  }

  private updateDayNightLighting(hour: number) {
    // Smooth 24h sun & moon celestial arcs
    const t = ((hour - 6) / 12) * Math.PI;
    const sunElev = Math.sin(t);
    const sunX = Math.cos(t) * 210;
    const sunY = sunElev * 165;
    const sunZ = 78;

    this.sunLight.position.set(Math.cos(t) * 36, Math.max(5, sunElev * 38 + 4), 22);

    if (this.sunMesh && this.moonMesh) {
      this.sunMesh.position.set(sunX, sunY, sunZ);
      this.sunMesh.visible = sunElev > -0.06;
      this.moonMesh.position.set(-sunX, -sunY, -sunZ);
      this.moonMesh.visible = sunElev < -0.02;
      this.skyUniforms.uSunDir.value.set(sunX, Math.max(-18, sunY), sunZ).normalize();
    }

    const dayFactor = THREE.MathUtils.clamp((sunElev + 0.22) / 0.85, 0, 1);
    const sunsetFactor = Math.exp(-Math.pow((sunElev - 0.08) / 0.24, 2));
    const nightFactor = THREE.MathUtils.clamp(1 - dayFactor * 1.35, 0, 1);
    const rainDim = this.weather === 'rain' ? 0.58 : this.weather === 'overcast' ? 0.74 : 1.0;

    // Vivid warm sunlit Mediterranean lighting & crisp sky-tinted shadows
    this.sunLight.intensity = (0.42 + dayFactor * 2.95) * rainDim;
    this.hemiLight.intensity = (0.40 + dayFactor * 0.82) * rainDim;
    this.rimLight.intensity = nightFactor * 0.9 + (1 - nightFactor) * 0.55;
    this.scene.environmentIntensity = (0.52 + dayFactor * 0.72) * (this.weather === 'rain' ? 0.82 : 1.0);
    this.renderer.toneMappingExposure = 0.96 + dayFactor * 0.18;

    // Rich Sky Gradient colors (zero per-frame Color allocations)
    _topDay.setHex(this.weather === 'rain' ? 0x3b4654 : this.weather === 'overcast' ? 0x627386 : 0x1d5ec4);
    _horDay.setHex(this.weather === 'rain' ? 0x5c6773 : this.weather === 'overcast' ? 0x8d9bab : 0xc6e0fa);

    _targetTop.copy(_topNight).lerp(_topDay, dayFactor).lerp(_topSunset, sunsetFactor * (this.weather === 'clear' ? 0.52 : 0.2));
    _targetHor.copy(_horNight).lerp(_horDay, dayFactor).lerp(_horSunset, sunsetFactor * (this.weather === 'clear' ? 0.72 : 0.28));

    if (this.skyUniforms) {
      this.skyUniforms.uTop.value.lerp(_targetTop, 0.08);
      this.skyUniforms.uHorizon.value.lerp(_targetHor, 0.08);
      this.skyUniforms.uGlowColor.value.setHex(sunsetFactor > 0.35 ? 0xffae5e : 0xffe8b5);
      this.skyUniforms.uGlowStrength.value = (0.32 + sunsetFactor * 0.55) * dayFactor * rainDim;
    }

    if (dayFactor < 0.22) {
      _sunColor.setHex(0x7aa2e8);
    } else if (sunsetFactor > 0.35) {
      _sunColor.setHex(0xffc380);
    } else {
      _sunColor.setHex(0xfff0cc);
    }
    this.sunLight.color.lerp(_sunColor, 0.08);
    (this.scene.background as THREE.Color).lerp(_targetHor, 0.08);
    (this.scene.fog as THREE.FogExp2).color.copy(this.scene.background as THREE.Color);
    (this.scene.fog as THREE.FogExp2).density =
      this.weather === 'rain' ? 0.011 : this.weather === 'overcast' ? 0.0072 : 0.0036;

    // Fade twinkling stars & drift clouds softly
    if (this.starsPoints) {
      const sMat = this.starsPoints.material as THREE.PointsMaterial;
      const starOp = this.weather === 'rain' ? 0 : nightFactor * (0.72 + Math.sin(this.elapsed * 2.1) * 0.14);
      sMat.opacity = THREE.MathUtils.damp(sMat.opacity, starOp, 3, 0.016);
      this.starsPoints.visible = sMat.opacity > 0.03;
    }
    if (this.cloudsGroup && this.cloudMat) {
      this.cloudsGroup.children.forEach((c, idx) => {
        c.position.x += (0.55 + (idx % 3) * 0.22) * 0.016;
        if (c.position.x > 210) c.position.x = -210;
      });
      _cloudDay.setHex(this.weather === 'rain' ? 0x64748b : 0xf8fafc);
      this.cloudMat.color.copy(_cloudNight).lerp(_cloudDay, dayFactor).lerp(_cloudSet, sunsetFactor * 0.65);
      this.cloudMat.opacity = this.weather === 'rain' ? 0.85 : 0.42 + dayFactor * 0.34;
    }
  }

  private formatTime(mins: number): string {
    const h = Math.floor(mins / 60) % 24;
    const m = Math.floor(mins % 60);
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
  }

  /**
   * Solid vehicle-vs-vehicle collision resolution during test drive so traffic cars,
   * parked customer cars, and the courier van can NEVER pass through the player's car.
   */
  private resolveTestDriveCarCollisions() {
    const body = this.physics.testCarBody;
    if (!body || !this.testDriveVehicleId) return;
    const handle = this.vehicleHandles.get(this.testDriveVehicleId);
    const pHalfX = (handle?.arch.width ?? 1.9) * 0.50;
    const pHalfZ = (handle?.arch.length ?? 4.4) * 0.49;

    const resolveBox = (
      ox: number,
      oz: number,
      oYaw: number,
      oHalfX: number,
      oHalfZ: number,
      onHit?: () => void
    ) => {
      // Conservative oriented-to-AABB envelope for the player car in obstacle's local space
      const cosP = Math.abs(Math.cos(this.testYaw - oYaw));
      const sinP = Math.abs(Math.sin(this.testYaw - oYaw));
      const pEffX = pHalfX * cosP + pHalfZ * sinP;
      const pEffZ = pHalfZ * cosP + pHalfX * sinP;

      const cosO = Math.cos(oYaw);
      const sinO = Math.sin(oYaw);
      const dx = body.position.x - ox;
      const dz = body.position.z - oz;
      const lx = dx * cosO - dz * sinO;
      const lz = dx * sinO + dz * cosO;

      const ex = oHalfX + pEffX;
      const ez = oHalfZ + pEffZ;
      const penX = ex - Math.abs(lx);
      const penZ = ez - Math.abs(lz);
      if (penX <= 0 || penZ <= 0) return;

      let newLx = lx;
      let newLz = lz;
      let nLx = 0;
      let nLz = 0;
      if (penX < penZ) {
        nLx = lx >= 0 ? 1 : -1;
        newLx = nLx * ex;
      } else {
        nLz = lz >= 0 ? 1 : -1;
        newLz = nLz * ez;
      }
      body.position.x = ox + newLx * cosO + newLz * sinO;
      body.position.z = oz - newLx * sinO + newLz * cosO;

      // Cancel inward speed component so player bumps & slides solidly off other cars
      const wnX = nLx * cosO + nLz * sinO;
      const wnZ = -nLx * sinO + nLz * cosO;
      const fwdX = Math.sin(this.testYaw);
      const fwdZ = Math.cos(this.testYaw);
      const vn = (fwdX * wnX + fwdZ * wnZ) * this.testSpeed;
      if (vn < 0) {
        this.testSpeed *= 0.25;
        body.velocity.x = fwdX * this.testSpeed;
        body.velocity.z = fwdZ * this.testSpeed;
        const now = performance.now();
        if (Math.abs(vn) > 1.2 && now - this.lastBumpSoundMs > 420) {
          this.lastBumpSoundMs = now;
          this.audio.playHood();
        }
      }
      onHit?.();
    };

    // 1. Passing traffic cars (stop any hit traffic car immediately so it never clips through)
    for (let i = 0; i < this.garage.trafficCars.length; i++) {
      const tc = this.garage.trafficCars[i];
      resolveBox(tc.mesh.position.x, tc.mesh.position.z, tc.mesh.rotation.y, tc.width * 0.50, tc.length * 0.49, () => {
        tc.currentSpeed = 0;
      });
    }

    // 2. Other customer cars parked or lowered inside bays
    for (let i = 0; i < this.orders.length; i++) {
      const v = this.orders[i].vehicle;
      if (v.id === this.testDriveVehicleId) continue;
      const arch = VEHICLE_ARCHETYPES.find((a) => a.id === v.archetypeId) || VEHICLE_ARCHETYPES[0];
      if (v.liftIndex !== null && this.garage.lifts[v.liftIndex]) {
        const lift = this.garage.lifts[v.liftIndex];
        if (lift.currentHeight < 1.2) {
          resolveBox(lift.x, lift.z, lift.group.rotation.y, arch.width * 0.50, arch.length * 0.49);
        }
      } else {
        const slot = this.garage.parkSlots[v.parkSlot % this.garage.parkSlots.length];
        resolveBox(slot[0], slot[1], slot[2], arch.width * 0.50, arch.length * 0.49);
      }
    }

    // 3. Active delivery courier van
    if (this.courier && this.courier.vanGroup.visible) {
      resolveBox(
        this.courier.vanGroup.position.x,
        this.courier.vanGroup.position.z,
        this.courier.vanGroup.rotation.y,
        1.04,
        2.50
      );
    }
  }

  /**
   * Prevents the player and first-person camera from clipping inside any vehicle
   * (parked customer cars, lowered lift cars, passing traffic cars, and courier van).
   * Cars raised high on lifts allow walking cleanly underneath for inspection.
   */
  private resolvePlayerVehicleCollisions() {
    const bp = this.physics.playerBody.position;
    const vel = this.physics.playerBody.velocity;
    const PLAYER_RADIUS = 0.44;
    const PLAYER_HEAD_CLEARANCE = 1.72;

    const pushOutOBB = (
      vx: number,
      vz: number,
      yaw: number,
      halfW: number,
      halfL: number,
      minY: number,
      maxY: number,
      headClearance = PLAYER_HEAD_CLEARANCE
    ) => {
      if (minY > headClearance || maxY < 0.1) return;
      const cos = Math.cos(yaw);
      const sin = Math.sin(yaw);
      const dx = bp.x - vx;
      const dz = bp.z - vz;
      const lx = dx * cos - dz * sin;
      const lz = dx * sin + dz * cos;
      const ex = halfW + PLAYER_RADIUS;
      const ez = halfL + PLAYER_RADIUS;
      if (Math.abs(lx) >= ex || Math.abs(lz) >= ez) return;

      const penX = ex - Math.abs(lx);
      const penZ = ez - Math.abs(lz);
      let newLx = lx;
      let newLz = lz;
      let nLx = 0;
      let nLz = 0;
      if (penX < penZ) {
        nLx = lx >= 0 ? 1 : -1;
        newLx = nLx * ex;
      } else {
        nLz = lz >= 0 ? 1 : -1;
        newLz = nLz * ez;
      }
      bp.x = vx + newLx * cos + newLz * sin;
      bp.z = vz - newLx * sin + newLz * cos;

      // Cancel inward velocity component so sliding along car doors feels natural
      const wnX = nLx * cos + nLz * sin;
      const wnZ = -nLx * sin + nLz * cos;
      const vn = vel.x * wnX + vel.z * wnZ;
      if (vn < 0) {
        vel.x -= wnX * vn;
        vel.z -= wnZ * vn;
      }
    };

    // 1. All customer cars (parked & on lifts)
    // Raised lift cars (>= 0.85m) allow walking freely underneath at full speed without snagging.
    for (let i = 0; i < this.orders.length; i++) {
      const v = this.orders[i].vehicle;
      const arch = VEHICLE_ARCHETYPES.find((a) => a.id === v.archetypeId) || VEHICLE_ARCHETYPES[0];
      const halfW = arch.width * 0.52;
      const halfL = arch.length * 0.51;
      if (v.liftIndex !== null && this.garage.lifts[v.liftIndex]) {
        const lift = this.garage.lifts[v.liftIndex];
        if (lift.currentHeight >= 0.85) continue;
        const minY = lift.currentHeight + arch.rideHeight;
        const maxY = lift.currentHeight + arch.height + 0.3;
        pushOutOBB(lift.x, lift.z, lift.group.rotation.y, halfW, halfL, minY, maxY, PLAYER_HEAD_CLEARANCE);
      } else {
        const slot = this.garage.parkSlots[v.parkSlot % this.garage.parkSlots.length];
        pushOutOBB(slot[0], slot[1], slot[2], halfW, halfL, 0, arch.height + 0.3);
      }
    }

    // 2. Passing traffic cars on the main road
    for (let i = 0; i < this.garage.trafficCars.length; i++) {
      const tc = this.garage.trafficCars[i];
      pushOutOBB(
        tc.mesh.position.x,
        tc.mesh.position.z,
        tc.mesh.rotation.y,
        tc.width * 0.52,
        tc.length * 0.51,
        0,
        2.0
      );
    }

    // 3. Delivery courier van (parked at dock or driving across the road)
    if (this.courier && this.courier.vanGroup.visible) {
      pushOutOBB(
        this.courier.vanGroup.position.x,
        this.courier.vanGroup.position.z,
        this.courier.vanGroup.rotation.y,
        1.08,
        2.58,
        0,
        2.65
      );
    }
  }

  private buildMinimapEntities(): MinimapEntity[] {
    const liftCount = this.getActiveGarage().liftCount;
    const list: MinimapEntity[] = [
      {
        x: this.physics.playerBody.position.x,
        z: this.physics.playerBody.position.z,
        type: 'player',
      },
      { x: this.garage.zones.computer.x, z: this.garage.zones.computer.z, type: 'computer', label: 'ОБД' },
      { x: this.garage.zones.warehouse.x, z: this.garage.zones.warehouse.z, type: 'warehouse', label: 'Склад' },
      { x: this.garage.zones.shop.x, z: this.garage.zones.shop.z, type: 'shop', label: 'Оборуд.' },
      { x: 0, z: 46.5, type: 'parts_store', label: 'Запч.' },
    ];
    if (this.courier) {
      const ds = this.courier.getStatus();
      const pos = ds.phase === 'walking_in' || ds.phase === 'delivering' || ds.phase === 'walking_back'
        ? ds.courierPos
        : ds.vanPos;
      list.push({ x: pos.x, z: pos.z, type: 'courier', label: 'Курьер' });
    }
    for (let i = 0; i < liftCount; i++) {
      const l = this.garage.lifts[i];
      if (l) list.push({ x: l.x, z: l.z, type: 'lift', label: `П${i + 1}` });
    }
    this.employees.forEach((emp) => {
      if (!emp.hired) return;
      const actor = this.employeeActors.get(emp.id);
      if (actor) {
        list.push({ x: actor.group.position.x, z: actor.group.position.z, type: 'employee', label: emp.name.split(' ')[0] });
      }
    });
    this.orders.forEach((o) => {
      if (o.vehicle.liftIndex !== null && this.garage.lifts[o.vehicle.liftIndex]) {
        const l = this.garage.lifts[o.vehicle.liftIndex];
        list.push({ x: l.x, z: l.z, type: 'car_bay' });
      } else {
        const slot = this.garage.parkSlots[o.vehicle.parkSlot % this.garage.parkSlots.length];
        list.push({ x: slot[0], z: slot[1], type: 'car_waiting' });
      }
    });
    this.garage.trafficCars.forEach((tc) => {
      list.push({ x: tc.mesh.position.x, z: tc.mesh.position.z, yaw: tc.dir === 1 ? Math.PI / 2 : -Math.PI / 2, type: 'traffic' });
    });
    this.garageFaults.forEach((f) => {
      list.push({ x: f.worldPos.x, z: f.worldPos.z, type: 'fault', label: f.title });
    });
    return list;
  }

  private buildEmployeeStatuses(): EmployeeStatusSnapshot[] {
    return this.employees
      .filter((e) => e.hired)
      .map((emp) => {
        const actor = this.employeeActors.get(emp.id);
        const ord = emp.activeOrderId ? this.orders.find((o) => o.id === emp.activeOrderId) : undefined;
        if (actor) return actor.getStatus(emp, ord);
        return {
          id: emp.id,
          name: emp.name,
          action: 'Свободен',
          phase: 'idle' as const,
          orderTitle: null,
          vehicleName: null,
          liftIndex: null,
          progress: 0,
          suitColor: '#15803d',
        };
      });
  }

  public getSnapshot(): GameUISnapshot {
    const activeGarage = this.getActiveGarage();
    return {
      started: this.started,
      day: this.day,
      timeMinutes: this.timeMinutes,
      timeStr: this.formatTime(this.timeMinutes),
      isNight: this.timeMinutes / 60 < 6.5 || this.timeMinutes / 60 >= 19.5,
      shopOpen: this.isShopOpen(),
      shopHoursLabel: '05:00–23:00',
      weather: this.weather,
      progress: { ...this.progress },
      inventory: { ...this.inventory },
      upgrades: [...this.upgrades],
      employees: this.employees.map((e) => ({ ...e })),
      orders: this.orders.map((o) => ({ ...o, vehicle: { ...o.vehicle } })),
      completedHistory: this.completedHistory.slice(0, 20),
      finance: this.finance.slice(0, 35),
      missions: this.missions.map((m) => ({ ...m })),
      achievements: this.achievements.map((a) => ({ ...a })),
      settings: { ...this.settings },
      cameraMode: this.player.cameraMode as CameraMode,
      hoverTarget: this.hoverTarget,
      activeLiftIndex: this.activeLiftIndex,
      liftHeights: this.garage.lifts.map((l) => l.targetHeight),
      doorOpen: this.doorOpen,
      inspectingVehicleId: this.inspectingVehicleId,
      inspectingFocus: this.inspectingFocus,
      highlightedPartId: this.highlightedPartId,
      guidedSubsystem: this.guidedSubsystem,
      tutorialDone: this.tutorialDone,
      tutorialStep: this.tutorialStep,
      playerPos: {
        x: this.physics.playerBody.position.x,
        z: this.physics.playerBody.position.z,
        yaw: this.player.yaw,
      },
      minimapEntities: this.buildMinimapEntities(),
      toast: this.toast,
      testDriving: this.testDriving,
      testSpeedKmh: Math.round(Math.abs(this.testSpeed) * 6.5),
      garageLevel: activeGarage.liftCount,
      ownedGarages: [...this.ownedGarages],
      activeGarageId: this.activeGarageId,
      garageLiftCount: activeGarage.liftCount,
      maxEmployees: activeGarage.maxEmployees,
      employeeStatuses: this.buildEmployeeStatuses(),
      delivery: this.courier
        ? this.courier.getStatus()
        : {
            active: false,
            phase: 'idle',
            statusText: '',
            etaSeconds: 0,
            progress: 0,
            items: [],
            vanPos: { x: 8.2, z: 39.2 },
            courierPos: { x: 8.2, z: 39.2 },
            queuedCount: 0,
          },
      garageFaults: this.garageFaults.map((f) => ({ ...f, worldPos: { ...f.worldPos } })),
      manualRepairTarget: this.manualRepairTarget ? { ...this.manualRepairTarget } : null,
    };
  }

  private emitSnapshot() {
    this.onSnapshot(this.getSnapshot());
  }

  public getToolList() {
    return TOOL_ITEMS;
  }

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    window.clearTimeout(this.frameId);
    window.removeEventListener('resize', this.onResizeBound);
    window.removeEventListener('keydown', this.onKeyDownBound);
    window.removeEventListener('keyup', this.onKeyUpBound);
    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.onPointerDownBound);
    window.removeEventListener('pointermove', this.onPointerMoveBound);
    window.removeEventListener('pointerup', this.onPointerUpBound);
    dom.removeEventListener('wheel', this.onWheelBound);
    this.vehicleHandles.forEach((h) => this.vehicleFactory.disposeVehicle(h));
    this.vehicleHandles.clear();
    this.vehicleFactory.dispose();
    this.employeeActors.forEach((actor) => actor.dispose());
    this.employeeActors.clear();
    this.courier?.dispose();
    this.audio.dispose();
    this.renderer.dispose();
    dom.parentElement?.removeChild(dom);
  }
}
