import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Hand,
  RotateCcw,
  RotateCw,
  ShoppingCart,
  Sparkles,
  Wrench,
  X,
} from 'lucide-react';
import { GameEngine } from '../game/GameEngine';
import { SHOP_ITEMS } from '../game/catalog';
import {
  GameUISnapshot,
  ManualRepairKind,
  ManualRepairTarget,
  RepairStepStage,
  SubsystemKey,
  WheelCorner,
} from '../game/types';

interface ManualRepairModalProps {
  snap: GameUISnapshot;
  engine: GameEngine;
}

interface BoltSpec {
  id: string;
  label: string;
  x: number; // SVG 0..420
  y: number; // SVG 0..300
  size?: number;
  kind?: 'hex' | 'clamp' | 'nut' | 'torx';
}

interface PartRepairSpec {
  title: string;
  subtitle: string;
  toolLabel: string;
  requiredItemId?: string;
  partLabel: string;
  bolts: BoltSpec[];
  removeOnly?: boolean;
  installOnly?: boolean;
  oilDrainMode?: boolean;
  oilFilterMode?: boolean;
}

type WorkbenchPhase = 'unbolt' | 'remove' | 'install' | 'tighten' | 'done';

const CORNER_LABEL: Record<WheelCorner, string> = {
  fl: 'ПЛ',
  fr: 'ПП',
  rl: 'ЗЛ',
  rr: 'ЗП',
};

function getRepairSpec(
  kind: ManualRepairKind,
  corner: WheelCorner | undefined,
  subItemId: string | undefined,
  wheelRemoved: boolean,
  paintHex: string
): { spec: PartRepairSpec; accentHex: string } {
  switch (kind) {
    case 'door':
      return {
        accentHex: paintHex || '#3b82f6',
        spec: {
          title: 'Водительская дверь',
          subtitle: 'Открутите петли и замок → снимите помятую дверь → навесьте новую → затяните болты',
          toolLabel: 'Ключ на 13 мм',
          requiredItemId: 'door_panel_std',
          partLabel: 'Новая дверь автомобиля',
          bolts: [
            { id: 'h1', label: 'В. петля 1', x: 112, y: 88, size: 13 },
            { id: 'h2', label: 'В. петля 2', x: 112, y: 116, size: 13 },
            { id: 'h3', label: 'Н. петля 1', x: 112, y: 204, size: 13 },
            { id: 'h4', label: 'Н. петля 2', x: 112, y: 232, size: 13 },
            { id: 'latch', label: 'Фиксатор замка', x: 306, y: 174, size: 13, kind: 'torx' },
          ],
        },
      };
    case 'cooling':
      return {
        accentHex: '#38bdf8',
        spec: {
          title: 'Радиатор охлаждения',
          subtitle: 'Ослабьте хомуты и крепления → выньте старый радиатор → поставьте новый → затяните винты',
          toolLabel: 'Ключ на 10 мм + отвёртка',
          requiredItemId: subItemId || 'cooling_radiator',
          partLabel: 'Новый радиатор',
          bolts: [
            { id: 'm1', label: 'Кронштейн ВЛ', x: 96, y: 66, size: 13 },
            { id: 'm2', label: 'Кронштейн ВП', x: 324, y: 66, size: 13 },
            { id: 'm3', label: 'Кронштейн НЛ', x: 96, y: 236, size: 13 },
            { id: 'm4', label: 'Кронштейн НП', x: 324, y: 236, size: 13 },
            { id: 'hc1', label: 'Верхний хомут', x: 132, y: 84, size: 14, kind: 'clamp' },
            { id: 'hc2', label: 'Нижний хомут', x: 288, y: 218, size: 14, kind: 'clamp' },
          ],
        },
      };
    case 'battery':
      return {
        accentHex: '#f59e0b',
        spec: {
          title: 'Аккумулятор 12V',
          subtitle: 'Снимите клеммы (−/+) и прижимную планку → замените АКБ → затяните гайки',
          toolLabel: 'Ключ на 10 мм',
          requiredItemId: subItemId || 'battery_12v',
          partLabel: 'Аккумулятор 12V',
          bolts: [
            { id: 'neg', label: 'Клемма (−)', x: 142, y: 98, size: 14, kind: 'nut' },
            { id: 'pos', label: 'Клемма (+)', x: 278, y: 98, size: 14, kind: 'nut' },
            { id: 'b1', label: 'Планка Л', x: 108, y: 214, size: 13 },
            { id: 'b2', label: 'Планка П', x: 312, y: 214, size: 13 },
          ],
        },
      };
    case 'engine':
      return {
        accentHex: '#ef4444',
        spec: {
          title: 'Двигатель / ГБЦ',
          subtitle: 'Открутите болты клапанной крышки → снимите старый узел → поставьте ремкомплект → протяните болты',
          toolLabel: 'Динамометрический ключ',
          requiredItemId: subItemId || 'engine_tune_kit',
          partLabel: 'Ремкомплект двигателя',
          bolts: [
            { id: 'e1', label: 'Болт 1', x: 120, y: 88, size: 12 },
            { id: 'e2', label: 'Болт 2', x: 210, y: 88, size: 12 },
            { id: 'e3', label: 'Болт 3', x: 300, y: 88, size: 12 },
            { id: 'e4', label: 'Болт 4', x: 120, y: 214, size: 12 },
            { id: 'e5', label: 'Болт 5', x: 210, y: 214, size: 12 },
            { id: 'e6', label: 'Болт 6', x: 300, y: 214, size: 12 },
          ],
        },
      };
    case 'suspension':
      return {
        accentHex: '#f97316',
        spec: {
          title: 'Амортизационная стойка',
          subtitle: 'Открутите верхнюю опору и нижний кулак → снимите стойку → поставьте новую → затяните гайки',
          toolLabel: 'Головка 17 мм',
          requiredItemId: subItemId || 'suspension_coilover',
          partLabel: 'Новая стойка подвески',
          bolts: [
            { id: 's1', label: 'Опора 1', x: 176, y: 58, size: 12, kind: 'nut' },
            { id: 's2', label: 'Опора 2', x: 210, y: 50, size: 12, kind: 'nut' },
            { id: 's3', label: 'Опора 3', x: 244, y: 58, size: 12, kind: 'nut' },
            { id: 's4', label: 'Кулак В', x: 196, y: 222, size: 14 },
            { id: 's5', label: 'Кулак Н', x: 196, y: 252, size: 14 },
          ],
        },
      };
    case 'transmission':
      return {
        accentHex: '#a855f7',
        spec: {
          title: 'КПП / Сцепление',
          subtitle: 'Открутите болты картера → снимите изношенный блок → установите новый → затяните по кругу',
          toolLabel: 'Гайковёрт + 15 мм',
          requiredItemId: subItemId || 'transmission_kit',
          partLabel: 'Комплект сцепления / КПП',
          bolts: [
            { id: 't1', label: 'Картер 1', x: 210, y: 66, size: 12 },
            { id: 't2', label: 'Картер 2', x: 292, y: 112, size: 12 },
            { id: 't3', label: 'Картер 3', x: 292, y: 196, size: 12 },
            { id: 't4', label: 'Картер 4', x: 210, y: 242, size: 12 },
            { id: 't5', label: 'Картер 5', x: 128, y: 196, size: 12 },
            { id: 't6', label: 'Картер 6', x: 128, y: 112, size: 12 },
          ],
        },
      };
    case 'electronics':
      return {
        accentHex: '#22d3ee',
        spec: {
          title: 'Блок ЭБУ / Электроника',
          subtitle: 'Выкрутите винты Torx → отключите и снимите старый блок → установите новый → закрутите винты',
          toolLabel: 'Отвёртка Torx T20',
          requiredItemId: subItemId || 'ecu_module',
          partLabel: 'Модуль ЭБУ',
          bolts: [
            { id: 'el1', label: 'Винт ВЛ', x: 128, y: 92, size: 12, kind: 'torx' },
            { id: 'el2', label: 'Винт ВП', x: 292, y: 92, size: 12, kind: 'torx' },
            { id: 'el3', label: 'Винт НЛ', x: 128, y: 208, size: 12, kind: 'torx' },
            { id: 'el4', label: 'Винт НП', x: 292, y: 208, size: 12, kind: 'torx' },
          ],
        },
      };
    case 'body':
      return {
        accentHex: paintHex || '#eab308',
        spec: {
          title: 'Кузовная панель',
          subtitle: 'Открутите крепёж крыла → снимите повреждённую деталь → поставьте новую → затяните болты',
          toolLabel: 'Ключ на 10 мм',
          requiredItemId: subItemId || 'body_panel_kit',
          partLabel: 'Кузовной комплект',
          bolts: [
            { id: 'bp1', label: 'Верх 1', x: 124, y: 82, size: 12 },
            { id: 'bp2', label: 'Верх 2', x: 210, y: 82, size: 12 },
            { id: 'bp3', label: 'Верх 3', x: 296, y: 82, size: 12 },
            { id: 'bp4', label: 'Низ 1', x: 146, y: 222, size: 12 },
            { id: 'bp5', label: 'Низ 2', x: 274, y: 222, size: 12 },
          ],
        },
      };
    case 'brake': {
      const cName = corner ? CORNER_LABEL[corner] : 'ПЛ';
      const isDisc = subItemId === 'brake_disc_set';
      return {
        accentHex: '#ef4444',
        spec: {
          title: isDisc ? `Тормозной диск (${cName})` : `Тормозные колодки (${cName})`,
          subtitle: isDisc
            ? 'Открутите направляющие суппорта → снимите изношенный диск → поставьте вентилируемый → затяните болты'
            : 'Открутите направляющие суппорта → выньте старые колодки → вставьте новые → затяните болты',
          toolLabel: 'Шестигранник 7 мм',
          requiredItemId: isDisc ? 'brake_disc_set' : 'brake_pads_set',
          partLabel: isDisc ? 'Вентилируемый тормозной диск' : 'Тормозные колодки',
          bolts: [
            { id: 'cb1', label: 'Верхняя направл.', x: 272, y: 102, size: 14 },
            { id: 'cb2', label: 'Нижняя направл.', x: 272, y: 198, size: 14 },
          ],
        },
      };
    }
    case 'tires':
    case 'wheel': {
      const cName = corner ? CORNER_LABEL[corner] : 'ПЛ';
      const starBolts: BoltSpec[] = [0, 1, 2, 3, 4].map((i) => {
        const a = -Math.PI / 2 + (i * Math.PI * 2) / 5;
        return {
          id: `lug_${i}`,
          label: `Гайка ${i + 1}`,
          x: Math.round(210 + Math.cos(a) * 44),
          y: Math.round(150 + Math.sin(a) * 44),
          size: 13,
          kind: 'nut',
        };
      });
      if (kind === 'tires') {
        return {
          accentHex: '#38bdf8',
          spec: {
            title: `Замена шин (${cName})`,
            subtitle: 'Открутите 5 гаек → снимите изношенное колесо → поставьте новое → затяните крест-накрест',
            toolLabel: 'Гайковёрт 19 мм',
            requiredItemId: subItemId || 'tire_allseason',
            partLabel: 'Комплект шин',
            bolts: starBolts,
          },
        };
      }
      return {
        accentHex: '#38bdf8',
        spec: {
          title: wheelRemoved ? `Установка колеса (${cName})` : `Снятие колеса (${cName})`,
          subtitle: wheelRemoved
            ? 'Установите колесо на шпильки ступицы → затяните все 5 гаек'
            : 'Открутите все 5 колёсных гаек → снимите колесо со ступицы',
          toolLabel: 'Гайковёрт 19 мм',
          partLabel: wheelRemoved ? `Колесо (${cName})` : `Колесо (${cName})`,
          bolts: starBolts,
          removeOnly: !wheelRemoved,
          installOnly: wheelRemoved,
        },
      };
    }
    case 'oil_pan':
      return {
        accentHex: '#f59e0b',
        spec: {
          title: 'Слив старого масла',
          subtitle: 'Выкрутите сливную пробку картера и дождитесь полного слива отработки в поддон',
          toolLabel: 'Ключ на 17 мм',
          partLabel: 'Сливная пробка',
          oilDrainMode: true,
          bolts: [{ id: 'drain', label: 'Сливная пробка', x: 210, y: 152, size: 22 }],
        },
      };
    case 'oil_filter':
      return {
        accentHex: '#f59e0b',
        spec: {
          title: 'Масляный фильтр',
          subtitle: 'Открутите старый фильтр → снимите его → поставьте новый фильтр и затяните вручную',
          toolLabel: 'Съёмник фильтра',
          requiredItemId: 'filter_oil_std',
          partLabel: 'Масляный фильтр',
          oilFilterMode: true,
          bolts: [{ id: 'filt', label: 'Резьба фильтра', x: 210, y: 150, size: 22, kind: 'clamp' }],
        },
      };
    case 'air_filter':
      return {
        accentHex: '#38bdf8',
        spec: {
          title: 'Воздушный фильтр AirGuard',
          subtitle: 'Отщёлкните 4 фиксатора короба → выньте грязный фильтр → вставьте новый → затяните фиксаторы',
          toolLabel: 'Отвёртка / клипсы',
          requiredItemId: 'filter_air_std',
          partLabel: 'Воздушный фильтр AirGuard',
          bolts: [
            { id: 'af1', label: 'Клипса 1', x: 112, y: 86, size: 13, kind: 'clamp' },
            { id: 'af2', label: 'Клипса 2', x: 308, y: 86, size: 13, kind: 'clamp' },
            { id: 'af3', label: 'Клипса 3', x: 112, y: 214, size: 13, kind: 'clamp' },
            { id: 'af4', label: 'Клипса 4', x: 308, y: 214, size: 13, kind: 'clamp' },
          ],
        },
      };
  }
}

export function ManualRepairModal({ snap, engine }: ManualRepairModalProps) {
  const target: ManualRepairTarget | null = snap.manualRepairTarget;
  const order = target ? snap.orders.find((o) => o.vehicle.id === target.vehicleId) : undefined;
  const v = order?.vehicle;

  const subKey: SubsystemKey | null =
    target && target.kind === 'brake'
      ? 'brakes'
      : target && !['door', 'wheel', 'oil_pan', 'oil_filter', 'air_filter'].includes(target.kind)
      ? (target.kind as SubsystemKey)
      : null;

  const sub = v && subKey ? v.subsystems[subKey] : undefined;
  const corner = target?.corner ?? 'fl';
  const wheelRemoved = v ? Boolean(v.brakeService.wheelRemoved[corner]) : false;

  const { spec, accentHex } = useMemo(
    () =>
      getRepairSpec(
        target?.kind ?? 'cooling',
        target?.corner,
        sub?.requiredItemId,
        wheelRemoved,
        v?.color ?? '#3b82f6'
      ),
    [target?.kind, target?.corner, sub?.requiredItemId, wheelRemoved, v?.color]
  );

  // Determine initial phase from the real persisted VehicleInstance stage
  const getInitialPhase = (): WorkbenchPhase => {
    if (!target || !v) return 'unbolt';
    if (target.kind === 'wheel') {
      return wheelRemoved ? 'install' : v.brakeService.wheelLoosened?.[corner] ? 'remove' : 'unbolt';
    }
    if (target.kind === 'oil_pan') {
      return v.oilService.oldOilDrained ? 'done' : 'unbolt';
    }
    if (target.kind === 'oil_filter') {
      return v.oilService.filterReplaced ? 'done' : 'unbolt';
    }
    if (target.kind === 'air_filter') {
      return v.oilService.airFilterReplaced ? 'done' : 'unbolt';
    }
    if (target.kind === 'brake') {
      if (v.brakeService.padsReplaced[corner] && v.brakeService.caliperAssembled?.[corner]) return 'done';
      if (v.brakeService.padsReplaced[corner]) return 'tighten';
      if (v.brakeService.padsRemoved?.[corner]) return 'install';
      return 'unbolt';
    }
    const stage: RepairStepStage =
      target.kind === 'door' ? v.doorService?.stage ?? 'idle' : sub?.stepStage ?? 'idle';
    if (stage === 'verified') return 'done';
    if (stage === 'installed') return 'tighten';
    if (stage === 'removed') return 'install';
    if (stage === 'unbolted') return 'remove';
    return 'unbolt';
  };

  const sessionKey = target ? `${target.vehicleId}|${target.kind}|${target.corner ?? ''}` : '';
  const [phase, setPhase] = useState<WorkbenchPhase>('unbolt');
  const [boltProgress, setBoltProgress] = useState<Record<string, number>>({});
  // boltProgress[id]: 0 = tight (installed), 100 = fully unscrewed (in tray)
  const [activeBoltId, setActiveBoltId] = useState<string | null>(null);
  const [wrenchSpin, setWrenchSpin] = useState(0);
  const [sparks, setSparks] = useState<{ id: number; x: number; y: number }[]>([]);
  const [oilPouring, setOilPouring] = useState(false);

  // Drag state for removing old part / installing new part
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [dragOffset, setDragOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [draggingMode, setDraggingMode] = useState<'none' | 'remove' | 'install'>('none');
  const dragStartRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const holdTimerRef = useRef<number | null>(null);
  const sparkIdRef = useRef(0);
  const phaseTransitionedRef = useRef(false);

  // Initialize cleanly whenever a new repair target opens
  useEffect(() => {
    if (!target || !v) return;
    phaseTransitionedRef.current = false;
    const init = getInitialPhase();
    setPhase(init);
    setDragOffset({ x: 0, y: 0 });
    setDraggingMode('none');
    setActiveBoltId(null);
    setOilPouring(false);
    const map: Record<string, number> = {};
    spec.bolts.forEach((b) => {
      map[b.id] = init === 'unbolt' ? 0 : init === 'remove' || init === 'install' || init === 'tighten' ? 100 : 0;
    });
    setBoltProgress(map);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionKey]);

  // Close cleanly on Esc
  useEffect(() => {
    if (!target) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        e.stopPropagation();
        engine.closeManualRepair();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [target, engine]);

  useEffect(() => {
    return () => {
      if (holdTimerRef.current !== null) window.clearInterval(holdTimerRef.current);
    };
  }, []);

  if (!target || !order || !v) return null;

  const shopItem = spec.requiredItemId
    ? SHOP_ITEMS.find((i) => i.id === spec.requiredItemId)
    : undefined;
  const stockCount = spec.requiredItemId ? snap.inventory[spec.requiredItemId] || 0 : 1;
  const alreadyPaidBrake =
    target.kind === 'brake' && Object.values(v.brakeService.padsReplaced).some(Boolean);
  const hasStock = !spec.requiredItemId || stockCount > 0 || alreadyPaidBrake;

  const spawnSpark = (x: number, y: number) => {
    sparkIdRef.current += 1;
    const id = sparkIdRef.current;
    setSparks((prev) => [...prev.slice(-5), { id, x, y }]);
    window.setTimeout(() => {
      setSparks((prev) => prev.filter((s) => s.id !== id));
    }, 340);
  };

  const triggerBoltAdvance = (bolt: BoltSpec, mode: 'unbolt' | 'tighten', stepAmount: number) => {
    setActiveBoltId(bolt.id);
    setWrenchSpin((s) => s + (mode === 'unbolt' ? -55 : 55));

    setBoltProgress((prev) => {
      const cur = prev[bolt.id] ?? (mode === 'unbolt' ? 0 : 100);
      const next =
        mode === 'unbolt'
          ? Math.min(100, cur + stepAmount)
          : Math.max(0, cur - stepAmount);
      if (next === cur) return prev;

      const updated = { ...prev, [bolt.id]: next };
      const justFinished = mode === 'unbolt' ? next >= 100 && cur < 100 : next <= 0 && cur > 0;
      if (justFinished) {
        engine.playWrenchSound();
        spawnSpark(bolt.x, bolt.y);
      }

      // Check if ALL bolts finished!
      const allDone = spec.bolts.every((b) =>
        mode === 'unbolt' ? (updated[b.id] ?? 0) >= 100 : (updated[b.id] ?? 100) <= 0
      );
      if (allDone && !phaseTransitionedRef.current) {
        phaseTransitionedRef.current = true;
        window.setTimeout(() => {
          if (holdTimerRef.current !== null) {
            window.clearInterval(holdTimerRef.current);
            holdTimerRef.current = null;
          }
          setActiveBoltId(null);
          if (mode === 'unbolt') {
            if (spec.oilDrainMode) {
              setOilPouring(true);
              engine.syncManualRepairStage(target, 'verified');
              window.setTimeout(() => {
                setPhase('done');
              }, 1150);
            } else {
              engine.syncManualRepairStage(target, 'unbolted');
              phaseTransitionedRef.current = false;
              setPhase('remove');
            }
          } else {
            engine.syncManualRepairStage(target, 'verified');
            setPhase('done');
          }
        }, 180);
      }
      return updated;
    });
  };

  const handleBoltPointerDown = (bolt: BoltSpec, e: React.PointerEvent) => {
    e.stopPropagation();
    const mode = phase === 'unbolt' ? 'unbolt' : phase === 'tighten' ? 'tighten' : null;
    if (!mode) return;
    const val = boltProgress[bolt.id] ?? (mode === 'unbolt' ? 0 : 100);
    if ((mode === 'unbolt' && val >= 100) || (mode === 'tighten' && val <= 0)) return;

    // Immediate crisp bite on press + smooth continuous turn while held
    engine.playClickSound();
    triggerBoltAdvance(bolt, mode, 34);

    if (holdTimerRef.current !== null) window.clearInterval(holdTimerRef.current);
    holdTimerRef.current = window.setInterval(() => {
      triggerBoltAdvance(bolt, mode, 24);
    }, 90);
  };

  const stopBoltHold = () => {
    if (holdTimerRef.current !== null) {
      window.clearInterval(holdTimerRef.current);
      holdTimerRef.current = null;
    }
  };

  const handleRemoveComplete = () => {
    const ok = engine.syncManualRepairStage(target, 'removed');
    if (!ok) return;
    setDragOffset({ x: 0, y: 0 });
    setDraggingMode('none');
    if (spec.removeOnly) {
      setPhase('done');
    } else {
      setPhase('install');
    }
  };

  const handleInstallComplete = () => {
    if (!hasStock) {
      engine.playErrorSound();
      return;
    }
    const ok = engine.syncManualRepairStage(target, 'installed');
    if (!ok) return;
    setDragOffset({ x: 0, y: 0 });
    setDraggingMode('none');
    // Put all bolts ready to be tightened (100 = waiting in tray)
    const tray: Record<string, number> = {};
    spec.bolts.forEach((b) => (tray[b.id] = 100));
    setBoltProgress(tray);
    phaseTransitionedRef.current = false;
    setPhase('tighten');
  };

  // Drag handlers for removing old part / dragging in new part
  const onPartPointerDown = (mode: 'remove' | 'install', e: React.PointerEvent) => {
    if (phase !== mode) return;
    if (mode === 'install' && !hasStock) {
      engine.playErrorSound();
      return;
    }
    e.stopPropagation();
    (e.currentTarget as Element).setPointerCapture(e.pointerId);
    setDraggingMode(mode);
    dragStartRef.current = { x: e.clientX, y: e.clientY };
  };

  const onWorkbenchPointerMove = (e: React.PointerEvent) => {
    if (draggingMode === 'none') return;
    const dx = e.clientX - dragStartRef.current.x;
    const dy = e.clientY - dragStartRef.current.y;
    setDragOffset({ x: dx, y: dy });
  };

  const onWorkbenchPointerUp = () => {
    if (draggingMode === 'none') return;
    const dist = Math.hypot(dragOffset.x, dragOffset.y);
    if (draggingMode === 'remove' && dist > 85) {
      handleRemoveComplete();
      return;
    }
    if (draggingMode === 'install' && dist > 75) {
      handleInstallComplete();
      return;
    }
    setDraggingMode('none');
    setDragOffset({ x: 0, y: 0 });
  };

  // Compute counters
  const unscrewedCount = spec.bolts.filter((b) => (boltProgress[b.id] ?? 0) >= 100).length;
  const tightenedCount = spec.bolts.filter((b) => (boltProgress[b.id] ?? 100) <= 0).length;
  const totalBolts = spec.bolts.length;

  // Step indicator
  const stepIndex =
    phase === 'unbolt' ? 1 : phase === 'remove' ? 2 : phase === 'install' ? 3 : phase === 'tighten' ? 4 : 4;

  const phasePrompt =
    phase === 'unbolt'
      ? `Открутите все винты / болты (${unscrewedCount}/${totalBolts}) — нажимайте или удерживайте`
      : phase === 'remove'
      ? 'Потяните старую деталь в сторону или нажмите кнопку «Снять деталь»'
      : phase === 'install'
      ? hasStock
        ? 'Перетащите новую деталь в рамку или нажмите «Установить деталь»'
        : `Нет запчасти на складе: ${shopItem?.name ?? spec.partLabel}`
      : phase === 'tighten'
      ? `Закрутите все винты обратно (${tightenedCount}/${totalBolts}) — до зелёной фиксации`
      : 'Готово! Деталь установлена и проверена.';

  // Draw realistic custom SVG artwork for each car assembly
  const renderAssemblyGraphic = (mode: 'old' | 'empty' | 'new') => {
    const isOld = mode === 'old';
    const isEmpty = mode === 'empty';
    const dim = isEmpty ? 0.22 : 1;

    switch (target.kind) {
      case 'door':
        return (
          <g opacity={dim}>
            {/* Car door frame cutout */}
            <path
              d="M98,64 L276,64 L322,126 L322,248 L98,248 Z"
              fill={isEmpty ? '#0f172a' : isOld ? '#334155' : accentHex}
              stroke={isEmpty ? '#f59e0b' : '#cbd5e1'}
              strokeWidth={isEmpty ? 3 : 2.5}
              strokeDasharray={isEmpty ? '9 7' : undefined}
            />
            {!isEmpty && (
              <>
                {/* Door window */}
                <path
                  d="M118,78 L266,78 L302,126 L118,126 Z"
                  fill={isOld ? '#1e293b' : '#0b2239'}
                  stroke="#94a3b8"
                  strokeWidth="2"
                />
                {/* Side mirror */}
                <rect x="278" y="114" width="28" height="18" rx="6" fill={isOld ? '#475569' : accentHex} stroke="#e2e8f0" strokeWidth="1.5" />
                {/* Handle */}
                <rect x="136" y="164" width="38" height="10" rx="4" fill="#cbd5e1" />
                {/* Dent/scratch scars on old door */}
                {isOld && (
                  <>
                    <path d="M188,154 L256,196 L218,214" fill="none" stroke="#94a3b8" strokeWidth="3.5" opacity="0.65" />
                    <path d="M196,172 L264,210" fill="none" stroke="#0f172a" strokeWidth="4" opacity="0.55" />
                    <ellipse cx="232" cy="186" rx="34" ry="22" fill="#0f172a" opacity="0.28" />
                  </>
                )}
                {/* Hinges */}
                <rect x="96" y="80" width="28" height="44" rx="4" fill="#475569" stroke="#cbd5e1" strokeWidth="1.5" />
                <rect x="96" y="196" width="28" height="44" rx="4" fill="#475569" stroke="#cbd5e1" strokeWidth="1.5" />
                {/* Gloss sheen on new door */}
                {!isOld && (
                  <path d="M126,144 L296,144 L280,156 L126,156 Z" fill="rgba(255,255,255,0.22)" />
                )}
              </>
            )}
          </g>
        );
      case 'cooling':
        return (
          <g opacity={dim}>
            {/* Mounting bay */}
            <rect
              x="82"
              y="54"
              width="256"
              height="194"
              rx="10"
              fill={isEmpty ? '#0f172a' : isOld ? '#1e293b' : '#cbd5e1'}
              stroke={isEmpty ? '#38bdf8' : '#94a3b8'}
              strokeWidth={isEmpty ? 3 : 2.5}
              strokeDasharray={isEmpty ? '9 7' : undefined}
            />
            {!isEmpty && (
              <>
                {/* Aluminum core fins */}
                <rect x="108" y="82" width="204" height="138" rx="4" fill={isOld ? '#2d3748' : '#94a3b8'} />
                {Array.from({ length: 12 }).map((_, i) => (
                  <line
                    key={i}
                    x1={116}
                    y1={92 + i * 11}
                    x2={304}
                    y2={92 + i * 11}
                    stroke={isOld ? '#1a202c' : '#475569'}
                    strokeWidth="2.5"
                  />
                ))}
                {/* Side plastic tanks */}
                <rect x="86" y="60" width="26" height="182" rx="5" fill="#111827" />
                <rect x="308" y="60" width="26" height="182" rx="5" fill="#111827" />
                {/* Upper & lower coolant hoses */}
                <rect x="112" y="72" width="38" height="24" rx="6" fill="#0f172a" stroke="#64748b" strokeWidth="1.5" />
                <rect x="270" y="206" width="38" height="24" rx="6" fill="#0f172a" stroke="#64748b" strokeWidth="1.5" />
                {/* Coolant leak stain on old radiator */}
                {isOld && (
                  <>
                    <path d="M162,126 Q180,154 166,188 Q194,168 188,124 Z" fill="#22c55e" opacity="0.52" />
                    <path d="M236,158 Q250,188 238,216" fill="none" stroke="#4ade80" strokeWidth="5" opacity="0.48" />
                  </>
                )}
                {/* Radiator cap */}
                <rect x="262" y="42" width="34" height="14" rx="3" fill={isOld ? '#64748b' : '#f59e0b'} />
              </>
            )}
          </g>
        );
      case 'battery':
        return (
          <g opacity={dim}>
            <rect
              x="98"
              y="76"
              width="224"
              height="156"
              rx="10"
              fill={isEmpty ? '#0f172a' : isOld ? '#1f242d' : '#182230'}
              stroke={isEmpty ? '#f59e0b' : isOld ? '#64748b' : '#38bdf8'}
              strokeWidth={isEmpty ? 3 : 2.5}
              strokeDasharray={isEmpty ? '9 7' : undefined}
            />
            {!isEmpty && (
              <>
                <rect x="98" y="76" width="224" height="36" rx="8" fill={isOld ? '#334155' : '#0f172a'} />
                {/* Terminal posts */}
                <circle cx="142" cy="98" r="18" fill="#1e293b" stroke="#60a5fa" strokeWidth="3" />
                <text x="142" y="103" textAnchor="middle" fill="#60a5fa" fontSize="18" fontWeight="bold">−</text>
                <circle cx="278" cy="98" r="18" fill="#1e293b" stroke="#ef4444" strokeWidth="3" />
                <text x="278" y="103" textAnchor="middle" fill="#ef4444" fontSize="18" fontWeight="bold">+</text>
                {/* Label */}
                <rect x="132" y="132" width="156" height="62" rx="6" fill={isOld ? '#475569' : '#f59e0b'} opacity={isOld ? 0.45 : 0.92} />
                <text x="210" y="160" textAnchor="middle" fill="#0f172a" fontSize="20" fontWeight="800">12V · 72Ah</text>
                <text x="210" y="182" textAnchor="middle" fill="#0f172a" fontSize="11" fontWeight="700">
                  {isOld ? 'ОКИСЛЕН · РАЗРЯЖЕН' : 'НОВЫЙ АКБ · AGM'}
                </text>
                {/* Hold-down strap */}
                <rect x="92" y="206" width="236" height="16" rx="4" fill="#64748b" opacity="0.8" />
              </>
            )}
          </g>
        );
      case 'brake':
        return (
          <g opacity={dim}>
            {/* Drilled steel rotor */}
            <circle cx="188" cy="150" r="102" fill="#64748b" stroke="#94a3b8" strokeWidth="4" />
            <circle cx="188" cy="150" r="46" fill="#1e293b" stroke="#475569" strokeWidth="3" />
            {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => {
              const a = (i * Math.PI * 2) / 8;
              return (
                <circle
                  key={i}
                  cx={188 + Math.cos(a) * 76}
                  cy={150 + Math.sin(a) * 76}
                  r="4.5"
                  fill="#0f172a"
                />
              );
            })}
            {/* Caliper housing */}
            <path
              d="M238,76 Q306,150 238,224 L212,202 Q256,150 212,98 Z"
              fill={isEmpty ? '#0f172a' : isOld ? '#4b5563' : '#dc2626'}
              stroke={isEmpty ? '#ef4444' : '#e2e8f0'}
              strokeWidth={isEmpty ? 3 : 2}
              strokeDasharray={isEmpty ? '8 6' : undefined}
            />
            {!isEmpty && (
              <rect
                x="232"
                y="118"
                width="20"
                height="64"
                rx="4"
                fill={isOld ? '#292524' : '#facc15'}
                stroke="#0f172a"
                strokeWidth="2"
              />
            )}
          </g>
        );
      case 'wheel':
      case 'tires':
        return (
          <g opacity={dim}>
            {isEmpty ? (
              <>
                {/* Bare hub with 5 studs */}
                <circle cx="210" cy="150" r="98" fill="none" stroke="#38bdf8" strokeWidth="3" strokeDasharray="10 8" />
                <circle cx="210" cy="150" r="68" fill="#1e293b" stroke="#64748b" strokeWidth="3" />
                <circle cx="210" cy="150" r="24" fill="#0f172a" stroke="#94a3b8" strokeWidth="2" />
              </>
            ) : (
              <>
                {/* Rubber tire */}
                <circle cx="210" cy="150" r="108" fill="#111827" stroke={isOld ? '#374151' : '#475569'} strokeWidth="6" />
                {/* Alloy rim */}
                <circle cx="210" cy="150" r="72" fill={isOld ? '#4b5563' : '#cbd5e1'} stroke="#1e293b" strokeWidth="3" />
                {[0, 1, 2, 3, 4].map((i) => {
                  const a = -Math.PI / 2 + (i * Math.PI * 2) / 5;
                  return (
                    <line
                      key={i}
                      x1="210"
                      y1="150"
                      x2={210 + Math.cos(a) * 68}
                      y2={150 + Math.sin(a) * 68}
                      stroke={isOld ? '#1f2937' : '#334155'}
                      strokeWidth="12"
                      strokeLinecap="round"
                    />
                  );
                })}
                <circle cx="210" cy="150" r="20" fill="#0f172a" stroke="#94a3b8" strokeWidth="2" />
              </>
            )}
          </g>
        );
      case 'oil_pan':
        return (
          <g>
            {/* Blue steel oil pan */}
            <rect x="86" y="72" width="248" height="148" rx="22" fill="#1e3a8a" stroke="#60a5fa" strokeWidth="3" />
            <rect x="112" y="96" width="196" height="100" rx="14" fill="#172554" stroke="#3b82f6" strokeWidth="2" />
            {/* Oil stream into drain pan */}
            {oilPouring && (
              <path
                d="M198,162 Q208,220 202,294 L218,294 Q216,220 222,162 Z"
                fill="#78350f"
                className="animate-pulse"
              />
            )}
            <rect x="138" y="266" width="144" height="24" rx="8" fill="#0f172a" stroke="#475569" strokeWidth="2" />
            <text x="210" y="282" textAnchor="middle" fill="#cbd5e1" fontSize="11" fontWeight="700">
              {oilPouring ? 'СЛИВ МАСЛА...' : 'ПОДДОН ДЛЯ ОТРАБОТКИ'}
            </text>
          </g>
        );
      case 'oil_filter':
        return (
          <g opacity={dim}>
            <circle
              cx="210"
              cy="150"
              r="76"
              fill={isEmpty ? '#0f172a' : isOld ? '#334155' : '#0ea5e9'}
              stroke={isEmpty ? '#f59e0b' : '#e2e8f0'}
              strokeWidth={isEmpty ? 3 : 3}
              strokeDasharray={isEmpty ? '9 7' : undefined}
            />
            {!isEmpty && (
              <>
                <circle cx="210" cy="150" r="56" fill="none" stroke="rgba(255,255,255,0.28)" strokeWidth="3" />
                <text x="210" y="122" textAnchor="middle" fill="#f8fafc" fontSize="12" fontWeight="700">
                  {isOld ? 'СТАРЫЙ ФИЛЬТР' : 'НОВЫЙ ФИЛЬТР'}
                </text>
              </>
            )}
          </g>
        );
      case 'air_filter':
        return (
          <g opacity={dim}>
            <rect
              x="104"
              y="78"
              width="212"
              height="144"
              rx="12"
              fill={isEmpty ? '#0f172a' : '#1e293b'}
              stroke={isEmpty ? '#38bdf8' : '#94a3b8'}
              strokeWidth="3"
              strokeDasharray={isEmpty ? '9 7' : undefined}
            />
            {!isEmpty && (
              <>
                <rect
                  x="126"
                  y="98"
                  width="168"
                  height="104"
                  rx="6"
                  fill={isOld ? '#57534e' : '#f1f5f9'}
                  stroke={isOld ? '#44403c' : '#38bdf8'}
                  strokeWidth="2.5"
                />
                {[0, 1, 2, 3, 4, 5, 6, 7].map((i) => (
                  <line
                    key={i}
                    x1={142 + i * 20}
                    y1="102"
                    x2={142 + i * 20}
                    y2="198"
                    stroke={isOld ? '#292524' : '#cbd5e1'}
                    strokeWidth="3"
                  />
                ))}
                <text x="210" y="154" textAnchor="middle" fill={isOld ? '#f5f5f4' : '#0f172a'} fontSize="11" fontWeight="700">
                  {isOld ? 'ЗАГРЯЗНЁН' : 'AIRGUARD НОВЫЙ'}
                </text>
              </>
            )}
          </g>
        );
      case 'suspension':
        return (
          <g opacity={dim}>
            {/* Top mount plate */}
            <ellipse cx="210" cy="56" rx="58" ry="18" fill={isEmpty ? '#0f172a' : '#334155'} stroke={isEmpty ? '#f97316' : '#cbd5e1'} strokeWidth="2.5" strokeDasharray={isEmpty ? '7 6' : undefined} />
            {!isEmpty && (
              <>
                {/* Shock piston tube */}
                <rect x="196" y="68" width="28" height="196" rx="6" fill={isOld ? '#475569' : '#dc2626'} stroke="#cbd5e1" strokeWidth="2" />
                {/* Coil spring */}
                {[0, 1, 2, 3, 4].map((i) => (
                  <path
                    key={i}
                    d={`M166,${90 + i * 24} L254,${102 + i * 24}`}
                    stroke={isOld ? '#334155' : '#f59e0b'}
                    strokeWidth="12"
                    strokeLinecap="round"
                  />
                ))}
                {/* Lower knuckle bracket */}
                <rect x="174" y="208" width="44" height="60" rx="6" fill="#475569" stroke="#cbd5e1" strokeWidth="2" />
              </>
            )}
          </g>
        );
      default:
        // Engine / Transmission / Electronics / Body panel
        return (
          <g opacity={dim}>
            <rect
              x="98"
              y="66"
              width="224"
              height="168"
              rx="14"
              fill={isEmpty ? '#0f172a' : isOld ? '#2d3748' : '#1e293b'}
              stroke={isEmpty ? accentHex : isOld ? '#64748b' : accentHex}
              strokeWidth={isEmpty ? 3 : 3}
              strokeDasharray={isEmpty ? '9 7' : undefined}
            />
            {!isEmpty && (
              <>
                <rect x="128" y="102" width="164" height="96" rx="8" fill={isOld ? '#111827' : '#0f172a'} stroke={isOld ? '#475569' : accentHex} strokeWidth="2" />
                {[0, 1, 2, 3].map((i) => (
                  <rect
                    key={i}
                    x={142 + i * 36}
                    y={118}
                    width="24"
                    height="64"
                    rx="4"
                    fill={isOld ? '#374151' : '#334155'}
                  />
                ))}
                <text x="210" y="156" textAnchor="middle" fill={isOld ? '#94a3b8' : '#f8fafc'} fontSize="13" fontWeight="800">
                  {isOld ? 'ИЗНОШЕННЫЙ УЗЕЛ' : 'НОВАЯ ДЕТАЛЬ'}
                </text>
              </>
            )}
          </g>
        );
    }
  };

  // Interactive hex/nut/torx/clamp bolt renderer
  const renderBolt = (bolt: BoltSpec) => {
    const progress = boltProgress[bolt.id] ?? (phase === 'unbolt' ? 0 : 100);
    // 0 = fully tight, 100 = fully unscrewed
    const r = bolt.size ?? 13;
    const isUnbolting = phase === 'unbolt';
    const isTightening = phase === 'tighten';
    const isInteractive =
      (isUnbolting && progress < 100) || (isTightening && progress > 0);
    const doneInPhase = isUnbolting ? progress >= 100 : isTightening ? progress <= 0 : true;
    const ringPct = isUnbolting ? progress : isTightening ? 100 - progress : 100;
    const circ = 2 * Math.PI * (r + 7);
    const isActive = activeBoltId === bolt.id;
    const spinDeg = progress * 5.4;

    if (phase === 'remove' || phase === 'install') return null;

    return (
      <g
        key={bolt.id}
        transform={`translate(${bolt.x}, ${bolt.y})`}
        onPointerDown={(e) => handleBoltPointerDown(bolt, e)}
        className={isInteractive ? 'cursor-pointer select-none' : 'pointer-events-none'}
        style={{ touchAction: 'none' }}
      >
        {/* Subtle pulsing hint ring for next available bolts */}
        {isInteractive && (
          <circle
            r={r + 12}
            fill="none"
            stroke={isUnbolting ? '#f59e0b' : '#38bdf8'}
            strokeWidth="2"
            opacity="0.45"
            className="animate-pulse"
          />
        )}

        {/* Progress ring */}
        <circle r={r + 7} fill="rgba(10,14,22,0.72)" stroke="rgba(255,255,255,0.16)" strokeWidth="3.5" />
        <circle
          r={r + 7}
          fill="none"
          stroke={doneInPhase ? '#22c55e' : isUnbolting ? '#f59e0b' : '#38bdf8'}
          strokeWidth="3.5"
          strokeDasharray={circ}
          strokeDashoffset={circ * (1 - ringPct / 100)}
          transform="rotate(-90)"
        />

        {/* Threaded hole behind bolt */}
        <circle r={r * 0.55} fill="#090d14" />

        {/* Bolt head (shrinks/fades neatly once popped out into tray) */}
        <g
          transform={`rotate(${spinDeg}) scale(${isUnbolting ? 1 - (progress / 100) * 0.25 : 0.78 + ((100 - progress) / 100) * 0.22})`}
          opacity={isUnbolting && progress >= 100 ? 0.25 : 1}
        >
          {bolt.kind === 'clamp' ? (
            <>
              <rect x={-r} y={-r * 0.45} width={r * 2} height={r * 0.9} rx="3" fill="#cbd5e1" stroke="#334155" strokeWidth="2" />
              <line x1={-r * 0.6} y1={0} x2={r * 0.6} y2={0} stroke="#0f172a" strokeWidth="3" />
            </>
          ) : (
            <>
              <polygon
                points={[0, 1, 2, 3, 4, 5]
                  .map((k) => {
                    const a = (k * Math.PI) / 3;
                    return `${Math.cos(a) * r},${Math.sin(a) * r}`;
                  })
                  .join(' ')}
                fill={doneInPhase && isTightening ? '#86efac' : '#e2e8f0'}
                stroke="#334155"
                strokeWidth="2"
              />
              <circle
                r={r * 0.42}
                fill={bolt.kind === 'torx' ? '#0f172a' : '#64748b'}
              />
            </>
          )}
        </g>

        {/* Animated chrome wrench silhouette when turning this bolt */}
        {isActive && isInteractive && (
          <g transform={`rotate(${wrenchSpin}) translate(${r + 22}, 0)`} pointerEvents="none">
            <rect x="-18" y="-5" width="46" height="10" rx="4" fill="#cbd5e1" stroke="#0f172a" strokeWidth="1.5" />
            <circle cx="-18" cy="0" r="10" fill="none" stroke="#e2e8f0" strokeWidth="4" />
          </g>
        )}

        {/* Crisp tooltip label beneath bolt */}
        <text
          y={r + 22}
          textAnchor="middle"
          fill="#cbd5e1"
          fontSize="9.5"
          fontWeight="600"
          pointerEvents="none"
        >
          {bolt.label}
        </text>
      </g>
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/72 backdrop-blur-sm p-4 pointer-events-auto"
      onPointerUp={() => {
        stopBoltHold();
        onWorkbenchPointerUp();
      }}
      onPointerMove={onWorkbenchPointerMove}
      onClick={(e) => e.stopPropagation()}
    >
      <div className="w-full max-w-[780px] rounded-2xl bg-[#0e131b] border border-white/18 shadow-2xl overflow-hidden flex flex-col">
        {/* Header */}
        <div className="px-5 py-3.5 bg-[#151c28] border-b border-white/10 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-amber-500/20 border border-amber-400/40 flex items-center justify-center shrink-0">
              <Wrench className="w-5 h-5 text-amber-400" />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-mono text-amber-400 truncate">
                {v.brand} {v.model} · {spec.toolLabel}
              </div>
              <h2 className="font-display text-xl font-bold text-white truncate">
                {spec.title}
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <div className="hidden sm:flex items-center gap-1.5 text-[11px] font-mono">
              {[
                { n: 1, label: 'Открутить' },
                { n: 2, label: 'Снять' },
                { n: 3, label: 'Поставить' },
                { n: 4, label: 'Закрутить' },
              ].map((s) => (
                <span
                  key={s.n}
                  className={`px-2 py-0.5 rounded border ${
                    phase === 'done' || s.n < stepIndex
                      ? 'bg-emerald-500/20 border-emerald-400/40 text-emerald-300'
                      : s.n === stepIndex
                      ? 'bg-amber-500/25 border-amber-400 text-amber-200 font-bold'
                      : 'bg-white/5 border-white/10 text-slate-400'
                  }`}
                >
                  {s.n}
                </span>
              ))}
            </div>
            <button
              onClick={() => engine.closeManualRepair()}
              className="p-2 rounded-lg hover:bg-white/10 text-slate-300 cursor-pointer"
              title="Закрыть (Esc)"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Instruction strip */}
        <div
          className={`px-5 py-2.5 text-xs font-medium flex items-center justify-between gap-3 border-b border-white/10 ${
            phase === 'done'
              ? 'bg-emerald-950/50 text-emerald-300'
              : phase === 'unbolt'
              ? 'bg-amber-950/35 text-amber-200'
              : phase === 'tighten'
              ? 'bg-sky-950/40 text-sky-200'
              : 'bg-[#121822] text-slate-200'
          }`}
        >
          <div className="flex items-center gap-2">
            {phase === 'unbolt' && <RotateCcw className="w-4 h-4 text-amber-400 shrink-0" />}
            {phase === 'tighten' && <RotateCw className="w-4 h-4 text-sky-400 shrink-0" />}
            {(phase === 'remove' || phase === 'install') && (
              <Hand className="w-4 h-4 text-amber-400 shrink-0" />
            )}
            {phase === 'done' && <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />}
            <span>{phasePrompt}</span>
          </div>
          {spec.requiredItemId && (
            <span className="font-mono text-[11px] text-slate-300 shrink-0">
              Склад: <b className={hasStock ? 'text-emerald-400' : 'text-red-400'}>{stockCount}</b>
            </span>
          )}
        </div>

        {/* Main Workbench Stage */}
        <div className="grid grid-cols-1 md:grid-cols-[1fr_210px] gap-4 p-5 bg-[#0a0f16]">
          {/* Interactive SVG Assembly Canvas */}
          <div className="relative rounded-xl bg-[radial-gradient(circle_at_50%_35%,#1b2535_0%,#0c1118_78%)] border border-white/12 overflow-hidden select-none">
            <svg
              ref={svgRef}
              viewBox="0 0 420 300"
              className="w-full h-[300px] sm:h-[330px] block"
              style={{ touchAction: 'none' }}
            >
              {/* Subtle workshop pegboard grid */}
              <defs>
                <pattern id="wbGrid" width="24" height="24" patternUnits="userSpaceOnUse">
                  <path d="M24 0 L0 0 0 24" fill="none" stroke="rgba(148,163,184,0.08)" strokeWidth="1" />
                </pattern>
              </defs>
              <rect width="420" height="300" fill="url(#wbGrid)" />

              {/* Base slot outline when removing or installing */}
              {(phase === 'remove' || phase === 'install') && renderAssemblyGraphic('empty')}

              {/* Movable part when removing old part */}
              {phase === 'remove' && (
                <g
                  transform={`translate(${dragOffset.x * 0.65}, ${dragOffset.y * 0.65})`}
                  onPointerDown={(e) => onPartPointerDown('remove', e)}
                  className="cursor-grab active:cursor-grabbing"
                >
                  {renderAssemblyGraphic('old')}
                </g>
              )}

              {/* Fixed old part while unbolting */}
              {phase === 'unbolt' && renderAssemblyGraphic('old')}

              {/* Fixed new part while tightening or done */}
              {(phase === 'tighten' || phase === 'done') && renderAssemblyGraphic('new')}

              {/* Draggable ghost preview when dragging new part in */}
              {phase === 'install' && draggingMode === 'install' && (
                <g
                  transform={`translate(${165 + dragOffset.x * 0.65}, ${dragOffset.y * 0.65})`}
                  pointerEvents="none"
                  opacity="0.92"
                >
                  {renderAssemblyGraphic('new')}
                </g>
              )}

              {/* Interactive bolts */}
              {spec.bolts.map(renderBolt)}

              {/* Spark bursts when bolts break loose / lock tight */}
              {sparks.map((sp) => (
                <g key={sp.id} transform={`translate(${sp.x}, ${sp.y})`} pointerEvents="none">
                  {[0, 1, 2, 3, 4, 5].map((k) => {
                    const a = (k * Math.PI) / 3 + 0.3;
                    return (
                      <line
                        key={k}
                        x1={Math.cos(a) * 10}
                        y1={Math.sin(a) * 10}
                        x2={Math.cos(a) * 24}
                        y2={Math.sin(a) * 24}
                        stroke="#facc15"
                        strokeWidth="2.5"
                        strokeLinecap="round"
                      />
                    );
                  })}
                </g>
              ))}
            </svg>

            {/* Quick action overlay hint at bottom of SVG */}
            {phase === 'remove' && (
              <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex items-center gap-2">
                <button
                  onClick={handleRemoveComplete}
                  className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs shadow-lg cursor-pointer"
                >
                  Снять старую деталь
                </button>
              </div>
            )}
            {phase === 'install' && (
              <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex items-center gap-2">
                {hasStock ? (
                  <button
                    onClick={handleInstallComplete}
                    className="px-4 py-2 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-xs shadow-lg cursor-pointer"
                  >
                    Установить новую деталь
                  </button>
                ) : shopItem ? (
                  <button
                    onClick={() => engine.buyShopItem(shopItem.id, 1, true)}
                    className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs shadow-lg cursor-pointer"
                  >
                    <ShoppingCart className="w-3.5 h-3.5" /> Купить {shopItem.name} (${shopItem.price})
                  </button>
                ) : null}
              </div>
            )}
            {phase === 'done' && (
              <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex items-center gap-2">
                <button
                  onClick={() => engine.closeManualRepair()}
                  className="flex items-center gap-1.5 px-5 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs shadow-lg cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" /> Готово — к машине
                </button>
              </div>
            )}
          </div>

          {/* Right Sidebar: Magnetic Bolt Tray + New Part Shelf */}
          <div className="flex flex-col gap-3">
            {/* Magnetic bolt tray */}
            <div className="p-3 rounded-xl bg-[#131a24] border border-white/10 space-y-2">
              <div className="flex items-center justify-between text-[11px] font-mono">
                <span className="text-slate-300 font-semibold">Лоток для болтов</span>
                <span className="text-amber-400 font-bold">
                  {unscrewedCount}/{totalBolts}
                </span>
              </div>
              <div className="min-h-[64px] rounded-lg bg-[#0b1017] border border-white/10 p-2 flex flex-wrap gap-1.5 items-center content-center">
                {spec.bolts.map((b) => {
                  const inTray = (boltProgress[b.id] ?? 0) >= 100;
                  return (
                    <div
                      key={b.id}
                      title={b.label}
                      className={`w-7 h-7 rounded-full flex items-center justify-center border text-[10px] font-mono font-bold transition-all ${
                        inTray
                          ? 'bg-slate-300 text-slate-900 border-amber-400 scale-100'
                          : 'bg-white/5 text-slate-600 border-dashed border-white/15 scale-90'
                      }`}
                    >
                      {inTray ? '⬡' : '·'}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Replacement part shelf (drag source during install phase) */}
            {!spec.removeOnly && !spec.oilDrainMode && (
              <div
                onPointerDown={(e) => onPartPointerDown('install', e)}
                className={`p-3 rounded-xl border space-y-2 transition-colors ${
                  phase === 'install' && hasStock
                    ? 'bg-sky-950/35 border-sky-400/60 cursor-grab active:cursor-grabbing shadow-md'
                    : 'bg-[#131a24] border-white/10'
                }`}
              >
                <div className="text-[11px] font-mono font-semibold text-slate-300">
                  Новая запчасть
                </div>
                <div className="text-xs font-bold text-white leading-snug">
                  {shopItem?.name ?? spec.partLabel}
                </div>
                <div className="text-[11px] font-mono text-slate-400">
                  {hasStock
                    ? phase === 'install'
                      ? 'Потяните влево на машину →'
                      : `В наличии: ${stockCount} шт.`
                    : 'Нет на складе'}
                </div>
                {!hasStock && shopItem && (
                  <button
                    onClick={() => engine.buyShopItem(shopItem.id, 1, true)}
                    className="w-full flex items-center justify-center gap-1.5 py-1.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-[11px] cursor-pointer"
                  >
                    <ShoppingCart className="w-3 h-3" /> Купить (${shopItem.price})
                  </button>
                )}
              </div>
            )}

            {/* Quick status note */}
            <div className="mt-auto p-3 rounded-xl bg-[#131a24] border border-white/10 text-[11px] text-slate-400 leading-snug">
              {spec.subtitle}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
