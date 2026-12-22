import React, { useEffect, useState } from 'react';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Zap } from 'lucide-react';

interface TouchControlsProps {
  onVirtualKey: (code: string, pressed: boolean) => void;
  showSprint?: boolean;
}

function isTouchDevice(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia?.('(pointer: coarse)').matches ||
    'ontouchstart' in window ||
    navigator.maxTouchPoints > 0
  );
}

export const TouchControls: React.FC<TouchControlsProps> = ({
  onVirtualKey,
  showSprint = true,
}) => {
  const [visible, setVisible] = useState(false);
  const [active, setActive] = useState<Record<string, boolean>>({});

  useEffect(() => {
    setVisible(isTouchDevice());
    return () => {
      ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ShiftLeft'].forEach((code) => {
        onVirtualKey(code, false);
      });
    };
  }, [onVirtualKey]);

  if (!visible) return null;

  const setKey = (code: string, pressed: boolean) => {
    onVirtualKey(code, pressed);
    setActive((prev) => (prev[code] === pressed ? prev : { ...prev, [code]: pressed }));
  };

  const bindBtn = (code: string) => ({
    onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      e.stopPropagation();
      e.currentTarget.setPointerCapture?.(e.pointerId);
      setKey(code, true);
    },
    onPointerUp: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      e.stopPropagation();
      setKey(code, false);
    },
    onPointerCancel: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      setKey(code, false);
    },
    onLostPointerCapture: () => {
      setKey(code, false);
    },
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
  });

  const btnClass = (code: string) =>
    `flex items-center justify-center w-12 h-12 rounded-xl border text-slate-100 select-none touch-none transition-colors ${
      active[code]
        ? 'bg-amber-500/80 border-amber-300 text-slate-950'
        : 'bg-slate-900/70 border-slate-500/40 active:bg-amber-500/70'
    }`;

  return (
    <div
      className="fixed bottom-16 left-4 z-30 flex items-end gap-3 pointer-events-none select-none"
      style={{
        paddingLeft: 'env(safe-area-inset-left, 0px)',
        paddingBottom: 'env(safe-area-inset-bottom, 0px)',
      }}
    >
      <div className="grid grid-cols-3 gap-1.5 pointer-events-auto">
        <div />
        <button
          type="button"
          aria-label="Вперёд"
          className={btnClass('KeyW')}
          {...bindBtn('KeyW')}
        >
          <ArrowUp className="w-5 h-5" />
        </button>
        <div />
        <button
          type="button"
          aria-label="Влево"
          className={btnClass('KeyA')}
          {...bindBtn('KeyA')}
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <button
          type="button"
          aria-label="Назад"
          className={btnClass('KeyS')}
          {...bindBtn('KeyS')}
        >
          <ArrowDown className="w-5 h-5" />
        </button>
        <button
          type="button"
          aria-label="Вправо"
          className={btnClass('KeyD')}
          {...bindBtn('KeyD')}
        >
          <ArrowRight className="w-5 h-5" />
        </button>
      </div>

      {showSprint && (
        <button
          type="button"
          aria-label="Ускорение"
          className={`pointer-events-auto flex flex-col items-center justify-center w-12 h-12 rounded-xl border text-[10px] font-bold tracking-wide select-none touch-none transition-colors ${
            active['ShiftLeft']
              ? 'bg-amber-500/80 border-amber-300 text-slate-950'
              : 'bg-slate-900/70 border-slate-500/40 text-amber-300'
          }`}
          {...bindBtn('ShiftLeft')}
        >
          <Zap className="w-4 h-4" />
          <span>SHIFT</span>
        </button>
      )}
    </div>
  );
};
