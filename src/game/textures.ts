import * as THREE from 'three';

export interface ProceduralTextureSet {
  woodFloor: THREE.CanvasTexture;
  checkerFloor: THREE.CanvasTexture;
  playmatFloor: THREE.CanvasTexture;
  carpetTeal: THREE.CanvasTexture;
  carpetCoral: THREE.CanvasTexture;
  wallpaper: THREE.CanvasTexture;
  starPajama: THREE.CanvasTexture;
  crocScale: THREE.CanvasTexture;
  snakeScale: THREE.CanvasTexture;
  rainbowRug: THREE.CanvasTexture;
  crocPortrait: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
  sparkle: THREE.CanvasTexture;
  dispose: () => void;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function finalizeTexture(
  canvas: HTMLCanvasElement,
  anisotropy: number,
  repeatX = 1,
  repeatY = 1,
  isColor = true,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = anisotropy;
  tex.needsUpdate = true;
  return tex;
}

export function createProceduralTextures(maxAnisotropy: number): ProceduralTextureSet {
  const aniso = Math.min(8, Math.max(1, maxAnisotropy));

  // 1. Warm honey-oak cartoon parquet wood floor (rich saturated amber-oak)
  const [woodC, woodCtx] = makeCanvas(512, 512);
  woodCtx.fillStyle = '#c87d38';
  woodCtx.fillRect(0, 0, 512, 512);
  const plankH = 64;
  const plankShades = ['#cf833c', '#bf722d', '#d99148', '#b56826'];
  for (let row = 0; row < 8; row++) {
    const y = row * plankH;
    const offset = (row % 2) * 128;
    for (let col = -1; col < 3; col++) {
      const x = col * 256 + offset;
      woodCtx.fillStyle = plankShades[(row + col + 4) % plankShades.length];
      woodCtx.fillRect(x + 2, y + 2, 252, plankH - 4);
      // Soft wood grain streaks
      woodCtx.strokeStyle = 'rgba(148, 82, 28, 0.18)';
      woodCtx.lineWidth = 2;
      for (let g = 0; g < 4; g++) {
        woodCtx.beginPath();
        woodCtx.moveTo(x + 8, y + 12 + g * 13);
        woodCtx.bezierCurveTo(
          x + 80,
          y + 8 + g * 13,
          x + 170,
          y + 18 + g * 13,
          x + 246,
          y + 12 + g * 13,
        );
        woodCtx.stroke();
      }
      // Subtle highlight edge
      woodCtx.strokeStyle = 'rgba(255, 238, 200, 0.28)';
      woodCtx.strokeRect(x + 3, y + 3, 250, plankH - 6);
    }
  }
  const woodFloor = finalizeTexture(woodC, aniso, 5, 5, true);

  // 2. Cheerful pastel mint & sunny cream kitchen checker floor
  const [chkC, chkCtx] = makeCanvas(256, 256);
  const tile = 64;
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      chkCtx.fillStyle = (r + c) % 2 === 0 ? '#fff5d6' : '#72e3c0';
      chkCtx.fillRect(c * tile, r * tile, tile, tile);
      chkCtx.strokeStyle = 'rgba(255,255,255,0.45)';
      chkCtx.lineWidth = 2;
      chkCtx.strokeRect(c * tile + 2, r * tile + 2, tile - 4, tile - 4);
    }
  }
  const checkerFloor = finalizeTexture(chkC, aniso, 4, 4, true);

  // 3. Playmat colorful foam tiles
  const [pmC, pmCtx] = makeCanvas(256, 256);
  const pmColors = ['#ff8fab', '#72efdd', '#ffd166', '#9bf6ff'];
  for (let r = 0; r < 2; r++) {
    for (let c = 0; c < 2; c++) {
      pmCtx.fillStyle = pmColors[r * 2 + c];
      pmCtx.fillRect(c * 128, r * 128, 128, 128);
      pmCtx.fillStyle = 'rgba(255,255,255,0.22)';
      pmCtx.beginPath();
      pmCtx.arc(c * 128 + 64, r * 128 + 64, 34, 0, Math.PI * 2);
      pmCtx.fill();
    }
  }
  const playmatFloor = finalizeTexture(pmC, aniso, 4, 4, true);

  // 4. Teal cozy carpet
  const [ctC, ctCtx] = makeCanvas(256, 256);
  ctCtx.fillStyle = '#38b6c9';
  ctCtx.fillRect(0, 0, 256, 256);
  ctCtx.fillStyle = 'rgba(255,255,255,0.12)';
  for (let i = 0; i < 256; i += 16) {
    ctCtx.fillRect(i, 0, 4, 256);
    ctCtx.fillRect(0, i, 256, 4);
  }
  const carpetTeal = finalizeTexture(ctC, aniso, 6, 6, true);

  // 5. Coral runner carpet
  const [ccC, ccCtx] = makeCanvas(256, 256);
  ccCtx.fillStyle = '#ff7b89';
  ccCtx.fillRect(0, 0, 256, 256);
  ccCtx.strokeStyle = '#ffd166';
  ccCtx.lineWidth = 10;
  ccCtx.strokeRect(14, 14, 228, 228);
  const carpetCoral = finalizeTexture(ccC, aniso, 2, 5, true);

  // 6. Bright colorful striped wallpaper with subtle moons & stars
  const [wpC, wpCtx] = makeCanvas(256, 256);
  wpCtx.fillStyle = '#ffffff';
  wpCtx.fillRect(0, 0, 256, 256);
  for (let x = 0; x < 256; x += 32) {
    wpCtx.fillStyle = x % 64 === 0 ? 'rgba(255,255,255,0.92)' : 'rgba(232,240,255,0.78)';
    wpCtx.fillRect(x, 0, 32, 256);
  }
  // Cute faint stars on wallpaper
  wpCtx.fillStyle = 'rgba(255, 225, 115, 0.45)';
  for (let y = 32; y < 256; y += 64) {
    for (let x = 16; x < 256; x += 64) {
      wpCtx.beginPath();
      wpCtx.arc(x, y, 5, 0, Math.PI * 2);
      wpCtx.fill();
    }
  }
  const wallpaper = finalizeTexture(wpC, aniso, 4, 1.5, true);

  // 7. Star-patterned sky-blue pajamas (from reference video!)
  const [pjC, pjCtx] = makeCanvas(256, 256);
  pjCtx.fillStyle = '#6ec1ff';
  pjCtx.fillRect(0, 0, 256, 256);
  pjCtx.fillStyle = '#fff3b0';
  const drawStar = (cx: number, cy: number, r: number) => {
    pjCtx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = (i * Math.PI) / 5 - Math.PI / 2;
      const rad = i % 2 === 0 ? r : r * 0.45;
      if (i === 0) pjCtx.moveTo(cx + Math.cos(a) * rad, cy + Math.sin(a) * rad);
      else pjCtx.lineTo(cx + Math.cos(a) * rad, cy + Math.sin(a) * rad);
    }
    pjCtx.closePath();
    pjCtx.fill();
  };
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      drawStar(c * 64 + 32 + (r % 2) * 16, r * 64 + 32, 11);
    }
  }
  const starPajama = finalizeTexture(pjC, aniso, 2, 2, true);

  // 8. Bright green cartoon crocodile scales
  const [csC, csCtx] = makeCanvas(256, 256);
  csCtx.fillStyle = '#4ad66d';
  csCtx.fillRect(0, 0, 256, 256);
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const cx = c * 32 + (r % 2) * 16;
      const cy = r * 32 + 16;
      csCtx.fillStyle = (r + c) % 2 === 0 ? '#38c15c' : '#5de37d';
      csCtx.beginPath();
      csCtx.ellipse(cx, cy, 13, 10, 0, 0, Math.PI * 2);
      csCtx.fill();
      csCtx.strokeStyle = 'rgba(20, 95, 42, 0.22)';
      csCtx.lineWidth = 1.5;
      csCtx.stroke();
    }
  }
  const crocScale = finalizeTexture(csC, aniso, 2, 2, true);

  // 9. Glossy black gangster snake diamond scales
  const [ssC, ssCtx] = makeCanvas(256, 256);
  ssCtx.fillStyle = '#1b1f2e';
  ssCtx.fillRect(0, 0, 256, 256);
  for (let r = 0; r < 10; r++) {
    for (let c = 0; c < 10; c++) {
      const cx = c * 28 + (r % 2) * 14;
      const cy = r * 28 + 14;
      ssCtx.fillStyle = (r + c) % 2 === 0 ? '#272d44' : '#161926';
      ssCtx.beginPath();
      ssCtx.moveTo(cx, cy - 12);
      ssCtx.lineTo(cx + 12, cy);
      ssCtx.lineTo(cx, cy + 12);
      ssCtx.lineTo(cx - 12, cy);
      ssCtx.closePath();
      ssCtx.fill();
      ssCtx.strokeStyle = 'rgba(130, 155, 220, 0.22)';
      ssCtx.lineWidth = 1;
      ssCtx.stroke();
    }
  }
  const snakeScale = finalizeTexture(ssC, aniso, 3, 2, true);

  // 10. Vibrant braided rainbow rug
  const [rugC, rugCtx] = makeCanvas(512, 512);
  rugCtx.clearRect(0, 0, 512, 512);
  const rugRings = ['#ff5964', '#ffd166', '#2ec4b6', '#8338ec', '#ff9f1c', '#4cc9f0'];
  for (let i = 0; i < rugRings.length; i++) {
    const rad = 250 - i * 36;
    rugCtx.fillStyle = rugRings[i];
    rugCtx.beginPath();
    rugCtx.arc(256, 256, rad, 0, Math.PI * 2);
    rugCtx.fill();
    rugCtx.strokeStyle = 'rgba(255,255,255,0.45)';
    rugCtx.lineWidth = 4;
    rugCtx.setLineDash([12, 10]);
    rugCtx.stroke();
  }
  const rainbowRug = finalizeTexture(rugC, aniso, 1, 1, true);
  rainbowRug.wrapS = THREE.ClampToEdgeWrapping;
  rainbowRug.wrapT = THREE.ClampToEdgeWrapping;

  // 11. Funny framed Crocodile Portrait wall art
  const [ptC, ptCtx] = makeCanvas(256, 256);
  ptCtx.fillStyle = '#a8dadc';
  ptCtx.fillRect(0, 0, 256, 256);
  // Warm radial backdrop
  ptCtx.fillStyle = '#ffd166';
  ptCtx.beginPath();
  ptCtx.arc(128, 128, 92, 0, Math.PI * 2);
  ptCtx.fill();
  // Cute croc face
  ptCtx.fillStyle = '#4ad66d';
  ptCtx.beginPath();
  ptCtx.arc(128, 140, 62, 0, Math.PI * 2);
  ptCtx.fill();
  // Eyes
  ptCtx.fillStyle = '#ffffff';
  ptCtx.beginPath();
  ptCtx.arc(105, 112, 18, 0, Math.PI * 2);
  ptCtx.arc(151, 112, 18, 0, Math.PI * 2);
  ptCtx.fill();
  ptCtx.fillStyle = '#1b263b';
  ptCtx.beginPath();
  ptCtx.arc(108, 112, 9, 0, Math.PI * 2);
  ptCtx.arc(154, 112, 9, 0, Math.PI * 2);
  ptCtx.fill();
  // Big cheeky smile
  ptCtx.strokeStyle = '#14452f';
  ptCtx.lineWidth = 6;
  ptCtx.beginPath();
  ptCtx.arc(128, 146, 32, 0.15 * Math.PI, 0.85 * Math.PI);
  ptCtx.stroke();
  // Tiny crown
  ptCtx.fillStyle = '#ff9f1c';
  ptCtx.beginPath();
  ptCtx.moveTo(96, 82);
  ptCtx.lineTo(106, 52);
  ptCtx.lineTo(128, 72);
  ptCtx.lineTo(150, 52);
  ptCtx.lineTo(160, 82);
  ptCtx.closePath();
  ptCtx.fill();
  const crocPortrait = finalizeTexture(ptC, aniso, 1, 1, true);
  crocPortrait.wrapS = THREE.ClampToEdgeWrapping;
  crocPortrait.wrapT = THREE.ClampToEdgeWrapping;

  // 12. Soft radial contact shadow
  const [shC, shCtx] = makeCanvas(128, 128);
  const grad = shCtx.createRadialGradient(64, 64, 8, 64, 64, 60);
  grad.addColorStop(0, 'rgba(18, 20, 48, 0.65)');
  grad.addColorStop(0.55, 'rgba(18, 20, 48, 0.28)');
  grad.addColorStop(1, 'rgba(18, 20, 48, 0)');
  shCtx.fillStyle = grad;
  shCtx.fillRect(0, 0, 128, 128);
  const contactShadow = finalizeTexture(shC, 1, 1, 1, false);
  contactShadow.wrapS = THREE.ClampToEdgeWrapping;
  contactShadow.wrapT = THREE.ClampToEdgeWrapping;

  // 13. Sparkle disc for particles
  const [spC, spCtx] = makeCanvas(64, 64);
  const spGrad = spCtx.createRadialGradient(32, 32, 2, 32, 32, 30);
  spGrad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  spGrad.addColorStop(0.4, 'rgba(255, 232, 120, 0.85)');
  spGrad.addColorStop(1, 'rgba(255, 200, 40, 0)');
  spCtx.fillStyle = spGrad;
  spCtx.fillRect(0, 0, 64, 64);
  const sparkle = finalizeTexture(spC, 1, 1, 1, true);

  const all = [
    woodFloor,
    checkerFloor,
    playmatFloor,
    carpetTeal,
    carpetCoral,
    wallpaper,
    starPajama,
    crocScale,
    snakeScale,
    rainbowRug,
    crocPortrait,
    contactShadow,
    sparkle,
  ];

  return {
    woodFloor,
    checkerFloor,
    playmatFloor,
    carpetTeal,
    carpetCoral,
    wallpaper,
    starPajama,
    crocScale,
    snakeScale,
    rainbowRug,
    crocPortrait,
    contactShadow,
    sparkle,
    dispose: () => {
      all.forEach((t) => t.dispose());
    },
  };
}
