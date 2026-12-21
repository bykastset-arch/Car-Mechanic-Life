import * as THREE from 'three';

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  maxAnisotropy: number,
  repeatX = 1,
  repeatY = 1,
  isColor = true
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = Math.min(8, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

export function createWorkshopFloorTexture(maxAnisotropy: number): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const [canvas, ctx] = makeCanvas(512, 512);
  const [bCanvas, bCtx] = makeCanvas(512, 512);

  // Cool industrial slate-gray concrete (like reference image)
  ctx.fillStyle = '#5e6570';
  ctx.fillRect(0, 0, 512, 512);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, 512, 512);

  // Rich aggregate speckle
  for (let i = 0; i < 11000; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const v = 76 + Math.floor(Math.random() * 34);
    ctx.fillStyle = `rgba(${v},${v + 5},${v + 12},0.34)`;
    ctx.fillRect(x, y, 2, 2);

    const bv = 105 + Math.floor(Math.random() * 48);
    bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bCtx.fillRect(x, y, 2, 2);
  }

  // Subtle tire & wear streaks
  for (let i = 0; i < 10; i++) {
    ctx.fillStyle = 'rgba(42,46,54,0.12)';
    ctx.fillRect(Math.random() * 420, 0, 14 + Math.random() * 24, 512);
  }

  // Recessed concrete slab expansion joints
  ctx.strokeStyle = 'rgba(32,36,44,0.78)';
  ctx.lineWidth = 4;
  bCtx.strokeStyle = '#181818';
  bCtx.lineWidth = 6;
  for (let p = 0; p <= 512; p += 128) {
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, 512);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, p);
    ctx.lineTo(512, p);
    ctx.stroke();

    bCtx.beginPath();
    bCtx.moveTo(p, 0);
    bCtx.lineTo(p, 512);
    bCtx.stroke();
    bCtx.beginPath();
    bCtx.moveTo(0, p);
    bCtx.lineTo(512, p);
    bCtx.stroke();
  }

  return {
    map: finalizeTexture(canvas, maxAnisotropy, 4, 4, true),
    bumpMap: finalizeTexture(bCanvas, maxAnisotropy, 4, 4, false),
  };
}

export function createDrainGrateTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 64);
  ctx.fillStyle = '#474e58';
  ctx.fillRect(0, 0, 512, 64);
  // Concrete border bevel
  ctx.strokeStyle = '#8b929d';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, 508, 60);
  // Slotted iron grate bars
  for (let x = 8; x < 504; x += 14) {
    ctx.fillStyle = '#14171c';
    ctx.fillRect(x, 10, 7, 44);
    ctx.fillStyle = '#6c737f';
    ctx.fillRect(x + 7, 10, 3, 44);
  }
  return finalizeTexture(canvas, maxAnisotropy, 3, 1, true);
}

export function createRollupDoorTexture(maxAnisotropy: number): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const [canvas, ctx] = makeCanvas(512, 512);
  const [bCanvas, bCtx] = makeCanvas(512, 512);

  ctx.fillStyle = '#8b929b';
  ctx.fillRect(0, 0, 512, 512);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, 512, 512);

  for (let y = 0; y < 512; y += 18) {
    const grad = ctx.createLinearGradient(0, y, 0, y + 18);
    grad.addColorStop(0, '#50565f');
    grad.addColorStop(0.28, '#a7aeb7');
    grad.addColorStop(0.65, '#8c939d');
    grad.addColorStop(1, '#3d424a');
    ctx.fillStyle = grad;
    ctx.fillRect(0, y, 512, 18);

    const bGrad = ctx.createLinearGradient(0, y, 0, y + 18);
    bGrad.addColorStop(0, '#101010');
    bGrad.addColorStop(0.4, '#f0f0f0');
    bGrad.addColorStop(1, '#202020');
    bCtx.fillStyle = bGrad;
    bCtx.fillRect(0, y, 512, 18);
  }

  // Subtle industrial grime bottom
  const dirt = ctx.createLinearGradient(0, 380, 0, 512);
  dirt.addColorStop(0, 'rgba(30,28,24,0)');
  dirt.addColorStop(1, 'rgba(30,28,24,0.34)');
  ctx.fillStyle = dirt;
  ctx.fillRect(0, 380, 512, 132);

  return {
    map: finalizeTexture(canvas, maxAnisotropy, 1, 1, true),
    bumpMap: finalizeTexture(bCanvas, maxAnisotropy, 1, 1, false),
  };
}

export function createAsphaltTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 512);
  // Warm sunlit weathered European cobblestone pavement (matching cnic.png!)
  ctx.fillStyle = '#6c5a4f';
  ctx.fillRect(0, 0, 512, 512);

  const rows = 16;
  const cols = 12;
  const bh = 512 / rows;
  const bw = 512 / cols;
  for (let r = 0; r < rows; r++) {
    const off = (r % 2) * (bw * 0.5);
    for (let c = -1; c <= cols; c++) {
      const x = c * bw + off;
      const y = r * bh;
      const jitter = Math.sin(r * 19.7 + c * 43.1) * 0.5 + 0.5;
      const baseR = 132 + Math.floor((jitter - 0.5) * 34);
      const baseG = 114 + Math.floor((jitter - 0.5) * 30);
      const baseB = 102 + Math.floor((jitter - 0.5) * 26);
      ctx.fillStyle = `rgb(${baseR},${baseG},${baseB})`;
      ctx.beginPath();
      ctx.roundRect(x + 2, y + 2, bw - 4, bh - 4, 3);
      ctx.fill();

      // Sunlit top-edge bevel highlight
      ctx.fillStyle = 'rgba(255,244,228,0.16)';
      ctx.fillRect(x + 3, y + 3, bw - 6, 3);
      // Recessed mortar bottom shadow
      ctx.fillStyle = 'rgba(34,24,18,0.28)';
      ctx.fillRect(x + 3, y + bh - 5, bw - 6, 3);
    }
  }

  // Fine mineral grain & subtle tire polish streaks
  for (let i = 0; i < 6500; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const warm = Math.random() > 0.5;
    ctx.fillStyle = warm ? 'rgba(255,240,220,0.08)' : 'rgba(32,26,22,0.12)';
    ctx.fillRect(x, y, 2, 2);
  }
  return finalizeTexture(canvas, maxAnisotropy, 18, 2);
}

export function createSidewalkPaverTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = '#c8b8a6';
  ctx.fillRect(0, 0, 512, 512);
  const step = 64;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const shade = Math.floor((Math.sin(r * 13.3 + c * 29.7) * 0.5) * 20);
      ctx.fillStyle = `rgb(${214 + shade},${198 + shade},${180 + shade})`;
      ctx.fillRect(c * step + 2, r * step + 2, step - 4, step - 4);
      ctx.fillStyle = 'rgba(255,250,240,0.18)';
      ctx.fillRect(c * step + 2, r * step + 2, step - 4, 3);
    }
  }
  for (let i = 0; i < 3200; i++) {
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(60,48,38,0.09)';
    ctx.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
  }
  return finalizeTexture(canvas, maxAnisotropy, 36, 2);
}

export function createBrickWallTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 512);
  // Crisp off-white / light industrial gray upper wall matching screenshot
  ctx.fillStyle = '#cfd4da';
  ctx.fillRect(0, 0, 512, 512);

  // Mid concrete band
  ctx.fillStyle = '#4e5561';
  ctx.fillRect(0, 305, 512, 207);

  // Dark gray steel trim stripe
  ctx.fillStyle = '#252a32';
  ctx.fillRect(0, 294, 512, 14);

  // Vertical subtle panel seams
  for (let x = 0; x < 512; x += 64) {
    ctx.fillStyle = 'rgba(0,0,0,0.06)';
    ctx.fillRect(x, 0, 3, 294);
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    ctx.fillRect(x + 3, 0, 2, 294);
  }

  // Subtle scuff marks near lower wall
  for (let i = 0; i < 2000; i++) {
    const x = Math.random() * 512;
    const y = 308 + Math.random() * 204;
    const v = 64 + Math.floor(Math.random() * 28);
    ctx.fillStyle = `rgba(${v},${v + 4},${v + 8},0.22)`;
    ctx.fillRect(x, y, 2, 2);
  }

  return finalizeTexture(canvas, maxAnisotropy, 2, 1);
}

export type GarageThemeStyle = 'starter' | 'double' | 'pro' | 'tuning' | 'empire';

export function createGarageWallThemeTexture(
  style: GarageThemeStyle,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 512);

  if (style === 'starter') {
    // Old vintage red-terracotta brick garage with worn lower concrete dado & grime
    ctx.fillStyle = '#7c4333';
    ctx.fillRect(0, 0, 512, 315);
    const brickH = 22;
    const brickW = 54;
    for (let row = 0; row < 15; row++) {
      const y = row * brickH;
      const offset = (row % 2) * (brickW / 2);
      for (let x = -brickW; x < 512 + brickW; x += brickW) {
        const shade = Math.floor(Math.random() * 28 - 14);
        ctx.fillStyle = `rgb(${132 + shade}, ${66 + Math.floor(shade * 0.55)}, ${50 + Math.floor(shade * 0.45)})`;
        ctx.fillRect(x + offset + 2, y + 2, brickW - 4, brickH - 4);
      }
    }
    // Aged mortar & soot grime near top
    const soot = ctx.createLinearGradient(0, 0, 0, 120);
    soot.addColorStop(0, 'rgba(30,22,18,0.42)');
    soot.addColorStop(1, 'rgba(30,22,18,0)');
    ctx.fillStyle = soot;
    ctx.fillRect(0, 0, 512, 120);
    // Lower weathered concrete wainscot
    ctx.fillStyle = '#4e4842';
    ctx.fillRect(0, 310, 512, 202);
    ctx.fillStyle = '#332920';
    ctx.fillRect(0, 300, 512, 14);
    for (let i = 0; i < 1600; i++) {
      ctx.fillStyle = Math.random() > 0.5 ? 'rgba(28,22,18,0.22)' : 'rgba(130,118,105,0.12)';
      ctx.fillRect(Math.random() * 512, 312 + Math.random() * 200, 3, 2);
    }
  } else if (style === 'double') {
    // Classic neighborhood concrete service bay with slate-blue lower wainscot
    ctx.fillStyle = '#cfd5dd';
    ctx.fillRect(0, 0, 512, 302);
    ctx.fillStyle = '#36506b';
    ctx.fillRect(0, 302, 512, 210);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(0, 294, 512, 10);
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(0, 304, 512, 6);
    for (let x = 0; x < 512; x += 64) {
      ctx.fillStyle = 'rgba(0,0,0,0.06)';
      ctx.fillRect(x, 0, 2, 294);
    }
    for (let y = 32; y < 290; y += 44) {
      ctx.fillStyle = 'rgba(0,0,0,0.04)';
      ctx.fillRect(0, y, 512, 2);
    }
  } else if (style === 'pro') {
    // Modern bright architectural composite panels with emerald stripe
    ctx.fillStyle = '#e5e9f0';
    ctx.fillRect(0, 0, 512, 300);
    ctx.fillStyle = '#2d3748';
    ctx.fillRect(0, 300, 512, 212);
    ctx.fillStyle = '#10b981';
    ctx.fillRect(0, 290, 512, 12);
    for (let x = 0; x < 512; x += 85) {
      ctx.fillStyle = 'rgba(15,23,42,0.09)';
      ctx.fillRect(x, 0, 3, 290);
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.fillRect(x + 3, 0, 2, 290);
    }
    for (let x = 0; x < 512; x += 64) {
      ctx.fillStyle = 'rgba(255,255,255,0.06)';
      ctx.fillRect(x, 304, 2, 208);
    }
  } else if (style === 'tuning') {
    // Sleek dark motorsport tuning studio with crimson racing stripes
    ctx.fillStyle = '#1f2530';
    ctx.fillRect(0, 0, 512, 512);
    // Ribbed dark metallic wall cladding
    for (let x = 0; x < 512; x += 24) {
      ctx.fillStyle = 'rgba(255,255,255,0.045)';
      ctx.fillRect(x, 0, 6, 512);
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.fillRect(x + 18, 0, 6, 512);
    }
    // Lower carbon band
    ctx.fillStyle = '#11151d';
    ctx.fillRect(0, 310, 512, 202);
    // Bold double crimson racing stripe
    ctx.fillStyle = '#e11d48';
    ctx.fillRect(0, 286, 512, 14);
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 303, 512, 5);
    // Diagonal subtle chevron graphics on upper band
    ctx.fillStyle = 'rgba(244,63,94,0.09)';
    for (let x = -64; x < 580; x += 96) {
      ctx.beginPath();
      ctx.moveTo(x, 286);
      ctx.lineTo(x + 34, 286);
      ctx.lineTo(x + 84, 150);
      ctx.lineTo(x + 50, 150);
      ctx.closePath();
      ctx.fill();
    }
  } else {
    // Flagship luxury obsidian + brushed titanium + violet/gold architectural panels
    ctx.fillStyle = '#141724';
    ctx.fillRect(0, 0, 512, 512);
    // Tall luxury acoustic slat / architectural grid panels
    for (let x = 0; x < 512; x += 64) {
      const grad = ctx.createLinearGradient(x, 0, x + 64, 0);
      grad.addColorStop(0, '#1e2236');
      grad.addColorStop(0.5, '#252a42');
      grad.addColorStop(1, '#121521');
      ctx.fillStyle = grad;
      ctx.fillRect(x + 2, 0, 60, 294);
    }
    // Dark lower marble/titanium band
    ctx.fillStyle = '#0c0f18';
    ctx.fillRect(0, 306, 512, 206);
    // Violet + champagne gold illuminated trim bands
    ctx.fillStyle = '#a855f7';
    ctx.fillRect(0, 292, 512, 9);
    ctx.fillStyle = '#eab308';
    ctx.fillRect(0, 303, 512, 4);
    ctx.fillStyle = 'rgba(234,179,8,0.22)';
    ctx.fillRect(0, 48, 512, 3);
  }

  return finalizeTexture(canvas, maxAnisotropy, 2, 1);
}

export function createGarageFloorThemeTexture(
  style: GarageThemeStyle,
  maxAnisotropy: number
): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 512);

  if (style === 'starter') {
    // Old worn concrete with warm dust & oil stains
    ctx.fillStyle = '#5c5852';
    ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 4200; i++) {
      const v = 72 + Math.floor(Math.random() * 34);
      ctx.fillStyle = `rgba(${v + 4},${v},${v - 5},0.35)`;
      ctx.fillRect(Math.random() * 512, Math.random() * 512, 3, 3);
    }
    // Dark oil patches
    for (let i = 0; i < 5; i++) {
      const rx = Math.random() * 440 + 36;
      const ry = Math.random() * 440 + 36;
      const grad = ctx.createRadialGradient(rx, ry, 6, rx, ry, 42 + Math.random() * 36);
      grad.addColorStop(0, 'rgba(28,24,20,0.48)');
      grad.addColorStop(1, 'rgba(28,24,20,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(rx - 80, ry - 80, 160, 160);
    }
    ctx.strokeStyle = 'rgba(34,30,26,0.72)';
    ctx.lineWidth = 4;
  } else if (style === 'double') {
    // Classic slate-gray epoxy floor
    ctx.fillStyle = '#5b6675';
    ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 2400; i++) {
      const v = 86 + Math.floor(Math.random() * 26);
      ctx.fillStyle = `rgba(${v},${v + 6},${v + 14},0.28)`;
      ctx.fillRect(Math.random() * 512, Math.random() * 512, 2, 2);
    }
    ctx.strokeStyle = 'rgba(36,46,60,0.68)';
    ctx.lineWidth = 3;
  } else if (style === 'pro') {
    // Clean modern light-gray tiled auto center floor
    ctx.fillStyle = '#8b94a0';
    ctx.fillRect(0, 0, 512, 512);
    for (let y = 0; y < 512; y += 128) {
      for (let x = 0; x < 512; x += 128) {
        const alt = ((x + y) / 128) % 2 === 0;
        ctx.fillStyle = alt ? '#8e98a6' : '#7f8998';
        ctx.fillRect(x + 2, y + 2, 124, 124);
      }
    }
    ctx.strokeStyle = 'rgba(30,41,59,0.55)';
    ctx.lineWidth = 3;
  } else if (style === 'tuning') {
    // Glossy dark charcoal race garage floor with crisp checker tile contrast
    ctx.fillStyle = '#20242e';
    ctx.fillRect(0, 0, 512, 512);
    for (let y = 0; y < 512; y += 64) {
      for (let x = 0; x < 512; x += 64) {
        const alt = ((x + y) / 64) % 2 === 0;
        ctx.fillStyle = alt ? '#232833' : '#1b1f28';
        ctx.fillRect(x + 1, y + 1, 62, 62);
      }
    }
    ctx.strokeStyle = 'rgba(244,63,94,0.18)';
    ctx.lineWidth = 2;
  } else {
    // Ultra-modern luxury obsidian marble-epoxy showroom tiles
    ctx.fillStyle = '#141722';
    ctx.fillRect(0, 0, 512, 512);
    for (let y = 0; y < 512; y += 128) {
      for (let x = 0; x < 512; x += 128) {
        ctx.fillStyle = ((x + y) / 128) % 2 === 0 ? '#181c2b' : '#121521';
        ctx.fillRect(x + 2, y + 2, 124, 124);
      }
    }
    // Subtle luxury veining
    ctx.strokeStyle = 'rgba(168,85,247,0.14)';
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 8; i++) {
      ctx.beginPath();
      ctx.moveTo(Math.random() * 512, Math.random() * 512);
      ctx.bezierCurveTo(
        Math.random() * 512,
        Math.random() * 512,
        Math.random() * 512,
        Math.random() * 512,
        Math.random() * 512,
        Math.random() * 512
      );
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(234,179,8,0.28)';
    ctx.lineWidth = 3;
  }

  for (let p = 0; p <= 512; p += 128) {
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, 512);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, p);
    ctx.lineTo(512, p);
    ctx.stroke();
  }

  return finalizeTexture(canvas, maxAnisotropy, 4, 4, true);
}

export function createTimberTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = '#b48a5b';
  ctx.fillRect(0, 0, 512, 512);
  for (let y = 0; y < 512; y += 3) {
    const shade = Math.floor(Math.sin(y * 0.11) * 18 + (Math.random() - 0.5) * 14);
    ctx.fillStyle = `rgb(${178 + shade}, ${136 + Math.floor(shade * 0.78)}, ${90 + Math.floor(shade * 0.58)})`;
    ctx.fillRect(0, y, 512, 3);
  }
  // Plank lines
  ctx.strokeStyle = 'rgba(58,38,18,0.45)';
  ctx.lineWidth = 3;
  for (let y = 0; y < 512; y += 64) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
  }
  return finalizeTexture(canvas, maxAnisotropy, 1, 1);
}

export function createWoodTexture(maxAnisotropy: number): THREE.CanvasTexture {
  return createTimberTexture(maxAnisotropy);
}

export function createCardboardTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#9c8364';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1800; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(60,44,28,0.12)' : 'rgba(220,200,170,0.08)';
    ctx.fillRect(x, y, 3, 2);
  }
  // Packing tape strip
  ctx.fillStyle = 'rgba(130,104,70,0.75)';
  ctx.fillRect(0, 112, 256, 32);
  // Subtle shipping label
  ctx.fillStyle = '#e5e0d5';
  ctx.fillRect(28, 32, 76, 48);
  ctx.fillStyle = '#1f2937';
  ctx.fillRect(36, 44, 58, 6);
  ctx.fillRect(36, 56, 42, 4);
  // Up arrows icon
  ctx.fillStyle = '#2e241b';
  ctx.fillRect(198, 210, 32, 4);
  ctx.fillRect(204, 186, 6, 22);
  ctx.fillRect(218, 186, 6, 22);
  return finalizeTexture(canvas, maxAnisotropy, 1, 1);
}

export function createLiftDecalTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 1024);
  ctx.fillStyle = '#eab308';
  ctx.fillRect(0, 0, 256, 1024);

  // Brushed metallic vertical sheen & edge bevel
  const g = ctx.createLinearGradient(0, 0, 256, 0);
  g.addColorStop(0, 'rgba(0,0,0,0.22)');
  g.addColorStop(0.18, 'rgba(255,255,255,0.18)');
  g.addColorStop(0.5, 'rgba(255,255,255,0.04)');
  g.addColorStop(0.84, 'rgba(0,0,0,0.08)');
  g.addColorStop(1, 'rgba(0,0,0,0.28)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 1024);

  // Crisp subtle vertical brushed grain
  for (let i = 0; i < 800; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.04)';
    ctx.fillRect(Math.random() * 256, Math.random() * 1024, 1, 24);
  }

  // Vertical stencil text "GRUNTWERKZ"
  ctx.save();
  ctx.translate(132, 330);
  ctx.rotate(Math.PI / 2);
  ctx.fillStyle = '#18181b';
  ctx.font = 'bold 52px Oswald, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('GRUNTWERKZ', 0, 0);
  ctx.restore();

  // High-contrast industrial safety decal plate
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(42, 560, 172, 340);
  ctx.strokeStyle = '#18181b';
  ctx.lineWidth = 6;
  ctx.strokeRect(42, 560, 172, 340);
  ctx.fillStyle = '#dc2626';
  ctx.fillRect(48, 566, 160, 48);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('MAX 4.5T', 128, 600);
  for (let y = 636; y < 880; y += 48) {
    ctx.fillStyle = y % 96 === 0 ? '#dc2626' : '#18181b';
    ctx.fillRect(60, y, 42, 28);
    ctx.fillStyle = '#334155';
    ctx.fillRect(116, y + 4, 82, 8);
    ctx.fillRect(116, y + 18, 62, 6);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createAtomicBannerTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(1024, 360);
  // Deep brushed navy enamel steel background
  const bg = ctx.createLinearGradient(0, 0, 1024, 360);
  bg.addColorStop(0, '#0c1f3d');
  bg.addColorStop(0.5, '#132e59');
  bg.addColorStop(1, '#09162b');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1024, 360);

  // Subtle brushed metal horizontal grain
  for (let i = 0; i < 600; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.05)';
    ctx.fillRect(0, Math.random() * 360, 1024, 1);
  }

  // Golden double enamel border with worn corner patina
  ctx.strokeStyle = '#eab308';
  ctx.lineWidth = 10;
  ctx.strokeRect(14, 14, 996, 332);
  ctx.strokeStyle = 'rgba(250,204,21,0.35)';
  ctx.lineWidth = 2;
  ctx.strokeRect(28, 28, 968, 304);

  // Corner steel rivets
  [[32, 32], [992, 32], [32, 328], [992, 328]].forEach(([rx, ry]) => {
    ctx.fillStyle = '#94a3b8';
    ctx.beginPath();
    ctx.arc(rx, ry, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 2;
    ctx.stroke();
  });

  // Realistic motorsport wheel graphic on right side (tire tread + alloy spokes + red brake caliper)
  const cx = 825;
  const cy = 180;
  const tireGrad = ctx.createRadialGradient(cx, cy, 70, cx, cy, 134);
  tireGrad.addColorStop(0, '#0f172a');
  tireGrad.addColorStop(0.68, '#1f2937');
  tireGrad.addColorStop(0.86, '#334155');
  tireGrad.addColorStop(1, '#0b0f17');
  ctx.fillStyle = tireGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, 132, 0, Math.PI * 2);
  ctx.fill();

  // Inner metallic brake rotor
  const discGrad = ctx.createRadialGradient(cx, cy, 16, cx, cy, 80);
  discGrad.addColorStop(0, '#475569');
  discGrad.addColorStop(0.75, '#cbd5e1');
  discGrad.addColorStop(1, '#64748b');
  ctx.fillStyle = discGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, 82, 0, Math.PI * 2);
  ctx.fill();

  // Red performance brake caliper
  ctx.fillStyle = '#dc2626';
  ctx.beginPath();
  ctx.arc(cx, cy, 62, -0.55, 0.55);
  ctx.arc(cx, cy, 38, 0.55, -0.55, true);
  ctx.closePath();
  ctx.fill();

  // Brushed alloy multi-spoke rim
  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 8;
  for (let s = 0; s < 10; s++) {
    const a = (s / 10) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * 18, cy + Math.sin(a) * 18);
    ctx.lineTo(cx + Math.cos(a) * 90, cy + Math.sin(a) * 90);
    ctx.stroke();
  }
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(cx, cy, 90, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.arc(cx, cy, 20, 0, Math.PI * 2);
  ctx.fill();

  // Bold metallic headline typography on the left
  ctx.fillStyle = '#facc15';
  ctx.font = 'italic bold 132px Oswald, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('ATOMIC', 62, 130);

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 42px Oswald, sans-serif';
  ctx.fillText('TIRE & PERFORMANCE', 66, 224);

  ctx.fillStyle = '#94a3b8';
  ctx.font = 'bold 22px Manrope, sans-serif';
  ctx.fillText('DEALERSHIP · ALIGNMENT · MOTORSPORT SINCE 1954', 66, 276);

  // Subtle gold diagonal stripe accent
  ctx.fillStyle = '#dc2626';
  ctx.fillRect(66, 190, 560, 6);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createRacePosterTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(384, 220);
  const bg = ctx.createLinearGradient(0, 0, 384, 220);
  bg.addColorStop(0, '#c2410c');
  bg.addColorStop(0.55, '#ea580c');
  bg.addColorStop(1, '#1e293b');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 384, 220);

  // Diagonal racing stripes
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  for (let i = -1; i < 6; i++) {
    ctx.beginPath();
    ctx.moveTo(i * 75, 0);
    ctx.lineTo(i * 75 + 26, 0);
    ctx.lineTo(i * 75 - 40, 220);
    ctx.lineTo(i * 75 - 66, 220);
    ctx.fill();
  }

  // Stylized yellow stock car silhouette
  ctx.fillStyle = '#facc15';
  ctx.beginPath();
  ctx.roundRect(44, 96, 286, 62, 16);
  ctx.fill();
  ctx.beginPath();
  ctx.roundRect(102, 62, 152, 42, 14);
  ctx.fill();
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(118, 70, 62, 24);
  ctx.fillRect(188, 70, 52, 24);
  // Wheels
  ctx.fillStyle = '#111827';
  ctx.beginPath();
  ctx.arc(106, 158, 26, 0, Math.PI * 2);
  ctx.arc(276, 158, 26, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#eab308';
  ctx.font = 'italic bold 36px Oswald, sans-serif';
  ctx.fillText('#86', 180, 140);

  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 4, 376, 212);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createGarageMuralTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 256);
  ctx.fillStyle = '#e07a2c';
  ctx.fillRect(0, 0, 512, 256);
  // Stylized retro mechanic silhouette portrait
  ctx.fillStyle = '#d1e0eb';
  ctx.beginPath();
  ctx.ellipse(210, 256, 118, 128, 0, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = '#9b6b4c';
  ctx.beginPath();
  ctx.ellipse(208, 112, 52, 64, 0, 0, Math.PI * 2);
  ctx.fill();
  // Cap
  ctx.fillStyle = '#64748b';
  ctx.beginPath();
  ctx.arc(208, 86, 52, Math.PI, 0);
  ctx.fill();
  ctx.fillRect(156, 78, 108, 14);
  // Mustache
  ctx.fillStyle = '#1f242c';
  ctx.fillRect(184, 134, 48, 10);
  // Retro script accent
  ctx.fillStyle = '#fde68a';
  ctx.font = 'italic bold 66px Oswald, sans-serif';
  ctx.fillText('CUSTOM', 310, 128);
  ctx.font = 'bold 42px Oswald, sans-serif';
  ctx.fillStyle = '#1e293b';
  ctx.fillText('GARAGE', 318, 180);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createNoSmokingTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(128, 128);
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = '#dc2626';
  ctx.lineWidth = 12;
  ctx.beginPath();
  ctx.arc(64, 64, 46, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#111827';
  ctx.fillRect(36, 60, 56, 12);
  ctx.beginPath();
  ctx.moveTo(30, 30);
  ctx.lineTo(98, 98);
  ctx.stroke();
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createPegboardTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 256);
  ctx.fillStyle = '#e5e7eb';
  ctx.fillRect(0, 0, 512, 256);
  ctx.fillStyle = '#9ca3af';
  for (let y = 16; y < 248; y += 16) {
    for (let x = 16; x < 504; x += 16) {
      ctx.fillRect(x, y, 3, 3);
    }
  }
  // Drawn hanging wrenches & screwdrivers
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 6;
  for (let i = 0; i < 8; i++) {
    const x = 44 + i * 28;
    const len = 54 + i * 8;
    ctx.beginPath();
    ctx.moveTo(x, 42);
    ctx.lineTo(x, 42 + len);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x, 42, 8, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Screwdrivers with red/yellow handles
  for (let i = 0; i < 5; i++) {
    const x = 310 + i * 32;
    ctx.fillStyle = i % 2 === 0 ? '#dc2626' : '#eab308';
    ctx.fillRect(x - 6, 44, 12, 34);
    ctx.fillStyle = '#64748b';
    ctx.fillRect(x - 2, 78, 4, 62);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createOilDrumTexture(baseColor: string): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, 256, 256);
  // Horizontal barrel ribs
  [64, 128, 192].forEach((y) => {
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.fillRect(0, y - 5, 256, 10);
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.fillRect(0, y - 2, 256, 3);
  });
  // Rust & oil drips
  for (let i = 0; i < 900; i++) {
    ctx.fillStyle = Math.random() > 0.5 ? 'rgba(42,20,10,0.22)' : 'rgba(180,100,40,0.12)';
    ctx.fillRect(Math.random() * 256, Math.random() * 256, 3, 6);
  }
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 96, 256, 28);
  ctx.fillStyle = '#18181b';
  ctx.font = 'bold 20px Oswald, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('MOTOR OIL · 5W-30', 128, 117);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createTireTreadTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 128);
  ctx.fillStyle = '#1c1e23';
  ctx.fillRect(0, 0, 256, 128);
  ctx.strokeStyle = '#0d0e11';
  ctx.lineWidth = 6;
  for (let x = 0; x < 256; x += 22) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 10, 64);
    ctx.lineTo(x, 128);
    ctx.stroke();
  }
  ctx.fillStyle = '#0d0e11';
  ctx.fillRect(0, 42, 256, 5);
  ctx.fillRect(0, 81, 256, 5);
  return finalizeTexture(canvas, maxAnisotropy, 4, 1);
}

export function createSignTexture(
  title: string,
  subtitle: string,
  bgColor = '#161c26',
  accent = '#f59e0b',
  width = 512,
  height = 160
): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(width, height);
  // Rich subtle vertical gradient instead of flat color
  const grad = ctx.createLinearGradient(0, 0, 0, height);
  grad.addColorStop(0, bgColor);
  grad.addColorStop(1, '#0b0f16');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  const border = Math.max(4, Math.round(height * 0.05));
  ctx.strokeStyle = accent;
  ctx.lineWidth = border;
  ctx.strokeRect(border, border, width - border * 2, height - border * 2);

  // Accent bar on left
  const barW = Math.max(6, Math.round(height * 0.07));
  const padX = Math.round(height * 0.22);
  ctx.fillStyle = accent;
  ctx.fillRect(padX * 0.65, height * 0.16, barW, height * 0.68);

  // Auto-fit crisp typography so long Russian words NEVER clip or stretch
  const textX = padX * 0.65 + barW + Math.round(height * 0.16);
  const maxTextW = width - textX - padX * 0.85;
  let titleSize = Math.round(height * 0.36);
  ctx.font = `bold ${titleSize}px Oswald, sans-serif`;
  while (titleSize > 16 && ctx.measureText(title).width > maxTextW) {
    titleSize -= 2;
    ctx.font = `bold ${titleSize}px Oswald, sans-serif`;
  }
  ctx.fillStyle = '#f8fafc';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, textX, subtitle ? height * 0.39 : height * 0.52);

  if (subtitle) {
    let subSize = Math.round(height * 0.19);
    ctx.font = `600 ${subSize}px Manrope, sans-serif`;
    while (subSize > 10 && ctx.measureText(subtitle).width > maxTextW) {
      subSize -= 1;
      ctx.font = `600 ${subSize}px Manrope, sans-serif`;
    }
    ctx.fillStyle = '#cbd5e1';
    ctx.fillText(subtitle, textX, height * 0.72);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.needsUpdate = true;
  return tex;
}

export function createShopStatusSignTexture(isOpen: boolean): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 112);
  ctx.fillStyle = isOpen ? '#052e16' : '#3b0a14';
  ctx.fillRect(0, 0, 512, 112);

  const glow = isOpen ? '#22c55e' : '#ef4444';
  ctx.strokeStyle = glow;
  ctx.lineWidth = 7;
  ctx.strokeRect(6, 6, 500, 100);

  // Subtle LED dot indicator
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(46, 56, 13, 0, Math.PI * 2);
  ctx.fill();

  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 46px Oswald, sans-serif';
  ctx.fillText(isOpen ? 'ОТКРЫТО' : 'ЗАКРЫТО', 78, 44);

  ctx.fillStyle = isOpen ? '#86efac' : '#fca5a5';
  ctx.font = '600 22px Manrope, sans-serif';
  ctx.fillText(isOpen ? 'ЧАСЫ РАБОТЫ: 05:00 – 23:00' : 'ОТКРОЕТСЯ В 05:00', 78, 84);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

export function createDiagnosticScreenTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 320);
  ctx.fillStyle = '#08121b';
  ctx.fillRect(0, 0, 512, 320);

  ctx.strokeStyle = '#143045';
  ctx.lineWidth = 2;
  for (let x = 32; x < 512; x += 48) {
    ctx.beginPath();
    ctx.moveTo(x, 24);
    ctx.lineTo(x, 280);
    ctx.stroke();
  }
  for (let y = 24; y < 280; y += 36) {
    ctx.beginPath();
    ctx.moveTo(32, y);
    ctx.lineTo(480, y);
    ctx.stroke();
  }

  ctx.strokeStyle = '#10b981';
  ctx.lineWidth = 4;
  ctx.beginPath();
  for (let x = 32; x < 480; x += 4) {
    const y = 115 + Math.sin(x * 0.06) * 28 + Math.cos(x * 0.14) * 12;
    if (x === 32) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();

  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (let x = 32; x < 480; x += 4) {
    const y = 215 + Math.sin(x * 0.09 + 1.4) * 20;
    if (x === 32) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();

  ctx.fillStyle = '#38bdf8';
  ctx.font = 'bold 20px JetBrains Mono, monospace';
  ctx.fillText('OBD-II DIAGNOSTICS · LIVE', 36, 48);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 256);
  const g = ctx.createRadialGradient(128, 128, 22, 128, 128, 122);
  g.addColorStop(0, 'rgba(0,0,0,0.68)');
  g.addColorStop(0.55, 'rgba(0,0,0,0.34)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createLicensePlateTexture(plate: string): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 64);
  ctx.fillStyle = '#f1f5f9';
  ctx.fillRect(0, 0, 256, 64);
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 5;
  ctx.strokeRect(3, 3, 250, 58);
  ctx.fillStyle = '#dc2626';
  ctx.fillRect(28, 8, 200, 10);
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 30px JetBrains Mono, monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(plate, 128, 39);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createGrassTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#3b5239';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 4000; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const g = 68 + Math.floor(Math.random() * 36);
    ctx.fillStyle = `rgb(${Math.floor(g * 0.72)},${g},${Math.floor(g * 0.68)})`;
    ctx.fillRect(x, y, 2, 3);
  }
  return finalizeTexture(canvas, maxAnisotropy, 14, 14);
}

export function createTireBumpTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 128);
  ctx.fillStyle = '#c8c8c8';
  ctx.fillRect(0, 0, 256, 128);
  ctx.strokeStyle = '#181818';
  ctx.lineWidth = 7;
  for (let x = 0; x < 256; x += 22) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 10, 64);
    ctx.lineTo(x, 128);
    ctx.stroke();
  }
  ctx.fillStyle = '#141414';
  ctx.fillRect(0, 42, 256, 6);
  ctx.fillRect(0, 81, 256, 6);
  return finalizeTexture(canvas, maxAnisotropy, 4, 1, false);
}

export function createBrakeRotorTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#aeb6c2';
  ctx.fillRect(0, 0, 256, 256);
  // Radial machined brushed grooves
  for (let r = 34; r < 126; r += 3) {
    ctx.strokeStyle = r % 6 === 0 ? 'rgba(255,255,255,0.22)' : 'rgba(30,35,42,0.18)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(128, 128, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Cross-drilled ventilation holes & slots
  ctx.fillStyle = '#1e242c';
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    for (let d = 0; d < 3; d++) {
      const rr = 66 + d * 20;
      ctx.beginPath();
      ctx.arc(128 + Math.cos(a + d * 0.08) * rr, 128 + Math.sin(a + d * 0.08) * rr, 4.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Center hub hat
  ctx.fillStyle = '#374151';
  ctx.beginPath();
  ctx.arc(128, 128, 38, 0, Math.PI * 2);
  ctx.fill();
  return finalizeTexture(canvas, maxAnisotropy, 1, 1, true);
}

export function createRadiatorFinTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 128);
  ctx.fillStyle = '#9aa3af';
  ctx.fillRect(0, 0, 256, 128);
  for (let y = 0; y < 128; y += 5) {
    ctx.fillStyle = '#1f2937';
    ctx.fillRect(0, y, 256, 2);
  }
  for (let x = 0; x < 256; x += 14) {
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.fillRect(x, 0, 2, 128);
  }
  return finalizeTexture(canvas, maxAnisotropy, 2, 1, true);
}

export function createValveCoverTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#b4bcc8';
  ctx.fillRect(0, 0, 256, 256);
  // Machined cooling ribs
  for (let x = 22; x < 236; x += 28) {
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    ctx.fillRect(x, 12, 8, 232);
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.fillRect(x + 8, 12, 6, 232);
  }
  // Perimeter bolts
  ctx.fillStyle = '#475569';
  for (let y = 24; y <= 232; y += 52) {
    ctx.beginPath();
    ctx.arc(12, y, 6, 0, Math.PI * 2);
    ctx.arc(244, y, 6, 0, Math.PI * 2);
    ctx.fill();
  }
  return finalizeTexture(canvas, maxAnisotropy, 1, 1, true);
}

export function createLightGlareTexture(
  innerHex = '#ffffff',
  midHex = 'rgba(255,244,214,0.48)',
  outerHex = 'rgba(255,230,180,0)'
): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 256);
  const g = ctx.createRadialGradient(128, 128, 4, 128, 128, 126);
  g.addColorStop(0, innerHex);
  g.addColorStop(0.18, midHex);
  g.addColorStop(0.5, midHex.replace(/[\d.]+\)$/, '0.16)'));
  g.addColorStop(1, outerHex);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);

  // Subtle horizontal anamorphic lens streak for realistic light glint
  const streak = ctx.createLinearGradient(0, 128, 256, 128);
  streak.addColorStop(0, 'rgba(255,255,255,0)');
  streak.addColorStop(0.35, 'rgba(255,250,235,0.14)');
  streak.addColorStop(0.5, 'rgba(255,255,255,0.34)');
  streak.addColorStop(0.65, 'rgba(255,250,235,0.14)');
  streak.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = streak;
  ctx.fillRect(0, 118, 256, 20);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createSunShaftTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(128, 512);
  const gVert = ctx.createLinearGradient(0, 0, 0, 512);
  gVert.addColorStop(0, 'rgba(255, 248, 224, 0.34)');
  gVert.addColorStop(0.4, 'rgba(255, 244, 212, 0.16)');
  gVert.addColorStop(1, 'rgba(255, 240, 200, 0)');
  ctx.fillStyle = gVert;
  ctx.fillRect(0, 0, 128, 512);

  // Soft lateral vignette so edges melt smoothly
  ctx.globalCompositeOperation = 'destination-in';
  const gHoriz = ctx.createLinearGradient(0, 0, 128, 0);
  gHoriz.addColorStop(0, 'rgba(0,0,0,0)');
  gHoriz.addColorStop(0.28, 'rgba(0,0,0,1)');
  gHoriz.addColorStop(0.72, 'rgba(0,0,0,1)');
  gHoriz.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = gHoriz;
  ctx.fillRect(0, 0, 128, 512);
  ctx.globalCompositeOperation = 'source-over';

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export interface MechanicFaceOptions {
  skinHex: string;
  hairHex: string;
  eyeHex: string;
  stubble?: boolean;
  beard?: boolean;
  smile?: number; // 0..1
  browTilt?: number; // -1..1
}

export function createMechanicFaceTexture(opts: MechanicFaceOptions): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 256);

  // Base warm skin fill across equirectangular head wrap
  ctx.fillStyle = opts.skinHex;
  ctx.fillRect(0, 0, 512, 256);

  // Soft cheek/forehead subsurface warmth around face center (x=256, y=128)
  const faceGlow = ctx.createRadialGradient(256, 126, 8, 256, 128, 120);
  faceGlow.addColorStop(0, 'rgba(255, 238, 224, 0.22)');
  faceGlow.addColorStop(0.65, 'rgba(210, 130, 100, 0.06)');
  faceGlow.addColorStop(1, 'rgba(60, 32, 22, 0.18)');
  ctx.fillStyle = faceGlow;
  ctx.fillRect(0, 0, 512, 256);

  // Subtle rosy cheeks
  [-48, 48].forEach((dx) => {
    const blush = ctx.createRadialGradient(256 + dx, 146, 2, 256 + dx, 146, 26);
    blush.addColorStop(0, 'rgba(218, 108, 96, 0.24)');
    blush.addColorStop(1, 'rgba(218, 108, 96, 0)');
    ctx.fillStyle = blush;
    ctx.fillRect(256 + dx - 28, 118, 56, 56);
  });

  // Back & side hairline wrap
  ctx.fillStyle = opts.hairHex;
  ctx.fillRect(0, 0, 512, 66);
  ctx.fillRect(0, 0, 152, 168);
  ctx.fillRect(360, 0, 152, 168);
  // Natural sideburns tapering near cheeks
  ctx.fillRect(182, 92, 18, 54);
  ctx.fillRect(312, 92, 18, 54);

  // Soft eye-socket shading
  [-30, 30].forEach((dx) => {
    const sock = ctx.createRadialGradient(256 + dx, 118, 4, 256 + dx, 118, 22);
    sock.addColorStop(0, 'rgba(72, 42, 30, 0.24)');
    sock.addColorStop(1, 'rgba(72, 42, 30, 0)');
    ctx.fillStyle = sock;
    ctx.fillRect(256 + dx - 24, 94, 48, 48);
  });

  // Eyebrows (expressive curved strokes)
  const browTilt = opts.browTilt ?? 0;
  ctx.strokeStyle = opts.hairHex;
  ctx.lineWidth = 6.5;
  ctx.lineCap = 'round';
  [-1, 1].forEach((side) => {
    ctx.beginPath();
    ctx.moveTo(256 + side * 14, 102 + browTilt * 3);
    ctx.quadraticCurveTo(256 + side * 30, 95, 256 + side * 46, 103 - browTilt * 2);
    ctx.stroke();
  });

  // Detailed almond eyes with colored iris, pupil, eyelids & dual catchlights
  [-30, 30].forEach((dx) => {
    const ex = 256 + dx;
    const ey = 119;

    // Sclera (white)
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(ex, ey, 14, 8.5, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#f8fafc';
    ctx.fill();
    ctx.clip();

    // Soft upper eyelid shadow on sclera
    ctx.fillStyle = 'rgba(30, 41, 59, 0.22)';
    ctx.fillRect(ex - 16, ey - 10, 32, 6);

    // Iris ring
    const irisGrad = ctx.createRadialGradient(ex, ey, 1, ex, ey, 7.5);
    irisGrad.addColorStop(0, '#0f172a');
    irisGrad.addColorStop(0.45, opts.eyeHex);
    irisGrad.addColorStop(0.88, opts.eyeHex);
    irisGrad.addColorStop(1, '#0f172a');
    ctx.fillStyle = irisGrad;
    ctx.beginPath();
    ctx.arc(ex, ey + 0.4, 7.5, 0, Math.PI * 2);
    ctx.fill();

    // Crisp pupil
    ctx.fillStyle = '#090d16';
    ctx.beginPath();
    ctx.arc(ex, ey + 0.4, 3.6, 0, Math.PI * 2);
    ctx.fill();

    // Dual light catchlights for lifelike sparkle
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    ctx.beginPath();
    ctx.arc(ex - 2.4, ey - 2.1, 1.9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.beginPath();
    ctx.arc(ex + 2.2, ey + 2.0, 1.0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Upper lash line
    ctx.strokeStyle = '#1f1612';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.ellipse(ex, ey, 14.5, 8.8, 0, Math.PI * 1.08, Math.PI * 1.92);
    ctx.stroke();

    // Subtle lower lid crease
    ctx.strokeStyle = 'rgba(90, 52, 40, 0.35)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(ex, ey + 1.5, 11.5, 6.2, 0, Math.PI * 0.2, Math.PI * 0.8);
    ctx.stroke();
  });

  // Sculpted nose bridge highlight, side shadow & nostrils
  ctx.fillStyle = 'rgba(255,244,235,0.28)';
  ctx.beginPath();
  ctx.ellipse(256, 134, 4.5, 16, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(92, 50, 38, 0.34)';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(256, 145, 9, Math.PI * 0.15, Math.PI * 0.85);
  ctx.stroke();
  ctx.fillStyle = 'rgba(65, 32, 24, 0.55)';
  ctx.beginPath();
  ctx.ellipse(250, 149, 3.2, 2.0, -0.3, 0, Math.PI * 2);
  ctx.ellipse(262, 149, 3.2, 2.0, 0.3, 0, Math.PI * 2);
  ctx.fill();

  // Optional stubble or full trimmed beard shading
  if (opts.stubble || opts.beard) {
    ctx.fillStyle = opts.beard ? opts.hairHex : 'rgba(42, 28, 20, 0.22)';
    ctx.beginPath();
    ctx.ellipse(256, 186, 56, 36, 0, 0, Math.PI);
    ctx.fill();
    // Subtle mustache arch
    ctx.fillStyle = opts.beard ? opts.hairHex : 'rgba(42, 28, 20, 0.26)';
    ctx.beginPath();
    ctx.roundRect(232, 156, 48, 9, 4);
    ctx.fill();
  }

  // Expressive lips & friendly mechanic smile
  const smile = opts.smile ?? 0.45;
  const mouthY = 169;
  ctx.strokeStyle = '#7c3f34';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(237, mouthY - smile * 2);
  ctx.quadraticCurveTo(256, mouthY + 6 + smile * 6, 275, mouthY - smile * 2);
  ctx.stroke();

  // Lower lip soft tint & sheen
  ctx.fillStyle = 'rgba(182, 92, 82, 0.45)';
  ctx.beginPath();
  ctx.ellipse(256, mouthY + 6 + smile * 2, 14, 4.2, 0, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createBuildingFacadeTexture(
  baseHex: string,
  trimHex: string,
  rows = 6,
  cols = 4,
  isNightLit = true
): THREE.CanvasTexture {
  const W = 512;
  const H = 1024;
  const [canvas, ctx] = makeCanvas(W, H);
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, W, H);

  // Subtle vertical architectural shading & plaster grain
  const wallGrad = ctx.createLinearGradient(0, 0, 0, H);
  wallGrad.addColorStop(0, 'rgba(255,255,255,0.06)');
  wallGrad.addColorStop(0.75, 'rgba(0,0,0,0.02)');
  wallGrad.addColorStop(1, 'rgba(0,0,0,0.18)');
  ctx.fillStyle = wallGrad;
  ctx.fillRect(0, 0, W, H);

  // Faint masonry/stucco grain so facades never look flat plastic
  for (let i = 0; i < 3600; i++) {
    const gx = Math.random() * W;
    const gy = Math.random() * 860;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.045)';
    ctx.fillRect(gx, gy, 3, 2);
  }

  // Crisp horizontal floor cornices with shadow lip underneath
  for (let r = 0; r <= rows; r++) {
    const y = Math.floor((r / rows) * 860);
    ctx.fillStyle = trimHex;
    ctx.fillRect(0, y, W, 10);
    ctx.fillStyle = 'rgba(0,0,0,0.2)';
    ctx.fillRect(0, y + 10, W, 4);
  }

  // Ground-floor weathered stone base band & Mediterranean arched retail doors
  ctx.fillStyle = '#5c4e43';
  ctx.fillRect(0, 864, W, 160);
  // Subtle stucco plaster weathering over whole facade
  for (let i = 0; i < 4200; i++) {
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,248,236,0.06)' : 'rgba(42,30,22,0.07)';
    ctx.fillRect(Math.random() * W, Math.random() * 864, 3, 3);
  }
  ctx.fillStyle = trimHex;
  ctx.fillRect(0, 858, W, 10);
  for (let c = 0; c < 3; c++) {
    const sx = 24 + c * 160;
    ctx.fillStyle = isNightLit && c !== 1 ? '#fde68a' : '#2a333e';
    ctx.globalAlpha = isNightLit && c !== 1 ? 0.56 : 0.9;
    ctx.fillRect(sx, 892, 136, 98);
    ctx.globalAlpha = 1;
    // Glossy shopfront sky streak
    ctx.fillStyle = 'rgba(200,225,255,0.16)';
    ctx.beginPath();
    ctx.moveTo(sx, 892);
    ctx.lineTo(sx + 68, 892);
    ctx.lineTo(sx, 972);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = trimHex;
    ctx.lineWidth = 5;
    ctx.strokeRect(sx, 892, 136, 98);
  }

  // Upper residential/office windows with recessed frames, sills, curtains & crisp mullions
  const padX = 28;
  const cellW = (W - padX * 2) / cols;
  const cellH = 840 / rows;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const wx = padX + c * cellW + 12;
      const wy = r * cellH + 26;
      const ww = cellW - 24;
      const wh = cellH - 42;

      // Recessed outer frame + shadow surround
      ctx.fillStyle = 'rgba(0,0,0,0.28)';
      ctx.fillRect(wx - 4, wy - 4, ww + 8, wh + 6);

      const litHash = (r * 13 + c * 7 + baseHex.charCodeAt(1)) % 10;
      const isWarm = litHash < 3;
      const isCool = litHash === 4;
      const glassGrad = ctx.createLinearGradient(wx, wy, wx, wy + wh);
      if (isWarm) {
        glassGrad.addColorStop(0, '#fef08a');
        glassGrad.addColorStop(1, '#f59e0b');
      } else if (isCool) {
        glassGrad.addColorStop(0, '#bae6fd');
        glassGrad.addColorStop(1, '#64748b');
      } else {
        glassGrad.addColorStop(0, '#334155');
        glassGrad.addColorStop(1, '#111827');
      }
      ctx.fillStyle = glassGrad;
      ctx.fillRect(wx, wy, ww, wh);

      // Subtle blinds / curtains on unlit windows
      if (!isWarm && (r + c) % 3 === 0) {
        ctx.fillStyle = 'rgba(226,232,240,0.22)';
        ctx.fillRect(wx, wy, ww, wh * 0.34);
      }

      // Diagonal glass sky reflection highlight
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      ctx.beginPath();
      ctx.moveTo(wx, wy);
      ctx.lineTo(wx + ww * 0.56, wy);
      ctx.lineTo(wx, wy + wh * 0.78);
      ctx.closePath();
      ctx.fill();

      // Crisp dark steel mullions
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 4;
      ctx.strokeRect(wx, wy, ww, wh);
      ctx.beginPath();
      ctx.moveTo(wx + ww / 2, wy);
      ctx.lineTo(wx + ww / 2, wy + wh);
      ctx.moveTo(wx, wy + wh * 0.36);
      ctx.lineTo(wx + ww, wy + wh * 0.36);
      ctx.stroke();

      // Projecting bright window sill + soft underside shadow
      ctx.fillStyle = trimHex;
      ctx.fillRect(wx - 6, wy + wh, ww + 12, 8);
      ctx.fillStyle = 'rgba(0,0,0,0.25)';
      ctx.fillRect(wx - 4, wy + wh + 8, ww + 8, 5);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.needsUpdate = true;
  return tex;
}

export function createVanBrandingTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 220);
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, 512, 220);

  // Diagonal emerald & amber courier stripes
  ctx.fillStyle = '#059669';
  ctx.fillRect(0, 142, 512, 46);
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(0, 188, 512, 16);

  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 48px Oswald, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('АВТОЗАПЧАСТИ', 256, 66);

  ctx.fillStyle = '#059669';
  ctx.font = 'bold 24px Manrope, sans-serif';
  ctx.fillText('ЭКСПРЕСС-ДОСТАВКА · 24/7', 256, 114);

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 22px JetBrains Mono, monospace';
  ctx.fillText('КУРЬЕР СЕРВИСА', 256, 165);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createCourierJacketTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#059669';
  ctx.fillRect(0, 0, 256, 256);

  // High-vis reflective lime/amber stripes
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(0, 128, 256, 28);
  ctx.fillStyle = '#fde047';
  ctx.fillRect(0, 134, 256, 12);
  ctx.fillRect(0, 178, 256, 8);

  // Dark shoulder yoke
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 256, 44);

  // Center zipper
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(126, 0, 4, 256);

  // Delivery chest badge
  ctx.fillStyle = '#f59e0b';
  ctx.fillRect(68, 66, 46, 18);
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 9px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('КУРЬЕР', 91, 75);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

