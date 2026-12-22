import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  FastForward,
  MessageSquare,
  RotateCcw,
  Sparkles,
  Wrench,
  X,
} from 'lucide-react';
import {
  buildClientDialogue,
  ClientDialogueScript,
  ClientReplyOption,
  CutsceneMood,
  CutsceneScenario,
} from '../game/clientDialogues';
import { GameEngine } from '../game/GameEngine';
import { CustomerOrder, VehicleType } from '../game/types';

interface ClientDialogueModalProps {
  order: CustomerOrder;
  engine: GameEngine;
  shopOpen: boolean;
  onClose: () => void;
  onInspectOrder: (orderId: string) => void;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  life: number;
  maxLife: number;
  color: string;
  kind: 'spark' | 'smoke' | 'debris' | 'rain';
}

function hashStr(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function ClientAvatar({ name, tone }: { name: string; tone: ClientDialogueScript['clientTone'] }) {
  const h = hashStr(name);
  const skins = ['#f0c9ab', '#e2b18d', '#d39e79', '#f2d4bb'];
  const hairs = ['#2c1e16', '#5c3a21', '#1c1917', '#8a5a2b', '#475569'];
  const jackets = ['#2563eb', '#0f766e', '#b91c1c', '#4338ca', '#b45309', '#334155'];
  const skin = skins[h % skins.length];
  const hair = hairs[(h >> 3) % hairs.length];
  const jacket = jackets[(h >> 5) % jackets.length];
  const mouthPath =
    tone === 'upset' || tone === 'annoyed'
      ? 'M 25 41 Q 32 36 39 41'
      : tone === 'worried'
      ? 'M 26 40 Q 32 38 38 40'
      : 'M 25 38 Q 32 43 39 38';

  return (
    <div className="w-16 h-16 rounded-xl overflow-hidden border border-white/15 bg-[#1b2434] shrink-0">
      <svg viewBox="0 0 64 64" className="w-full h-full">
        <rect width="64" height="64" fill="#172030" />
        <path d="M 8 64 Q 14 48 32 48 Q 50 48 56 64 Z" fill={jacket} />
        <rect x="27" y="42" width="10" height="10" rx="3" fill={skin} />
        <ellipse cx="32" cy="30" rx="14" ry="15" fill={skin} />
        <path d="M 18 28 Q 18 12 32 12 Q 46 12 46 28 Q 42 18 32 20 Q 22 18 18 28 Z" fill={hair} />
        <circle cx="27" cy="29" r="1.8" fill="#0f172a" />
        <circle cx="37" cy="29" r="1.8" fill="#0f172a" />
        <path
          d={tone === 'upset' || tone === 'annoyed' ? 'M 23 24 L 29 26 M 41 24 L 35 26' : 'M 24 25 L 29 25 M 35 25 L 40 25'}
          stroke={hair}
          strokeWidth="2"
          strokeLinecap="round"
        />
        <path d={mouthPath} stroke="#5c2b29" strokeWidth="2" fill="none" strokeLinecap="round" />
      </svg>
    </div>
  );
}

function drawCarProfile(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  type: VehicleType,
  color: string,
  opts: {
    scale?: number;
    wheelSpin?: number;
    pitch?: number;
    flip?: boolean;
    headlightsOn?: boolean;
    brakeOn?: boolean;
    hoodLift?: number;
    doorDent?: number;
    flatRear?: boolean;
    hazardOn?: boolean;
  } = {}
) {
  const {
    scale = 1,
    wheelSpin = 0,
    pitch = 0,
    flip = false,
    headlightsOn = true,
    brakeOn = false,
    hoodLift = 0,
    doorDent = 0,
    flatRear = false,
    hazardOn = false,
  } = opts;

  ctx.save();
  ctx.translate(x, y);
  if (flip) ctx.scale(-scale, scale);
  else ctx.scale(scale, scale);
  ctx.rotate(pitch);

  const isSuv = type === 'suv';
  const isTruck = type === 'truck';
  const isSports = type === 'sports';
  const isHatch = type === 'hatchback';

  const bodyL = isTruck ? 210 : isSuv ? 196 : isHatch ? 168 : 190;
  const halfL = bodyL / 2;
  const bodyH = isTruck ? 38 : isSuv ? 40 : isSports ? 26 : 32;
  const cabTopY = isTruck ? -78 : isSuv ? -78 : isSports ? -52 : -66;
  const rearDrop = flatRear ? 7 : 0;

  // Ground contact shadow
  ctx.fillStyle = 'rgba(0,0,0,0.42)';
  ctx.beginPath();
  ctx.ellipse(0, 12, halfL + 6, 9, 0, 0, Math.PI * 2);
  ctx.fill();

  // Lower body shell
  ctx.fillStyle = color;
  ctx.strokeStyle = 'rgba(15,23,42,0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(-halfL, -bodyH + rearDrop * 0.4, bodyL, bodyH, isSports ? 8 : 6);
  ctx.fill();
  ctx.stroke();

  // Cabin upper greenhouse
  ctx.fillStyle = color;
  ctx.beginPath();
  if (isTruck) {
    ctx.moveTo(-20, -bodyH);
    ctx.lineTo(-10, cabTopY);
    ctx.lineTo(38, cabTopY);
    ctx.lineTo(58, -bodyH);
  } else if (isSuv || isHatch) {
    ctx.moveTo(-halfL + 10, -bodyH);
    ctx.lineTo(-halfL + 22, cabTopY);
    ctx.lineTo(28, cabTopY);
    ctx.lineTo(56, -bodyH);
  } else if (isSports) {
    ctx.moveTo(-halfL + 28, -bodyH);
    ctx.lineTo(-22, cabTopY);
    ctx.lineTo(18, cabTopY);
    ctx.lineTo(54, -bodyH);
  } else {
    ctx.moveTo(-halfL + 26, -bodyH);
    ctx.lineTo(-halfL + 44, cabTopY);
    ctx.lineTo(22, cabTopY);
    ctx.lineTo(52, -bodyH);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Side windows
  ctx.fillStyle = 'rgba(17, 29, 46, 0.86)';
  ctx.beginPath();
  if (isTruck) {
    ctx.moveTo(-12, -bodyH - 2);
    ctx.lineTo(-4, cabTopY + 5);
    ctx.lineTo(34, cabTopY + 5);
    ctx.lineTo(48, -bodyH - 2);
  } else if (isSuv || isHatch) {
    ctx.moveTo(-halfL + 20, -bodyH - 2);
    ctx.lineTo(-halfL + 29, cabTopY + 5);
    ctx.lineTo(24, cabTopY + 5);
    ctx.lineTo(46, -bodyH - 2);
  } else if (isSports) {
    ctx.moveTo(-halfL + 44, -bodyH - 1);
    ctx.lineTo(-18, cabTopY + 5);
    ctx.lineTo(16, cabTopY + 5);
    ctx.lineTo(44, -bodyH - 1);
  } else {
    ctx.moveTo(-halfL + 34, -bodyH - 2);
    ctx.lineTo(-halfL + 49, cabTopY + 5);
    ctx.lineTo(20, cabTopY + 5);
    ctx.lineTo(44, -bodyH - 2);
  }
  ctx.closePath();
  ctx.fill();

  // Window shine highlight
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.fillRect(-10, cabTopY + 8, 22, 6);

  // Driver silhouette inside cabin
  ctx.fillStyle = 'rgba(226,232,240,0.45)';
  ctx.beginPath();
  ctx.arc(6, cabTopY + 19, 8, 0, Math.PI * 2);
  ctx.fill();

  // B-pillar line
  ctx.strokeStyle = 'rgba(15,23,42,0.85)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-12, -bodyH - 2);
  ctx.lineTo(-12, cabTopY + 4);
  ctx.stroke();

  // Door seam + dent visual
  ctx.strokeStyle = 'rgba(15,23,42,0.45)';
  ctx.lineWidth = 1.6;
  ctx.strokeRect(-10, -bodyH + 3, 44, bodyH - 8);
  // Handle
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(-5, -bodyH + 10, 10, 3);

  if (doorDent > 0.05) {
    ctx.save();
    ctx.translate(12, -bodyH + 16);
    ctx.fillStyle = `rgba(20, 24, 30, ${0.42 * doorDent})`;
    ctx.beginPath();
    ctx.ellipse(0, 0, 19 * doorDent, 12 * doorDent, -0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = `rgba(248, 250, 252, ${0.75 * doorDent})`;
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(-10 + i * 5, -6);
      ctx.lineTo(-4 + i * 6, 7);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Hood pop / rattle
  if (hoodLift > 0.01) {
    ctx.save();
    ctx.translate(48, -bodyH);
    ctx.rotate(-hoodLift * 0.42);
    ctx.fillStyle = color;
    ctx.fillRect(0, -4, halfL - 50, 6);
    ctx.restore();
  }

  // Sports spoiler
  if (isSports) {
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(-halfL + 4, -bodyH - 14, 22, 4);
    ctx.fillRect(-halfL + 12, -bodyH - 12, 4, 12);
  }

  // Truck cargo bed side highlight
  if (isTruck) {
    ctx.fillStyle = 'rgba(15,23,42,0.22)';
    ctx.fillRect(-halfL + 6, -bodyH + 4, 72, bodyH - 10);
  }

  // Headlight beam & lens
  if (headlightsOn) {
    const beam = ctx.createLinearGradient(halfL, -16, halfL + 145, -16);
    beam.addColorStop(0, 'rgba(254, 243, 199, 0.52)');
    beam.addColorStop(1, 'rgba(254, 243, 199, 0)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(halfL, -22);
    ctx.lineTo(halfL + 145, -42);
    ctx.lineTo(halfL + 145, 22);
    ctx.lineTo(halfL, -10);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = headlightsOn ? '#fef9c3' : '#64748b';
  ctx.fillRect(halfL - 6, -bodyH + 7, 7, 9);

  // Taillight / brake light
  ctx.fillStyle = brakeOn ? '#ff3b3b' : '#991b1b';
  ctx.fillRect(-halfL - 1, -bodyH + 7, 7, 9);
  if (brakeOn) {
    ctx.fillStyle = 'rgba(239,68,68,0.45)';
    ctx.beginPath();
    ctx.arc(-halfL, -bodyH + 11, 20, 0, Math.PI * 2);
    ctx.fill();
  }
  if (hazardOn) {
    ctx.fillStyle = 'rgba(245,158,11,0.85)';
    ctx.beginPath();
    ctx.arc(-halfL + 4, -bodyH + 18, 6, 0, Math.PI * 2);
    ctx.arc(halfL - 4, -bodyH + 18, 6, 0, Math.PI * 2);
    ctx.fill();
  }

  // Wheels
  const drawWheel = (wx: number, isRear: boolean) => {
    const r = isTruck || isSuv ? 22 : 19;
    const wy = isRear && flatRear ? 4 : -1;
    ctx.save();
    ctx.translate(wx, wy);
    // Arch shadow
    ctx.fillStyle = '#090d14';
    ctx.beginPath();
    ctx.arc(0, 0, r + 4, Math.PI, 0);
    ctx.fill();

    // Tire
    ctx.fillStyle = '#14171c';
    ctx.beginPath();
    if (isRear && flatRear) {
      ctx.ellipse(0, 4, r + 3, r * 0.62, 0, 0, Math.PI * 2);
    } else {
      ctx.arc(0, 0, r, 0, Math.PI * 2);
    }
    ctx.fill();

    // Rim + spokes
    ctx.rotate(wheelSpin);
    ctx.fillStyle = '#94a3b8';
    ctx.beginPath();
    ctx.arc(0, isRear && flatRear ? 4 : 0, r * 0.56, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 2.4;
    for (let s = 0; s < 5; s++) {
      const ang = (s / 5) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(0, isRear && flatRear ? 4 : 0);
      ctx.lineTo(Math.cos(ang) * r * 0.52, (isRear && flatRear ? 4 : 0) + Math.sin(ang) * r * 0.52);
      ctx.stroke();
    }
    ctx.restore();
  };

  drawWheel(-halfL + 36, true);
  drawWheel(halfL - 36, false);

  ctx.restore();
}

function drawSceneBackground(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  mood: CutsceneMood,
  scrollX: number,
  scenario: CutsceneScenario
) {
  // Sky gradient
  const sky = ctx.createLinearGradient(0, 0, 0, h * 0.68);
  if (mood === 'rain') {
    sky.addColorStop(0, '#0f172a');
    sky.addColorStop(1, '#1e293b');
  } else if (mood === 'dusk') {
    sky.addColorStop(0, '#1e293b');
    sky.addColorStop(0.55, '#475569');
    sky.addColorStop(1, '#9a5b3c');
  } else {
    sky.addColorStop(0, '#2c537f');
    sky.addColorStop(0.7, '#6494be');
    sky.addColorStop(1, '#bdd6ec');
  }
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h * 0.72);

  // Sun / moon glow
  ctx.fillStyle = mood === 'rain' ? 'rgba(226,232,240,0.22)' : mood === 'dusk' ? 'rgba(251,146,60,0.55)' : 'rgba(254,249,195,0.68)';
  ctx.beginPath();
  ctx.arc(w * 0.78, h * 0.24, mood === 'dusk' ? 42 : 30, 0, Math.PI * 2);
  ctx.fill();

  // Far parallax city blocks
  const farOffset = -(scrollX * 0.16) % 180;
  ctx.fillStyle = mood === 'day' ? '#47617a' : '#131b29';
  for (let bx = farOffset - 180; bx < w + 180; bx += 90) {
    const bh = 60 + ((Math.abs(Math.round(bx / 90)) * 37) % 62);
    ctx.fillRect(bx, h * 0.66 - bh, 74, bh);
    if (mood !== 'day') {
      ctx.fillStyle = 'rgba(251, 191, 36, 0.35)';
      for (let wy = h * 0.66 - bh + 12; wy < h * 0.62; wy += 16) {
        ctx.fillRect(bx + 12, wy, 10, 8);
        ctx.fillRect(bx + 32, wy, 10, 8);
        ctx.fillRect(bx + 52, wy, 10, 8);
      }
      ctx.fillStyle = '#131b29';
    }
  }

  // Side street intersection opening for door_crash scenario
  if (scenario === 'door_crash') {
    ctx.fillStyle = '#242b38';
    ctx.fillRect(w * 0.44 - 46, h * 0.56, 92, h * 0.2);
  }

  // Midground trees & streetlights
  const treeOffset = -(scrollX * 0.45) % 240;
  for (let tx = treeOffset - 160; tx < w + 240; tx += 240) {
    // Trunk
    ctx.fillStyle = '#47362b';
    ctx.fillRect(tx, h * 0.52, 10, h * 0.17);
    // Canopy
    ctx.fillStyle = mood === 'day' ? '#3d6e4c' : '#203b2f';
    ctx.beginPath();
    ctx.arc(tx + 5, h * 0.5, 28, 0, Math.PI * 2);
    ctx.fill();

    // Street lamp
    const lx = tx + 115;
    ctx.fillStyle = '#334155';
    ctx.fillRect(lx, h * 0.32, 5, h * 0.37);
    ctx.fillRect(lx, h * 0.32, 22, 4);
    if (mood !== 'day') {
      const lamp = ctx.createRadialGradient(lx + 20, h * 0.35, 2, lx + 20, h * 0.35, 48);
      lamp.addColorStop(0, 'rgba(253,224,71,0.55)');
      lamp.addColorStop(1, 'rgba(253,224,71,0)');
      ctx.fillStyle = lamp;
      ctx.beginPath();
      ctx.arc(lx + 20, h * 0.35, 48, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Curb & asphalt road
  ctx.fillStyle = '#64748b';
  ctx.fillRect(0, h * 0.67, w, 12);
  ctx.fillStyle = '#1f242c';
  ctx.fillRect(0, h * 0.69, w, h * 0.31);

  // Dashed lane markings
  ctx.fillStyle = mood === 'rain' ? '#94a3b8' : '#e2e8f0';
  const laneOff = -(scrollX % 96);
  for (let x = laneOff - 96; x < w + 96; x += 96) {
    ctx.fillRect(x, h * 0.82, 48, 6);
  }
}

export function ClientDialogueModal({
  order,
  engine,
  shopOpen,
  onClose,
  onInspectOrder,
}: ClientDialogueModalProps) {
  const orderId = order.id;
  const orderVehicleType = order.vehicle.type;
  const orderVehicleColor = order.vehicle.color;
  const script = useMemo(() => buildClientDialogue(order), [orderId]); // eslint-disable-line react-hooks/exhaustive-deps
  const scriptRef = useRef(script);
  scriptRef.current = script;
  const engineRef = useRef(engine);
  engineRef.current = engine;
  const vehMetaRef = useRef({ type: orderVehicleType, color: orderVehicleColor });
  vehMetaRef.current = { type: orderVehicleType, color: orderVehicleColor };

  const [phase, setPhase] = useState<'cutscene' | 'dialogue'>('cutscene');
  const [cutsceneRunId, setCutsceneRunId] = useState(0);
  const [selectedReply, setSelectedReply] = useState<ClientReplyOption | null>(null);
  const [clueResult, setClueResult] = useState<string | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const captionRef = useRef<HTMLSpanElement | null>(null);
  const progressBarRef = useRef<HTMLDivElement | null>(null);
  const progressTextRef = useRef<HTMLSpanElement | null>(null);

  useEffect(() => {
    setPhase('cutscene');
    setSelectedReply(null);
    setClueResult(null);
    setCutsceneRunId((v) => v + 1);
  }, [orderId]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      } else if (phase === 'cutscene' && (e.code === 'Space' || e.code === 'Enter')) {
        e.preventDefault();
        e.stopPropagation();
        setPhase('dialogue');
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [phase, onClose]);

  // Run animated breakdown flashback cutscene on canvas (immune to background snapshot re-renders)
  useEffect(() => {
    if (phase !== 'cutscene') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const activeScript = scriptRef.current;
    const activeVeh = vehMetaRef.current;

    const W = 860;
    const H = 360;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const start = performance.now();
    const duration = activeScript.durationMs;
    let raf = 0;
    let sfxPlayed = false;
    let scrollX = 0;
    let prev = start;
    let lastCaption = '';
    const particles: Particle[] = [];

    if (activeScript.mood === 'rain') {
      for (let i = 0; i < 65; i++) {
        particles.push({
          x: Math.random() * W,
          y: Math.random() * H,
          vx: -140,
          vy: 420 + Math.random() * 140,
          r: 1.5,
          life: 1,
          maxLife: 1,
          color: 'rgba(186,230,253,0.45)',
          kind: 'rain',
        });
      }
    }

    const spawnBurst = (bx: number, by: number, count: number, kind: Particle['kind'], color: string) => {
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = kind === 'spark' ? 90 + Math.random() * 240 : 25 + Math.random() * 85;
        particles.push({
          x: bx,
          y: by,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - (kind === 'smoke' ? 55 : 70),
          r: kind === 'smoke' ? 10 + Math.random() * 18 : 2 + Math.random() * 3.2,
          life: 0,
          maxLife: kind === 'smoke' ? 1.1 + Math.random() * 0.7 : 0.4 + Math.random() * 0.45,
          color,
          kind,
        });
      }
    };

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - prev) / 1000));
      prev = now;
      const t = Math.min(1, (now - start) / duration);
      const pct = Math.round(t * 100);
      if (progressBarRef.current) progressBarRef.current.style.width = `${pct}%`;
      if (progressTextRef.current) progressTextRef.current.textContent = `${pct}%`;

      const cap =
        activeScript.captions.find((c) => t >= c.from && t < c.to)?.text ||
        activeScript.captions[activeScript.captions.length - 1]?.text ||
        '';
      if (cap !== lastCaption) {
        lastCaption = cap;
        if (captionRef.current) captionRef.current.textContent = cap;
      }

      if (!sfxPlayed && t >= activeScript.impactAt) {
        sfxPlayed = true;
        engineRef.current.playCutsceneSfx(activeScript.cutsceneSfx);
        if (activeScript.scenario === 'door_crash') {
          spawnBurst(W * 0.5, H * 0.71, 28, 'spark', '#fbbf24');
          spawnBurst(W * 0.5, H * 0.7, 10, 'smoke', 'rgba(226,232,240,0.65)');
        } else if (activeScript.scenario === 'brake_skid') {
          spawnBurst(W * 0.46, H * 0.76, 18, 'smoke', 'rgba(226,232,240,0.65)');
          spawnBurst(W * 0.54, H * 0.76, 14, 'spark', '#fb923c');
        } else if (activeScript.scenario === 'tire_blowout') {
          spawnBurst(W * 0.42, H * 0.77, 18, 'smoke', 'rgba(203,213,225,0.75)');
          spawnBurst(W * 0.42, H * 0.77, 12, 'debris', '#0f172a');
        } else if (activeScript.scenario === 'pothole_hit') {
          spawnBurst(W * 0.52, H * 0.77, 16, 'debris', '#64748b');
          spawnBurst(W * 0.52, H * 0.76, 12, 'smoke', 'rgba(180,165,140,0.55)');
        } else if (activeScript.scenario === 'battery_dead') {
          spawnBurst(W * 0.56, H * 0.69, 18, 'spark', '#38bdf8');
        } else if (activeScript.scenario === 'exhaust_smoke') {
          spawnBurst(W * 0.34, H * 0.73, 18, 'smoke', 'rgba(30,36,44,0.8)');
          spawnBurst(W * 0.34, H * 0.73, 14, 'spark', '#f97316');
        } else if (activeScript.scenario === 'aero_clip' || activeScript.scenario === 'paint_scratch') {
          spawnBurst(W * 0.55, H * 0.75, 22, 'spark', '#fde047');
        }
      }

      // Compute car speeds & camera shake
      const impacted = t >= activeScript.impactAt;
      const sinceImpact = Math.max(0, t - activeScript.impactAt);
      const speed = impacted ? Math.max(0, 320 * Math.exp(-sinceImpact * 5.2)) : 320;
      scrollX += speed * dt;

      let shakeX = 0;
      let shakeY = 0;
      if (impacted && sinceImpact < 0.24) {
        const amp = (1 - sinceImpact / 0.24) * (activeScript.scenario === 'door_crash' ? 14 : activeScript.scenario === 'pothole_hit' ? 11 : 7);
        shakeX = (Math.random() - 0.5) * 2 * amp;
        shakeY = (Math.random() - 0.5) * 2 * amp;
      }

      ctx.save();
      ctx.translate(shakeX, shakeY);
      drawSceneBackground(ctx, W, H, activeScript.mood, scrollX, activeScript.scenario);

      // Road hazard props
      const roadY = H * 0.77;
      if (activeScript.scenario === 'pothole_hit') {
        const holeX = W * 0.52 + (activeScript.impactAt - t) * 420;
        ctx.fillStyle = '#090d14';
        ctx.beginPath();
        ctx.ellipse(holeX, roadY + 2, 34, 9, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#475569';
        ctx.lineWidth = 2;
        ctx.stroke();
      } else if (activeScript.scenario === 'tire_blowout') {
        const nailX = W * 0.44 + (activeScript.impactAt - t) * 440;
        ctx.fillStyle = '#cbd5e1';
        ctx.fillRect(nailX - 6, roadY - 5, 12, 5);
      } else if (activeScript.scenario === 'brake_skid') {
        const crossX = W * 0.8 + (activeScript.impactAt - t) * 180;
        ctx.fillStyle = 'rgba(248,250,252,0.75)';
        for (let i = 0; i < 4; i++) ctx.fillRect(crossX + i * 24, roadY - 10, 14, 24);
        if (impacted) {
          ctx.fillStyle = 'rgba(9,11,14,0.65)';
          const len = Math.min(220, sinceImpact * 420);
          ctx.fillRect(W * 0.46 - len, roadY + 2, len, 6);
        }
      } else if (activeScript.scenario === 'aero_clip') {
        const curbX = W * 0.56 + (activeScript.impactAt - t) * 380;
        for (let i = 0; i < 6; i++) {
          ctx.fillStyle = i % 2 === 0 ? '#dc2626' : '#f8fafc';
          ctx.fillRect(curbX + i * 18, roadY - 4, 18, 9);
        }
      }

      // Client vehicle motion
      let carX = W * 0.46;
      let carY = roadY - 12;
      let pitch = 0;
      let headlightsOn = true;
      let brakeOn = false;
      let hoodLift = 0;
      let doorDent = 0;
      let flatRear = false;
      let hazardOn = false;

      if (activeScript.scenario === 'door_crash') {
        doorDent = impacted ? Math.min(1, sinceImpact * 6) : 0;
        carX = W * 0.46 + (impacted ? -Math.sin(Math.min(1, sinceImpact * 4) * Math.PI) * 14 : 0);
        carY = roadY - 12 + (impacted ? Math.sin(Math.min(1, sinceImpact * 6) * Math.PI) * 5 : 0);
        brakeOn = impacted;
        hazardOn = impacted && Math.floor(now / 260) % 2 === 0;
      } else if (activeScript.scenario === 'brake_skid') {
        pitch = impacted ? Math.min(0.085, sinceImpact * 0.35) * Math.exp(-sinceImpact * 1.4) : 0;
        brakeOn = impacted;
      } else if (activeScript.scenario === 'tire_blowout') {
        flatRear = impacted;
        pitch = impacted ? -0.045 : 0;
        carY = roadY - 12 + (impacted ? Math.sin(now * 0.03) * 2.5 : 0);
        hazardOn = impacted && Math.floor(now / 280) % 2 === 0;
      } else if (activeScript.scenario === 'engine_steam') {
        hoodLift = impacted ? Math.min(1, sinceImpact * 2.6) : 0;
        if (impacted && Math.random() < 0.6) {
          particles.push({
            x: carX + 68,
            y: carY - 38,
            vx: -40 - Math.random() * 55,
            vy: -48 - Math.random() * 48,
            r: 8 + Math.random() * 14,
            life: 0,
            maxLife: 1.0,
            color: 'rgba(241,245,249,0.72)',
            kind: 'smoke',
          });
        }
        hazardOn = impacted && Math.floor(now / 300) % 2 === 0;
      } else if (activeScript.scenario === 'battery_dead') {
        headlightsOn = t < 0.32 || (t > 0.38 && t < 0.43);
        hazardOn = impacted && Math.floor(now / 420) % 2 === 0;
      } else if (activeScript.scenario === 'pothole_hit') {
        if (impacted && sinceImpact < 0.4) {
          const k = sinceImpact / 0.4;
          carY += Math.sin(k * Math.PI * 2) * 14 * (1 - k);
          pitch = Math.cos(k * Math.PI * 2) * 0.08 * (1 - k);
        }
      } else if (activeScript.scenario === 'exhaust_smoke') {
        if (impacted && Math.random() < 0.55) {
          particles.push({
            x: carX - 96,
            y: carY - 4,
            vx: -95 - Math.random() * 70,
            vy: -14 - Math.random() * 26,
            r: 7 + Math.random() * 12,
            life: 0,
            maxLife: 0.9,
            color: Math.random() < 0.2 ? 'rgba(249,115,22,0.85)' : 'rgba(30,41,59,0.76)',
            kind: 'smoke',
          });
        }
      } else if (activeScript.scenario === 'general_service') {
        hazardOn = impacted && Math.floor(now / 360) % 2 === 0;
      }

      // Draw client vehicle
      drawCarProfile(ctx, carX, carY, activeVeh.type, activeVeh.color, {
        scale: 1.12,
        wheelSpin: scrollX * 0.045,
        pitch,
        headlightsOn,
        brakeOn,
        hoodLift,
        doorDent,
        flatRear,
        hazardOn,
      });

      // Secondary colliding car for door_crash!
      if (activeScript.scenario === 'door_crash') {
        const approach = Math.min(1, t / activeScript.impactAt);
        const crashScale = impacted ? 0.96 : 0.45 + approach * 0.51;
        const otherY = impacted ? roadY - 22 - Math.min(12, sinceImpact * 26) : H * 0.58 + approach * (roadY - 22 - H * 0.58);
        const otherX = W * 0.51 - (impacted ? sinceImpact * 35 : 0);
        drawCarProfile(ctx, otherX, otherY, 'modern_sedan', '#dc2626', {
          scale: crashScale,
          wheelSpin: scrollX * 0.05,
          flip: true,
          headlightsOn: true,
          brakeOn: impacted,
        });
      }

      // Passing car scraping side for paint_scratch!
      if (activeScript.scenario === 'paint_scratch') {
        const passX = W * 0.92 - t * W * 0.96;
        drawCarProfile(ctx, passX, roadY - 26, 'hatchback', '#e2e8f0', {
          scale: 0.72,
          wheelSpin: -scrollX * 0.06,
          flip: true,
          headlightsOn: false,
        });
      }

      // Update & draw particles
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        if (p.kind === 'rain') {
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          if (p.y > H) { p.y = -12; p.x = Math.random() * (W + 120); }
          ctx.strokeStyle = p.color;
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p.x - 6, p.y + 18);
          ctx.stroke();
          continue;
        }
        p.life += dt;
        if (p.life >= p.maxLife) {
          particles.splice(i, 1);
          continue;
        }
        const alpha = 1 - p.life / p.maxLife;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (p.kind === 'spark' || p.kind === 'debris') p.vy += 320 * dt;
        if (p.kind === 'smoke') {
          p.r += 22 * dt;
          ctx.fillStyle = p.color;
          ctx.globalAlpha = alpha * 0.85;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = 1;
        } else {
          ctx.fillStyle = p.color;
          ctx.globalAlpha = alpha;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fill();
          ctx.globalAlpha = 1;
        }
      }

      // Impact white flash frame
      if (impacted && sinceImpact < 0.08 && (activeScript.scenario === 'door_crash' || activeScript.scenario === 'tire_blowout')) {
        ctx.fillStyle = `rgba(255,250,235,${(1 - sinceImpact / 0.08) * 0.55})`;
        ctx.fillRect(0, 0, W, H);
      }

      // Warm flashback vignette tint
      ctx.fillStyle = 'rgba(24, 18, 12, 0.14)';
      ctx.fillRect(0, 0, W, H);

      ctx.restore();

      if (t >= 1) {
        setPhase('dialogue');
        return;
      }
      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [phase, cutsceneRunId, orderId]);

  const handleSelectReply = (reply: ClientReplyOption) => {
    if (selectedReply) return;
    setSelectedReply(reply);
    const res = engine.recordClientTalk(order.id, {
      revealClue: Boolean(reply.revealClue),
      boostPatience: reply.boostPatience,
      tipBonus: reply.tipBonus || 0,
    });
    if (res?.revealedFaultLabel) {
      setClueResult(`Обнаружена скрытая неисправность: «${res.revealedFaultLabel}»!`);
    } else if (reply.revealClue) {
      setClueResult('Клиент подробно описал симптомы поломки.');
    } else if (reply.tipBonus) {
      setClueResult(`Настроение клиента улучшено (+$${reply.tipBonus} к чаевым при сдаче).`);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/82 pointer-events-auto">
      <div className="w-full max-w-3xl rounded-2xl bg-[#0e131b] border border-white/15 shadow-2xl overflow-hidden flex flex-col">
        {/* Top Bar */}
        <div className="px-5 py-3 bg-[#141b26] border-b border-white/10 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <MessageSquare className="w-4 h-4 text-amber-400 shrink-0" />
            <div className="min-w-0">
              <div className="text-xs font-bold text-white truncate">
                {phase === 'cutscene' ? `Воспоминание клиента · ${script.cutsceneTitle}` : `Разговор с клиентом · ${order.customerName}`}
              </div>
              <div className="text-[10px] font-mono text-slate-400 truncate">
                {order.vehicle.brand} {order.vehicle.model} · {order.vehicle.plate} · {order.title}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {phase === 'cutscene' ? (
              <button
                onClick={() => setPhase('dialogue')}
                className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/35 border border-amber-400/40 text-amber-300 text-xs font-semibold cursor-pointer"
              >
                <FastForward className="w-3.5 h-3.5" /> Пропустить
              </button>
            ) : (
              <button
                onClick={() => {
                  setPhase('cutscene');
                  setCutsceneRunId((v) => v + 1);
                }}
                className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white/8 hover:bg-white/15 border border-white/15 text-slate-200 text-xs font-semibold cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" /> Повторить сцену
              </button>
            )}
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg hover:bg-white/10 text-slate-300 cursor-pointer"
              title="Закрыть"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Phase 1: Animated Flashback Cutscene */}
        {phase === 'cutscene' ? (
          <div className="relative bg-black flex flex-col">
            {/* Upper letterbox bar */}
            <div className="h-7 bg-black px-4 flex items-center justify-between text-[10px] font-mono tracking-widest text-amber-300/85 uppercase">
              <span>● Флэшбэк</span>
              <span>{script.cutsceneTitle}</span>
            </div>

            <div className="relative w-full aspect-[860/360] bg-[#0b1018]">
              <canvas ref={canvasRef} className="w-full h-full block" />
              {/* Subtitle overlay */}
              <div className="absolute bottom-3 left-1/2 -translate-x-1/2 max-w-[90%] px-4 py-1.5 rounded-lg bg-black/78 border border-white/15 text-center">
                <span ref={captionRef} className="text-sm font-medium text-amber-100 leading-snug">
                  {script.captions[0]?.text || ''}
                </span>
              </div>
            </div>

            {/* Lower letterbox bar + progress */}
            <div className="h-6 bg-black px-4 flex items-center gap-3">
              <div className="flex-1 h-1 rounded-full bg-white/15 overflow-hidden">
                <div
                  ref={progressBarRef}
                  className="h-full bg-amber-400"
                  style={{ width: '0%' }}
                />
              </div>
              <span ref={progressTextRef} className="text-[10px] font-mono text-slate-400 tabular-nums">
                0%
              </span>
            </div>
          </div>
        ) : (
          /* Phase 2: Interactive Dialogue */
          <div className="p-5 space-y-4">
            <div className="flex items-start gap-4">
              <ClientAvatar name={order.customerName} tone={script.clientTone} />
              <div className="flex-1 min-w-0 space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-display text-lg font-bold text-white">{order.customerName}</span>
                  <span className="px-2 py-0.5 rounded bg-amber-500/15 border border-amber-400/35 text-[10px] font-mono text-amber-300">
                    {script.clientMoodLabel}
                  </span>
                  <span className="ml-auto text-[11px] font-mono text-slate-400">
                    Терпение: <span className="text-emerald-400 font-bold">{Math.round(order.patience)}%</span>
                  </span>
                </div>

                {/* Client opening line */}
                <div className="p-3.5 rounded-xl bg-[#182130] border border-white/10 text-sm text-slate-100 leading-relaxed">
                  «{script.openingLine}»
                </div>

                {/* Player selected reply & client response */}
                {selectedReply && (
                  <div className="space-y-2 pt-1">
                    <div className="flex justify-end">
                      <div className="px-3.5 py-2 rounded-xl bg-amber-500/20 border border-amber-400/35 text-xs font-medium text-amber-100 max-w-[85%]">
                        Вы: «{selectedReply.label}»
                      </div>
                    </div>
                    <div className="p-3.5 rounded-xl bg-[#16262e] border border-emerald-400/30 text-sm text-emerald-50 leading-relaxed">
                      «{selectedReply.response}»
                    </div>
                    {clueResult && (
                      <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-emerald-500/15 border border-emerald-400/35 text-xs text-emerald-200 font-medium">
                        <Sparkles className="w-3.5 h-3.5 shrink-0" />
                        <span>{clueResult}</span>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Reply options */}
            {!selectedReply ? (
              <div className="space-y-2 pt-2 border-t border-white/10">
                <div className="text-[11px] font-mono uppercase tracking-wider text-slate-400">
                  Выберите ваш ответ клиенту
                </div>
                <div className="grid grid-cols-1 gap-2">
                  {script.replies.map((reply) => (
                    <button
                      key={reply.id}
                      onClick={() => handleSelectReply(reply)}
                      className="text-left px-4 py-2.5 rounded-xl bg-[#161e2c] hover:bg-[#1f2b3f] border border-white/12 hover:border-amber-400/50 text-xs font-semibold text-slate-100 transition-colors cursor-pointer flex items-center justify-between gap-2"
                    >
                      <span>{reply.label}</span>
                      <span className="text-[10px] font-mono text-amber-300 shrink-0">
                        {reply.revealClue ? 'Узнать детали' : `+$${reply.tipBonus || 0} бонус`}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="flex items-center gap-2 pt-2 border-t border-white/10 text-xs text-emerald-300">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>Разговор завершён — можно приступать к ремонту!</span>
              </div>
            )}

            {/* Footer actions */}
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                onClick={onClose}
                className="px-4 py-2 rounded-lg bg-white/8 hover:bg-white/15 border border-white/15 text-xs font-semibold text-slate-200 cursor-pointer"
              >
                Закрыть
              </button>
              <button
                disabled={order.status === 'waiting' && !shopOpen}
                onClick={() => {
                  onInspectOrder(order.id);
                  onClose();
                }}
                className={`flex items-center gap-1.5 px-4 py-2 rounded-lg font-bold text-xs ${
                  order.status === 'waiting' && !shopOpen
                    ? 'bg-slate-700 text-slate-400 cursor-not-allowed'
                    : 'bg-amber-500 hover:bg-amber-400 text-slate-950 cursor-pointer'
                }`}
              >
                <Wrench className="w-3.5 h-3.5" />
                {order.status === 'in_bay' ? 'К ремонту' : 'На подъёмник'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
