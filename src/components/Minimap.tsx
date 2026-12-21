import { useEffect, useRef, useState } from 'react';
import { Maximize2, Minimize2 } from 'lucide-react';
import { MinimapEntity } from '../game/types';

interface MinimapProps {
  entities: MinimapEntity[];
  playerYaw: number;
  garageExpanded: boolean;
  garageLiftCount?: number;
}

const CITY_BLOCKS: Array<[number, number, number, number]> = [
  [-52, -28, 13, 19],
  [-28, -32, 15, 25],
  [-5, -36, 16, 21],
  [20, -34, 15, 28],
  [41, -30, 12, 22],
  [-24, 48, 16, 12],
  [24, 48, 16, 12],
];

const TREES: Array<[number, number, number]> = [
  [-32, 19, 2.2],
  [-26, 19, 1.9],
  [-19, 19, 2.1],
  [37, 19, 2.2],
  [43, 19, 2.0],
  [-31, 38, 2.2],
  [-15, 38, 2.0],
  [15, 38, 2.0],
  [31, 38, 2.2],
  [43, 38, 1.9],
  [-46, 18, 2.1],
  [-46, 39, 2.1],
];

const EMPLOYEE_NAME_COLORS: Record<string, string> = {
  Михаил: '#10b981',
  Денис: '#f97316',
  Егор: '#38bdf8',
  Артём: '#a855f7',
  Роман: '#14b8a6',
};

export function Minimap({ entities, playerYaw, garageExpanded, garageLiftCount }: MinimapProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [expanded, setExpanded] = useState(false);

  const displayW = expanded ? 328 : 220;
  const displayH = expanded ? 264 : 178;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(displayW * dpr);
    canvas.height = Math.round(displayH * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const w = displayW;
    const h = displayH;
    const sx = expanded ? 2.68 : 1.82;
    const sy = expanded ? 2.52 : 1.72;
    const centerX = 4; // bias slightly right to cover 5-bay garage + east street nicely
    const centerZ = 15;

    const worldToMap = (x: number, z: number): [number, number] => [
      w / 2 + (x - centerX) * sx,
      h / 2 + (z - centerZ) * sy,
    ];

    // Base surface
    ctx.fillStyle = '#090d14';
    ctx.fillRect(0, 0, w, h);

    // Subtle tactical grid
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.06)';
    ctx.lineWidth = 1;
    const gridStep = 10;
    for (let gx = -60; gx <= 60; gx += gridStep) {
      const [mx] = worldToMap(gx, 0);
      ctx.beginPath();
      ctx.moveTo(mx, 0);
      ctx.lineTo(mx, h);
      ctx.stroke();
    }
    for (let gz = -40; gz <= 60; gz += gridStep) {
      const [, my] = worldToMap(0, gz);
      ctx.beginPath();
      ctx.moveTo(0, my);
      ctx.lineTo(w, my);
      ctx.stroke();
    }

    // Green lawn / park strips along avenues
    ctx.fillStyle = 'rgba(20, 83, 45, 0.24)';
    const [, lawnTopY] = worldToMap(0, 16.5);
    const [, lawnBotY] = worldToMap(0, 35.5);
    ctx.fillRect(0, lawnTopY, w, 5.5 * sy);
    ctx.fillRect(0, lawnBotY, w, 6.5 * sy);

    // Service yard asphalt apron
    const [yardX1, yardY1] = worldToMap(-31, -12);
    const [yardX2, yardY2] = worldToMap(45, 22);
    ctx.fillStyle = '#151c26';
    ctx.fillRect(yardX1, yardY1, yardX2 - yardX1, yardY2 - yardY1);

    // Cross streets (x=-38 west, x=50 east)
    const roadHalfW = 5.4 * sx;
    ctx.fillStyle = '#1f2633';
    [-38, 50].forEach((cx) => {
      const [mx] = worldToMap(cx, 0);
      ctx.fillRect(mx - roadHalfW, 0, roadHalfW * 2, h);
      // Curbs
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(mx - roadHalfW, 0);
      ctx.lineTo(mx - roadHalfW, h);
      ctx.moveTo(mx + roadHalfW, 0);
      ctx.lineTo(mx + roadHalfW, h);
      ctx.stroke();
      // Dashed center line
      ctx.strokeStyle = 'rgba(203, 213, 225, 0.3)';
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(mx, 0);
      ctx.lineTo(mx, h);
      ctx.stroke();
      ctx.setLineDash([]);
    });

    // Main Road (z = 29)
    const [, ry] = worldToMap(0, 29);
    const mainHalfH = 5.6 * sy;
    ctx.fillStyle = '#252e3d';
    ctx.fillRect(0, ry - mainHalfH, w, mainHalfH * 2);

    // Sidewalks along main road
    ctx.fillStyle = '#333f52';
    ctx.fillRect(0, ry - mainHalfH - 2.6, w, 2.6);
    ctx.fillRect(0, ry + mainHalfH, w, 2.6);

    // Road lane center dashes
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.42)';
    ctx.lineWidth = 1;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.moveTo(0, ry);
    ctx.lineTo(w, ry);
    ctx.stroke();
    ctx.setLineDash([]);

    // Intersection zebra boxes
    [-38, 50].forEach((cx) => {
      const [ix] = worldToMap(cx, 29);
      ctx.fillStyle = 'rgba(226, 232, 240, 0.25)';
      ctx.fillRect(ix - roadHalfW, ry - mainHalfH, roadHalfW * 2, 1.5);
      ctx.fillRect(ix - roadHalfW, ry + mainHalfH - 1.5, roadHalfW * 2, 1.5);
    });

    // Main zebra crosswalk connecting garage to Auto Parts Store
    const [zx] = worldToMap(0, 29);
    ctx.fillStyle = '#e2e8f0';
    for (let y = ry - mainHalfH + 2; y <= ry + mainHalfH - 3; y += 3.5) {
      ctx.fillRect(zx - 4.5, y, 9, 1.8);
    }

    // Parking slots near garage (z = 13.5)
    ctx.strokeStyle = 'rgba(245, 158, 11, 0.35)';
    ctx.lineWidth = 1;
    [-6, -2, 2, 6, 10, 14].forEach((px) => {
      const [mx, my] = worldToMap(px, 13.5);
      ctx.strokeRect(mx - 1.6 * sx, my - 2.6 * sy, 3.2 * sx, 5.2 * sy);
    });

    // Multi-story city block footprints with rooftop inner bevel
    CITY_BLOCKS.forEach(([bx, bz, bw, bd]) => {
      const [mx, my] = worldToMap(bx, bz);
      const rw = bw * sx;
      const rd = bd * sy;
      // Drop shadow
      ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
      ctx.fillRect(mx - rw / 2 + 2, my - rd / 2 + 2, rw, rd);
      // Outer parapet
      ctx.fillStyle = '#1b2434';
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.2)';
      ctx.lineWidth = 1;
      ctx.fillRect(mx - rw / 2, my - rd / 2, rw, rd);
      ctx.strokeRect(mx - rw / 2, my - rd / 2, rw, rd);
      // Inner roof deck
      ctx.fillStyle = '#121824';
      const pad = 2.5;
      if (rw > pad * 2 && rd > pad * 2) {
        ctx.fillRect(mx - rw / 2 + pad, my - rd / 2 + pad, rw - pad * 2, rd - pad * 2);
      }
    });

    // Boulevard tree canopies
    TREES.forEach(([tx, tz, tr]) => {
      const [mx, my] = worldToMap(tx, tz);
      ctx.fillStyle = 'rgba(34, 197, 94, 0.42)';
      ctx.beginPath();
      ctx.arc(mx, my, tr * sx * 0.72, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(74, 222, 128, 0.55)';
      ctx.beginPath();
      ctx.arc(mx - 0.6, my - 0.6, tr * sx * 0.34, 0, Math.PI * 2);
      ctx.fill();
    });

    // Expanding Garage footprint (1..5 bays)
    const liftCount = Math.max(1, Math.min(5, garageLiftCount ?? (garageExpanded ? 2 : 1)));
    const garageWidthMeters = 16 + (liftCount - 1) * 6.2;
    const [gx, gz] = worldToMap(-8, -8);
    const gw = garageWidthMeters * sx;
    const gh = 14 * sy;
    ctx.fillStyle = 'rgba(245, 158, 11, 0.14)';
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 1.6;
    ctx.fillRect(gx, gz, gw, gh);
    ctx.strokeRect(gx, gz, gw, gh);

    // Bay divider dashes inside garage
    if (liftCount > 1) {
      ctx.strokeStyle = 'rgba(245, 158, 11, 0.35)';
      ctx.setLineDash([2, 2]);
      ctx.lineWidth = 1;
      for (let b = 1; b < liftCount; b++) {
        const divX = -8 + (b === 1 ? 10 : 10 + (b - 1) * 6.2);
        const [bx] = worldToMap(divX, 0);
        ctx.beginPath();
        ctx.moveTo(bx, gz);
        ctx.lineTo(bx, gz + gh);
        ctx.stroke();
      }
      ctx.setLineDash([]);
    }

    // Street name label
    ctx.fillStyle = 'rgba(203, 213, 225, 0.55)';
    ctx.font = expanded ? '600 8.5px monospace' : '600 6.5px monospace';
    ctx.textAlign = 'center';
    const [stX] = worldToMap(22, 29);
    ctx.fillText('ул. Центральная', stX, ry + 2.5);

    // Street-level neighboring shop markers
    const miniShops: Array<[number, number, string, string]> = [
      [-23, 41.8, 'Кафе', '#d97706'],
      [23, 41.8, 'Шины', '#ef4444'],
      [-56, 40.8, 'Марк.', '#22c55e'],
      [56, 40.8, 'Мойка', '#38bdf8'],
    ];
    miniShops.forEach(([sxPos, szPos, label, color]) => {
      const [smx, smy] = worldToMap(sxPos, szPos);
      const sw = 10.6 * sx;
      const sh = 4.2 * sy;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
      ctx.strokeStyle = color;
      ctx.lineWidth = 1;
      ctx.fillRect(smx - sw / 2, smy - sh / 2, sw, sh);
      ctx.strokeRect(smx - sw / 2, smy - sh / 2, sw, sh);
      ctx.fillStyle = color;
      ctx.font = expanded ? 'bold 6.5px monospace' : 'bold 5px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(label, smx, smy + 1.8);
    });

    // Entities pass 1: static buildings & lifts
    let liftIdx = 0;
    entities.forEach((e) => {
      const [mx, my] = worldToMap(e.x, e.z);
      if (e.type === 'warehouse') {
        const bw = 9 * sx;
        const bh = 9 * sy;
        ctx.fillStyle = 'rgba(16, 185, 129, 0.25)';
        ctx.strokeStyle = '#10b981';
        ctx.lineWidth = 1.2;
        ctx.fillRect(mx - bw / 2, my - bh / 2, bw, bh);
        ctx.strokeRect(mx - bw / 2, my - bh / 2, bw, bh);
        ctx.fillStyle = '#a7f3d0';
        ctx.font = expanded ? 'bold 7.5px monospace' : 'bold 6px monospace';
        ctx.textAlign = 'center';
        ctx.fillText('Склад', mx, my + 2.5);
      } else if (e.type === 'shop') {
        const bw = 9.5 * sx;
        const bh = 8.5 * sy;
        ctx.fillStyle = 'rgba(59, 130, 246, 0.25)';
        ctx.strokeStyle = '#3b82f6';
        ctx.lineWidth = 1.2;
        ctx.fillRect(mx - bw / 2, my - bh / 2, bw, bh);
        ctx.strokeRect(mx - bw / 2, my - bh / 2, bw, bh);
        ctx.fillStyle = '#bfdbfe';
        ctx.font = expanded ? 'bold 7px monospace' : 'bold 5.5px monospace';
        ctx.textAlign = 'center';
        ctx.fillText('Оборуд.', mx, my + 2.5);
      } else if (e.type === 'parts_store') {
        const bw = 18 * sx;
        const bh = 8 * sy;
        ctx.fillStyle = 'rgba(16, 185, 129, 0.24)';
        ctx.strokeStyle = '#34d399';
        ctx.lineWidth = 1.4;
        ctx.fillRect(mx - bw / 2, my - bh / 2, bw, bh);
        ctx.strokeRect(mx - bw / 2, my - bh / 2, bw, bh);
        // Yellow loading dock on north side
        ctx.fillStyle = 'rgba(250, 204, 21, 0.55)';
        ctx.fillRect(mx - 4 * sx, my - bh / 2 - 2.5, 8 * sx, 2.5);
        ctx.fillStyle = '#d1fae5';
        ctx.font = expanded ? 'bold 8px monospace' : 'bold 6px monospace';
        ctx.textAlign = 'center';
        ctx.fillText('ЗАПЧ 24/7', mx, my + 2.5);
      } else if (e.type === 'lift') {
        liftIdx += 1;
        const lw = 3.2 * sx;
        const lh = 4.6 * sy;
        ctx.fillStyle = 'rgba(59, 130, 246, 0.32)';
        ctx.strokeStyle = 'rgba(96, 165, 250, 0.75)';
        ctx.lineWidth = 1;
        ctx.fillRect(mx - lw / 2, my - lh / 2, lw, lh);
        ctx.strokeRect(mx - lw / 2, my - lh / 2, lw, lh);
        ctx.fillStyle = '#e0f2fe';
        ctx.font = expanded ? 'bold 7px monospace' : 'bold 5px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(`П${liftIdx}`, mx, my + 2);
      } else if (e.type === 'computer') {
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(mx - 2.5, my - 2.5, 5, 5);
        ctx.strokeStyle = '#090d14';
        ctx.lineWidth = 0.8;
        ctx.strokeRect(mx - 2.5, my - 2.5, 5, 5);
      }
    });

    // Entities pass 2: cars, traffic, courier, employees, faults
    entities.forEach((e) => {
      const [mx, my] = worldToMap(e.x, e.z);
      if (e.type === 'traffic') {
        ctx.save();
        ctx.translate(mx, my);
        ctx.rotate(-(e.yaw ?? Math.PI / 2));
        ctx.fillStyle = '#94a3b8';
        ctx.fillRect(-1.4 * sx, -2.5 * sy, 2.8 * sx, 5.0 * sy);
        // tiny headlights
        ctx.fillStyle = '#fef08a';
        ctx.fillRect(-1.0 * sx, 2.1 * sy, 0.7 * sx, 0.6 * sy);
        ctx.fillRect(0.3 * sx, 2.1 * sy, 0.7 * sx, 0.6 * sy);
        ctx.restore();
      } else if (e.type === 'car_waiting') {
        ctx.fillStyle = '#f59e0b';
        ctx.strokeStyle = '#090d14';
        ctx.lineWidth = 0.9;
        ctx.fillRect(mx - 1.5 * sx, my - 2.4 * sy, 3.0 * sx, 4.8 * sy);
        ctx.strokeRect(mx - 1.5 * sx, my - 2.4 * sy, 3.0 * sx, 4.8 * sy);
      } else if (e.type === 'car_bay') {
        ctx.fillStyle = '#22c55e';
        ctx.strokeStyle = '#090d14';
        ctx.lineWidth = 0.9;
        ctx.fillRect(mx - 1.5 * sx, my - 2.4 * sy, 3.0 * sx, 4.8 * sy);
        ctx.strokeRect(mx - 1.5 * sx, my - 2.4 * sy, 3.0 * sx, 4.8 * sy);
      } else if (e.type === 'courier') {
        ctx.fillStyle = '#fb923c';
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1;
        ctx.fillRect(mx - 4.5, my - 3, 9, 6);
        ctx.strokeRect(mx - 4.5, my - 3, 9, 6);
      } else if (e.type === 'employee') {
        const dotColor = EMPLOYEE_NAME_COLORS[e.label ?? ''] || '#38bdf8';
        const r = expanded ? 5.2 : 4.2;
        ctx.fillStyle = dotColor;
        ctx.beginPath();
        ctx.arc(mx, my, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#090d14';
        ctx.lineWidth = 1.1;
        ctx.stroke();
        if (e.label) {
          ctx.fillStyle = '#ffffff';
          ctx.font = expanded ? 'bold 6.8px sans-serif' : 'bold 5.5px sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(e.label.charAt(0).toUpperCase(), mx, my + 0.3);
          ctx.textBaseline = 'alphabetic';
        }
      } else if (e.type === 'fault') {
        // Red warning triangle for equipment breakdown
        const tr = expanded ? 6.2 : 5;
        ctx.fillStyle = '#ef4444';
        ctx.strokeStyle = '#fef2f2';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(mx, my - tr);
        ctx.lineTo(mx + tr * 0.9, my + tr * 0.72);
        ctx.lineTo(mx - tr * 0.9, my + tr * 0.72);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        ctx.font = expanded ? 'bold 7.5px sans-serif' : 'bold 6px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('!', mx, my + tr * 0.5);
      }
    });

    // Player FOV cone + directional arrow (drawn last on top)
    const player = entities.find((e) => e.type === 'player');
    if (player) {
      const [px, py] = worldToMap(player.x, player.z);
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(-playerYaw);

      // FOV cone
      const coneLen = expanded ? 26 : 18;
      const grad = ctx.createRadialGradient(0, 0, 2, 0, 0, coneLen);
      grad.addColorStop(0, 'rgba(255, 255, 255, 0.28)');
      grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, coneLen, -Math.PI / 2 - 0.52, -Math.PI / 2 + 0.52);
      ctx.closePath();
      ctx.fill();

      // Arrow marker
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#090d14';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(0, expanded ? -7 : -5.5);
      ctx.lineTo(expanded ? 4.8 : 4, expanded ? 5 : 4.2);
      ctx.lineTo(0, expanded ? 2.6 : 2);
      ctx.lineTo(expanded ? -4.8 : -4, expanded ? 5 : 4.2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Compass rose badge (top-left)
    const cx = 14;
    const cy = 14;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.beginPath();
    ctx.arc(cx, cy, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = '#f87171';
    ctx.font = 'bold 8px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('С', cx, cy + 0.5);
    ctx.textBaseline = 'alphabetic';
  }, [entities, playerYaw, garageExpanded, garageLiftCount, displayW, displayH, expanded]);

  return (
    <div className="relative rounded-lg overflow-hidden border border-white/15 bg-[#090d14] shadow-xl">
      <canvas
        ref={canvasRef}
        style={{ width: `${displayW}px`, height: `${displayH}px` }}
        className="block"
      />
      <button
        onClick={() => setExpanded((v) => !v)}
        className="absolute top-1.5 right-1.5 p-1 rounded bg-[#0f172a]/90 hover:bg-[#1e293b] border border-white/15 text-slate-200 cursor-pointer"
        title={expanded ? 'Уменьшить карту' : 'Увеличить карту'}
      >
        {expanded ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
      </button>
      <div className="px-2 py-1 flex items-center justify-between gap-2 text-[9px] font-mono text-slate-300 border-t border-white/10 bg-[#0b1018]">
        <span className="text-amber-400">■ Гараж</span>
        <span className="text-emerald-400">■ Запч.</span>
        <span className="text-orange-400">■ Курьер</span>
        <span className="text-red-400">▲ Сбой</span>
      </div>
    </div>
  );
}
