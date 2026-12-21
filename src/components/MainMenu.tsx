import { Play, RotateCcw } from 'lucide-react';

interface MainMenuProps {
  hasSave: boolean;
  onContinue: () => void;
  onNewGame: () => void;
}

export function MainMenu({ hasSave, onContinue, onNewGame }: MainMenuProps) {
  return (
    <div className="fixed inset-0 z-30 flex flex-col justify-between p-8 md:p-14 bg-gradient-to-r from-[#0b0e14]/92 via-[#0b0e14]/55 to-transparent pointer-events-auto">
      <div className="flex items-center justify-between">
        <div className="text-xs font-mono tracking-widest text-amber-400/90 uppercase">
          Автосервис · Диагностика · Экономика
        </div>
      </div>

      <div className="max-w-xl my-auto">
        <h1
          className="font-display text-6xl md:text-7xl lg:text-8xl font-bold tracking-tight text-white leading-[0.95]"
          style={{ textWrap: 'balance' }}
        >
          CAR MECHANIC
          <span className="block text-amber-400">LIFE</span>
        </h1>
        <p className="mt-5 text-base md:text-lg text-slate-300 leading-relaxed max-w-md">
          Постройте собственную автомастерскую: принимайте клиентов, поднимайте машины на подъёмнике,
          ищите скрытые поломки сканером и ремонтируйте двигатели, тормоза и подвеску вручную.
        </p>

        <div className="mt-9 flex flex-wrap items-center gap-4">
          {hasSave ? (
            <>
              <button
                onClick={onContinue}
                className="flex items-center gap-2.5 px-7 py-3.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm tracking-wide transition-colors cursor-pointer whitespace-nowrap"
              >
                <Play className="w-4 h-4 fill-current" />
                Продолжить игру
              </button>
              <button
                onClick={onNewGame}
                className="flex items-center gap-2 px-6 py-3.5 rounded-lg bg-[#161b24]/90 hover:bg-[#1f2633] text-slate-100 border border-white/15 font-semibold text-sm transition-colors cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-4 h-4" />
                Новая игра
              </button>
            </>
          ) : (
            <button
              onClick={onNewGame}
              className="flex items-center gap-2.5 px-8 py-4 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-sm tracking-wide transition-colors cursor-pointer whitespace-nowrap"
            >
              <Play className="w-4 h-4 fill-current" />
              Начать игру
            </button>
          )}
        </div>

        <div className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-xs text-slate-400 font-mono">
          <span>WASD — ходьба</span>
          <span>Shift — бег</span>
          <span>E / ЛКМ — взаимодействие</span>
          <span>Tab — инвентарь</span>
          <span>Esc — пауза / назад</span>
        </div>
      </div>

      <div className="text-xs text-slate-400">
        Трёхмерный симулятор на WebGL · Автосохранение в браузере
      </div>
    </div>
  );
}
