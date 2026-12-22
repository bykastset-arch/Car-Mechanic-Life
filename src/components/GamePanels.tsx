import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Award,
  Building2,
  Check,
  CheckCircle2,
  Cpu,
  Eye,
  Lock,
  MessageSquare,
  RotateCcw,
  Save,
  ShoppingCart,
  Star,
  Truck,
  UserCheck,
  UserMinus,
  X,
} from 'lucide-react';
import { GameEngine } from '../game/GameEngine';
import { CharacterPortrait } from './CharacterPortrait';
import {
  GARAGE_DEFS,
  PART_CATEGORY_LABELS,
  SHOP_ITEMS,
  TOOL_ITEMS,
  UPGRADE_DEFS,
  VEHICLE_TYPE_LABELS,
} from '../game/catalog';
import {
  ActivePanel,
  GameUISnapshot,
  PartCategory,
  SubsystemKey,
} from '../game/types';

interface GamePanelsProps {
  panel: ActivePanel;
  snap: GameUISnapshot;
  engine: GameEngine;
  onClose: () => void;
  onNavigate: (p: ActivePanel) => void;
  onNewGame: () => void;
  onTalkToClient: (orderId: string) => void;
}

export function GamePanels({ panel, snap, engine, onClose, onNavigate, onNewGame, onTalkToClient }: GamePanelsProps) {
  const [shopCat, setShopCat] = useState<'all' | PartCategory>('all');
  const [instantPickup, setInstantPickup] = useState(false);
  const [invCat, setInvCat] = useState<'all' | 'tool' | 'part' | 'consumable' | 'equipment'>('all');
  const [selectedDiagVeh, setSelectedDiagVeh] = useState<string>(
    snap.inspectingVehicleId || snap.orders.find((o) => o.vehicle.liftIndex !== null)?.vehicle.id || snap.orders[0]?.vehicle.id || ''
  );
  const [scanning, setScanning] = useState(false);
  const scanTimerRef = useRef<number | null>(null);
  useEffect(() => {
    return () => {
      if (scanTimerRef.current !== null) window.clearTimeout(scanTimerRef.current);
    };
  }, []);

  if (panel === 'none') return null;

  const titles: Record<Exclude<ActivePanel, 'none'>, string> = {
    orders: 'Клиенты и заказы',
    shop: 'Магазин запчастей',
    inventory: 'Инвентарь мастерской',
    finance: 'Финансы и отчёты',
    upgrades: 'Развитие мастерской',
    staff: 'Сотрудники сервиса',
    stats: 'Задания, достижения и статистика',
    settings: 'Настройки игры',
    diagnostic: 'OBD-II Диагностический стенд',
    pause: 'Пауза',
  };

  const discount = snap.upgrades.includes('upgrade_warehouse') ? 0.85 : 1.0;

  const handleRunScan = (vid: string) => {
    if (scanning) return;
    setScanning(true);
    if (scanTimerRef.current !== null) window.clearTimeout(scanTimerRef.current);
    scanTimerRef.current = window.setTimeout(() => {
      scanTimerRef.current = null;
      engine.runDiagnosticScan(vid);
      setScanning(false);
    }, snap.upgrades.includes('upgrade_scanner_pro') ? 450 : 950);
  };

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-black/62 pointer-events-auto">
      <div className="w-full max-w-4xl max-h-[84vh] flex flex-col rounded-xl bg-[#10141c] border border-white/15 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 flex items-center justify-between border-b border-white/10 bg-[#141a24]">
          <div className="flex items-center gap-4">
            <h2 className="font-display text-2xl font-bold text-white tracking-wide">
              {titles[panel]}
            </h2>
            <span className="text-xs font-mono text-amber-400 tabular-nums">
              Баланс: ${snap.progress.money.toLocaleString('ru-RU')}
            </span>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-lg hover:bg-white/10 text-slate-300 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto cml-scroll p-6">
          {/* ORDERS */}
          {panel === 'orders' && (
            <div className="space-y-4">
              {!snap.shopOpen && (
                <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-xl bg-red-950/55 border border-red-500/40 text-xs text-red-200">
                  <span>
                    СТО закрыто (23:00–05:00). Новые заказы временно недоступны — можно доделать машины на подъёмниках или открыть смену в 05:00.
                  </span>
                  <button
                    onClick={() => {
                      engine.skipToMorning();
                    }}
                    className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs cursor-pointer whitespace-nowrap"
                  >
                    Открыть смену (05:00)
                  </button>
                </div>
              )}
              <div className="text-xs text-slate-400">
                Активных заказов: {snap.orders.length} · Завершено всего: {snap.progress.carsRepaired} · Рейтинг сервиса: {snap.progress.rating.toFixed(1)}★
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {snap.orders.map((ord) => {
                  const v = ord.vehicle;
                  const ready = engine.getOrderCompletionInfo(ord).ready;
                  const idleEmps = snap.employees.filter((e) => e.hired && !e.activeOrderId);
                  return (
                    <div
                      key={ord.id}
                      className="p-4 rounded-xl bg-[#161c27] border border-white/10 flex flex-col justify-between gap-3"
                    >
                      <div>
                        <div className="flex items-center justify-between text-[11px] font-mono text-slate-400">
                          <span>{ord.customerName}</span>
                          <span>Срок: день {ord.deadlineDay}</span>
                        </div>
                        <div className="mt-1 flex items-center justify-between gap-2">
                          <h3 className="font-display text-xl font-bold text-white">
                            {v.brand} {v.model}
                          </h3>
                          <span className="font-mono text-sm font-bold text-emerald-400 tabular-nums">
                            +${ord.laborPay}
                          </span>
                        </div>
                        <div className="text-xs text-amber-400 font-semibold">{ord.title}</div>
                        <div className="mt-1 text-xs text-slate-400 leading-relaxed">
                          {ord.description}
                        </div>
                        <div className="mt-2 text-[11px] font-mono text-slate-400">
                          {VEHICLE_TYPE_LABELS[v.type]} · {v.year} · {v.plate} ·{' '}
                          {ord.status === 'in_bay'
                            ? `На подъёмнике #${(v.liftIndex ?? 0) + 1}`
                            : ord.status === 'assigned'
                            ? `В работе у механика (${Math.round(ord.assignedProgress)}%)`
                            : 'На парковке приёма'}
                        </div>

                        {ord.status === 'assigned' && (() => {
                          const st = snap.employeeStatuses.find((s) => s.id === ord.assignedEmployeeId);
                          return (
                            <div className="mt-2 space-y-1">
                              <div className="flex items-center justify-between text-[11px] font-mono">
                                <span className="text-emerald-400 truncate">
                                  {st ? `${st.name.split(' ')[0]}: ${st.action}` : 'В работе у механика'}
                                </span>
                                <span className="text-amber-400">{Math.round(ord.assignedProgress)}%</span>
                              </div>
                              <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                                <div
                                  className="h-full bg-emerald-500 transition-all"
                                  style={{ width: `${Math.round(ord.assignedProgress)}%` }}
                                />
                              </div>
                            </div>
                          );
                        })()}
                      </div>

                      <div className="flex flex-wrap gap-2 pt-2 border-t border-white/10">
                        <button
                          disabled={ord.status === 'waiting' && !snap.shopOpen}
                          onClick={() => {
                            engine.bringOrderToLift(ord.id, ord.vehicle.liftIndex ?? 0);
                            onClose();
                          }}
                          className={`flex-1 py-2 px-3 rounded-lg font-bold text-xs whitespace-nowrap ${
                            ord.status === 'waiting' && !snap.shopOpen
                              ? 'bg-slate-700/60 text-slate-400 cursor-not-allowed border border-white/10'
                              : 'bg-amber-500 hover:bg-amber-400 text-slate-950 cursor-pointer'
                          }`}
                        >
                          {ord.status === 'in_bay'
                            ? 'Осмотреть авто'
                            : !snap.shopOpen
                            ? 'Закрыто до 05:00'
                            : snap.garageLiftCount > 1
                            ? 'На П1'
                            : 'На подъёмник'}
                        </button>
                        {snap.garageLiftCount > 1 && ord.status === 'waiting' && snap.shopOpen && (
                          <button
                            onClick={() => {
                              engine.bringOrderToLift(ord.id, 1);
                              onClose();
                            }}
                            className="py-2 px-2.5 rounded-lg bg-[#1d2533] hover:bg-[#273144] border border-white/15 text-slate-200 font-semibold text-xs cursor-pointer whitespace-nowrap"
                          >
                            На П2
                          </button>
                        )}
                        {snap.garageLiftCount >= 3 && ord.status === 'waiting' && snap.shopOpen && (
                          <button
                            onClick={() => {
                              engine.bringOrderToLift(ord.id, 2);
                              onClose();
                            }}
                            className="py-2 px-2.5 rounded-lg bg-[#1d2533] hover:bg-[#273144] border border-white/15 text-slate-200 font-semibold text-xs cursor-pointer whitespace-nowrap"
                          >
                            На П3
                          </button>
                        )}
                        {ord.status === 'waiting' && idleEmps.length > 0 && snap.shopOpen && (
                          <button
                            onClick={() => engine.assignOrderToEmployee(ord.id, idleEmps[0].id)}
                            className="py-2 px-3 rounded-lg bg-blue-600/25 hover:bg-blue-600/40 border border-blue-400/35 text-blue-200 font-semibold text-xs cursor-pointer whitespace-nowrap"
                          >
                            Поручить ({idleEmps[0].name.split(' ')[0]})
                          </button>
                        )}
                        {ord.status === 'assigned' && ord.assignedEmployeeId && (
                          <button
                            onClick={() => {
                              engine.focusOnEmployee(ord.assignedEmployeeId!);
                              onClose();
                            }}
                            className="py-2 px-3 rounded-lg bg-sky-500/20 hover:bg-sky-500/35 border border-sky-400/35 text-sky-200 font-semibold text-xs flex items-center gap-1 cursor-pointer whitespace-nowrap"
                          >
                            <Eye className="w-3.5 h-3.5" /> Смотреть
                          </button>
                        )}
                        <button
                          onClick={() => onTalkToClient(ord.id)}
                          className={`py-2 px-2.5 rounded-lg border text-xs font-semibold flex items-center gap-1 cursor-pointer whitespace-nowrap ${
                            ord.talkedToClient
                              ? 'bg-[#1d2533] hover:bg-[#273144] border-white/15 text-slate-300'
                              : 'bg-amber-500/18 hover:bg-amber-500/28 border-amber-400/45 text-amber-200'
                          }`}
                          title="Поговорить с клиентом и посмотреть сцену поломки"
                        >
                          <MessageSquare className="w-3.5 h-3.5" />
                          <span>Поговорить</span>
                        </button>
                        {ready && (
                          <button
                            onClick={() => engine.completeOrder(ord.id)}
                            className="py-2 px-3 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs cursor-pointer whitespace-nowrap"
                          >
                            Сдать авто
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* SHOP */}
          {panel === 'shop' && (
            <div className="space-y-4">
              <div className="p-3.5 rounded-xl bg-[#131a24] border border-emerald-500/25 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-lg bg-emerald-500/15 text-emerald-400">
                    <Truck className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="text-xs font-bold text-white">Магазин автозапчастей через дорогу</div>
                    <div className="text-[11px] text-slate-400">
                      {instantPickup
                        ? 'Самовывоз: детали сразу окажутся на складе.'
                        : 'Курьер на фургоне привезёт заказ прямо в гараж.'}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setInstantPickup((v) => !v)}
                    className={`px-3 py-1.5 rounded-md text-[11px] font-semibold border cursor-pointer ${
                      !instantPickup
                        ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200'
                        : 'bg-[#1a2230] border-white/15 text-slate-300'
                    }`}
                  >
                    {instantPickup ? 'Забрать сразу' : 'Доставка курьером'}
                  </button>
                  <button
                    onClick={() => {
                      engine.focusOnCourier();
                      onClose();
                    }}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-orange-500/20 hover:bg-orange-500/35 border border-orange-400/40 text-orange-200 text-[11px] font-semibold cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5" /> Курьер
                  </button>
                </div>
              </div>

              {snap.delivery.active && (
                <div className="p-3 rounded-xl bg-orange-950/35 border border-orange-400/35 space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-orange-200 flex items-center gap-2">
                      <Truck className="w-3.5 h-3.5" /> {snap.delivery.statusText}
                    </span>
                    <span className="font-mono text-orange-300">
                      {snap.delivery.etaSeconds > 0 ? `~${snap.delivery.etaSeconds}с` : `${snap.delivery.progress}%`}
                    </span>
                  </div>
                  <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                    <div
                      className="h-full bg-orange-400 transition-all"
                      style={{ width: `${snap.delivery.progress}%` }}
                    />
                  </div>
                  {snap.delivery.items.length > 0 && (
                    <div className="text-[11px] text-slate-300">
                      В пути: {snap.delivery.items.map((it) => `${it.name} × ${it.qty}`).join(', ')}
                    </div>
                  )}
                </div>
              )}

              {discount < 1 && (
                <div className="text-xs text-emerald-400 font-medium">
                  Активна скидка автоматизированного склада: −15% на все запчасти!
                </div>
              )}
              <div className="flex flex-wrap gap-1.5 pb-2 border-b border-white/10">
                <button
                  onClick={() => setShopCat('all')}
                  className={`px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
                    shopCat === 'all' ? 'bg-amber-500 text-slate-950' : 'bg-[#1a202c] text-slate-300 hover:bg-[#242d3e]'
                  }`}
                >
                  Все категории
                </button>
                {(Object.keys(PART_CATEGORY_LABELS) as PartCategory[]).map((cat) => (
                  <button
                    key={cat}
                    onClick={() => setShopCat(cat)}
                    className={`px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer whitespace-nowrap ${
                      shopCat === cat ? 'bg-amber-500 text-slate-950' : 'bg-[#1a202c] text-slate-300 hover:bg-[#242d3e]'
                    }`}
                  >
                    {PART_CATEGORY_LABELS[cat]}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
                {SHOP_ITEMS.filter((i) => shopCat === 'all' || i.category === shopCat).map((item) => {
                  const finalPrice = Math.round(item.price * discount);
                  const stock = snap.inventory[item.id] || 0;
                  return (
                    <div
                      key={item.id}
                      className="p-4 rounded-xl bg-[#161c27] border border-white/10 flex flex-col justify-between gap-3"
                    >
                      <div>
                        <div className="flex items-center justify-between text-[11px] font-mono text-slate-400">
                          <span>{PART_CATEGORY_LABELS[item.category]}</span>
                          <span>{item.quality}</span>
                        </div>
                        <h3 className="mt-1 font-semibold text-sm text-white leading-snug">{item.name}</h3>
                        <p className="mt-1 text-xs text-slate-400 leading-relaxed">{item.description}</p>
                        <div className="mt-2 text-[11px] font-mono text-slate-400">
                          На складе: <span className="text-slate-100">{stock}</span> {item.unitLabel}
                        </div>
                      </div>
                      <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/10">
                        <span className="font-mono text-base font-bold text-amber-400 tabular-nums">
                          ${finalPrice}
                        </span>
                        <div className="flex gap-1.5">
                          <button
                            onClick={() => engine.buyShopItem(item.id, 1, instantPickup)}
                            className="flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs cursor-pointer"
                          >
                            <ShoppingCart className="w-3 h-3" /> +1
                          </button>
                          <button
                            onClick={() => engine.buyShopItem(item.id, 3, instantPickup)}
                            className="px-2 py-1.5 rounded-md bg-[#222b3a] hover:bg-[#2d384b] text-slate-100 font-semibold text-xs cursor-pointer"
                          >
                            +3
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* INVENTORY */}
          {panel === 'inventory' && (
            <div className="space-y-4">
              <div className="flex flex-wrap gap-1.5 pb-2 border-b border-white/10">
                {[
                  { id: 'all', label: 'Всё' },
                  { id: 'tool', label: 'Инструменты' },
                  { id: 'part', label: 'Запчасти' },
                  { id: 'consumable', label: 'Расходники' },
                  { id: 'equipment', label: 'Оборудование' },
                ].map((c) => (
                  <button
                    key={c.id}
                    onClick={() => setInvCat(c.id as typeof invCat)}
                    className={`px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
                      invCat === c.id ? 'bg-amber-500 text-slate-950' : 'bg-[#1a202c] text-slate-300 hover:bg-[#242d3e]'
                    }`}
                  >
                    {c.label}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {TOOL_ITEMS.filter((t) => invCat === 'all' || invCat === t.category).map((tool) => (
                  <div key={tool.id} className="p-3.5 rounded-lg bg-[#161c27] border border-white/10">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-mono text-sky-400">
                        {tool.category === 'tool' ? 'Инструмент' : 'Оборудование'}
                      </span>
                      <span className="text-xs font-mono text-emerald-400">В наличии</span>
                    </div>
                    <div className="mt-1 font-semibold text-sm text-white">{tool.name}</div>
                    <div className="mt-1 text-xs text-slate-400">{tool.desc}</div>
                  </div>
                ))}

                {SHOP_ITEMS.filter(
                  (i) => (invCat === 'all' || invCat === i.invCategory) && (snap.inventory[i.id] || 0) > 0
                ).map((item) => (
                  <div key={item.id} className="p-3.5 rounded-lg bg-[#161c27] border border-white/10">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-mono text-amber-400">
                        {PART_CATEGORY_LABELS[item.category]}
                      </span>
                      <span className="text-xs font-mono font-bold text-white tabular-nums">
                        × {snap.inventory[item.id]}
                      </span>
                    </div>
                    <div className="mt-1 font-semibold text-sm text-white">{item.name}</div>
                    <div className="mt-1 text-xs text-slate-400">{item.description}</div>
                  </div>
                ))}
              </div>
              <div className="pt-2">
                <button
                  onClick={() => onNavigate('shop')}
                  className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs cursor-pointer"
                >
                  Пополнить склад в магазине
                </button>
              </div>
            </div>
          )}

          {/* FINANCE */}
          {panel === 'finance' && (
            <div className="space-y-5">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                {[
                  { label: 'Текущий баланс', val: `$${snap.progress.money.toLocaleString('ru-RU')}`, color: 'text-amber-400' },
                  { label: 'Общий доход', val: `$${snap.progress.totalEarned.toLocaleString('ru-RU')}`, color: 'text-emerald-400' },
                  { label: 'Общие расходы', val: `$${snap.progress.totalSpent.toLocaleString('ru-RU')}`, color: 'text-red-400' },
                  {
                    label: 'Чистая прибыль',
                    val: `$${(snap.progress.totalEarned - snap.progress.totalSpent).toLocaleString('ru-RU')}`,
                    color: snap.progress.totalEarned >= snap.progress.totalSpent ? 'text-emerald-400' : 'text-red-400',
                  },
                ].map((k) => (
                  <div key={k.label} className="p-4 rounded-xl bg-[#161c27] border border-white/10">
                    <div className="text-xs text-slate-400">{k.label}</div>
                    <div className={`mt-1 font-mono text-2xl font-bold tabular-nums ${k.color}`}>{k.val}</div>
                  </div>
                ))}
              </div>

              <div className="rounded-xl border border-white/10 overflow-hidden bg-[#141923]">
                <div className="px-4 py-2.5 border-b border-white/10 text-xs font-semibold text-slate-300">
                  История операций
                </div>
                <div className="divide-y divide-white/5 max-h-80 overflow-y-auto cml-scroll">
                  {snap.finance.map((f) => (
                    <div key={f.id} className="px-4 py-2.5 flex items-center justify-between gap-4 text-xs">
                      <div className="min-w-0">
                        <div className="font-medium text-slate-100 truncate">{f.description}</div>
                        <div className="text-[11px] font-mono text-slate-400">
                          День {f.day} · {f.timeStr} · {f.category}
                        </div>
                      </div>
                      <div
                        className={`font-mono font-bold tabular-nums shrink-0 ${
                          f.type === 'income' ? 'text-emerald-400' : 'text-red-400'
                        }`}
                      >
                        {f.type === 'income' ? '+' : '−'}${f.amount}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* UPGRADES & GARAGE SELECTION */}
          {panel === 'upgrades' && (
            <div className="space-y-6">
              {/* Active Garage Equipment Breakdowns */}
              {snap.garageFaults.length > 0 && (
                <div className="p-4 rounded-xl bg-red-950/35 border border-red-500/45 space-y-2.5">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2 text-sm font-bold text-red-200">
                      <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
                      <span>Поломки оборудования в гараже ({snap.garageFaults.length})</span>
                    </div>
                    <span className="text-[11px] font-mono text-amber-300">
                      Снижает скорость работы сотрудников (−28%)
                    </span>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                    {snap.garageFaults.map((f) => (
                      <div
                        key={f.id}
                        className="p-3 rounded-lg bg-[#141923] border border-red-400/30 flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-white truncate">{f.title}</div>
                          <div className="text-[11px] text-slate-300 truncate">{f.description}</div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            onClick={() => {
                              engine.focusOnGarageFault(f.id);
                              onClose();
                            }}
                            className="px-2.5 py-1.5 rounded-md bg-sky-500/20 hover:bg-sky-500/35 border border-sky-400/35 text-sky-200 text-[11px] font-semibold cursor-pointer"
                          >
                            В 3D
                          </button>
                          <button
                            onClick={() => engine.fixGarageFault(f.id)}
                            className={`px-2.5 py-1.5 rounded-md text-[11px] font-bold cursor-pointer ${
                              snap.progress.money >= f.repairCost
                                ? 'bg-red-500 hover:bg-red-400 text-white'
                                : 'bg-slate-700 text-slate-300'
                            }`}
                          >
                            Починить (${f.repairCost})
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Selectable Garages Section */}
              <div className="space-y-3">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div>
                    <h3 className="font-display text-xl font-bold text-white flex items-center gap-2">
                      <Building2 className="w-5 h-5 text-amber-400" /> Выбор гаража для ремонтов
                    </h3>
                    <div className="text-xs text-slate-400 mt-0.5">
                      Количество подъёмников определяет, сколько человек могут работать одновременно (1 бокс — только игрок).
                    </div>
                  </div>
                  <div className="text-[11px] font-mono text-amber-300 bg-amber-500/10 border border-amber-400/30 rounded-md px-2.5 py-1">
                    Подъёмников: {snap.garageLiftCount} · Мест для персонала: {snap.maxEmployees}
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {GARAGE_DEFS.map((g) => {
                    const owned = snap.ownedGarages.includes(g.id);
                    const active = snap.activeGarageId === g.id;
                    const locked = snap.progress.level < g.levelReq && !owned;
                    const hiredCount = snap.employees.filter((e) => e.hired).length;
                    const tooSmall = owned && hiredCount > g.maxEmployees;
                    return (
                      <div
                        key={g.id}
                        className={`p-4 rounded-xl border flex flex-col justify-between gap-3 transition-colors ${
                          active
                            ? 'bg-emerald-950/25 border-emerald-400/55 shadow-lg'
                            : owned
                            ? 'bg-[#161c27] border-sky-400/35'
                            : 'bg-[#161c27] border-white/10'
                        }`}
                      >
                        <div className="space-y-2">
                          <div className="flex items-center justify-between text-[10px] font-mono">
                            <span style={{ color: g.accentColor }} className="font-bold">
                              {g.areaLabel}
                            </span>
                            {active ? (
                              <span className="text-emerald-400 font-bold">Активен</span>
                            ) : owned ? (
                              <span className="text-sky-300">Куплен</span>
                            ) : (
                              <span className={locked ? 'text-amber-400' : 'text-slate-400'}>
                                Ур. {g.levelReq}+
                              </span>
                            )}
                          </div>
                          <h4 className="font-display text-xl font-bold text-white leading-tight">{g.name}</h4>
                          <div className="text-[11px] font-medium" style={{ color: g.accentColor }}>
                            {{
                              garage_starter: 'Стиль: старый кирпич и дерево',
                              garage_double: 'Стиль: классический автосервис',
                              garage_pro: 'Стиль: современный автоцентр',
                              garage_tuning: 'Стиль: тёмная спорт-студия',
                              garage_empire: 'Стиль: флагман люкс хай-тек',
                            }[g.id] || 'Стиль: индустриальный'}
                          </div>
                          <p className="text-xs text-slate-300 leading-relaxed">{g.description}</p>
                          <div className="pt-1 space-y-1 text-[11px] font-mono">
                            <div className="flex justify-between text-slate-200">
                              <span>Подъёмников:</span>
                              <span className="font-bold text-amber-400">{g.liftCount}</span>
                            </div>
                            <div className="flex justify-between text-slate-200">
                              <span>Сотрудников:</span>
                              <span className="font-bold text-sky-300">
                                {g.maxEmployees === 0 ? '0 (только игрок)' : `до ${g.maxEmployees}`}
                              </span>
                            </div>
                            <div className="flex justify-between text-slate-200">
                              <span>Бонус к оплате:</span>
                              <span className="font-bold text-emerald-400">
                                {g.incomeBonusPct > 0 ? `+${g.incomeBonusPct}%` : 'базовая'}
                              </span>
                            </div>
                          </div>
                        </div>

                        {active ? (
                          <div className="w-full py-2 rounded-lg bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 font-bold text-xs text-center flex items-center justify-center gap-1.5">
                            <CheckCircle2 className="w-3.5 h-3.5" /> Текущий гараж
                          </div>
                        ) : owned ? (
                          <button
                            onClick={() => engine.selectGarage(g.id)}
                            disabled={tooSmall}
                            className={`w-full py-2 rounded-lg font-bold text-xs cursor-pointer ${
                              tooSmall
                                ? 'bg-slate-700/50 text-slate-400 cursor-not-allowed'
                                : 'bg-sky-500 hover:bg-sky-400 text-slate-950'
                            }`}
                          >
                            {tooSmall ? `Увольте персонал (нужно ≤${g.maxEmployees})` : 'Перейти в этот гараж'}
                          </button>
                        ) : (
                          <button
                            onClick={() => engine.buyGarage(g.id)}
                            className={`w-full py-2.5 rounded-lg font-bold text-xs cursor-pointer ${
                              locked || snap.progress.money < g.cost
                                ? 'bg-slate-700/60 text-slate-300'
                                : 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                            }`}
                          >
                            Купить за ${g.cost.toLocaleString('ru-RU')}
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Equipment Upgrades Section */}
              <div className="space-y-3 pt-4 border-t border-white/10">
                <div className="text-xs font-semibold text-slate-300 uppercase tracking-wider">
                  Оборудование и улучшения сервиса
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {UPGRADE_DEFS.filter(
                    (u) => u.id !== 'upgrade_second_lift' && u.id !== 'upgrade_garage_expand'
                  ).map((u) => {
                    const owned = snap.upgrades.includes(u.id);
                    const locked = snap.progress.level < u.levelReq;
                    return (
                      <div
                        key={u.id}
                        className={`p-4 rounded-xl border flex flex-col justify-between gap-3 ${
                          owned ? 'bg-emerald-950/20 border-emerald-500/35' : 'bg-[#161c27] border-white/10'
                        }`}
                      >
                        <div>
                          <div className="flex items-center justify-between text-[11px] font-mono">
                            <span className={locked ? 'text-amber-400' : 'text-slate-400'}>
                              Требуемый уровень: {u.levelReq}
                            </span>
                            {owned && <span className="text-emerald-400 font-bold">Установлено</span>}
                          </div>
                          <h3 className="mt-1 font-display text-xl font-bold text-white">{u.name}</h3>
                          <p className="mt-1 text-xs text-slate-300 leading-relaxed">{u.description}</p>
                          <div className="mt-2 text-xs font-medium text-amber-400">{u.effect}</div>
                        </div>
                        {!owned && (
                          <button
                            onClick={() => engine.buyUpgrade(u.id)}
                            className={`w-full py-2.5 rounded-lg font-bold text-xs cursor-pointer ${
                              locked || snap.progress.money < u.cost
                                ? 'bg-slate-700/60 text-slate-300'
                                : 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                            }`}
                          >
                            Купить за ${u.cost.toLocaleString('ru-RU')}
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* STAFF */}
          {panel === 'staff' && (() => {
            const hiredCount = snap.employees.filter((e) => e.hired).length;
            const canHireMore = hiredCount < snap.maxEmployees;
            const hasBiggerGarage = GARAGE_DEFS.some((g) => g.liftCount > snap.garageLiftCount);
            const isLegacyOverflow = hiredCount > snap.maxEmployees;
            return (
              <div className="space-y-4">
                <div
                  className={`p-3.5 rounded-xl border flex flex-wrap items-center justify-between gap-3 ${
                    snap.maxEmployees === 0
                      ? 'bg-amber-500/12 border-amber-400/45'
                      : 'bg-[#161c27] border-white/10'
                  }`}
                >
                  <div className="space-y-0.5">
                    <div className="text-xs font-bold text-white">
                      Подъёмников в гараже: {snap.garageLiftCount} · Игрок: 1 · Мест для сотрудников: {hiredCount}/{snap.maxEmployees}
                    </div>
                    <div className="text-xs text-slate-300">
                      {snap.maxEmployees === 0
                        ? 'В стартовом гараже только 1 подъёмник — работать может только игрок. Купите новый гараж на 2+ подъёмника, чтобы нанять механиков.'
                        : isLegacyOverflow
                        ? 'У вас уже максимальный гараж и все ранее нанятые механики сохранены из прошлого сохранения.'
                        : 'Нанятые механики появляются в гараже в своей форме, сами ходят вокруг машины, поднимают подъёмник и ремонтируют заказы.'}
                    </div>
                  </div>
                  {!canHireMore && hasBiggerGarage && (
                    <button
                      onClick={() => onNavigate('upgrades')}
                      className="px-3.5 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs cursor-pointer whitespace-nowrap shrink-0"
                    >
                      Выбрать новый гараж →
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {snap.employees.map((emp) => {
                    const waitingOrders = snap.orders.filter((o) => o.status === 'waiting');
                    const activeOrd = snap.orders.find((o) => o.id === emp.activeOrderId);
                    const liveStatus = snap.employeeStatuses.find((s) => s.id === emp.id);
                    return (
                      <div
                        key={emp.id}
                        className={`p-4 rounded-xl border flex flex-col justify-between gap-3 ${
                          emp.hired ? 'bg-[#161c27] border-emerald-500/35' : 'bg-[#161c27] border-white/10'
                        }`}
                      >
                        <div>
                          <div className="flex items-start gap-3">
                            <CharacterPortrait id={emp.id} size={58} />
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center justify-between text-[11px] font-mono text-slate-400">
                                <span>Уровень {emp.level}</span>
                                <span>${emp.salaryPerDay}/день</span>
                              </div>
                              <div className="mt-0.5 flex items-center gap-1.5">
                                {liveStatus && (
                                  <span
                                    className="w-2.5 h-2.5 rounded-full shrink-0"
                                    style={{ backgroundColor: liveStatus.suitColor }}
                                  />
                                )}
                                <h3 className="font-display text-lg font-bold text-white truncate">{emp.name}</h3>
                              </div>
                              <div className="text-xs text-amber-400 truncate">{emp.specialization}</div>
                            </div>
                          </div>
                          <div className="mt-3 space-y-1 text-xs font-mono text-slate-300">
                            <div className="flex justify-between">
                              <span>Скорость:</span>
                              <span>{Math.round(emp.speed * 100)}%</span>
                            </div>
                            <div className="flex justify-between">
                              <span>Качество:</span>
                              <span>{emp.quality}%</span>
                            </div>
                          </div>
                        </div>

                        {!emp.hired ? (
                          <button
                            onClick={() => engine.hireEmployee(emp.id)}
                            className={`w-full py-2.5 rounded-lg font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer ${
                              canHireMore && snap.progress.money >= emp.hireCost
                                ? 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                                : 'bg-slate-700/60 text-slate-300 border border-white/10'
                            }`}
                          >
                            {canHireMore ? (
                              <>
                                <UserCheck className="w-3.5 h-3.5" /> Нанять (${emp.hireCost})
                              </>
                            ) : (
                              <>
                                <Lock className="w-3.5 h-3.5" /> Нужен гараж ({snap.garageLiftCount + 1}+ подъёмн.)
                              </>
                            )}
                          </button>
                        ) : (
                          <div className="space-y-2 pt-2 border-t border-white/10">
                            {activeOrd ? (
                              <div className="space-y-1.5">
                                <div className="text-[11px] font-semibold text-emerald-400">
                                  {liveStatus?.action || 'Выполняет ремонт'}
                                  {activeOrd.vehicle.liftIndex !== null ? ` · П#${activeOrd.vehicle.liftIndex + 1}` : ''}
                                </div>
                                <div className="text-[11px] text-slate-300 truncate">
                                  {activeOrd.vehicle.brand} {activeOrd.vehicle.model} — {Math.round(activeOrd.assignedProgress)}%
                                </div>
                                <div className="h-2 rounded-full bg-white/10 overflow-hidden">
                                  <div
                                    className="h-full bg-emerald-500 transition-all"
                                    style={{ width: `${Math.round(activeOrd.assignedProgress)}%` }}
                                  />
                                </div>
                              </div>
                            ) : waitingOrders.length > 0 ? (
                              <button
                                disabled={!snap.shopOpen}
                                onClick={() => engine.assignOrderToEmployee(waitingOrders[0].id, emp.id)}
                                className={`w-full py-2 rounded-lg border font-semibold text-xs ${
                                  snap.shopOpen
                                    ? 'bg-blue-600/30 hover:bg-blue-600/45 border-blue-400/35 text-blue-200 cursor-pointer'
                                    : 'bg-slate-800/70 border-white/10 text-slate-400 cursor-not-allowed'
                                }`}
                              >
                                {snap.shopOpen
                                  ? `Дать заказ: ${waitingOrders[0].vehicle.brand}`
                                  : 'Смена закрыта до 05:00'}
                              </button>
                            ) : (
                              <div className="text-xs text-slate-400 text-center py-1">
                                Свободен (нет ожидающих заказов)
                              </div>
                            )}
                            <div className="flex gap-1.5">
                              <button
                                onClick={() => {
                                  engine.focusOnEmployee(emp.id);
                                  onClose();
                                }}
                                className="flex-1 py-1.5 rounded-lg bg-sky-500/20 hover:bg-sky-500/35 border border-sky-400/35 text-sky-200 text-[11px] font-semibold flex items-center justify-center gap-1 cursor-pointer"
                              >
                                <Eye className="w-3 h-3" /> Смотреть в 3D
                              </button>
                              <button
                                onClick={() => engine.fireEmployee(emp.id)}
                                className="px-2.5 py-1.5 rounded-lg bg-red-500/15 hover:bg-red-500/30 border border-red-400/30 text-red-300 text-[11px] cursor-pointer"
                                title="Уволить сотрудника"
                              >
                                <UserMinus className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })()}

          {/* STATS / MISSIONS / ACHIEVEMENTS */}
          {panel === 'stats' && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                {[
                  { label: 'Уровень', val: `${snap.progress.level} (${snap.progress.xp}/${snap.progress.xpToNext} XP)` },
                  { label: 'Отремонтировано авто', val: snap.progress.carsRepaired },
                  { label: 'Рейтинг сервиса', val: `${snap.progress.rating.toFixed(2)}★` },
                  { label: 'Диагностик выполнено', val: snap.progress.diagnosticsDone },
                ].map((k) => (
                  <div key={k.label} className="p-3.5 rounded-xl bg-[#161c27] border border-white/10">
                    <div className="text-xs text-slate-400">{k.label}</div>
                    <div className="mt-1 font-mono text-lg font-bold text-white tabular-nums">{k.val}</div>
                  </div>
                ))}
              </div>

              <div>
                <h3 className="font-display text-lg font-bold text-white mb-3">Задания</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {snap.missions.map((m) => (
                    <div
                      key={m.id}
                      className={`p-3.5 rounded-xl border flex items-center justify-between gap-3 ${
                        m.claimed
                          ? 'bg-emerald-950/15 border-emerald-500/25 opacity-70'
                          : 'bg-[#161c27] border-white/10'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="text-[11px] font-mono text-amber-400">
                          {m.kind === 'daily' ? 'Ежедневное' : 'Долгосрочное'} · {Math.min(m.progress, m.goal)}/{m.goal}
                        </div>
                        <div className="font-semibold text-sm text-white">{m.title}</div>
                        <div className="text-xs text-slate-400">{m.description}</div>
                        <div className="mt-1.5 text-[11px] font-mono text-emerald-400">
                          Награда: +${m.rewardMoney} · +{m.rewardXp} XP
                        </div>
                      </div>
                      {m.completed && !m.claimed ? (
                        <button
                          onClick={() => engine.claimMissionReward(m.id)}
                          className="px-3 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs cursor-pointer shrink-0"
                        >
                          Забрать
                        </button>
                      ) : m.claimed ? (
                        <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
                      ) : null}
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <h3 className="font-display text-lg font-bold text-white mb-3 flex items-center gap-2">
                  <Award className="w-5 h-5 text-amber-400" /> Достижения
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                  {snap.achievements.map((a) => (
                    <div
                      key={a.id}
                      className={`p-3 rounded-lg border ${
                        a.unlocked ? 'bg-amber-500/12 border-amber-400/40' : 'bg-[#141923] border-white/10 opacity-60'
                      }`}
                    >
                      <div className="flex items-center justify-between text-xs font-bold text-white">
                        <span>{a.title}</span>
                        {a.unlocked && <Star className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />}
                      </div>
                      <div className="mt-1 text-xs text-slate-400">{a.description}</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* DIAGNOSTIC COMPUTER */}
          {panel === 'diagnostic' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl bg-[#0a131c] border border-sky-500/30">
                <div className="flex items-center gap-3">
                  <Cpu className="w-6 h-6 text-sky-400" />
                  <div>
                    <div className="text-xs font-mono text-sky-400">OBD-II ПРОТОКОЛ АКТИВЕН</div>
                    <select
                      value={selectedDiagVeh}
                      onChange={(e) => setSelectedDiagVeh(e.target.value)}
                      className="mt-1 bg-[#141e2b] border border-white/15 rounded px-2.5 py-1 text-sm text-white"
                    >
                      {snap.orders.map((o) => (
                        <option key={o.vehicle.id} value={o.vehicle.id}>
                          {o.vehicle.brand} {o.vehicle.model} ({o.vehicle.plate})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <button
                  onClick={() => handleRunScan(selectedDiagVeh)}
                  disabled={scanning || !selectedDiagVeh}
                  className="px-5 py-2.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-xs cursor-pointer disabled:opacity-60"
                >
                  {scanning ? 'Сканирование систем...' : 'Запустить полное сканирование'}
                </button>
              </div>

              {(() => {
                const ord = snap.orders.find((o) => o.vehicle.id === selectedDiagVeh);
                if (!ord) return <div className="text-sm text-slate-400">Выберите автомобиль для диагностики.</div>;
                return (
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    {(Object.keys(ord.vehicle.subsystems) as SubsystemKey[]).map((k) => {
                      const s = ord.vehicle.subsystems[k];
                      const hidden = s.isHidden && !s.diagnosed;
                      return (
                        <div
                          key={k}
                          className={`p-3 rounded-lg border font-mono text-xs ${
                            hidden
                              ? 'bg-[#121822] border-white/10 text-slate-400'
                              : s.condition < 65
                              ? 'bg-red-950/30 border-red-500/40 text-red-200'
                              : 'bg-emerald-950/20 border-emerald-500/30 text-emerald-200'
                          }`}
                        >
                          <div className="flex justify-between font-bold">
                            <span>{s.label}</span>
                            <span>{hidden ? '???' : `${s.condition}%`}</span>
                          </div>
                          <div className="mt-1 text-[11px] font-sans opacity-90">
                            {hidden
                              ? 'Запустите сканирование для выявления скрытых ошибок.'
                              : s.condition < 65
                              ? s.faultDescription
                              : 'Параметры в норме'}
                          </div>
                          {!hidden && s.condition < 65 && !s.repaired && (
                            <button
                              onClick={() => {
                                engine.guideToFault(ord.vehicle.id, k);
                                onClose();
                              }}
                              className="mt-2 w-full py-1.5 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 font-sans font-bold text-[11px] cursor-pointer"
                            >
                              Как исправить?
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                );
              })()}
            </div>
          )}

          {/* SETTINGS */}
          {panel === 'settings' && (
            <div className="max-w-3xl space-y-5">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Графика и обзор */}
                <div className="p-4 rounded-xl bg-[#141a24] border border-white/10 space-y-4">
                  <div className="text-xs font-bold uppercase tracking-wider text-amber-400">
                    Графика и обзор
                  </div>
                  <div>
                    <div className="text-xs font-semibold text-slate-300 mb-2">Качество графики</div>
                    <div className="grid grid-cols-3 gap-2">
                      {(['low', 'medium', 'high'] as const).map((q) => (
                        <button
                          key={q}
                          onClick={() => engine.updateSettings({ graphics: q })}
                          className={`py-2 rounded-lg text-xs font-bold cursor-pointer border ${
                            snap.settings.graphics === q
                              ? 'bg-amber-500 text-slate-950 border-amber-400'
                              : 'bg-[#1a2230] text-slate-200 border-white/10 hover:bg-[#222c3d]'
                          }`}
                        >
                          {q === 'low' ? 'Низкое' : q === 'medium' ? 'Среднее' : 'Высокое'}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <div className="flex items-center justify-between text-xs font-semibold text-slate-300 mb-1.5">
                      <span>Угол обзора (FOV)</span>
                      <span className="font-mono text-amber-400">{snap.settings.fov}°</span>
                    </div>
                    <input
                      type="range"
                      min={55}
                      max={85}
                      step={1}
                      value={snap.settings.fov}
                      onChange={(e) => engine.updateSettings({ fov: Number(e.target.value) })}
                      className="w-full accent-amber-500 cursor-pointer"
                    />
                  </div>
                  <div className="flex items-center justify-between pt-1">
                    <div>
                      <div className="text-xs font-semibold text-slate-200">Покачивание камеры</div>
                      <div className="text-[11px] text-slate-400">Эффект шага при ходьбе</div>
                    </div>
                    <button
                      onClick={() => engine.updateSettings({ headBob: !snap.settings.headBob })}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold border cursor-pointer ${
                        snap.settings.headBob
                          ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/40'
                          : 'bg-[#1a2230] text-slate-400 border-white/10'
                      }`}
                    >
                      {snap.settings.headBob ? 'Вкл' : 'Выкл'}
                    </button>
                  </div>
                </div>

                {/* Управление */}
                <div className="p-4 rounded-xl bg-[#141a24] border border-white/10 space-y-4">
                  <div className="text-xs font-bold uppercase tracking-wider text-amber-400">
                    Управление
                  </div>
                  <div>
                    <div className="flex items-center justify-between text-xs font-semibold text-slate-300 mb-1.5">
                      <span>Чувствительность мыши</span>
                      <span className="font-mono text-amber-400">
                        {snap.settings.mouseSensitivity.toFixed(1)}×
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0.4}
                      max={2.0}
                      step={0.1}
                      value={snap.settings.mouseSensitivity}
                      onChange={(e) =>
                        engine.updateSettings({ mouseSensitivity: Number(e.target.value) })
                      }
                      className="w-full accent-amber-500 cursor-pointer"
                    />
                  </div>
                  <div className="flex items-center justify-between pt-1">
                    <div>
                      <div className="text-xs font-semibold text-slate-200">Инверсия оси Y</div>
                      <div className="text-[11px] text-slate-400">Обратный вертикальный обзор</div>
                    </div>
                    <button
                      onClick={() => engine.updateSettings({ invertY: !snap.settings.invertY })}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold border cursor-pointer ${
                        snap.settings.invertY
                          ? 'bg-amber-500/25 text-amber-300 border-amber-400/45'
                          : 'bg-[#1a2230] text-slate-400 border-white/10'
                      }`}
                    >
                      {snap.settings.invertY ? 'Вкл' : 'Выкл'}
                    </button>
                  </div>
                  <div className="pt-1 border-t border-white/10 text-[11px] text-slate-400 leading-relaxed">
                    Погода в городе меняется автоматически в течение дня и ночи.
                  </div>
                </div>

                {/* Время и смена СТО */}
                <div className="p-4 rounded-xl bg-[#141a24] border border-white/10 space-y-4">
                  <div className="text-xs font-bold uppercase tracking-wider text-amber-400">
                    Время и график СТО
                  </div>
                  <div>
                    <div className="text-xs font-semibold text-slate-300 mb-2">Скорость времени</div>
                    <div className="grid grid-cols-4 gap-2">
                      {[
                        { v: 0, label: 'Пауза' },
                        { v: 1, label: '1×' },
                        { v: 4, label: '4×' },
                        { v: 10, label: '10×' },
                      ].map((spd) => (
                        <button
                          key={spd.v}
                          onClick={() => engine.setTimeSpeed(spd.v)}
                          className={`py-2 rounded-lg text-xs font-bold border cursor-pointer ${
                            snap.settings.timeSpeed === spd.v
                              ? 'bg-amber-500 text-slate-950 border-amber-400'
                              : 'bg-[#1a2230] text-slate-200 border-white/10 hover:bg-[#222c3d]'
                          }`}
                        >
                          {spd.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      onClick={() => engine.toggleDayNight()}
                      className="py-2 px-3 rounded-lg bg-[#1a2230] hover:bg-[#222c3d] border border-white/10 text-xs font-semibold text-slate-100 cursor-pointer"
                    >
                      Сменить День / Ночь
                    </button>
                    <button
                      onClick={() => engine.skipToMorning()}
                      className="py-2 px-3 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/35 text-xs font-semibold text-amber-300 cursor-pointer"
                    >
                      Утро (05:00)
                    </button>
                  </div>
                  <div className="flex items-center justify-between pt-1">
                    <div>
                      <div className="text-xs font-semibold text-slate-200">Авто-ворота СТО</div>
                      <div className="text-[11px] text-slate-400">Открывать в 05:00, закрывать в 23:00</div>
                    </div>
                    <button
                      onClick={() =>
                        engine.updateSettings({ autoDoorSchedule: !snap.settings.autoDoorSchedule })
                      }
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold border cursor-pointer ${
                        snap.settings.autoDoorSchedule
                          ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/40'
                          : 'bg-[#1a2230] text-slate-400 border-white/10'
                      }`}
                    >
                      {snap.settings.autoDoorSchedule ? 'Вкл' : 'Выкл'}
                    </button>
                  </div>
                </div>

                {/* Интерфейс и звук */}
                <div className="p-4 rounded-xl bg-[#141a24] border border-white/10 space-y-3.5">
                  <div className="text-xs font-bold uppercase tracking-wider text-amber-400">
                    Интерфейс и звук
                  </div>
                  <div>
                    <div className="flex items-center justify-between text-xs font-semibold text-slate-300 mb-1.5">
                      <span>Громкость звука ({Math.round(snap.settings.soundVolume * 100)}%)</span>
                      <button
                        onClick={() =>
                          engine.updateSettings({ soundEnabled: !snap.settings.soundEnabled })
                        }
                        className="text-amber-400 cursor-pointer"
                      >
                        {snap.settings.soundEnabled ? 'Включён' : 'Выключен'}
                      </button>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.05}
                      value={snap.settings.soundVolume}
                      onChange={(e) => engine.updateSettings({ soundVolume: Number(e.target.value) })}
                      className="w-full accent-amber-500 cursor-pointer"
                    />
                  </div>
                  {[
                    {
                      key: 'showMinimap' as const,
                      label: 'Миникарта города',
                      val: snap.settings.showMinimap,
                    },
                    {
                      key: 'showCrosshairHints' as const,
                      label: 'Прицел и подсказки деталей',
                      val: snap.settings.showCrosshairHints,
                    },
                    {
                      key: 'showStaffTracker' as const,
                      label: 'Трекер механиков на экране',
                      val: snap.settings.showStaffTracker,
                    },
                    {
                      key: 'autoSave' as const,
                      label: 'Автосохранение (каждые 25 сек)',
                      val: snap.settings.autoSave,
                    },
                  ].map((row) => (
                    <div key={row.key} className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-slate-200">{row.label}</span>
                      <button
                        onClick={() => engine.updateSettings({ [row.key]: !row.val })}
                        className={`px-3 py-1 rounded-lg text-xs font-bold border cursor-pointer ${
                          row.val
                            ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/40'
                            : 'bg-[#1a2230] text-slate-400 border-white/10'
                        }`}
                      >
                        {row.val ? 'Вкл' : 'Выкл'}
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <div className="pt-4 border-t border-white/10 flex flex-wrap gap-3">
                <button
                  onClick={() => engine.saveGame(false)}
                  className="flex items-center gap-2 px-4 py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs cursor-pointer"
                >
                  <Save className="w-4 h-4" /> Сохранить игру
                </button>
                <button
                  onClick={() => {
                    engine.restartTutorial();
                    onClose();
                  }}
                  className="flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#1a2230] hover:bg-[#242e40] border border-white/15 text-slate-100 font-semibold text-xs cursor-pointer"
                >
                  Повторить обучение
                </button>
                <button
                  onClick={onNewGame}
                  className="flex items-center gap-2 px-4 py-2.5 rounded-lg bg-red-600/25 hover:bg-red-600/40 border border-red-500/40 text-red-200 font-semibold text-xs cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" /> Начать заново
                </button>
              </div>
            </div>
          )}

          {/* PAUSE */}
          {panel === 'pause' && (
            <div className="max-w-sm mx-auto py-4 space-y-3 text-center">
              <button
                onClick={onClose}
                className="w-full py-3 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm cursor-pointer flex items-center justify-center gap-2"
              >
                <Check className="w-4 h-4" /> Продолжить игру
              </button>
              <button
                onClick={() => onNavigate('settings')}
                className="w-full py-3 rounded-lg bg-[#1a202c] hover:bg-[#242c3c] border border-white/10 text-slate-100 font-semibold text-sm cursor-pointer"
              >
                Настройки
              </button>
              <button
                onClick={() => engine.saveGame(false)}
                className="w-full py-3 rounded-lg bg-[#1a202c] hover:bg-[#242c3c] border border-white/10 text-slate-100 font-semibold text-sm cursor-pointer"
              >
                Сохранить прогресс
              </button>
              <button
                onClick={onNewGame}
                className="w-full py-3 rounded-lg bg-red-950/40 hover:bg-red-900/50 border border-red-500/35 text-red-200 font-semibold text-sm cursor-pointer"
              >
                Новая игра
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
