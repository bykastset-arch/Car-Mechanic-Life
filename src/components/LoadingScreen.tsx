import { useEffect, useState } from 'react';
import loadingGarageUrl from '../assets/images/loading_screen_garage_1797847327995.jpg';

interface LoadingScreenProps {
  ready: boolean;
  onComplete: () => void;
}

const LOADING_STAGES = [
  'Инициализация 3D-мастерской…',
  'Подготовка подъёмников и оборудования…',
  'Загрузка автомобилей и запчастей…',
  'Запуск города и трафика…',
  'Готово к работе',
];

export function LoadingScreen({ ready, onComplete }: LoadingScreenProps) {
  const [progress, setProgress] = useState(8);
  const [imgError, setImgError] = useState(false);
  const [fading, setFading] = useState(false);

  useEffect(() => {
    const start = performance.now();
    const minDurationMs = 1550;
    let done = false;
    let fadeTimer = 0;
    let completeTimer = 0;

    const timer = window.setInterval(() => {
      const elapsed = performance.now() - start;
      const ratio = Math.min(1, elapsed / minDurationMs);
      const target = ready
        ? Math.min(100, Math.round(ratio * 100))
        : Math.min(88, Math.round(ratio * 84));

      setProgress((prev) => (target > prev ? target : prev));

      if (ready && ratio >= 1 && !done) {
        done = true;
        setProgress(100);
        window.clearInterval(timer);
        fadeTimer = window.setTimeout(() => setFading(true), 220);
        completeTimer = window.setTimeout(() => onComplete(), 760);
      }
    }, 45);

    return () => {
      window.clearInterval(timer);
      if (fadeTimer) window.clearTimeout(fadeTimer);
      if (completeTimer) window.clearTimeout(completeTimer);
    };
  }, [ready, onComplete]);

  const stageIndex = Math.min(
    LOADING_STAGES.length - 1,
    Math.floor((progress / 100) * LOADING_STAGES.length)
  );

  return (
    <div
      className={`fixed inset-0 z-50 flex flex-col justify-between bg-[#0b0e14] transition-opacity duration-500 ${
        fading ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
      aria-live="polite"
      aria-label="Загрузка игры Car Mechanic Life"
    >
      {/* Full-bleed loading artwork with graceful CSS fallback */}
      {!imgError ? (
        <img
          src={loadingGarageUrl}
          alt="Автомастерская Car Mechanic Life"
          referrerPolicy="no-referrer"
          onError={() => setImgError(true)}
          className="absolute inset-0 w-full h-full object-cover"
        />
      ) : (
        <div className="absolute inset-0 bg-gradient-to-br from-[#161d29] via-[#0e131b] to-[#1f1912]" />
      )}

      {/* Measured dark contrast scrim for crisp WCAG legibility */}
      <div className="absolute inset-0 bg-gradient-to-t from-[#090c11]/95 via-[#090c11]/35 to-[#090c11]/50" />

      {/* Top quiet kicker */}
      <div className="relative z-10 flex items-center justify-between px-8 pt-8 md:px-14 md:pt-10">
        <div className="text-xs font-mono tracking-widest text-amber-300/90 uppercase">
          Автосервис · Диагностика · Тюнинг
        </div>
      </div>

      {/* Bottom brand anchor & smooth progress bar */}
      <div className="relative z-10 px-8 pb-10 md:px-14 md:pb-14 max-w-2xl w-full">
        <h1
          className="font-display text-5xl md:text-7xl font-bold tracking-tight text-white leading-[0.95]"
          style={{ textWrap: 'balance' }}
        >
          CAR MECHANIC
          <span className="block text-amber-400">LIFE</span>
        </h1>

        <div className="mt-7 w-full max-w-md space-y-2.5">
          <div className="flex items-center justify-between text-xs text-slate-200">
            <span className="font-medium truncate pr-4">{LOADING_STAGES[stageIndex]}</span>
            <span className="font-mono font-semibold text-amber-300 tabular-nums shrink-0">
              {progress}%
            </span>
          </div>
          <div className="h-1.5 w-full rounded-full bg-white/15 overflow-hidden">
            <div
              className="h-full rounded-full bg-amber-400 transition-[width] duration-150 ease-out"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
