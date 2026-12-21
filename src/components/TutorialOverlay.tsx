import { Compass, X } from 'lucide-react';
import { GameEngine } from '../game/GameEngine';
import { GameUISnapshot } from '../game/types';

interface TutorialOverlayProps {
  snap: GameUISnapshot;
  engine: GameEngine;
}

const TUTORIAL_STEPS = [
  {
    title: 'Шаг 1/5 · Осмотр автомобиля',
    text: 'Подойдите к машине на подъёмнике или нажмите «Заказы» → «Осмотреть авто».',
  },
  {
    title: 'Шаг 2/5 · Откройте капот',
    text: 'Нажмите на капот автомобиля или кнопку «Открыть капот», чтобы открыть доступ к двигателю.',
  },
  {
    title: 'Шаг 3/5 · Запустите OBD-II диагностику',
    text: 'Откройте меню «OBD-II» и запустите сканирование, чтобы найти скрытые неисправности.',
  },
  {
    title: 'Шаг 4/5 · Выполните ремонт',
    text: 'Нажмите прямо на подсвеченную деталь на машине курсором или пальцем, чтобы снять, заменить и проверить её.',
  },
  {
    title: 'Шаг 5/5 · Сдайте заказ',
    text: 'Когда все поломки устранены, нажмите «Сдать авто», чтобы получить оплату и опыт.',
  },
];

export function TutorialOverlay({ snap, engine }: TutorialOverlayProps) {
  if (snap.tutorialDone || !snap.started || snap.testDriving) return null;
  const idx = Math.min(TUTORIAL_STEPS.length - 1, Math.max(0, snap.tutorialStep));
  const step = TUTORIAL_STEPS[idx];

  return (
    <div className="fixed bottom-24 left-4 z-20 w-[320px] max-w-[90vw] rounded-xl bg-[#0e141d]/94 border border-amber-400/45 shadow-2xl p-3.5 pointer-events-auto">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-1.5 text-[11px] font-mono font-bold text-amber-400">
          <Compass className="w-3.5 h-3.5" />
          ОБУЧЕНИЕ
        </div>
        <button
          onClick={() => engine.skipTutorial()}
          className="text-[11px] text-slate-400 hover:text-white flex items-center gap-1 cursor-pointer"
        >
          Пропустить <X className="w-3 h-3" />
        </button>
      </div>

      <div className="mt-1.5 text-xs font-bold text-white">{step.title}</div>
      <div className="mt-1 text-xs text-slate-300 leading-relaxed">{step.text}</div>

      <div className="mt-2.5 flex items-center gap-1">
        {TUTORIAL_STEPS.map((_, i) => (
          <div
            key={i}
            className={`h-1 flex-1 rounded-full ${
              i <= idx ? 'bg-amber-400' : 'bg-white/15'
            }`}
          />
        ))}
      </div>
    </div>
  );
}
