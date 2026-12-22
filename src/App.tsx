import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Award,
  Backpack,
  ChevronDown,
  ChevronUp,
  ClipboardList,
  Cpu,
  DoorOpen,
  FastForward,
  Moon,
  Pause,
  Settings,
  ShoppingBag,
  Sun,
  TrendingUp,
  Truck,
  Users,
  Volume2,
  VolumeX,
  Wrench,
} from 'lucide-react';
import { CharacterPortrait } from './components/CharacterPortrait';
import { ClientDialogueModal } from './components/ClientDialogueModal';
import { GamePanels } from './components/GamePanels';
import { LoadingScreen } from './components/LoadingScreen';
import { MainMenu } from './components/MainMenu';
import { ManualRepairModal } from './components/ManualRepairModal';
import { Minimap } from './components/Minimap';
import { RepairDrawer } from './components/RepairDrawer';
import { TouchControls } from './components/TouchControls';
import { TutorialOverlay } from './components/TutorialOverlay';
import { GameEngine } from './game/GameEngine';
import { SaveSystem } from './game/SaveSystem';
import { ActivePanel, GameUISnapshot } from './game/types';

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const [snap, setSnap] = useState<GameUISnapshot | null>(null);
  const [panel, setPanel] = useState<ActivePanel>('none');
  const [dialogueOrderId, setDialogueOrderId] = useState<string | null>(null);
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [hasSave, setHasSave] = useState(() => SaveSystem.hasSave());
  const [showLoading, setShowLoading] = useState(true);
  const handleLoadingComplete = useCallback(() => setShowLoading(false), []);
  const handleVirtualKey = useCallback((code: string, pressed: boolean) => {
    engineRef.current?.setVirtualKey(code, pressed);
  }, []);

  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;
    const engine = new GameEngine(
      el,
      (nextSnap) => setSnap(nextSnap),
      (openP) => setPanel((cur) => (cur === openP ? 'none' : openP))
    );
    engineRef.current = engine;
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const engine = engineRef.current;
  const activeMission = snap?.missions.find((m) => !m.claimed);

  const weatherLabel =
    snap?.weather === 'rain' ? 'Дождь' : snap?.weather === 'overcast' ? 'Пасмурно' : 'Ясно';

  const handleNewGame = () => {
    engine?.startGame(true);
    setHasSave(true);
    setPanel('none');
  };

  const handleContinue = () => {
    engine?.startGame(false);
    setPanel('none');
  };

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#0e1116]">
      {/* Isolated Full-Viewport WebGL Canvas Container */}
      <div ref={mountRef} className="absolute inset-0 w-full h-full" />

      {/* Initial Splash Loading Screen */}
      {showLoading && (
        <LoadingScreen ready={Boolean(snap)} onComplete={handleLoadingComplete} />
      )}

      {/* Title Screen */}
      {snap && !snap.started && (
        <MainMenu
          hasSave={hasSave}
          onContinue={handleContinue}
          onNewGame={handleNewGame}
        />
      )}

      {/* Active Gameplay HUD */}
      {snap && snap.started && engine && (
        <>
          {/* Top-Left Compact Status Cluster */}
          <div className="fixed top-4 left-4 z-20 flex flex-col gap-2 pointer-events-none">
            <div className="flex items-center gap-3.5 px-3.5 py-2 rounded-lg bg-[#0e1218]/90 border border-white/15 shadow-lg pointer-events-auto">
              <CharacterPortrait id="player" size={40} />
              <div>
                <div className="flex items-center gap-2 text-[11px] font-mono text-slate-300">
                  <span>День {snap.day} · {snap.timeStr} · {weatherLabel}</span>
                  <span
                    className={`font-bold ${
                      snap.shopOpen ? 'text-emerald-400' : 'text-red-400'
                    }`}
                    title={`График работы СТО: ${snap.shopHoursLabel}`}
                  >
                    {snap.shopOpen ? 'ОТКРЫТО' : 'ЗАКРЫТО'}
                  </span>
                </div>
                <div className="font-mono text-xl font-bold text-amber-400 tabular-nums leading-tight">
                  ${snap.progress.money.toLocaleString('ru-RU')}
                </div>
              </div>
              <div className="h-8 w-px bg-white/15" />
              <div className="min-w-[96px]">
                <div className="flex items-center justify-between text-[11px] font-mono text-slate-300">
                  <span>Ур. {snap.progress.level}</span>
                  <span>{snap.progress.rating.toFixed(1)}★</span>
                </div>
                <div className="mt-1 h-1.5 rounded-full bg-white/10 overflow-hidden">
                  <div
                    className="h-full bg-amber-500"
                    style={{
                      width: `${Math.min(100, Math.round((snap.progress.xp / snap.progress.xpToNext) * 100))}%`,
                    }}
                  />
                </div>
              </div>
              <div className="h-8 w-px bg-white/15" />
              <div className="flex items-center gap-1">
                <button
                  onClick={() => engine.toggleDayNight()}
                  className="p-1.5 rounded-md bg-white/8 hover:bg-white/18 text-slate-100 cursor-pointer"
                  title={snap.isNight ? 'Переключить на день (11:30)' : 'Переключить на ночь (23:15)'}
                >
                  {snap.isNight ? <Sun className="w-3.5 h-3.5 text-amber-300" /> : <Moon className="w-3.5 h-3.5 text-sky-300" />}
                </button>
                <button
                  onClick={() => {
                    const speeds = [1, 4, 10, 0];
                    const next = speeds[(speeds.indexOf(snap.settings.timeSpeed) + 1) % speeds.length];
                    engine.setTimeSpeed(next);
                  }}
                  className="px-1.5 py-1 rounded-md bg-white/8 hover:bg-white/18 font-mono text-[10px] font-bold text-slate-200 cursor-pointer min-w-[30px]"
                  title="Скорость времени"
                >
                  {snap.settings.timeSpeed === 0 ? '❚❚' : `${snap.settings.timeSpeed}×`}
                </button>
              </div>
            </div>

            {!snap.shopOpen && !snap.testDriving && (
              <button
                onClick={() => engine.skipToMorning()}
                className="pointer-events-auto flex items-center justify-between gap-3 px-3.5 py-2 rounded-lg bg-amber-500/95 hover:bg-amber-400 text-slate-950 font-bold text-xs shadow-lg cursor-pointer max-w-[290px]"
              >
                <span className="flex items-center gap-1.5">
                  <FastForward className="w-3.5 h-3.5" />
                  Открыть смену (05:00)
                </span>
                <span className="font-mono text-[10px] opacity-80">График {snap.shopHoursLabel}</span>
              </button>
            )}

            {activeMission && !snap.testDriving && (
              <button
                onClick={() => setPanel('stats')}
                className="text-left px-3.5 py-2 rounded-lg bg-[#0e1218]/86 border border-white/10 hover:border-amber-400/40 pointer-events-auto cursor-pointer max-w-[260px]"
              >
                <div className="text-[10px] font-mono text-amber-400">
                  Задание · {Math.min(activeMission.progress, activeMission.goal)}/{activeMission.goal}
                </div>
                <div className="text-xs font-semibold text-slate-100 truncate">
                  {activeMission.title}
                </div>
              </button>
            )}

            {/* Compact Live AI Mechanic Tracker */}
            {!snap.testDriving && snap.settings.showStaffTracker && snap.employeeStatuses.length > 0 && panel === 'none' && (
              <div className="flex flex-col gap-1.5 pointer-events-auto max-w-[260px] max-h-[calc(100vh-235px)] overflow-y-auto cml-scroll pr-0.5">
                {snap.employeeStatuses.map((st) => (
                  <button
                    key={st.id}
                    onClick={() => engine.focusOnEmployee(st.id)}
                    className="text-left px-3 py-1.5 rounded-lg bg-[#0e1218]/90 border border-white/12 hover:border-sky-400/50 cursor-pointer space-y-1 shrink-0"
                    title="Нажмите, чтобы посмотреть работу механика в 3D"
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="flex items-center gap-2 font-semibold text-slate-100 truncate">
                        <CharacterPortrait id={st.id} size={24} className="rounded-md!" />
                        <span className="truncate">{st.name.split(' ')[0]}</span>
                        {st.liftIndex !== null && (
                          <span className="font-mono text-[10px] text-slate-400">П#{st.liftIndex + 1}</span>
                        )}
                      </span>
                      {st.orderTitle && (
                        <span className="font-mono text-[10px] font-bold text-amber-400">{st.progress}%</span>
                      )}
                    </div>
                    <div className="text-[10px] text-sky-300 truncate">{st.action}</div>
                    {st.orderTitle && (
                      <div className="h-1 rounded-full bg-white/10 overflow-hidden">
                        <div
                          className="h-full bg-emerald-500 transition-all"
                          style={{ width: `${st.progress}%` }}
                        />
                      </div>
                    )}
                  </button>
                ))}
              </div>
            )}

            {/* Compact Live Courier Delivery Tracker */}
            {!snap.testDriving && snap.delivery.active && panel === 'none' && (
              <button
                onClick={() => engine.focusOnCourier()}
                className="pointer-events-auto text-left max-w-[260px] px-3 py-2 rounded-lg bg-[#0e1218]/90 border border-orange-400/40 hover:border-orange-300 cursor-pointer space-y-1"
                title="Нажмите, чтобы посмотреть на курьера и фургон в 3D"
              >
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="flex items-center gap-1.5 font-semibold text-orange-200 truncate">
                    <Truck className="w-3.5 h-3.5 text-orange-400 shrink-0" />
                    <span className="truncate">Доставка запчастей</span>
                  </span>
                  <span className="font-mono text-[10px] font-bold text-orange-300">
                    {snap.delivery.etaSeconds > 0 ? `${snap.delivery.etaSeconds}с` : `${snap.delivery.progress}%`}
                  </span>
                </div>
                <div className="text-[10px] text-slate-300 truncate">{snap.delivery.statusText}</div>
                <div className="h-1 rounded-full bg-white/10 overflow-hidden">
                  <div
                    className="h-full bg-orange-400 transition-all"
                    style={{ width: `${snap.delivery.progress}%` }}
                  />
                </div>
              </button>
            )}

            {/* Compact Active Garage Equipment Breakdown Alerts */}
            {!snap.testDriving && snap.garageFaults.length > 0 && panel === 'none' && (
              <div className="flex flex-col gap-1.5 pointer-events-auto max-w-[260px]">
                {snap.garageFaults.map((fault) => (
                  <div
                    key={fault.id}
                    className="px-3 py-2 rounded-lg bg-[#1c1013]/92 border border-red-500/50 space-y-1.5"
                  >
                    <button
                      onClick={() => engine.focusOnGarageFault(fault.id)}
                      className="w-full text-left cursor-pointer space-y-0.5"
                      title="Нажмите, чтобы посмотреть поломку в 3D"
                    >
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <span className="flex items-center gap-1.5 font-bold text-red-200 truncate">
                          <AlertTriangle className="w-3.5 h-3.5 text-red-400 shrink-0" />
                          <span className="truncate">{fault.title}</span>
                        </span>
                        <span className="font-mono text-[10px] text-amber-300 shrink-0">−28%</span>
                      </div>
                      <div className="text-[10px] text-slate-300 truncate">{fault.description}</div>
                    </button>
                    <button
                      onClick={() => engine.fixGarageFault(fault.id)}
                      className={`w-full py-1 rounded text-[10px] font-bold cursor-pointer ${
                        snap.progress.money >= fault.repairCost
                          ? 'bg-red-500 hover:bg-red-400 text-white'
                          : 'bg-slate-700 text-slate-300'
                      }`}
                    >
                      Починить (${fault.repairCost})
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Top-Right Minimap & Quick Icons */}
          <div className="fixed top-4 right-4 z-20 flex items-start gap-2.5 pointer-events-auto">
            <div className="flex flex-col gap-1.5">
              <button
                onClick={() =>
                  engine.updateSettings({ soundEnabled: !snap.settings.soundEnabled })
                }
                className="p-2 rounded-lg bg-[#0e1218]/90 hover:bg-[#1a212e] border border-white/15 text-slate-200 cursor-pointer"
                title="Звук"
              >
                {snap.settings.soundEnabled ? (
                  <Volume2 className="w-4 h-4" />
                ) : (
                  <VolumeX className="w-4 h-4 text-slate-500" />
                )}
              </button>
              <button
                onClick={() => setPanel('pause')}
                className="p-2 rounded-lg bg-[#0e1218]/90 hover:bg-[#1a212e] border border-white/15 text-slate-200 cursor-pointer"
                title="Пауза (Esc)"
              >
                <Pause className="w-4 h-4" />
              </button>
            </div>
            {!snap.inspectingVehicleId && snap.settings.showMinimap && (
              <Minimap
                entities={snap.minimapEntities}
                playerYaw={snap.playerPos.yaw}
                garageExpanded={snap.garageLiftCount >= 2}
                garageLiftCount={snap.garageLiftCount}
              />
            )}
          </div>

          {/* Subtle Center Crosshair & Hover Tooltip */}
          {!snap.testDriving && panel === 'none' && snap.settings.showCrosshairHints && (
            <>
              {!snap.inspectingVehicleId && (
                <div className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-1.5 h-1.5 rounded-full bg-white/75 pointer-events-none z-10" />
              )}
              {snap.hoverTarget.kind !== 'none' && (
                <div
                  className={`fixed left-1/2 -translate-x-1/2 z-20 px-4 py-2 rounded-lg bg-[#0e1218]/92 border border-amber-400/45 shadow-xl text-center pointer-events-none ${
                    snap.inspectingVehicleId ? 'top-20' : 'top-[56%]'
                  }`}
                >
                  <div className="text-xs font-bold text-white flex items-center justify-center gap-2">
                    <span>{snap.hoverTarget.title}</span>
                    {snap.hoverTarget.condition !== undefined && (
                      <span
                        className={`font-mono ${
                          snap.hoverTarget.condition >= 75
                            ? 'text-emerald-400'
                            : snap.hoverTarget.condition >= 45
                            ? 'text-amber-400'
                            : 'text-red-400'
                        }`}
                      >
                        {snap.hoverTarget.condition}%
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] text-slate-300">{snap.hoverTarget.subtitle}</div>
                  <div className="text-[10px] font-mono text-amber-400 mt-0.5">
                    {snap.hoverTarget.actionHint}
                  </div>
                </div>
              )}
            </>
          )}

          {/* Test Drive HUD */}
          {snap.testDriving && (
            <div className="fixed bottom-20 left-1/2 -translate-x-1/2 z-20 flex items-center gap-5 px-6 py-3 rounded-xl bg-[#0e1218]/94 border border-white/15 shadow-xl pointer-events-auto">
              <div>
                <div className="text-[10px] font-mono text-slate-400">Скорость</div>
                <div className="font-mono text-3xl font-bold text-amber-400 tabular-nums leading-none">
                  {snap.testSpeedKmh} <span className="text-xs text-slate-300">км/ч</span>
                </div>
              </div>
              <div className="text-xs font-mono text-slate-300">
                W/S/A/D — управление
              </div>
              <button
                onClick={() => engine.toggleTestDrive()}
                className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs cursor-pointer"
              >
                Завершить тест-драйв
              </button>
            </div>
          )}

          {/* Toast Notification */}
          {snap.toast && (
            <div
              className={`fixed left-1/2 -translate-x-1/2 z-40 px-4 py-2 rounded-lg border text-xs font-semibold shadow-xl pointer-events-none ${
                snap.inspectingVehicleId ? 'top-[150px]' : 'top-24'
              } ${
                snap.toast.kind === 'success'
                  ? 'bg-emerald-950/95 border-emerald-400/50 text-emerald-200'
                  : snap.toast.kind === 'error'
                  ? 'bg-red-950/95 border-red-400/50 text-red-200'
                  : snap.toast.kind === 'warn'
                  ? 'bg-amber-950/95 border-amber-400/50 text-amber-200'
                  : 'bg-[#11161f]/95 border-white/20 text-slate-100'
              }`}
            >
              {snap.toast.text}
            </div>
          )}

          {/* Vehicle Inspection & Multi-Step Repair Drawer */}
          {snap.inspectingVehicleId && panel === 'none' && !snap.testDriving && (
            <RepairDrawer
              snap={snap}
              engine={engine}
              onOpenDiagnostic={() => setPanel('diagnostic')}
              onOpenShop={() => setPanel('shop')}
              onTalkToClient={(orderId) => setDialogueOrderId(orderId)}
            />
          )}

          {/* Interactive Manual Bolt-by-Bolt Repair Workbench */}
          {snap.manualRepairTarget && !snap.testDriving && (
            <ManualRepairModal snap={snap} engine={engine} />
          )}

          {/* Client Dialogue & Breakdown Flashback Cutscene */}
          {dialogueOrderId && !snap.testDriving && (() => {
            const ord = snap.orders.find((o) => o.id === dialogueOrderId);
            if (!ord) return null;
            return (
              <ClientDialogueModal
                order={ord}
                engine={engine}
                shopOpen={snap.shopOpen}
                onClose={() => setDialogueOrderId(null)}
                onInspectOrder={(oid) => {
                  const target = snap.orders.find((o) => o.id === oid);
                  if (target) {
                    engine.bringOrderToLift(oid, target.vehicle.liftIndex ?? 0);
                  }
                }}
              />
            );
          })()}

          {/* First-Time Onboarding Tutorial */}
          {panel === 'none' && !snap.manualRepairTarget && (
            <TutorialOverlay snap={snap} engine={engine} />
          )}

          {/* Touch-only On-Screen Controls for Android APK */}
          {panel === 'none' && !dialogueOrderId && !snap.manualRepairTarget && (
            <TouchControls
              onVirtualKey={handleVirtualKey}
              showSprint={!snap.testDriving}
            />
          )}

          {/* Collapsible Bottom Control Dock */}
          {!snap.testDriving && (
            <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center pointer-events-auto max-w-[96vw]">
              <button
                onClick={() => setDockCollapsed((c) => !c)}
                className="px-3 py-1 rounded-t-md bg-[#0e1218]/90 border border-b-0 border-white/15 text-[10px] font-mono text-slate-300 hover:text-amber-400 flex items-center gap-1 cursor-pointer"
              >
                {dockCollapsed ? (
                  <>
                    <ChevronUp className="w-3 h-3" /> Показать меню
                  </>
                ) : (
                  <>
                    <ChevronDown className="w-3 h-3" /> Свернуть
                  </>
                )}
              </button>

              {!dockCollapsed && (
                <div className="flex items-center gap-1 p-1.5 rounded-xl bg-[#0e1218]/94 border border-white/15 shadow-2xl overflow-x-auto max-w-full">
                  {[
                    { id: 'orders', label: 'Заказы', icon: ClipboardList, badge: snap.orders.length },
                    { id: 'diagnostic', label: 'OBD-II', icon: Cpu },
                    { id: 'shop', label: 'Магазин', icon: ShoppingBag },
                    { id: 'inventory', label: 'Склад', icon: Backpack },
                    { id: 'upgrades', label: 'Гараж', icon: Wrench },
                    { id: 'staff', label: 'Персонал', icon: Users },
                    { id: 'finance', label: 'Финансы', icon: TrendingUp },
                    { id: 'stats', label: 'Задания', icon: Award },
                    { id: 'settings', label: 'Опции', icon: Settings },
                  ].map((item) => {
                    const Icon = item.icon;
                    const active = panel === item.id;
                    return (
                      <button
                        key={item.id}
                        onClick={() =>
                          setPanel((cur) => (cur === item.id ? 'none' : (item.id as ActivePanel)))
                        }
                        className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                          active
                            ? 'bg-amber-500 text-slate-950'
                            : 'text-slate-200 hover:bg-white/10'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5" />
                        <span>{item.label}</span>
                        {item.badge !== undefined && item.badge > 0 && (
                          <span
                            className={`font-mono text-[10px] font-bold ${
                              active ? 'text-slate-950' : 'text-amber-400'
                            }`}
                          >
                            {item.badge}
                          </span>
                        )}
                      </button>
                    );
                  })}

                  <div className="h-6 w-px bg-white/15 mx-0.5 shrink-0" />
                  <button
                    onClick={() => engine.toggleDoor()}
                    className="flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold text-slate-200 hover:bg-white/10 cursor-pointer whitespace-nowrap shrink-0"
                    title="Открыть/закрыть ворота"
                  >
                    <DoorOpen className="w-3.5 h-3.5" />
                    <span>Ворота</span>
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Full Screen Panels */}
          <GamePanels
            panel={panel}
            snap={snap}
            engine={engine}
            onClose={() => setPanel('none')}
            onNavigate={(p) => setPanel(p)}
            onNewGame={handleNewGame}
            onTalkToClient={(orderId) => {
              setPanel('none');
              setDialogueOrderId(orderId);
            }}
          />
        </>
      )}
    </div>
  );
}
