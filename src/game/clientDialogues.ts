import { CustomerOrder, OrderType, SubsystemKey } from './types';

export type CutsceneScenario =
  | 'door_crash'
  | 'brake_skid'
  | 'tire_blowout'
  | 'engine_steam'
  | 'battery_dead'
  | 'pothole_hit'
  | 'exhaust_smoke'
  | 'paint_scratch'
  | 'aero_clip'
  | 'general_service';

export type CutsceneMood = 'day' | 'dusk' | 'night' | 'rain';

export interface ClientReplyOption {
  id: string;
  label: string;
  response: string;
  revealClue?: boolean;
  boostPatience: number;
  tipBonus?: number;
}

export interface ClientDialogueScript {
  scenario: CutsceneScenario;
  mood: CutsceneMood;
  cutsceneTitle: string;
  cutsceneSfx: 'crash' | 'skid' | 'steam' | 'spark' | 'thud' | 'pop';
  impactAt: number; // normalized 0..1 when SFX & shake trigger
  durationMs: number;
  captions: { from: number; to: number; text: string }[];
  clientMoodLabel: string;
  clientTone: 'upset' | 'worried' | 'annoyed' | 'excited' | 'calm';
  openingLine: string;
  clueLine: string;
  replies: ClientReplyOption[];
}

function resolveScenario(order: CustomerOrder): {
  scenario: CutsceneScenario;
  mood: CutsceneMood;
  cutsceneTitle: string;
  cutsceneSfx: ClientDialogueScript['cutsceneSfx'];
  impactAt: number;
} {
  const ot: OrderType = order.orderType;
  if (ot === 'door_replace' || order.vehicle.doorService?.damaged) {
    return {
      scenario: 'door_crash',
      mood: 'dusk',
      cutsceneTitle: 'Боковой удар на перекрёстке',
      cutsceneSfx: 'crash',
      impactAt: 0.44,
    };
  }
  if (ot === 'brake_service' || ot === 'hypercar_carbon_brakes') {
    return {
      scenario: 'brake_skid',
      mood: 'day',
      cutsceneTitle: 'Экстренное торможение перед переходом',
      cutsceneSfx: 'skid',
      impactAt: 0.34,
    };
  }
  if (ot === 'tires_service') {
    return {
      scenario: 'tire_blowout',
      mood: 'day',
      cutsceneTitle: 'Прокол и разрыв шины на трассе',
      cutsceneSfx: 'pop',
      impactAt: 0.42,
    };
  }
  if (
    ot === 'cooling_service' ||
    ot === 'engine_diag' ||
    ot === 'turbo_tune' ||
    ot === 'twin_turbo_build' ||
    ot === 'v12_overhaul' ||
    ot === 'ac_recharge'
  ) {
    return {
      scenario: 'engine_steam',
      mood: 'day',
      cutsceneTitle: 'Перегрев и пар из-под капота',
      cutsceneSfx: 'steam',
      impactAt: 0.36,
    };
  }
  if (
    ot === 'battery_replace' ||
    ot === 'electronics_diag' ||
    ot === 'alternator_fail' ||
    ot === 'headlight_restore'
  ) {
    return {
      scenario: 'battery_dead',
      mood: 'rain',
      cutsceneTitle: 'Сбой электрики в дождливый вечер',
      cutsceneSfx: 'spark',
      impactAt: 0.46,
    };
  }
  if (
    ot === 'suspension_repair' ||
    ot === 'steering_rack' ||
    ot === 'offroad_lift' ||
    ot === 'rally_prep'
  ) {
    return {
      scenario: 'pothole_hit',
      mood: 'dusk',
      cutsceneTitle: 'Удар в глубокую яму на скорости',
      cutsceneSfx: 'thud',
      impactAt: 0.44,
    };
  }
  if (ot === 'transmission_service' || ot === 'clutch_slip' || ot === 'exhaust_leak') {
    return {
      scenario: 'exhaust_smoke',
      mood: 'dusk',
      cutsceneTitle: 'Рывки и хлопки на подъёме',
      cutsceneSfx: 'pop',
      impactAt: 0.38,
    };
  }
  if (
    ot === 'paint_job' ||
    ot === 'body_restoration' ||
    ot === 'rust_weld' ||
    ot === 'vip_detailing' ||
    ot === 'ceramic_concours'
  ) {
    return {
      scenario: 'paint_scratch',
      mood: 'day',
      cutsceneTitle: 'Притёртость на тесной парковке',
      cutsceneSfx: 'skid',
      impactAt: 0.42,
    };
  }
  if (ot === 'carbon_aero_kit') {
    return {
      scenario: 'aero_clip',
      mood: 'day',
      cutsceneTitle: 'Контакт с поребриком на повороте',
      cutsceneSfx: 'crash',
      impactAt: 0.42,
    };
  }
  return {
    scenario: 'general_service',
    mood: 'day',
    cutsceneTitle: 'Дорога в сервис',
    cutsceneSfx: 'thud',
    impactAt: 0.5,
  };
}

function buildClueLine(order: CustomerOrder): string {
  const v = order.vehicle;
  const parts: string[] = [];

  const hidden = (Object.keys(v.subsystems) as SubsystemKey[]).filter(
    (k) => v.subsystems[k].targetFault && v.subsystems[k].isHidden && !v.subsystems[k].diagnosed
  );
  if (hidden.length > 0) {
    parts.push(`Ещё, кажется, что-то не так с узлом «${v.subsystems[hidden[0]].label}» — проверьте его обязательно.`);
  }
  if (v.oilService.requiredOilItemId === 'oil_sport_10w60') {
    parts.push('В этот мотор я всегда лью спортивное масло 10W-60, обычное не подойдёт.');
  }
  if (v.oilService.airFilterNeeded && !v.oilService.airFilterReplaced) {
    parts.push('Воздушный фильтр давно не менял — мотор стал заметно хуже тянуть.');
  }
  if (v.doorService?.damaged) {
    parts.push('Удар пришёлся ровно в водительскую дверь — петли повело, лучше сразу заменить её целиком.');
  }
  if (v.targetPaint && !v.targetPaint.painted) {
    parts.push(`Очень хочу перекрасить кузов в оттенок «${v.targetPaint.name}».`);
  }
  if (parts.length === 0) {
    const mainFault = (Object.keys(v.subsystems) as SubsystemKey[]).find(
      (k) => v.subsystems[k].targetFault && !v.subsystems[k].repaired
    );
    if (mainFault) {
      parts.push(`Симптомы начались резко: ${v.subsystems[mainFault].faultDescription.toLowerCase()}.`);
    } else {
      parts.push('Плановое обслуживание, но хочу убедиться, что всё работает как часы.');
    }
  }
  return parts.join(' ');
}

export function buildClientDialogue(order: CustomerOrder): ClientDialogueScript {
  const meta = resolveScenario(order);
  const carName = `${order.vehicle.brand} ${order.vehicle.model}`;
  const clueLine = buildClueLine(order);

  const scenarioCopy: Record<
    CutsceneScenario,
    {
      captions: { from: number; to: number; text: string }[];
      moodLabel: string;
      tone: ClientDialogueScript['clientTone'];
      opening: string;
      reassureResp: string;
    }
  > = {
    door_crash: {
      captions: [
        { from: 0, to: 0.36, text: `Еду спокойно домой на ${carName}...` },
        { from: 0.36, to: 0.68, text: 'Вдруг из двора вылетает другая машина — прямо в бок!' },
        { from: 0.68, to: 1, text: 'Дверь замята, замок еле закрывается. Пришлось ехать к вам.' },
      ],
      moodLabel: 'В шоке после ДТП',
      tone: 'upset',
      opening: `Здравствуйте! У меня просто нет слов — со второстепенной вылетела машина и врезалась прямо в водительскую дверь моего ${carName}. Слава богу, сам цел.`,
      reassureResp: 'Спасибо, успокоили! Если всё аккуратно выставите по зазорам — обязательно оставлю щедрые чаевые.',
    },
    brake_skid: {
      captions: [
        { from: 0, to: 0.3, text: 'Светофор впереди резко мигает зелёным...' },
        { from: 0.3, to: 0.68, text: 'Жму на тормоз — дикий скрежет, машина клюёт носом и едва останавливается!' },
        { from: 0.68, to: 1, text: 'Тормозной путь стал в два раза длиннее.' },
      ],
      moodLabel: 'Напуган',
      tone: 'worried',
      opening: `Добрый день! Чуть не попал в аварию на ${carName}: ударил по тормозам, а там скрежет и искры. Ездить так страшно, посмотрите срочно!`,
      reassureResp: 'Отлично, безопасность — главное. Я вам доверяю, сделайте на совесть!',
    },
    tire_blowout: {
      captions: [
        { from: 0, to: 0.35, text: 'Выехал на объездную, скорость около 90...' },
        { from: 0.35, to: 0.7, text: 'Хлопок! Машину повело в сторону, колесо спустило мгновенно!' },
        { from: 0.7, to: 1, text: 'Еле удержал руль и дополз до ближайшего сервиса.' },
      ],
      moodLabel: 'На нервах',
      tone: 'worried',
      opening: `Привет! На трассе налетел на какой-то острый обломок — колесо рвануло с таким хлопком, что ${carName} едва не унесло в отбойник. Нужен новый комплект шин.`,
      reassureResp: 'Огромное спасибо, что взялись быстро. После замены сразу спокойнее будет ездить.',
    },
    engine_steam: {
      captions: [
        { from: 0, to: 0.32, text: 'Вроде бы обычная поездка по городу...' },
        { from: 0.32, to: 0.7, text: 'Внезапно стрелка температуры в красной зоне — из-под капота валит пар!' },
        { from: 0.7, to: 1, text: 'Пришлось срочно глушить мотор и вызывать эвакуатор.' },
      ],
      moodLabel: 'Обеспокоен',
      tone: 'worried',
      opening: `Здравствуйте! С моим ${carName} беда — прямо на ходу под капотом зашипело, повалил густой пар и загорелась лампа перегрева. Боюсь, как бы двигатель не заклинило.`,
      reassureResp: 'Фух, вы меня обнадёжили. Проверьте всё тщательно, я готов подождать.',
    },
    battery_dead: {
      captions: [
        { from: 0, to: 0.38, text: 'Вечер, дождь. Сажусь в машину и поворачиваю ключ...' },
        { from: 0.38, to: 0.72, text: 'Фары моргнули пару раз, под капотом щёлкнуло и всё погасло!' },
        { from: 0.72, to: 1, text: 'Даже аварийка еле мигает — электрика совсем сдохла.' },
      ],
      moodLabel: 'Раздражён',
      tone: 'annoyed',
      opening: `Добрый вечер. Весь день дела, дождь льёт, а мой ${carName} просто отказался заводиться: моргнули фары, щёлкнуло реле — и тишина.`,
      reassureResp: 'Спасибо, буду очень признателен! Если заведётся с пол-оборота — я ваш постоянный клиент.',
    },
    pothole_hit: {
      captions: [
        { from: 0, to: 0.36, text: 'Поворачивал на тёмную улицу после дождя...' },
        { from: 0.36, to: 0.72, text: 'Огромная яма под лужей — глухой удар до отбойников!' },
        { from: 0.72, to: 1, text: 'Теперь руль уводит, а подвеска стучит на каждой кочке.' },
      ],
      moodLabel: 'Злится на дороги',
      tone: 'annoyed',
      opening: `Приветствую! Влетел в здоровую яму на скорости — ${carName} подбросило так, что зубы щёлкнули. После этого появился противный стук в ходовой.`,
      reassureResp: 'Вот это деловой подход! С меня отличный отзыв и бонус, если вернёте прежнюю мягкость хода.',
    },
    exhaust_smoke: {
      captions: [
        { from: 0, to: 0.33, text: 'Начинаю разгон в горку, переключаю передачу...' },
        { from: 0.33, to: 0.72, text: 'Бах! Хлопок из выхлопа, чёрный дым и сильные рывки!' },
        { from: 0.72, to: 1, text: 'Машина дёргается и теряет тягу.' },
      ],
      moodLabel: 'Встревожен',
      tone: 'worried',
      opening: `Здравствуйте! С ${carName} какая-то чертовщина: при разгоне начались рывки, громкие хлопки сзади и шлейф чёрного дыма.`,
      reassureResp: 'Здорово, что знаете, где искать причину. Сделайте, чтобы работало мягко и ровно!',
    },
    paint_scratch: {
      captions: [
        { from: 0, to: 0.35, text: 'Выезжал с тесной парковки у торгового центра...' },
        { from: 0.35, to: 0.7, text: 'Мимо пронеслись и сильно притёрли борт — до самого грунта!' },
        { from: 0.7, to: 1, text: 'Теперь стыдно даже выезжать — хочется обновить кузов.' },
      ],
      moodLabel: 'Расстроен',
      tone: 'annoyed',
      opening: `Привет! На парковке неприятная история — сильно притёрли кузов ${carName}. Раз уж загонять к вам, давайте заодно приведём ЛКП в идеальный вид.`,
      reassureResp: 'Класс! Обожаю, когда машина сияет как новая из салона. Жду не дождусь результата!',
    },
    aero_clip: {
      captions: [
        { from: 0, to: 0.36, text: 'Закладывал быстрый поворот на трек-дне...' },
        { from: 0.36, to: 0.7, text: 'Чуть широко вышел и жёстко задел поребрик передним сплиттером!' },
        { from: 0.7, to: 1, text: 'Посыпались искры, пора ставить новый обвес.' },
      ],
      moodLabel: 'Азартный',
      tone: 'excited',
      opening: `Йоу! На треке слегка переборщил с углом входа — чиркнул сплиттером по поребрику. ${carName} достойна свежего карбонового комплекта!`,
      reassureResp: 'Красавчик! Если посадите всё чётко, я ещё и друзей из автоклуба приведу.',
    },
    general_service: {
      captions: [
        { from: 0, to: 0.4, text: `Еду на ${carName} по городским делам...` },
        { from: 0.4, to: 0.78, text: 'На приборке загорелось напоминание о сервисе и замене масла.' },
        { from: 0.78, to: 1, text: 'Не стал тянуть — сразу заехал к вам в бокс.' },
      ],
      moodLabel: 'Спокоен',
      tone: 'calm',
      opening: `Здравствуйте! Подошёл срок обслуживания моего ${carName}. Решил не откладывать, чтобы машина и дальше не подводила.`,
      reassureResp: 'Приятно иметь дело с профессионалами! Спокойно работайте, я никуда не спешу.',
    },
  };

  const c = scenarioCopy[meta.scenario];

  return {
    scenario: meta.scenario,
    mood: meta.mood,
    cutsceneTitle: meta.cutsceneTitle,
    cutsceneSfx: meta.cutsceneSfx,
    impactAt: meta.impactAt,
    durationMs: 4600,
    captions: c.captions,
    clientMoodLabel: c.moodLabel,
    clientTone: c.tone,
    openingLine: c.opening,
    clueLine,
    replies: [
      {
        id: 'ask_details',
        label: 'Уточнить симптомы и скрытые жалобы',
        response: clueLine,
        revealClue: true,
        boostPatience: 8,
      },
      {
        id: 'reassure',
        label: 'Успокоить и пообещать идеальный ремонт',
        response: c.reassureResp,
        boostPatience: 14,
        tipBonus: 45,
      },
      {
        id: 'check_extra',
        label: 'Спросить, не замечали ли других проблем?',
        response: `${clueLine} Хорошо, что спросили — мало кто вообще уточняет детали до ремонта!`,
        revealClue: true,
        boostPatience: 10,
        tipBonus: 20,
      },
    ],
  };
}
