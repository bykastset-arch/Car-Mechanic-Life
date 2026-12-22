export type VehicleType =
  | 'old_sedan'
  | 'modern_sedan'
  | 'sports'
  | 'suv'
  | 'hatchback'
  | 'truck';

export type PartCategory =
  | 'engine'
  | 'oil'
  | 'filter'
  | 'brakes'
  | 'suspension'
  | 'battery'
  | 'tires'
  | 'body'
  | 'electronics';

export type InventoryCategory = 'tool' | 'part' | 'consumable' | 'equipment';

export type SubsystemKey =
  | 'engine'
  | 'transmission'
  | 'suspension'
  | 'brakes'
  | 'battery'
  | 'tires'
  | 'body'
  | 'cooling'
  | 'electronics';

export type WeatherType = 'clear' | 'overcast' | 'rain';
export type GraphicsQuality = 'low' | 'medium' | 'high';
export type CameraMode = 'third' | 'first' | 'inspect';
export type ActivePanel =
  | 'none'
  | 'orders'
  | 'shop'
  | 'inventory'
  | 'finance'
  | 'upgrades'
  | 'staff'
  | 'stats'
  | 'settings'
  | 'diagnostic'
  | 'pause';

export type WheelCorner = 'fl' | 'fr' | 'rl' | 'rr';

export interface VehicleArchetype {
  id: string;
  type: VehicleType;
  brand: string;
  model: string;
  yearRange: [number, number];
  colors: string[];
  basePrice: number;
  length: number;
  width: number;
  height: number;
  wheelRadius: number;
  wheelWidth: number;
  wheelBase: number;
  trackWidth: number;
  rideHeight: number;
  minGarageTier?: number; // 1..5 (4 = Тюнинг-ателье Апекс, 5 = Мега-Автоцентр Гранд)
}

export type RepairStepStage = 'idle' | 'unbolted' | 'removed' | 'installed' | 'verified';

export interface SubsystemState {
  key: SubsystemKey;
  label: string;
  condition: number; // 0..100
  targetFault: boolean;
  diagnosed: boolean;
  isHidden: boolean;
  repaired: boolean;
  stepStage?: RepairStepStage;
  requiredItemId: string;
  requiredToolId: string;
  faultDescription: string;
}

export interface OilServiceState {
  oldOilDrained: boolean;
  filterReplaced: boolean;
  newOilFilled: boolean;
  level: number; // 0..100
  quality: number; // 0..100
  requiredOilItemId?: 'oil_synthetic_5w30' | 'oil_sport_10w60';
  airFilterNeeded?: boolean;
  airFilterReplaced?: boolean;
}

export interface BrakeServiceState {
  wheelLoosened?: Record<WheelCorner, boolean>;
  wheelRemoved: Record<WheelCorner, boolean>;
  padsRemoved?: Record<WheelCorner, boolean>;
  padsReplaced: Record<WheelCorner, boolean>;
  caliperAssembled?: Record<WheelCorner, boolean>;
}

export interface DoorServiceState {
  damaged: boolean;
  stage: RepairStepStage;
}

export interface PaintTargetState {
  hex: string;
  name: string;
  painted: boolean;
}

export type ManualRepairKind =
  | 'door'
  | 'cooling'
  | 'battery'
  | 'engine'
  | 'suspension'
  | 'transmission'
  | 'electronics'
  | 'body'
  | 'tires'
  | 'wheel'
  | 'brake'
  | 'oil_pan'
  | 'oil_filter'
  | 'air_filter';

export interface ManualRepairTarget {
  vehicleId: string;
  kind: ManualRepairKind;
  corner?: WheelCorner;
}

export interface VehicleInstance {
  id: string;
  archetypeId: string;
  type: VehicleType;
  brand: string;
  model: string;
  year: number;
  mileage: number;
  color: string;
  plate: string;
  subsystems: Record<SubsystemKey, SubsystemState>;
  hoodOpen: boolean;
  doorsOpen?: boolean;
  trunkOpen?: boolean;
  oilService: OilServiceState;
  brakeService: BrakeServiceState;
  doorService?: DoorServiceState;
  targetPaint?: PaintTargetState;
  engineRunning: boolean;
  liftIndex: number | null; // null = parked outside, 0 = lift 1, 1 = lift 2
  parkSlot: number; // slot in parking/reception
  scannedAt?: number;
  tested: boolean;
}

export type OrderType =
  | 'oil_change'
  | 'brake_service'
  | 'battery_replace'
  | 'engine_diag'
  | 'suspension_repair'
  | 'cooling_service'
  | 'transmission_service'
  | 'electronics_diag'
  | 'tires_service'
  | 'paint_job'
  | 'door_replace'
  | 'body_restoration'
  | 'turbo_tune'
  | 'rally_prep'
  | 'offroad_lift'
  | 'headlight_restore'
  | 'vip_detailing'
  | 'clutch_slip'
  | 'exhaust_leak'
  | 'ac_recharge'
  | 'alternator_fail'
  | 'steering_rack'
  | 'rust_weld'
  | 'full_service'
  | 'twin_turbo_build'
  | 'carbon_aero_kit'
  | 'ceramic_concours'
  | 'v12_overhaul'
  | 'hypercar_carbon_brakes';

export type OrderStatus =
  | 'waiting'
  | 'in_bay'
  | 'assigned'
  | 'completed';

export interface CustomerOrder {
  id: string;
  customerName: string;
  vehicle: VehicleInstance;
  orderType: OrderType;
  title: string;
  description: string;
  budget: number;
  laborPay: number;
  deadlineDay: number;
  patience: number; // 0..100
  ratingEstimate: number; // 1..5
  status: OrderStatus;
  assignedEmployeeId: string | null;
  assignedProgress: number; // 0..100
  employeePartsPurchased?: boolean;
  talkedToClient?: boolean;
  clientClueRevealed?: boolean;
  dialogueTipBonus?: number;
  createdDay: number;
  completedDay?: number;
  earnedTotal?: number;
  finalRating?: number;
}

export interface ShopItem {
  id: string;
  name: string;
  category: PartCategory;
  invCategory: InventoryCategory;
  price: number;
  quality: 'Стандарт' | 'Премиум' | 'Спорт';
  compat: VehicleType[] | 'all';
  description: string;
  unitLabel: string;
}

export interface UpgradeDef {
  id: string;
  name: string;
  description: string;
  cost: number;
  levelReq: number;
  effect: string;
  purchased?: boolean;
}

export interface GarageDef {
  id: string;
  name: string;
  description: string;
  cost: number;
  levelReq: number;
  liftCount: number;
  maxEmployees: number;
  incomeBonusPct: number;
  accentColor: string;
  areaLabel: string;
}

export interface EmployeeStatusSnapshot {
  id: string;
  name: string;
  action: string;
  phase: 'idle' | 'walking' | 'diagnosing' | 'working' | 'testing';
  orderTitle: string | null;
  vehicleName: string | null;
  liftIndex: number | null;
  progress: number;
  suitColor: string;
}

export interface EmployeeDef {
  id: string;
  name: string;
  specialization: string;
  level: number;
  speed: number; // 0.5..2.0
  quality: number; // 70..100
  salaryPerDay: number;
  hireCost: number;
  hired: boolean;
  activeOrderId: string | null;
}

export interface MissionDef {
  id: string;
  title: string;
  description: string;
  kind: 'daily' | 'longterm';
  goal: number;
  progress: number;
  rewardMoney: number;
  rewardXp: number;
  completed: boolean;
  claimed: boolean;
  metric:
    | 'repairs_total'
    | 'money_earned'
    | 'lifts_owned'
    | 'positive_reviews'
    | 'garage_expanded'
    | 'employees_hired'
    | 'diagnostics_done'
    | 'oil_changes';
}

export interface AchievementDef {
  id: string;
  title: string;
  description: string;
  unlocked: boolean;
  unlockedDay?: number;
}

export interface FinanceEntry {
  id: string;
  day: number;
  timeStr: string;
  type: 'income' | 'expense';
  category: string;
  description: string;
  amount: number;
}

export interface PlayerProgress {
  level: number;
  xp: number;
  xpToNext: number;
  money: number;
  totalEarned: number;
  totalSpent: number;
  rating: number;
  reviewsCount: number;
  positiveReviews: number;
  carsRepaired: number;
  diagnosticsDone: number;
  oilChangesDone: number;
  brakesDone: number;
  partsReplaced: number;
}

export interface HoverTarget {
  kind: 'world_object' | 'vehicle_part' | 'none';
  id: string;
  title: string;
  subtitle: string;
  condition?: number;
  actionHint: string;
}

export interface GameSettings {
  graphics: GraphicsQuality;
  soundEnabled: boolean;
  soundVolume: number; // 0..1
  timeSpeed: number; // 0 = paused, 1 = 1x, 4 = 4x, 10 = 10x
  mouseSensitivity: number; // 0.4..2.0
  invertY: boolean;
  fov: number; // 55..85
  headBob: boolean;
  showMinimap: boolean;
  showCrosshairHints: boolean;
  showStaffTracker: boolean;
  autoDoorSchedule: boolean;
  autoSave: boolean;
}

export interface DeliveryOrderItem {
  itemId: string;
  name: string;
  qty: number;
}

export interface DeliveryStatusSnapshot {
  active: boolean;
  phase:
    | 'idle'
    | 'loading'
    | 'driving_to_garage'
    | 'unloading'
    | 'walking_in'
    | 'delivering'
    | 'walking_back'
    | 'returning';
  statusText: string;
  etaSeconds: number;
  progress: number; // 0..100
  items: DeliveryOrderItem[];
  vanPos: { x: number; z: number };
  courierPos: { x: number; z: number };
  queuedCount: number;
}

export type GarageFaultKind = 'lift_hydraulic' | 'compressor_leak' | 'led_flicker' | 'scanner_cal';

export interface GarageFault {
  id: string;
  kind: GarageFaultKind;
  title: string;
  description: string;
  repairCost: number;
  targetLiftIndex?: number;
  worldPos: { x: number; y: number; z: number };
}

export interface MinimapEntity {
  x: number;
  z: number;
  yaw?: number;
  type:
    | 'player'
    | 'employee'
    | 'courier'
    | 'parts_store'
    | 'car_waiting'
    | 'car_bay'
    | 'lift'
    | 'shop'
    | 'warehouse'
    | 'computer'
    | 'workbench'
    | 'traffic'
    | 'fault';
  label?: string;
}

export interface GameSaveData {
  version: number;
  savedAt: number;
  day: number;
  timeMinutes: number; // 0..1440
  weather: WeatherType;
  progress: PlayerProgress;
  inventory: Record<string, number>;
  upgrades: string[];
  employees: EmployeeDef[];
  orders: CustomerOrder[];
  completedHistory: CustomerOrder[];
  finance: FinanceEntry[];
  missions: MissionDef[];
  achievements: AchievementDef[];
  settings: GameSettings;
  liftHeights: number[];
  doorOpen: boolean;
  tutorialDone?: boolean;
  tutorialStep?: number;
  ownedGarages?: string[];
  activeGarageId?: string;
  garageFaults?: GarageFault[];
}

export interface GameUISnapshot {
  started: boolean;
  day: number;
  timeMinutes: number;
  timeStr: string;
  isNight: boolean;
  shopOpen: boolean;
  shopHoursLabel: string;
  weather: WeatherType;
  progress: PlayerProgress;
  inventory: Record<string, number>;
  upgrades: string[];
  employees: EmployeeDef[];
  orders: CustomerOrder[];
  completedHistory: CustomerOrder[];
  finance: FinanceEntry[];
  missions: MissionDef[];
  achievements: AchievementDef[];
  settings: GameSettings;
  cameraMode: CameraMode;
  hoverTarget: HoverTarget;
  activeLiftIndex: number;
  liftHeights: number[];
  doorOpen: boolean;
  inspectingVehicleId: string | null;
  inspectingFocus: string;
  highlightedPartId: string | null;
  guidedSubsystem: SubsystemKey | 'oil' | 'paint' | 'door' | null;
  tutorialDone: boolean;
  tutorialStep: number;
  playerPos: { x: number; z: number; yaw: number };
  minimapEntities: MinimapEntity[];
  toast: { id: number; text: string; kind: 'info' | 'success' | 'warn' | 'error' } | null;
  testDriving: boolean;
  testSpeedKmh: number;
  garageLevel: number;
  ownedGarages: string[];
  activeGarageId: string;
  garageLiftCount: number;
  maxEmployees: number;
  employeeStatuses: EmployeeStatusSnapshot[];
  delivery: DeliveryStatusSnapshot;
  garageFaults: GarageFault[];
  manualRepairTarget: ManualRepairTarget | null;
}
