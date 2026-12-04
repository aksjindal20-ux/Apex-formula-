import * as THREE from 'three';

export interface ProceduralTextureSet {
  asphaltMap: THREE.CanvasTexture;
  asphaltBump: THREE.CanvasTexture;
  kerbMap: THREE.CanvasTexture;
  carbonMap: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  startGridMap: THREE.CanvasTexture;
  sponsorMap: THREE.CanvasTexture;
  dispose: () => void;
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextureSet {
  const asphaltMap = makeAsphaltTexture(false);
  const asphaltBump = makeAsphaltTexture(true);
  const kerbMap = makeKerbTexture();
  const carbonMap = makeCarbonTexture();
  const contactShadow = makeContactShadowTexture();
  const startGridMap = makeStartLineTexture();
  const sponsorMap = makeSponsorBoardTexture();

  [asphaltMap, kerbMap, carbonMap, startGridMap, sponsorMap].forEach((t) => {
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = Math.min(16, Math.max(1, maxAnisotropy));
  });
  asphaltBump.anisotropy = Math.min(8, Math.max(1, maxAnisotropy));

  return {
    asphaltMap,
    asphaltBump,
    kerbMap,
    carbonMap,
    contactShadow,
    startGridMap,
    sponsorMap,
    dispose: () => {
      asphaltMap.dispose();
      asphaltBump.dispose();
      kerbMap.dispose();
      carbonMap.dispose();
      contactShadow.dispose();
      startGridMap.dispose();
      sponsorMap.dispose();
    },
  };
}

function makeAsphaltTexture(isBump: boolean): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = isBump ? '#808080' : '#2a2d33';
  ctx.fillRect(0, 0, size, size);

  // Micro-aggregate asphalt grain
  const imgData = ctx.getImageData(0, 0, size, size);
  const d = imgData.data;
  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < d.length; i += 4) {
    const n = (rand() - 0.5) * (isBump ? 72 : 24);
    d[i] = Math.max(0, Math.min(255, d[i] + n));
    d[i + 1] = Math.max(0, Math.min(255, d[i + 1] + n));
    d[i + 2] = Math.max(0, Math.min(255, d[i + 2] + n));
    d[i + 3] = 255;
  }
  ctx.putImageData(imgData, 0, 0);

  if (!isBump) {
    // Rubbered-in racing groove down center
    const grad = ctx.createLinearGradient(0, 0, size, 0);
    grad.addColorStop(0, 'rgba(12,14,18,0)');
    grad.addColorStop(0.28, 'rgba(12,14,18,0.22)');
    grad.addColorStop(0.5, 'rgba(12,14,18,0.34)');
    grad.addColorStop(0.72, 'rgba(12,14,18,0.22)');
    grad.addColorStop(1, 'rgba(12,14,18,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    // Crisp white track-limit edge lines
    ctx.fillStyle = '#E5E7EB';
    ctx.fillRect(10, 0, 10, size);
    ctx.fillRect(size - 20, 0, 10, size);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

function makeKerbTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const stripes = 4;
  const h = 256 / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#DC2626' : '#F8FAFC';
    ctx.fillRect(0, i * h, 256, h);
    ctx.fillStyle = 'rgba(0,0,0,0.12)';
    ctx.fillRect(0, i * h + h - 4, 256, 4);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function makeCarbonTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#15181E';
  ctx.fillRect(0, 0, 128, 128);
  const step = 8;
  for (let y = 0; y < 128; y += step) {
    for (let x = 0; x < 128; x += step) {
      const even = ((x + y) / step) % 2 === 0;
      ctx.fillStyle = even ? '#212630' : '#111419';
      ctx.fillRect(x, y, step - 1, step - 1);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 6);
  return tex;
}

function makeContactShadowTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, size * 0.1, size / 2, size / 2, size * 0.5);
  grad.addColorStop(0, 'rgba(0,0,0,0.72)');
  grad.addColorStop(0.55, 'rgba(0,0,0,0.38)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return new THREE.CanvasTexture(canvas);
}

function makeStartLineTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const cols = 16;
  const rows = 4;
  const cw = 512 / cols;
  const rh = 128 / rows;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      ctx.fillStyle = (r + c) % 2 === 0 ? '#F8FAFC' : '#111318';
      ctx.fillRect(c * cw, r * rh, cw, rh);
    }
  }
  return new THREE.CanvasTexture(canvas);
}

function makeSponsorBoardTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const blocks = [
    { bg: '#0F172A', fg: '#F8FAFC', accent: '#EF4444', text: 'APEX FORMULA' },
    { bg: '#DC2626', fg: '#FFFFFF', accent: '#FACC15', text: 'VELOCE TIRES' },
    { bg: '#111827', fg: '#38BDF8', accent: '#0EA5E9', text: 'CHRONO TIMING' },
    { bg: '#F8FAFC', fg: '#0F172A', accent: '#DC2626', text: 'KINETIX HYBRID' },
  ];
  const bw = 1024 / blocks.length;
  blocks.forEach((b, i) => {
    ctx.fillStyle = b.bg;
    ctx.fillRect(i * bw, 0, bw, 128);
    ctx.fillStyle = b.accent;
    ctx.fillRect(i * bw, 0, bw, 10);
    ctx.fillRect(i * bw, 118, bw, 10);
    ctx.fillStyle = b.fg;
    ctx.font = '700 30px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(b.text, i * bw + bw / 2, 66);
  });
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  return tex;
}
