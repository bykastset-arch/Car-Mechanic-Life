import {
  ArrowDownToLine,
  ArrowUpFromLine,
  Car,
  CheckCircle2,
  Cpu,
  DoorOpen,
  Droplets,
  Eye,
  HelpCircle,
  MessageSquare,
  MousePointerClick,
  Paintbrush,
  Play,
  ShoppingCart,
  Wrench,
  X,
} from 'lucide-react';
import { GameEngine } from '../game/GameEngine';
import { PAINT_PALETTE, SHOP_ITEMS, TOOL_ITEMS } from '../game/catalog';
import { GameUISnapshot, SubsystemKey, WheelCorner } from '../game/types';

interface RepairDrawerProps {
  snap: GameUISnapshot;
  engine: GameEngine;
  onOpenDiagnostic: () => void;
  onOpenShop: () => void;
  onTalkToClient: (orderId: string) => void;
}

const WHEEL_NAMES: Record<WheelCorner, string> = {
  fl: 'ПЛ',
  fr: 'ПП',
  rl: 'ЗЛ',
  rr: 'ЗП',
};

const STAGE_ACTIONS: Record<string, { label: string; stepNum: number; tapHint: string }> = {
  idle: { label: 'Отключить крепления / клеммы', stepNum: 1, tapHint: 'Нажмите на деталь на машине (1/4)' },
  unbolted: { label: 'Снять неисправную деталь', stepNum: 2, tapHint: 'Нажмите на деталь на машине (2/4)' },
  removed: { label: 'Установить новую деталь', stepNum: 3, tapHint: 'Нажмите на пустое место (3/4)' },
  installed: { label: 'Проверить работу узла', stepNum: 4, tapHint: 'Нажмите на новую деталь (4/4)' },
};

const TIRE_STAGE_ACTIONS: Record<string, { label: string; stepNum: number; tapHint: string }> = {
  idle: { label: 'Ослабить гайки колеса', stepNum: 1, tapHint: 'Нажмите на любое колесо (1/4)' },
  unbolted: { label: 'Снять колесо', stepNum: 2, tapHint: 'Нажмите на ослабленное колесо (2/4)' },
  removed: { label: 'Установить новые шины', stepNum: 3, tapHint: 'Нажмите на кольцо колеса (3/4)' },
  installed: { label: 'Проверить новые шины', stepNum: 4, tapHint: 'Нажмите на новое колесо (4/4)' },
};

const DOOR_STAGE_ACTIONS: Record<string, { label: string; stepNum: number; tapHint: string }> = {
  idle: { label: 'Открутить петли водительской двери', stepNum: 1, tapHint: 'Нажмите на левую дверь (1/4)' },
  unbolted: { label: 'Снять помятую дверь', stepNum: 2, tapHint: 'Нажмите на левую дверь (2/4)' },
  removed: { label: 'Установить новую дверь в проём', stepNum: 3, tapHint: 'Нажмите на пустой проём (3/4)' },
  installed: { label: 'Проверить замок и зазоры двери', stepNum: 4, tapHint: 'Нажмите на новую дверь (4/4)' },
  verified: { label: 'Дверь заменена и проверена', stepNum: 4, tapHint: 'Готово' },
};

export function RepairDrawer({ snap, engine, onOpenDiagnostic, onOpenShop, onTalkToClient }: RepairDrawerProps) {
  const order = snap.orders.find((o) => o.vehicle.id === snap.inspectingVehicleId);
  if (!order) return null;

  const v = order.vehicle;
  const liftHeight = v.liftIndex !== null ? snap.liftHeights[v.liftIndex] || 0 : 0;
  const completion = engine.getOrderCompletionInfo(order);
  const needOil =
    order.orderType === 'oil_change' ||
    order.orderType === 'full_service' ||
    Boolean(v.oilService.requiredOilItemId);
  const needAirFilter = Boolean(v.oilService.airFilterNeeded);
  const needDoor = Boolean(v.doorService?.damaged);
  const needPaint = Boolean(v.targetPaint);
  const reqOilId = v.oilService.requiredOilItemId || 'oil_synthetic_5w30';
  const oilRequiresSport = reqOilId === 'oil_sport_10w60';
  const oilCount = oilRequiresSport
    ? snap.inventory['oil_sport_10w60'] || 0
    : (snap.inventory['oil_synthetic_5w30'] || 0) + (snap.inventory['oil_sport_10w60'] || 0);
  const filterCount = snap.inventory['filter_oil_std'] || 0;
  const airFilterCount = snap.inventory['filter_air_std'] || 0;
  const reqBrakeId = v.subsystems.brakes.requiredItemId || 'brake_pads_set';
  const brakeIsDisc = reqBrakeId === 'brake_disc_set';
  const brakePartCount = snap.inventory[reqBrakeId] || 0;
  const doorCount = snap.inventory['door_panel_std'] || 0;
  const paintCount = snap.inventory['paint_spray_kit'] || 0;

  const oilItem = SHOP_ITEMS.find((i) => i.id === reqOilId);
  const filterItem = SHOP_ITEMS.find((i) => i.id === 'filter_oil_std');
  const airFilterItem = SHOP_ITEMS.find((i) => i.id === 'filter_air_std');
  const brakeItem = SHOP_ITEMS.find((i) => i.id === reqBrakeId);
  const doorItem = SHOP_ITEMS.find((i) => i.id === 'door_panel_std');
  const paintItem = SHOP_ITEMS.find((i) => i.id === 'paint_spray_kit');

  // Overall repair progress bar calculation
  const targetFaults = (Object.keys(v.subsystems) as SubsystemKey[]).filter((k) => v.subsystems[k].targetFault);
  const totalTasks =
    (needOil ? 3 : 0) +
    (needAirFilter ? 1 : 0) +
    (needDoor ? 1 : 0) +
    (needPaint ? 1 : 0) +
    targetFaults.length;
  const doneTasks =
    (needOil
      ? (v.oilService.oldOilDrained ? 1 : 0) +
        (v.oilService.filterReplaced ? 1 : 0) +
        (v.oilService.newOilFilled ? 1 : 0)
      : 0) +
    (needAirFilter && v.oilService.airFilterReplaced ? 1 : 0) +
    (needDoor && v.doorService?.stage === 'verified' ? 1 : 0) +
    (needPaint && v.targetPaint?.painted ? 1 : 0) +
    targetFaults.filter((k) => v.subsystems[k].repaired || v.subsystems[k].condition >= 85).length;
  const pct = totalTasks === 0 ? 100 : Math.round((doneTasks / totalTasks) * 100);
  const hiddenCount = (Object.keys(v.subsystems) as SubsystemKey[]).filter(
    (k) => v.subsystems[k].isHidden && !v.subsystems[k].diagnosed
  ).length;

  const guidedSub =
    snap.guidedSubsystem &&
    snap.guidedSubsystem !== 'oil' &&
    snap.guidedSubsystem !== 'paint' &&
    snap.guidedSubsystem !== 'door'
      ? v.subsystems[snap.guidedSubsystem]
      : null;
  const guidedTool = guidedSub ? TOOL_ITEMS.find((t) => t.id === guidedSub.requiredToolId) : null;

  return (
    <div className="fixed top-20 right-4 bottom-24 z-20 w-[360px] max-w-[94vw] flex flex-col rounded-xl bg-[#0d1117]/95 border border-white/15 shadow-2xl overflow-hidden pointer-events-auto">
      {/* Header with progress bar */}
      <div className="px-4 py-3 border-b border-white/10 bg-[#141a24]">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="text-[11px] font-mono text-amber-400">
              {v.plate} · {v.year} г. · {(v.mileage / 1000).toFixed(0)} тыс. км
            </div>
            <h3 className="font-display text-xl font-bold text-white truncate">
              {v.brand} {v.model}
            </h3>
            <div className="text-xs text-slate-300 truncate">{order.title}</div>
          </div>
          <button
            onClick={() => engine.exitInspectMode()}
            className="p-1.5 rounded-md hover:bg-white/10 text-slate-300 cursor-pointer shrink-0"
            title="Выйти из осмотра (Esc)"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="mt-2.5">
          <div className="flex items-center justify-between text-[10px] font-mono text-slate-400 mb-1">
            <span>Прогресс ремонта</span>
            <span className={pct === 100 ? 'text-emerald-400 font-bold' : 'text-amber-400 font-bold'}>{pct}%</span>
          </div>
          <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
            <div
              className={`h-full transition-all duration-300 ${pct === 100 ? 'bg-emerald-500' : 'bg-amber-500'}`}
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>

        <button
          onClick={() => onTalkToClient(order.id)}
          className={`mt-2.5 w-full flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
            order.talkedToClient
              ? 'bg-[#1a2230] hover:bg-[#232e42] border-white/15 text-slate-200'
              : 'bg-amber-500/18 hover:bg-amber-500/28 border-amber-400/50 text-amber-200'
          }`}
        >
          <MessageSquare className="w-3.5 h-3.5" />
          <span>{order.talkedToClient ? `Разговор с ${order.customerName.split(' ')[0]} (повторить сцену)` : `Поговорить с клиентом (${order.customerName.split(' ')[0]})`}</span>
        </button>
      </div>

      {/* Scrollable interactive repair workflow */}
      <div className="flex-1 overflow-y-auto cml-scroll p-3.5 space-y-3.5">
        {/* Active Guided Instruction Card */}
        {snap.guidedSubsystem && (
          <div className="p-3 rounded-lg bg-amber-500/12 border border-amber-400/45 space-y-1.5">
            <div className="flex items-center justify-between">
              <div className="text-[11px] font-mono font-bold text-amber-300">
                ИНСТРУКЦИЯ ·{' '}
                {snap.guidedSubsystem === 'oil'
                  ? 'Замена масла'
                  : snap.guidedSubsystem === 'door'
                  ? 'Замена двери'
                  : snap.guidedSubsystem === 'paint'
                  ? 'Покраска кузова'
                  : guidedSub?.label}
              </div>
              <button
                onClick={() => engine.clearGuidance()}
                className="text-[10px] text-slate-300 hover:text-white cursor-pointer"
              >
                Скрыть
              </button>
            </div>
            {snap.guidedSubsystem === 'oil' ? (
              <div className="text-xs text-slate-200 leading-snug">
                Поднимите авто → слейте масло (подсвечен синий поддон) → замените фильтр → залейте свежее масло под капотом.
              </div>
            ) : snap.guidedSubsystem === 'door' ? (
              <div className="text-xs text-slate-200 leading-snug">
                1. Нажмите на помятую левую дверь → 2. Снимите её → 3. Нажмите на пустой проём (нужна новая дверь) → 4. Проверьте замок и зазоры.
              </div>
            ) : snap.guidedSubsystem === 'paint' ? (
              <div className="text-xs text-slate-200 leading-snug">
                Нажмите на кузов машины или выберите цвет клиента{' '}
                {v.targetPaint ? `«${v.targetPaint.name}»` : ''} в карточке покраски (нужен набор автоэмали).
              </div>
            ) : snap.guidedSubsystem === 'brakes' ? (
              <div className="text-xs text-slate-200 leading-snug">
                1. Ослабьте гайки → 2. Снимите колесо → 3. Снимите старые колодки → 4. Установите новые → 5. Соберите суппорт → 6. Поставьте колесо обратно.
              </div>
            ) : (
              <div className="space-y-1 text-xs text-slate-200 leading-snug">
                <div>{guidedSub?.faultDescription}</div>
                <div className="text-[11px] font-mono text-amber-300">
                  Инструмент: {guidedTool?.name || 'Набор ключей'} · Этап:{' '}
                  {STAGE_ACTIONS[guidedSub?.stepStage || 'idle']?.stepNum || 4}/4
                </div>
              </div>
            )}
          </div>
        )}

        {/* Camera Zones & Panels */}
        <div className="space-y-2">
          <div className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Зоны осмотра</div>
          <div className="grid grid-cols-5 gap-1">
            {[
              { id: 'overview', label: 'Обзор' },
              { id: 'engine', label: 'Капот' },
              { id: 'underbody', label: 'Днище' },
              { id: 'wheel_fl', label: 'Колёса' },
              { id: 'interior', label: 'Салон' },
            ].map((b) => (
              <button
                key={b.id}
                onClick={() =>
                  engine.focusInspectVehicle(
                    v.id,
                    b.id as 'overview' | 'engine' | 'underbody' | 'wheel_fl' | 'interior'
                  )
                }
                className={`py-1.5 rounded text-[11px] font-semibold border transition-colors cursor-pointer whitespace-nowrap ${
                  snap.inspectingFocus === b.id
                    ? 'bg-amber-500 text-slate-950 border-amber-400'
                    : 'bg-[#1a202c] text-slate-200 border-white/10 hover:bg-[#232b3a]'
                }`}
              >
                {b.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-3 gap-1.5">
            <button
              onClick={() => engine.toggleHood(v.id)}
              className="py-1.5 px-2 rounded-md bg-[#1a202c] hover:bg-[#242c3c] border border-white/10 text-[11px] font-medium text-slate-100 cursor-pointer whitespace-nowrap"
            >
              {v.hoodOpen ? 'Закр. капот' : 'Откр. капот'}
            </button>
            <button
              onClick={() => engine.toggleDoors(v.id)}
              className="py-1.5 px-2 rounded-md bg-[#1a202c] hover:bg-[#242c3c] border border-white/10 text-[11px] font-medium text-slate-100 cursor-pointer whitespace-nowrap"
            >
              {v.doorsOpen ? 'Закр. двери' : 'Откр. двери'}
            </button>
            <button
              onClick={() => engine.toggleTrunk(v.id)}
              className="py-1.5 px-2 rounded-md bg-[#1a202c] hover:bg-[#242c3c] border border-white/10 text-[11px] font-medium text-slate-100 cursor-pointer whitespace-nowrap"
            >
              {v.trunkOpen ? 'Закр. багаж.' : 'Откр. багаж.'}
            </button>
          </div>

          <div className="grid grid-cols-3 gap-1.5">
            {v.liftIndex !== null ? (
              <button
                onClick={() => engine.setLiftHeight(v.liftIndex!, liftHeight > 0.8 ? 0 : 1.65)}
                className="flex items-center justify-center gap-1 py-2 rounded-md bg-blue-600/25 hover:bg-blue-600/40 border border-blue-400/35 text-[11px] font-semibold text-blue-200 cursor-pointer whitespace-nowrap"
              >
                {liftHeight > 0.8 ? (
                  <>
                    <ArrowDownToLine className="w-3.5 h-3.5" /> Опустить
                  </>
                ) : (
                  <>
                    <ArrowUpFromLine className="w-3.5 h-3.5" /> Поднять
                  </>
                )}
              </button>
            ) : (
              <button
                disabled={!snap.shopOpen}
                onClick={() => engine.bringOrderToLift(order.id)}
                className={`py-2 rounded-md border text-[11px] font-semibold whitespace-nowrap ${
                  snap.shopOpen
                    ? 'bg-amber-500/20 hover:bg-amber-500/35 border-amber-400/40 text-amber-300 cursor-pointer'
                    : 'bg-slate-800/70 border-white/10 text-slate-400 cursor-not-allowed'
                }`}
              >
                {snap.shopOpen ? 'На подъёмник' : 'Закрыто до 05:00'}
              </button>
            )}
            <button
              onClick={onOpenDiagnostic}
              className="flex items-center justify-center gap-1 py-2 rounded-md bg-sky-600/25 hover:bg-sky-600/40 border border-sky-400/35 text-[11px] font-semibold text-sky-200 cursor-pointer whitespace-nowrap"
            >
              <Cpu className="w-3.5 h-3.5" /> OBD-II
            </button>
            <button
              onClick={() => engine.toggleTestDrive(v.id)}
              className="flex items-center justify-center gap-1 py-2 rounded-md bg-emerald-600/25 hover:bg-emerald-600/40 border border-emerald-400/35 text-[11px] font-semibold text-emerald-200 cursor-pointer whitespace-nowrap"
            >
              <Car className="w-3.5 h-3.5" /> Тест-драйв
            </button>
          </div>
        </div>

        {/* Multi-Step Oil Change Workflow */}
        {needOil && (
          <div className="p-3 rounded-lg bg-[#141a24] border border-white/10 space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-xs font-bold text-amber-400">
                <Droplets className="w-3.5 h-3.5" /> Замена масла
              </div>
              <button
                onClick={() => engine.guideToFault(v.id, 'oil')}
                className="text-[11px] text-sky-300 hover:underline flex items-center gap-1 cursor-pointer"
              >
                <HelpCircle className="w-3 h-3" /> Как исправить?
              </button>
            </div>
            <div className="flex items-center justify-between gap-2 flex-wrap text-[10px] font-mono text-slate-400">
              <span>
                {oilRequiresSport ? 'Нужно: 10W-60' : 'На складе: масло'} ({oilCount}) · фильтр ({filterCount})
              </span>
              <div className="flex items-center gap-2">
                {oilCount === 0 && (
                  <button
                    onClick={() => engine.buyShopItem(reqOilId, 1, true)}
                    className="text-amber-400 hover:underline cursor-pointer"
                  >
                    + {oilRequiresSport ? 'Масло 10W-60' : 'Масло'} (${oilItem?.price ?? (oilRequiresSport ? 85 : 45)})
                  </button>
                )}
                {filterCount === 0 && (
                  <button
                    onClick={() => engine.buyShopItem('filter_oil_std', 1, true)}
                    className="text-amber-400 hover:underline cursor-pointer"
                  >
                    + Фильтр (${filterItem?.price ?? 20})
                  </button>
                )}
              </div>
            </div>
            <div className="text-[11px] text-amber-300/90 flex items-center gap-1">
              <MousePointerClick className="w-3 h-3 shrink-0" />
              Нажимайте на детали на машине (поддон → фильтр → жёлтая пробка):
            </div>

            <div className="space-y-1.5">
              {[
                {
                  label: '1. Поддон — слить старое масло',
                  done: v.oilService.oldOilDrained,
                  focus: 'underbody' as const,
                  part: 'oil_pan',
                },
                {
                  label: '2. Фильтр — заменить масляный фильтр',
                  done: v.oilService.filterReplaced,
                  focus: 'underbody' as const,
                  part: 'oil_filter',
                },
                {
                  label: oilRequiresSport
                    ? '3. Горловина — залить гоночное масло 10W-60'
                    : '3. Горловина — залить свежее масло',
                  done: v.oilService.newOilFilled,
                  focus: 'engine' as const,
                  part: 'oil_cap',
                },
              ].map((step) => (
                <div
                  key={step.part}
                  className={`w-full py-1.5 px-2.5 rounded text-[11px] font-medium flex items-center justify-between gap-2 border ${
                    step.done
                      ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                      : 'bg-[#1a212e] text-slate-100 border-white/10'
                  }`}
                >
                  <span className="truncate">{step.label}</span>
                  {step.done ? (
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  ) : (
                    <div className="flex items-center gap-1 shrink-0">
                      {(step.part === 'oil_pan' || step.part === 'oil_filter') && (
                        <button
                          onClick={() =>
                            engine.openManualRepair({
                              vehicleId: v.id,
                              kind: step.part === 'oil_pan' ? 'oil_pan' : 'oil_filter',
                            })
                          }
                          className="flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-500/20 hover:bg-amber-500/35 text-[10px] font-semibold text-amber-300 cursor-pointer"
                        >
                          <Wrench className="w-3 h-3" /> Вручную
                        </button>
                      )}
                      <button
                        onClick={() => {
                          engine.focusInspectVehicle(v.id, step.focus);
                          engine.highlightPart(v.id, step.part);
                        }}
                        className="flex items-center gap-1 px-1.5 py-0.5 rounded bg-sky-500/20 hover:bg-sky-500/35 text-[10px] text-sky-300 cursor-pointer"
                      >
                        <Eye className="w-3 h-3" /> 3D
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Air Filter Replacement Card */}
        {needAirFilter && (
          <div className="p-3 rounded-lg bg-[#141a24] border border-sky-500/35 space-y-2">
            <div className="flex items-center justify-between">
              <div className="text-xs font-bold text-sky-300">Воздушный фильтр AirGuard</div>
              {v.oilService.airFilterReplaced ? (
                <span className="text-[10px] font-mono text-emerald-400 flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Заменён
                </span>
              ) : (
                <span className="text-[10px] font-mono text-slate-400">
                  На складе: {airFilterCount}
                </span>
              )}
            </div>
            {!v.oilService.airFilterReplaced && (
              <div className="flex items-center gap-1.5 flex-wrap">
                {airFilterCount === 0 ? (
                  <button
                    onClick={() => engine.buyShopItem('filter_air_std', 1, true)}
                    className="flex-1 py-1.5 px-2.5 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 text-[11px] font-bold cursor-pointer"
                  >
                    Купить фильтр (${airFilterItem?.price ?? 28})
                  </button>
                ) : (
                  <button
                    onClick={() => engine.replaceAirFilter(v.id)}
                    className="flex-1 py-1.5 px-2.5 rounded bg-sky-500 hover:bg-sky-400 text-slate-950 text-[11px] font-bold cursor-pointer"
                  >
                    Заменить фильтр
                  </button>
                )}
                <button
                  onClick={() => engine.openManualRepair({ vehicleId: v.id, kind: 'air_filter' })}
                  className="flex items-center gap-1 py-1.5 px-2.5 rounded bg-amber-500/20 hover:bg-amber-500/35 text-[11px] font-semibold text-amber-300 cursor-pointer"
                >
                  <Wrench className="w-3 h-3" /> Вручную
                </button>
              </div>
            )}
          </div>
        )}

        {/* Driver Door Replacement Workflow */}
        {v.doorService?.damaged && (() => {
          const ds = v.doorService!;
          const isDone = ds.stage === 'verified';
          const stageInfo = DOOR_STAGE_ACTIONS[ds.stage] || DOOR_STAGE_ACTIONS.idle;
          return (
            <div
              className={`p-3 rounded-lg border space-y-2 ${
                isDone
                  ? 'bg-emerald-950/20 border-emerald-500/35'
                  : 'bg-[#141a24] border-amber-400/35'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-bold text-amber-400">
                  <DoorOpen className="w-3.5 h-3.5" /> Замена водительской двери
                </div>
                {isDone ? (
                  <span className="flex items-center gap-1 text-[10px] font-mono text-emerald-400 font-bold">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Готово
                  </span>
                ) : (
                  <button
                    onClick={() => engine.guideToFault(v.id, 'door')}
                    className="text-[11px] text-sky-300 hover:underline flex items-center gap-1 cursor-pointer"
                  >
                    <HelpCircle className="w-3 h-3" /> Как исправить?
                  </button>
                )}
              </div>

              <div className="text-[10px] font-mono text-slate-400">
                Новая дверь на складе: {doorCount}
              </div>

              {!isDone && (
                <div className="p-2 rounded-md bg-[#0e131b] border border-amber-400/30 space-y-1.5">
                  <div className="flex items-center justify-between text-[10px] font-mono">
                    <span className="text-amber-300 font-semibold flex items-center gap-1">
                      <MousePointerClick className="w-3 h-3 shrink-0" />
                      {stageInfo.tapHint}
                    </span>
                    <span className="text-slate-400">{stageInfo.stepNum}/4</span>
                  </div>
                  <div className="h-1 rounded-full bg-white/10 overflow-hidden">
                    <div
                      className="h-full bg-amber-400 transition-all duration-300"
                      style={{ width: `${(stageInfo.stepNum / 4) * 100}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] text-slate-200 leading-tight">{stageInfo.label}</span>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        onClick={() => engine.openManualRepair({ vehicleId: v.id, kind: 'door' })}
                        className="flex items-center gap-1 px-2 py-1 rounded bg-amber-500/20 hover:bg-amber-500/35 border border-amber-400/40 text-[10px] font-semibold text-amber-200 cursor-pointer whitespace-nowrap"
                      >
                        <Wrench className="w-3 h-3" /> Вручную
                      </button>
                      <button
                        onClick={() => engine.guideToFault(v.id, 'door')}
                        className="flex items-center gap-1 px-2 py-1 rounded bg-sky-500/20 hover:bg-sky-500/35 border border-sky-400/30 text-[10px] font-semibold text-sky-200 cursor-pointer whitespace-nowrap"
                      >
                        <Eye className="w-3 h-3" /> 3D
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {!isDone && doorCount === 0 && (
                <button
                  onClick={() => engine.buyShopItem('door_panel_std', 1, true)}
                  className="w-full flex items-center justify-center gap-1.5 py-1.5 rounded bg-sky-500 hover:bg-sky-400 text-slate-950 text-[11px] font-bold cursor-pointer"
                >
                  <ShoppingCart className="w-3 h-3" /> Купить дверь (${doorItem?.price ?? 190})
                </button>
              )}
            </div>
          );
        })()}

        {/* Body Repainting Card (target order or free respray) */}
        {v.targetPaint ? (
          <div
            className={`p-3 rounded-lg border space-y-2 ${
              v.targetPaint.painted
                ? 'bg-emerald-950/20 border-emerald-500/35'
                : 'bg-[#141a24] border-sky-400/35'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-bold text-sky-300">
                <Paintbrush className="w-3.5 h-3.5" /> Покраска кузова
              </div>
              {v.targetPaint.painted ? (
                <span className="flex items-center gap-1 text-[10px] font-mono text-emerald-400 font-bold">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Готово
                </span>
              ) : (
                <button
                  onClick={() => engine.guideToFault(v.id, 'paint')}
                  className="flex items-center gap-1 px-2 py-0.5 rounded bg-sky-500/20 hover:bg-sky-500/35 border border-sky-400/30 text-[10px] text-sky-200 cursor-pointer"
                >
                  <Eye className="w-3 h-3" /> Показать в 3D
                </button>
              )}
            </div>

            <div className="flex items-center justify-between text-[11px] bg-[#0e131b] rounded px-2.5 py-1.5 border border-white/10">
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className="w-4 h-4 rounded-sm border border-white/30 shrink-0"
                  style={{ backgroundColor: v.color }}
                  title="Текущий цвет"
                />
                <span className="text-slate-400">→</span>
                <span
                  className="w-4 h-4 rounded-sm border border-white/40 shrink-0"
                  style={{ backgroundColor: v.targetPaint.hex }}
                  title="Нужный цвет"
                />
                <span className="text-slate-100 font-semibold truncate">{v.targetPaint.name}</span>
              </div>
              <span className="text-[10px] font-mono text-slate-400 shrink-0 ml-2">
                Эмаль: {paintCount}
              </span>
            </div>

            <div className="grid grid-cols-8 gap-1.5">
              {PAINT_PALETTE.map((c) => {
                const isTarget = c.hex.toLowerCase() === v.targetPaint!.hex.toLowerCase();
                const isCurrent = c.hex.toLowerCase() === v.color.toLowerCase();
                return (
                  <button
                    key={c.hex}
                    onClick={() => engine.paintVehicle(v.id, c.hex)}
                    title={isTarget ? `${c.name} (заказ клиента)` : c.name}
                    className={`h-6 rounded border cursor-pointer transition-transform hover:scale-110 ${
                      isTarget
                        ? 'ring-2 ring-amber-400 border-white scale-105'
                        : isCurrent
                        ? 'ring-1 ring-emerald-400 border-white/70'
                        : 'border-white/25'
                    }`}
                    style={{ backgroundColor: c.hex }}
                  />
                );
              })}
            </div>

            {!v.targetPaint.painted && paintCount === 0 && (
              <button
                onClick={() => engine.buyShopItem('paint_spray_kit', 1, true)}
                className="w-full flex items-center justify-center gap-1.5 py-1.5 rounded bg-sky-500 hover:bg-sky-400 text-slate-950 text-[11px] font-bold cursor-pointer"
              >
                <ShoppingCart className="w-3 h-3" /> Купить автоэмаль (${paintItem?.price ?? 95})
              </button>
            )}
          </div>
        ) : (
          <div className="p-2.5 rounded-lg bg-[#141a24] border border-white/10 space-y-2">
            <div className="flex items-center justify-between text-[11px]">
              <span className="flex items-center gap-1.5 font-semibold text-slate-200">
                <Paintbrush className="w-3.5 h-3.5 text-sky-300" /> Перекрасить авто
              </span>
              <div className="flex items-center gap-2 font-mono text-[10px]">
                <span className="text-slate-400">Эмаль: {paintCount}</span>
                {paintCount === 0 && (
                  <button
                    onClick={() => engine.buyShopItem('paint_spray_kit', 1, true)}
                    className="text-amber-400 hover:underline cursor-pointer"
                  >
                    + Купить (${paintItem?.price ?? 95})
                  </button>
                )}
              </div>
            </div>
            <div className="grid grid-cols-8 gap-1.5">
              {PAINT_PALETTE.map((c) => {
                const isCurrent = c.hex.toLowerCase() === v.color.toLowerCase();
                return (
                  <button
                    key={c.hex}
                    onClick={() => engine.paintVehicle(v.id, c.hex)}
                    title={c.name}
                    className={`h-5 rounded border cursor-pointer transition-transform hover:scale-110 ${
                      isCurrent ? 'ring-1 ring-amber-400 border-white' : 'border-white/25'
                    }`}
                    style={{ backgroundColor: c.hex }}
                  />
                );
              })}
            </div>
          </div>
        )}

        {/* Enforced Step-by-Step Wheels & Brake Pads Workflow */}
        <div className="p-3 rounded-lg bg-[#141a24] border border-white/10 space-y-2">
          <div className="flex items-center justify-between">
            <div className="text-xs font-bold text-slate-200">Колёса и тормозные колодки</div>
            <button
              onClick={() => engine.guideToFault(v.id, 'brakes')}
              className="text-[11px] text-sky-300 hover:underline flex items-center gap-1 cursor-pointer"
            >
              <HelpCircle className="w-3 h-3" /> Показать
            </button>
          </div>
          <div className="flex items-center justify-between text-[10px] font-mono text-slate-400">
            <span>
              {brakeIsDisc ? 'Торм. диски на складе' : 'Колодки на складе'}: {brakePartCount}
            </span>
            {brakePartCount === 0 && (
              <button
                onClick={() => engine.buyShopItem(reqBrakeId, 1, true)}
                className="text-amber-400 hover:underline cursor-pointer"
              >
                + Купить (${brakeItem?.price ?? (brakeIsDisc ? 110 : 65)})
              </button>
            )}
          </div>
          <div className="text-[10px] text-amber-300/90 flex items-center gap-1">
            <MousePointerClick className="w-3 h-3 shrink-0" />
            Нажимайте прямо на колёса и тормозные суппорты на машине
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {(['fl', 'fr', 'rl', 'rr'] as WheelCorner[]).map((c) => {
              const loosened = v.brakeService.wheelLoosened?.[c] ?? false;
              const removed = v.brakeService.wheelRemoved[c];
              const padsRemoved = v.brakeService.padsRemoved?.[c] ?? false;
              const padsNew = v.brakeService.padsReplaced[c];
              const assembled = v.brakeService.caliperAssembled?.[c] ?? false;
              const nextTapText = !removed && !loosened
                ? 'Нажмите колесо → ослабить'
                : !removed && loosened
                ? 'Нажмите колесо → снять'
                : removed && !padsRemoved && !padsNew
                ? 'Нажмите суппорт → снять колодки'
                : removed && padsRemoved && !padsNew
                ? 'Нажмите суппорт → новые колодки'
                : removed && padsNew && !assembled
                ? 'Нажмите суппорт → собрать'
                : removed && assembled
                ? 'Нажмите на место → поставить'
                : 'Готово';
              const targetPart = removed && !assembled ? `brake_${c}` : `wheel_${c}`;
              return (
                <div key={c} className="p-2 rounded bg-[#0e131b] border border-white/10 space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] font-mono">
                    <span className="text-slate-200 font-bold">{WHEEL_NAMES[c]} колесо</span>
                    <span className={padsNew && !removed ? 'text-emerald-400' : removed ? 'text-amber-400' : 'text-slate-400'}>
                      {padsNew && !removed ? 'Готово' : removed ? 'Снято' : loosened ? 'Ослаб.' : 'Стоит'}
                    </span>
                  </div>
                  <div className="text-[10px] text-slate-300 leading-tight">{nextTapText}</div>
                  <div className="flex gap-1">
                    <button
                      onClick={() =>
                        engine.openManualRepair({
                          vehicleId: v.id,
                          kind: removed && !assembled ? 'brake' : 'wheel',
                          corner: c,
                        })
                      }
                      className="flex-1 py-1 rounded bg-amber-500/20 hover:bg-amber-500/35 border border-amber-400/35 text-[10px] font-semibold text-amber-200 flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <Wrench className="w-3 h-3" /> Вручную
                    </button>
                    <button
                      onClick={() => {
                        engine.focusInspectVehicle(v.id, `wheel_${c}`);
                        engine.highlightPart(v.id, targetPart);
                      }}
                      className="px-2 py-1 rounded bg-[#1d2533] hover:bg-[#273144] border border-white/10 text-[10px] text-sky-300 flex items-center justify-center cursor-pointer"
                      title="Показать в 3D"
                    >
                      <Eye className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Subsystems List with Step-by-Step Repair & "Как исправить?" */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <div className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">Узлы и системы</div>
            <button onClick={onOpenShop} className="text-[11px] text-amber-400 hover:underline cursor-pointer">
              Магазин →
            </button>
          </div>

          {hiddenCount > 0 && (
            <div className="p-2.5 rounded-lg bg-sky-500/12 border border-sky-400/45 space-y-2">
              <div className="text-[11px] text-sky-200 leading-snug">
                <span className="font-bold">Не проверено узлов: {hiddenCount}.</span> Запустите OBD-II сканирование, чтобы выявить скрытые поломки и открыть доступ к ремонту.
              </div>
              <div className="flex gap-1.5">
                <button
                  onClick={() => engine.runDiagnosticScan(v.id)}
                  className="flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded bg-sky-500 hover:bg-sky-400 text-slate-950 text-[11px] font-bold cursor-pointer"
                >
                  <Cpu className="w-3.5 h-3.5" /> Запустить OBD-II скан
                </button>
                <button
                  onClick={onOpenDiagnostic}
                  className="px-2.5 py-1.5 rounded bg-[#182230] hover:bg-[#223044] border border-sky-400/30 text-[11px] text-sky-200 cursor-pointer"
                >
                  Стенд
                </button>
              </div>
            </div>
          )}

          {(Object.keys(v.subsystems) as SubsystemKey[]).map((key) => {
            const sub = v.subsystems[key];
            const hiddenFault = sub.isHidden && !sub.diagnosed;
            const part = SHOP_ITEMS.find((p) => p.id === sub.requiredItemId);
            const inStock = snap.inventory[sub.requiredItemId] || 0;
            const isBad = !hiddenFault && sub.condition < 65 && !sub.repaired;
            const stage = sub.stepStage || 'idle';
            const stageInfo = key === 'tires' ? TIRE_STAGE_ACTIONS[stage] : STAGE_ACTIONS[stage];
            const needBuy = stage === 'removed' && inStock <= 0 && part;
            const replacedBrakesCount = Object.values(v.brakeService.padsReplaced).filter(Boolean).length;

            return (
              <div
                key={key}
                className={`p-2.5 rounded-lg border transition-colors ${
                  snap.highlightedPartId === key
                    ? 'bg-amber-500/15 border-amber-400/70'
                    : isBad
                    ? 'bg-red-950/25 border-red-500/35'
                    : hiddenFault
                    ? 'bg-sky-950/20 border-sky-500/25'
                    : 'bg-[#141a24] border-white/10'
                }`}
              >
                <div className="flex items-center justify-between text-xs gap-2">
                  <span className="font-semibold text-slate-100">{sub.label}</span>
                  <div className="flex items-center gap-2 shrink-0">
                    {!hiddenFault ? (
                      <button
                        onClick={() => engine.guideToFault(v.id, key)}
                        className="text-[10px] text-sky-300 hover:underline cursor-pointer"
                      >
                        Как исправить?
                      </button>
                    ) : (
                      <button
                        onClick={() => engine.runDiagnosticScan(v.id)}
                        className="text-[10px] text-sky-300 hover:underline cursor-pointer"
                      >
                        Проверить →
                      </button>
                    )}
                    <span
                      className={`font-mono font-semibold ${
                        hiddenFault
                          ? 'text-sky-300'
                          : sub.condition >= 75
                          ? 'text-emerald-400'
                          : sub.condition >= 45
                          ? 'text-amber-400'
                          : 'text-red-400'
                      }`}
                    >
                      {hiddenFault ? 'Не проверено' : `${sub.condition}%`}
                    </span>
                  </div>
                </div>

                {hiddenFault && (
                  <div className="mt-1 text-[11px] text-sky-200/80 leading-snug">
                    Для проверки и ремонта выполните OBD-II диагностику.
                  </div>
                )}

                {!hiddenFault && isBad && (
                  <div className="mt-1 text-[11px] text-red-300/90">{sub.faultDescription}</div>
                )}

                {!hiddenFault && isBad && key === 'brakes' && (
                  <div className="mt-2 p-2 rounded-md bg-[#0e131b] border border-amber-400/30 space-y-2">
                    <div className="flex items-center justify-between text-[10px] font-mono">
                      <span className="text-amber-300 font-semibold">
                        Заменено колодок: {replacedBrakesCount}/2
                      </span>
                      <button
                        onClick={() => engine.guideToFault(v.id, 'brakes')}
                        className="flex items-center gap-1 px-2 py-0.5 rounded bg-sky-500/20 hover:bg-sky-500/35 border border-sky-400/30 text-[10px] text-sky-200 cursor-pointer"
                      >
                        <Eye className="w-3 h-3" /> Следующее колесо
                      </button>
                    </div>
                    <div className="grid grid-cols-4 gap-1">
                      {(['fl', 'fr', 'rl', 'rr'] as WheelCorner[]).map((c) => {
                        const done = v.brakeService.padsReplaced[c] && (v.brakeService.caliperAssembled?.[c] ?? false);
                        const active = v.brakeService.wheelRemoved[c] && !done;
                        return (
                          <button
                            key={c}
                            onClick={() => {
                              engine.focusInspectVehicle(v.id, `wheel_${c}`);
                              engine.highlightPart(v.id, v.brakeService.wheelRemoved[c] ? `brake_${c}` : `wheel_${c}`);
                            }}
                            className={`py-1 rounded text-[10px] font-mono font-semibold border cursor-pointer ${
                              done
                                ? 'bg-emerald-500/20 border-emerald-400/40 text-emerald-300'
                                : active
                                ? 'bg-amber-500/20 border-amber-400/50 text-amber-200'
                                : 'bg-[#1a212e] border-white/10 text-slate-300 hover:bg-[#242e3f]'
                            }`}
                          >
                            {WHEEL_NAMES[c]} {done ? '✓' : ''}
                          </button>
                        );
                      })}
                    </div>
                    <div className="text-[11px] text-slate-300 leading-tight">
                      Нажмите на ещё не готовое колесо (без ✓), снимите его и нажмите на тормозной суппорт.
                    </div>
                    {brakePartCount === 0 && (
                      <button
                        onClick={() => engine.buyShopItem(reqBrakeId, 1, true)}
                        className="w-full flex items-center justify-center gap-1.5 py-1.5 rounded bg-sky-500 hover:bg-sky-400 text-slate-950 text-[11px] font-bold cursor-pointer"
                      >
                        <ShoppingCart className="w-3 h-3" />{' '}
                        {brakeIsDisc
                          ? `Купить тормозные диски ($${brakeItem?.price ?? 110})`
                          : `Купить комплект колодок ($${brakeItem?.price ?? 65})`}
                      </button>
                    )}
                  </div>
                )}

                {!hiddenFault && (isBad || (stage !== 'idle' && !sub.repaired)) && key !== 'brakes' && (
                  <div className="mt-2 space-y-2">
                    <div className="text-[10px] font-mono text-slate-400">
                      Деталь: {part?.name} (на складе: {inStock})
                    </div>
                    {stageInfo && (
                      <div className="p-2 rounded-md bg-[#0e131b] border border-amber-400/30 space-y-1.5">
                        <div className="flex items-center justify-between text-[10px] font-mono">
                          <span className="text-amber-300 font-semibold flex items-center gap-1">
                            <MousePointerClick className="w-3 h-3 shrink-0" />
                            {stageInfo.tapHint}
                          </span>
                          <span className="text-slate-400">{stageInfo.stepNum}/4</span>
                        </div>
                        <div className="h-1 rounded-full bg-white/10 overflow-hidden">
                          <div
                            className="h-full bg-amber-400 transition-all duration-300"
                            style={{ width: `${(stageInfo.stepNum / 4) * 100}%` }}
                          />
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] text-slate-200 leading-tight">{stageInfo.label}</span>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              onClick={() => engine.openManualRepair({ vehicleId: v.id, kind: key })}
                              className="flex items-center gap-1 px-2 py-1 rounded bg-amber-500/20 hover:bg-amber-500/35 border border-amber-400/40 text-[10px] font-semibold text-amber-200 cursor-pointer whitespace-nowrap"
                            >
                              <Wrench className="w-3 h-3" /> Вручную
                            </button>
                            <button
                              onClick={() => engine.guideToFault(v.id, key)}
                              className="flex items-center gap-1 px-2 py-1 rounded bg-sky-500/20 hover:bg-sky-500/35 border border-sky-400/30 text-[10px] font-semibold text-sky-200 cursor-pointer whitespace-nowrap"
                            >
                              <Eye className="w-3 h-3" /> 3D
                            </button>
                          </div>
                        </div>
                      </div>
                    )}
                    {inStock <= 0 && part && (needBuy || isBad) && (
                      <button
                        onClick={() => engine.buyShopItem(part.id, 1, true)}
                        className="w-full flex items-center justify-center gap-1.5 py-1.5 rounded bg-sky-500 hover:bg-sky-400 text-slate-950 text-[11px] font-bold cursor-pointer"
                      >
                        <ShoppingCart className="w-3 h-3" /> Купить {part.name} (${part.price})
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Footer Actions */}
      <div className="p-3 border-t border-white/10 bg-[#12161f] space-y-2">
        {!completion.ready && (
          <div className="text-[11px] text-amber-300/90 leading-snug">
            Осталось: {completion.missing.slice(0, 2).join(', ')}
            {completion.missing.length > 2 ? ` (+${completion.missing.length - 2})` : ''}
          </div>
        )}
        <div className="flex gap-2">
          <button
            onClick={() => engine.testVehicleEngine(v.id)}
            className="flex items-center justify-center gap-1 px-3 py-2.5 rounded-lg bg-[#1c2330] hover:bg-[#262f40] border border-white/10 text-xs font-semibold text-slate-100 cursor-pointer whitespace-nowrap"
          >
            <Play className="w-3.5 h-3.5" /> Запуск
          </button>
          <button
            onClick={() => engine.completeOrder(order.id)}
            className={`flex-1 py-2.5 rounded-lg text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
              completion.ready
                ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
                : 'bg-slate-700/60 text-slate-300 hover:bg-slate-700'
            }`}
          >
            Сдать авто (+${order.laborPay})
          </button>
        </div>
      </div>
    </div>
  );
}
