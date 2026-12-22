import { CUSTOMER_NAMES, PAINT_PALETTE, SUBSYSTEM_LABELS, VEHICLE_ARCHETYPES } from './catalog';
import { CustomerOrder, OrderType, SubsystemKey, SubsystemState, VehicleInstance } from './types';

function rand<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function randInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function generatePlate(): string {
  const letters = 'АВЕКМНОРСТУХ';
  const l = () => letters[Math.floor(Math.random() * letters.length)];
  const d = () => Math.floor(Math.random() * 10);
  return `${l()}${d()}${d()}${d()}${l()}${l()}`;
}

function createBaseSubsystems(): Record<SubsystemKey, SubsystemState> {
  const healthy = (
    key: SubsystemKey,
    itemId: string,
    toolId: string,
    desc: string
  ): SubsystemState => ({
    key,
    label: SUBSYSTEM_LABELS[key],
    condition: randInt(72, 98),
    targetFault: false,
    diagnosed: false,
    isHidden: false,
    repaired: false,
    requiredItemId: itemId,
    requiredToolId: toolId,
    faultDescription: desc,
  });

  return {
    engine: healthy('engine', 'engine_parts_kit', 'tool_wrench_set', 'Износ свечей и ремня ГРМ, пропуски зажигания'),
    transmission: healthy('transmission', 'transmission_kit', 'tool_wrench_set', 'Рывки при переключении передач, износ сцепления'),
    suspension: healthy('suspension', 'suspension_strut', 'tool_wrench_set', 'Стук передних амортизаторов на неровностях'),
    brakes: healthy('brakes', 'brake_pads_set', 'tool_jack_impact', 'Критический износ тормозных колодок'),
    battery: healthy('battery', 'battery_12v_75', 'tool_multimeter', 'Пониженное напряжение АКБ, слабый пуск'),
    tires: healthy('tires', 'tire_allseason', 'tool_jack_impact', 'Остаток протектора ниже нормы'),
    body: healthy('body', 'body_panel_kit', 'tool_wrench_set', 'Царапины и дефекты лакокрасочного покрытия'),
    cooling: healthy('cooling', 'cooling_radiator', 'tool_wrench_set', 'Течь радиатора и перегрев двигателя'),
    electronics: healthy('electronics', 'ecu_sensor_kit', 'tool_obd_scanner', 'Ошибки датчиков и сбой блока ЭБУ'),
  };
}

let orderCounter = 1;

export function generateCustomerOrder(
  day: number,
  parkSlot: number,
  forceType?: OrderType,
  excludeTypes: OrderType[] = [],
  garageTier = 1
): CustomerOrder {
  const allTypes: OrderType[] = [
    'oil_change',
    'brake_service',
    'battery_replace',
    'engine_diag',
    'suspension_repair',
    'cooling_service',
    'transmission_service',
    'electronics_diag',
    'tires_service',
    'paint_job',
    'door_replace',
    'body_restoration',
    'turbo_tune',
    'rally_prep',
    'offroad_lift',
    'headlight_restore',
    'vip_detailing',
    'clutch_slip',
    'exhaust_leak',
    'ac_recharge',
    'alternator_fail',
    'steering_rack',
    'rust_weld',
    'full_service',
  ];
  if (garageTier >= 4) {
    allTypes.push('twin_turbo_build', 'carbon_aero_kit', 'ceramic_concours');
  }
  if (garageTier >= 5) {
    allTypes.push('v12_overhaul', 'hypercar_carbon_brakes');
  }
  const filtered = allTypes.filter((t) => !excludeTypes.includes(t));
  const orderType = forceType || rand(filtered.length > 0 ? filtered : allTypes);

  // Strict garage tier gating: luxury/hypercars arrive ONLY from Tier 4 (Тюнинг-ателье «Апекс») and Tier 5 («Гранд»)
  const unlockedArchs = VEHICLE_ARCHETYPES.filter((a) => (a.minGarageTier ?? 1) <= garageTier);
  const tier4Pool = unlockedArchs.filter((a) => a.minGarageTier === 4);
  const tier5Pool = unlockedArchs.filter((a) => a.minGarageTier === 5);

  const pickByTier = (candidates: typeof unlockedArchs) => {
    const pool = candidates.length > 0 ? candidates : unlockedArchs;
    if (garageTier >= 5 && tier5Pool.length > 0 && Math.random() < 0.6) {
      const t5 = pool.filter((a) => a.minGarageTier === 5);
      if (t5.length > 0) return rand(t5);
      return rand(tier5Pool);
    }
    if (garageTier >= 4 && tier4Pool.length > 0 && Math.random() < 0.55) {
      const t4 = pool.filter((a) => (a.minGarageTier ?? 1) >= 4);
      if (t4.length > 0) return rand(t4);
      return rand(tier4Pool);
    }
    return rand(pool);
  };

  // Smart vehicle matching for themed orders
  const archByIds = (ids: string[]) => unlockedArchs.filter((a) => ids.includes(a.id));
  const arch =
    orderType === 'v12_overhaul' || orderType === 'hypercar_carbon_brakes'
      ? rand(tier5Pool.length > 0 ? tier5Pool : unlockedArchs)
      : orderType === 'twin_turbo_build' || orderType === 'carbon_aero_kit' || orderType === 'ceramic_concours'
      ? rand(
          unlockedArchs.filter((a) => (a.minGarageTier ?? 1) >= 4).length > 0
            ? unlockedArchs.filter((a) => (a.minGarageTier ?? 1) >= 4)
            : unlockedArchs
        )
      : orderType === 'turbo_tune'
      ? pickByTier(archByIds(['apex_gt', 'corsa_gt3', 'phantom_v12', 'mustanger_v8', 'imperial_gt', 'valkyrie_gt', 'drift_supra_r', 'hyperion_v16']))
      : orderType === 'rally_prep'
      ? pickByTier(archByIds(['sprint_rally', 'city_pulse', 'corsa_gt3', 'apex_gt', 'drift_supra_r']))
      : orderType === 'offroad_lift'
      ? pickByTier(archByIds(['taiga_4x4', 'bars_dakar', 'kedr_expedition', 'viking_offroad', 'titan_cargo', 'titan_v8_lux', 'kodiak_brabus']))
      : orderType === 'vip_detailing'
      ? pickByTier(archByIds(['phantom_v12', 'imperial_gt', 'corsa_gt3', 'mustanger_v8', 'apex_gt', 'monarch_lx', 'valkyrie_gt', 'sovereign_royale', 'hyperion_v16']))
      : pickByTier(unlockedArchs);

  const year = randInt(arch.yearRange[0], arch.yearRange[1]);
  const color = rand(arch.colors);
  const mileage = randInt(12000, 210000);
  const subsystems = createBaseSubsystems();

  let title = '';
  let description = '';
  let laborPay = 0;
  let targetPaint: VehicleInstance['targetPaint'] = undefined;
  let doorService: VehicleInstance['doorService'] = undefined;
  let needsOilService = orderType === 'oil_change' || orderType === 'full_service';
  let requiredOilItemId: 'oil_synthetic_5w30' | 'oil_sport_10w60' = 'oil_synthetic_5w30';
  let airFilterNeeded = false;

  const isHeavyOrSport = arch.type === 'sports' || arch.type === 'suv' || arch.type === 'truck';
  const canUseDiscSet =
    arch.type === 'modern_sedan' || arch.type === 'sports' || arch.type === 'suv' || arch.type === 'truck';

  const applyDiscSet = () => {
    subsystems.brakes.requiredItemId = 'brake_disc_set';
    subsystems.brakes.faultDescription = 'Износ и биение вентилируемых тормозных дисков';
  };

  const pickTargetPaint = () => {
    const candidates = PAINT_PALETTE.filter((p) => p.hex.toLowerCase() !== color.toLowerCase());
    const chosen = rand(candidates.length > 0 ? candidates : PAINT_PALETTE);
    return { hex: chosen.hex, name: chosen.name, painted: false };
  };

  if (orderType === 'oil_change') {
    if (isHeavyOrSport && Math.random() < 0.65) {
      requiredOilItemId = 'oil_sport_10w60';
      title = 'Замена гоночного масла 10W-60';
      description = 'Высоконагруженный мотор: слейте старое масло, замените фильтр и залейте гоночное масло 10W-60.';
      laborPay = 250 + Math.round(arch.basePrice * 0.28);
    } else {
      title = 'Замена масла и фильтра';
      description = 'Плановое ТО: поднимите авто, слейте старое масло, замените фильтр и залейте свежее.';
      laborPay = 210 + Math.round(arch.basePrice * 0.25);
    }
    if (Math.random() < 0.55) {
      airFilterNeeded = true;
      description += ' Также замените загрязнённый воздушный фильтр.';
    }
  } else if (orderType === 'brake_service') {
    if (canUseDiscSet && Math.random() < 0.52) {
      title = 'Замена тормозных дисков';
      description = 'Биение руля при торможении. Снимите колёса и установите новые вентилируемые тормозные диски.';
      applyDiscSet();
      laborPay = 330 + Math.round(arch.basePrice * 0.38);
    } else {
      title = 'Замена тормозных колодок';
      description = 'Скрип при торможении. Снимите колёса, проверьте диски и замените изношенные колодки.';
      laborPay = 280 + Math.round(arch.basePrice * 0.35);
    }
    subsystems.brakes.condition = randInt(14, 34);
    subsystems.brakes.targetFault = true;
    subsystems.brakes.isHidden = false;
  } else if (orderType === 'battery_replace') {
    title = 'Замена аккумулятора';
    description = 'Автомобиль плохо заводится по утрам. Откройте капот, проверьте и замените АКБ.';
    subsystems.battery.condition = randInt(12, 32);
    subsystems.battery.targetFault = true;
    laborPay = 190 + Math.round(arch.basePrice * 0.2);
  } else if (orderType === 'engine_diag') {
    title = 'Диагностика и ремонт двигателя';
    description = 'Горит Check Engine, неровный холостой ход. Подключите диагностический сканер и устраните причину.';
    subsystems.engine.condition = randInt(22, 42);
    subsystems.engine.targetFault = true;
    subsystems.engine.isHidden = true;
    subsystems.electronics.condition = randInt(25, 45);
    subsystems.electronics.targetFault = true;
    subsystems.electronics.isHidden = true;
    airFilterNeeded = true;
    laborPay = 420 + Math.round(arch.basePrice * 0.48);
  } else if (orderType === 'suspension_repair') {
    title = 'Ремонт подвески';
    description = 'Автомобиль уводит в сторону, стук в передней оси. Снимите колесо и замените стойку амортизатора.';
    subsystems.suspension.condition = randInt(18, 38);
    subsystems.suspension.targetFault = true;
    subsystems.suspension.isHidden = true;
    laborPay = 340 + Math.round(arch.basePrice * 0.4);
  } else if (orderType === 'cooling_service') {
    title = 'Замена радиатора охлаждения';
    description = 'Двигатель перегревается в пробках, подтекает антифриз. Откройте капот и замените радиатор.';
    subsystems.cooling.condition = randInt(16, 36);
    subsystems.cooling.targetFault = true;
    subsystems.cooling.isHidden = false;
    laborPay = 290 + Math.round(arch.basePrice * 0.34);
  } else if (orderType === 'transmission_service') {
    title = 'Ремонт КПП и сцепления';
    description = 'Рывки при переключении передач. Поднимите авто на подъёмнике и замените ремкомплект КПП.';
    subsystems.transmission.condition = randInt(20, 40);
    subsystems.transmission.targetFault = true;
    subsystems.transmission.isHidden = false;
    laborPay = 460 + Math.round(arch.basePrice * 0.45);
  } else if (orderType === 'electronics_diag') {
    title = 'Ремонт блока ЭБУ и датчиков';
    description = 'Сбои электрики и ошибки датчиков. Выполните OBD-II скан и замените блок ЭБУ под капотом.';
    subsystems.electronics.condition = randInt(18, 38);
    subsystems.electronics.targetFault = true;
    subsystems.electronics.isHidden = true;
    subsystems.battery.condition = randInt(26, 46);
    subsystems.battery.targetFault = true;
    subsystems.battery.isHidden = false;
    laborPay = 350 + Math.round(arch.basePrice * 0.38);
  } else if (orderType === 'tires_service') {
    title = 'Сезонная замена шин';
    description = 'Протектор стёрся ниже нормы. Снимите колесо и установите новый комплект всесезонных шин.';
    subsystems.tires.condition = randInt(18, 36);
    subsystems.tires.targetFault = true;
    subsystems.tires.isHidden = false;
    laborPay = 250 + Math.round(arch.basePrice * 0.28);
  } else if (orderType === 'paint_job') {
    targetPaint = pickTargetPaint();
    title = `Покраска авто: ${targetPaint.name}`;
    description = `Клиент хочет полностью перекрасить кузов в цвет «${targetPaint.name}». Нажмите на кузов для покраски.`;
    laborPay = 310 + Math.round(arch.basePrice * 0.36);
  } else if (orderType === 'door_replace') {
    doorService = { damaged: true, stage: 'idle' };
    title = 'Замена водительской двери';
    description = 'Левая дверь помята после ДТП. Нажмите на дверь, снимите её, поставьте новую и проверьте зазоры.';
    laborPay = 330 + Math.round(arch.basePrice * 0.35);
  } else if (orderType === 'body_restoration') {
    targetPaint = pickTargetPaint();
    title = `Кузовной ремонт и покраска (${targetPaint.name})`;
    description = `Устраните дефекты кузова и перекрасьте автомобиль в цвет «${targetPaint.name}».`;
    subsystems.body.condition = randInt(22, 42);
    subsystems.body.targetFault = true;
    subsystems.body.isHidden = false;
    laborPay = 480 + Math.round(arch.basePrice * 0.48);
  } else if (orderType === 'turbo_tune') {
    title = 'Тюнинг и подготовка к треку';
    description = 'Спорткар готовится к трек-дню: двигатель, охлаждение, вентилируемые диски, воздушный фильтр и гоночное масло 10W-60.';
    needsOilService = true;
    requiredOilItemId = 'oil_sport_10w60';
    airFilterNeeded = true;
    subsystems.engine.condition = randInt(28, 46);
    subsystems.engine.targetFault = true;
    subsystems.engine.isHidden = true;
    subsystems.cooling.condition = randInt(24, 42);
    subsystems.cooling.targetFault = true;
    subsystems.cooling.isHidden = false;
    subsystems.brakes.condition = randInt(20, 36);
    subsystems.brakes.targetFault = true;
    subsystems.brakes.isHidden = false;
    if (canUseDiscSet) applyDiscSet();
    laborPay = 660 + Math.round(arch.basePrice * 0.56);
  } else if (orderType === 'rally_prep') {
    title = 'Подготовка к ралли';
    description = 'Замена раллийной подвески, комплекта шин, колодок, воздушного фильтра и гоночного масла 10W-60.';
    needsOilService = true;
    requiredOilItemId = 'oil_sport_10w60';
    airFilterNeeded = true;
    subsystems.suspension.condition = randInt(16, 36);
    subsystems.suspension.targetFault = true;
    subsystems.suspension.isHidden = false;
    subsystems.tires.condition = randInt(18, 34);
    subsystems.tires.targetFault = true;
    subsystems.tires.isHidden = false;
    subsystems.brakes.condition = randInt(22, 38);
    subsystems.brakes.targetFault = true;
    subsystems.brakes.isHidden = false;
    if (Math.random() < 0.45) {
      targetPaint = pickTargetPaint();
    }
    laborPay = 630 + Math.round(arch.basePrice * 0.52);
  } else if (orderType === 'offroad_lift') {
    title = 'Внедорожная подготовка 4x4';
    description = 'Усиление внедорожника для бездорожья: стойки подвески, шины, трансмиссия и новый воздушный фильтр.';
    airFilterNeeded = true;
    subsystems.suspension.condition = randInt(18, 36);
    subsystems.suspension.targetFault = true;
    subsystems.suspension.isHidden = false;
    subsystems.tires.condition = randInt(16, 34);
    subsystems.tires.targetFault = true;
    subsystems.tires.isHidden = false;
    subsystems.transmission.condition = randInt(24, 42);
    subsystems.transmission.targetFault = true;
    subsystems.transmission.isHidden = true;
    laborPay = 640 + Math.round(arch.basePrice * 0.54);
  } else if (orderType === 'headlight_restore') {
    title = 'Оптика, электрика и полировка';
    description = 'Тусклый свет фар и сбои питания: замените АКБ, проверьте блок ЭБУ и обновите кузов.';
    subsystems.electronics.condition = randInt(20, 38);
    subsystems.electronics.targetFault = true;
    subsystems.electronics.isHidden = false;
    subsystems.battery.condition = randInt(18, 36);
    subsystems.battery.targetFault = true;
    subsystems.battery.isHidden = false;
    subsystems.body.condition = randInt(28, 48);
    subsystems.body.targetFault = true;
    subsystems.body.isHidden = false;
    laborPay = 410 + Math.round(arch.basePrice * 0.42);
  } else if (orderType === 'vip_detailing') {
    targetPaint = pickTargetPaint();
    title = `VIP-детейлинг и перекраска (${targetPaint.name})`;
    description = `Премиальное восстановление кузова и зеркальная покраска в оттенок «${targetPaint.name}».`;
    subsystems.body.condition = randInt(24, 44);
    subsystems.body.targetFault = true;
    subsystems.body.isHidden = false;
    if (Math.random() < 0.45) {
      doorService = { damaged: true, stage: 'idle' };
    }
    laborPay = 680 + Math.round(arch.basePrice * 0.58);
  } else if (orderType === 'clutch_slip') {
    title = 'Замена сцепления и маховика';
    description = 'Пробуксовка сцепления под нагрузкой. Поднимите авто, обслужите КПП и охлаждение.';
    subsystems.transmission.condition = randInt(14, 30);
    subsystems.transmission.targetFault = true;
    subsystems.transmission.isHidden = false;
    subsystems.cooling.condition = randInt(28, 48);
    subsystems.cooling.targetFault = true;
    subsystems.cooling.isHidden = true;
    laborPay = 510 + Math.round(arch.basePrice * 0.46);
  } else if (orderType === 'exhaust_leak') {
    title = 'Ремонт выхлопной системы';
    description = 'Громкий рык под днищем и ошибки датчиков кислорода. Проверьте двигатель, ЭБУ и подвеску.';
    subsystems.engine.condition = randInt(24, 42);
    subsystems.engine.targetFault = true;
    subsystems.engine.isHidden = false;
    subsystems.electronics.condition = randInt(22, 40);
    subsystems.electronics.targetFault = true;
    subsystems.electronics.isHidden = true;
    subsystems.suspension.condition = randInt(32, 50);
    subsystems.suspension.targetFault = true;
    subsystems.suspension.isHidden = true;
    laborPay = 440 + Math.round(arch.basePrice * 0.4);
  } else if (orderType === 'ac_recharge') {
    title = 'Заправка и ремонт кондиционера';
    description = 'Климат-контроль дует тёплым воздухом. Проверьте радиатор охлаждения и электронику управления.';
    subsystems.cooling.condition = randInt(18, 36);
    subsystems.cooling.targetFault = true;
    subsystems.cooling.isHidden = false;
    subsystems.electronics.condition = randInt(26, 44);
    subsystems.electronics.targetFault = true;
    subsystems.electronics.isHidden = false;
    laborPay = 320 + Math.round(arch.basePrice * 0.34);
  } else if (orderType === 'alternator_fail') {
    title = 'Отказ генератора и ремня';
    description = 'Горит лампа зарядки, падает напряжение бортовой сети. Замените АКБ, ЭБУ и узел двигателя.';
    subsystems.battery.condition = randInt(10, 26);
    subsystems.battery.targetFault = true;
    subsystems.battery.isHidden = false;
    subsystems.electronics.condition = randInt(20, 38);
    subsystems.electronics.targetFault = true;
    subsystems.electronics.isHidden = false;
    subsystems.engine.condition = randInt(28, 46);
    subsystems.engine.targetFault = true;
    subsystems.engine.isHidden = true;
    laborPay = 490 + Math.round(arch.basePrice * 0.44);
  } else if (orderType === 'steering_rack') {
    title = 'Люфт рулевой рейки';
    description = 'Биение руля и неравномерный износ резины. Обслужите подвеску, тормоза и комплект шин.';
    subsystems.suspension.condition = randInt(14, 30);
    subsystems.suspension.targetFault = true;
    subsystems.suspension.isHidden = false;
    subsystems.tires.condition = randInt(20, 38);
    subsystems.tires.targetFault = true;
    subsystems.tires.isHidden = false;
    subsystems.brakes.condition = randInt(28, 48);
    subsystems.brakes.targetFault = true;
    subsystems.brakes.isHidden = true;
    if (canUseDiscSet && Math.random() < 0.5) applyDiscSet();
    laborPay = 530 + Math.round(arch.basePrice * 0.48);
  } else if (orderType === 'rust_weld') {
    doorService = { damaged: true, stage: 'idle' };
    targetPaint = pickTargetPaint();
    title = `Сварка порогов и замена двери (${targetPaint.name})`;
    description = 'Коррозия левой стороны: замените дверь, устраните дефекты кузова и перекрасьте авто.';
    subsystems.body.condition = randInt(16, 34);
    subsystems.body.targetFault = true;
    subsystems.body.isHidden = false;
    laborPay = 580 + Math.round(arch.basePrice * 0.52);
  } else if (orderType === 'twin_turbo_build') {
    title = 'Сборка твин-турбо кита (Stage 2)';
    description = 'Премиальный тюнинг: двигатель, охлаждение, ЭБУ, воздушный фильтр и гоночное масло 10W-60.';
    needsOilService = true;
    requiredOilItemId = 'oil_sport_10w60';
    airFilterNeeded = true;
    subsystems.engine.condition = randInt(18, 36);
    subsystems.engine.targetFault = true;
    subsystems.engine.isHidden = false;
    subsystems.cooling.condition = randInt(20, 38);
    subsystems.cooling.targetFault = true;
    subsystems.cooling.isHidden = false;
    subsystems.electronics.condition = randInt(22, 40);
    subsystems.electronics.targetFault = true;
    subsystems.electronics.isHidden = true;
    laborPay = 1020 + Math.round(arch.basePrice * 0.62);
  } else if (orderType === 'carbon_aero_kit') {
    targetPaint = pickTargetPaint();
    title = `Карбоновый обвес и трек-подвеска (${targetPaint.name})`;
    description = 'Установка спортивной подвески, резины, доработка кузова и эксклюзивная окраска.';
    subsystems.suspension.condition = randInt(16, 34);
    subsystems.suspension.targetFault = true;
    subsystems.suspension.isHidden = false;
    subsystems.tires.condition = randInt(18, 36);
    subsystems.tires.targetFault = true;
    subsystems.tires.isHidden = false;
    subsystems.body.condition = randInt(20, 38);
    subsystems.body.targetFault = true;
    subsystems.body.isHidden = false;
    laborPay = 920 + Math.round(arch.basePrice * 0.58);
  } else if (orderType === 'ceramic_concours') {
    targetPaint = pickTargetPaint();
    title = `Люкс-керамика и шоу-покраска (${targetPaint.name})`;
    description = `Полная реставрация ЛКП, замена повреждённой двери (при наличии) и зеркальный цвет «${targetPaint.name}».`;
    subsystems.body.condition = randInt(18, 36);
    subsystems.body.targetFault = true;
    subsystems.body.isHidden = false;
    subsystems.electronics.condition = randInt(26, 44);
    subsystems.electronics.targetFault = true;
    subsystems.electronics.isHidden = true;
    if (Math.random() < 0.5) doorService = { damaged: true, stage: 'idle' };
    laborPay = 1050 + Math.round(arch.basePrice * 0.64);
  } else if (orderType === 'v12_overhaul') {
    title = 'Капитальный ремонт двигателя V12/V16';
    description = 'Флагманский проект: переборка мотора, трансмиссии, охлаждения, ЭБУ, воздушный фильтр и гоночное масло 10W-60.';
    needsOilService = true;
    requiredOilItemId = 'oil_sport_10w60';
    airFilterNeeded = true;
    subsystems.engine.condition = randInt(14, 30);
    subsystems.engine.targetFault = true;
    subsystems.engine.isHidden = false;
    subsystems.transmission.condition = randInt(18, 34);
    subsystems.transmission.targetFault = true;
    subsystems.transmission.isHidden = true;
    subsystems.cooling.condition = randInt(20, 36);
    subsystems.cooling.targetFault = true;
    subsystems.cooling.isHidden = false;
    subsystems.electronics.condition = randInt(22, 38);
    subsystems.electronics.targetFault = true;
    subsystems.electronics.isHidden = true;
    laborPay = 1540 + Math.round(arch.basePrice * 0.72);
  } else if (orderType === 'hypercar_carbon_brakes') {
    title = 'Карбон-керамика и настройка гиперкара';
    description = 'Спортпакет: вентилируемые тормозные диски, спортивные шины, подвеска и настройка АКБ.';
    subsystems.brakes.condition = randInt(12, 28);
    subsystems.brakes.targetFault = true;
    subsystems.brakes.isHidden = false;
    if (canUseDiscSet) applyDiscSet();
    subsystems.tires.condition = randInt(14, 30);
    subsystems.tires.targetFault = true;
    subsystems.tires.isHidden = false;
    subsystems.suspension.condition = randInt(18, 34);
    subsystems.suspension.targetFault = true;
    subsystems.suspension.isHidden = false;
    subsystems.battery.condition = randInt(24, 42);
    subsystems.battery.targetFault = true;
    subsystems.battery.isHidden = true;
    laborPay = 1380 + Math.round(arch.basePrice * 0.68);
  } else {
    title = 'Комплексное обслуживание';
    if (isHeavyOrSport && Math.random() < 0.6) {
      requiredOilItemId = 'oil_sport_10w60';
    }
    airFilterNeeded = true;
    description =
      requiredOilItemId === 'oil_sport_10w60'
        ? 'Полная проверка авто: гоночное масло 10W-60, воздушный фильтр, диагностика скрытых дефектов, тормоза и АКБ.'
        : 'Полная проверка авто: замена масла, воздушного фильтра, диагностика скрытых дефектов, тормоза и АКБ.';
    subsystems.brakes.condition = randInt(20, 38);
    subsystems.brakes.targetFault = true;
    if (canUseDiscSet && Math.random() < 0.45) applyDiscSet();
    subsystems.battery.condition = randInt(25, 44);
    subsystems.battery.targetFault = true;
    subsystems.battery.isHidden = true;
    subsystems.cooling.condition = randInt(26, 46);
    subsystems.cooling.targetFault = true;
    subsystems.cooling.isHidden = true;
    if (Math.random() < 0.45) {
      doorService = { damaged: true, stage: 'idle' };
    }
    if (Math.random() < 0.4) {
      targetPaint = pickTargetPaint();
    }
    laborPay = 680 + Math.round(arch.basePrice * 0.55);
  }

  // Occasionally add a subtle extra hidden fault for realism
  if (
    orderType !== 'oil_change' &&
    orderType !== 'paint_job' &&
    orderType !== 'door_replace' &&
    Math.random() < 0.28
  ) {
    const extras: SubsystemKey[] = ['electronics', 'cooling', 'transmission', 'tires', 'body'];
    const pick = rand(extras);
    if (!subsystems[pick].targetFault) {
      subsystems[pick].condition = randInt(26, 46);
      subsystems[pick].targetFault = true;
      subsystems[pick].isHidden = true;
    }
  }

  const vehicle: VehicleInstance = {
    id: `veh_${Date.now()}_${orderCounter}`,
    archetypeId: arch.id,
    type: arch.type,
    brand: arch.brand,
    model: arch.model,
    year,
    mileage,
    color,
    plate: generatePlate(),
    subsystems,
    hoodOpen: false,
    oilService: {
      oldOilDrained: !needsOilService,
      filterReplaced: !needsOilService,
      newOilFilled: !needsOilService,
      level: needsOilService ? randInt(32, 58) : 92,
      quality: needsOilService ? randInt(12, 32) : 88,
      requiredOilItemId: needsOilService ? requiredOilItemId : undefined,
      airFilterNeeded,
      airFilterReplaced: !airFilterNeeded,
    },
    brakeService: {
      wheelRemoved: { fl: false, fr: false, rl: false, rr: false },
      padsReplaced: { fl: false, fr: false, rl: false, rr: false },
    },
    doorService,
    targetPaint,
    engineRunning: false,
    liftIndex: null,
    parkSlot,
    tested: false,
  };

  return {
    id: `ord_${Date.now()}_${orderCounter++}`,
    customerName: rand(CUSTOMER_NAMES),
    vehicle,
    orderType,
    title,
    description,
    budget: laborPay + 350,
    laborPay,
    deadlineDay: day + randInt(2, 4),
    patience: 100,
    ratingEstimate: 5,
    status: 'waiting',
    assignedEmployeeId: null,
    assignedProgress: 0,
    createdDay: day,
  };
}
