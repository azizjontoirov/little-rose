/**
 * High-Performance 60fps HTML5 Canvas Particle Engine
 * - Ambient twinkling cosmic starfield background
 * - 3D-perspective interactive Spiral Galaxy (~4,400 glowing horizontal dash particles)
 * - Scanline Halftone Portrait Sampler with adaptive contrast, subtle sharpening,
 *   centered 3:4 auto-crop, and procedural glowing Rose/Star fallback
 * - Smooth easeInOutCubic morphing & swipe-scatter physics
 */

const TWO_PI = Math.PI * 2;

function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function easeOutCubic(t) {
  return 1 - Math.pow(1 - t, 3);
}

function easeInQuad(t) {
  return t * t;
}

/**
 * Lightweight ambient twinkling starfield rendered behind all scenes.
 */
export class StarfieldRenderer {
  constructor(canvas, count = 96) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: true });
    this.count = count;
    this.width = 0;
    this.height = 0;
    this.dpr = 1;
    this.rafId = null;
    this.running = false;

    this.stars = Array.from({ length: count }, () => ({
      nx: Math.random(),
      ny: Math.random(),
      radius: 0.45 + Math.pow(Math.random(), 2.2) * 1.45,
      baseAlpha: 0.14 + Math.random() * 0.48,
      phase: Math.random() * TWO_PI,
      speed: 0.45 + Math.random() * 1.15,
      tint: Math.random() > 0.35 ? '224, 242, 254' : '142, 197, 252',
    }));

    this.renderFrame = this.renderFrame.bind(this);
    this.resize();
  }

  resize() {
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);

    this.canvas.width = Math.max(1, Math.round(this.width * this.dpr));
    this.canvas.height = Math.max(1, Math.round(this.height * this.dpr));
    this.canvas.style.width = `${this.width}px`;
    this.canvas.style.height = `${this.height}px`;
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.rafId = requestAnimationFrame(this.renderFrame);
  }

  stop() {
    this.running = false;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  renderFrame(now) {
    if (!this.running) return;

    const ctx = this.ctx;
    const t = now * 0.001;
    ctx.clearRect(0, 0, this.width, this.height);

    for (let i = 0; i < this.count; i++) {
      const s = this.stars[i];
      const twinkle = 0.52 + 0.48 * Math.sin(t * s.speed + s.phase);
      const alpha = s.baseAlpha * twinkle;
      const x = s.nx * this.width;
      const y = s.ny * this.height;

      ctx.fillStyle = `rgba(${s.tint}, ${alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(x, y, s.radius, 0, TWO_PI);
      ctx.fill();
    }

    this.rafId = requestAnimationFrame(this.renderFrame);
  }
}

/**
 * Main Galaxy & Halftone Scanline Portrait Engine
 */
export class ParticleEngine {
  constructor(canvas, config) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: true });
    this.config = config;

    this.palette = config.particles.palette;
    this.paletteLen = this.palette.length;
    this.count = config.particles.count || 4400;

    // Viewport & stage metrics
    this.width = 0;
    this.height = 0;
    this.dpr = 1;
    this.stageCX = 0;
    this.stageCY = 0;
    this.galaxyRadius = 180;
    this.portraitX = 0;
    this.portraitY = 0;
    this.portraitW = 240;
    this.portraitH = 320;
    this.colStepPx = 4;
    this.dashHeight = 1.6;

    // Mode: IDLE | ENTERING_GALAXY | GALAXY | SPINNING_UP | MORPHING_TO_PORTRAIT | PORTRAIT | SCATTERING_TO_GALAXY
    this.mode = 'IDLE';
    this.rafId = null;
    this.running = false;
    this.lastFrameTime = 0;
    this.modeStartTime = 0;
    this.modeDuration = 1000;
    this.modeResolve = null;

    // Galaxy kinematics
    this.galaxyAngle = 0;
    this.baseSpinSpeed = 0.24;
    this.userSpinVelocity = 0;
    this.userTiltOffset = 0;
    this.targetTiltOffset = 0;
    this.galaxyTiltBase = 1.04; // ~59.5 deg perspective tilt
    this.spinAccelFactor = 0;

    // Interactive portrait swipe feedback (px)
    this.swipeDragX = 0;
    this.swipeDragVelocity = 0;
    this._isPointerDraggingPortrait = false;

    // Preloaded portrait datasets
    this.portraits = [];
    this.currentPortraitIndex = 0;
    this.readyPromise = null;

    // Allocate Structure-of-Arrays TypedArrays for GC-free 60fps performance
    const N = this.count;

    // Entrance heart/stardust swirl start coordinates (normalized around center)
    this.heartNX = new Float32Array(N);
    this.heartNY = new Float32Array(N);

    // Parametric 3D Spiral Galaxy coordinates
    this.gRadiusNorm = new Float32Array(N);
    this.gBaseAngle = new Float32Array(N);
    this.gHeightZ = new Float32Array(N);
    this.gOrbitSpeed = new Float32Array(N);
    this.gDashBase = new Float32Array(N);
    this.gAlphaBase = new Float32Array(N);
    this.gColorIdx = new Uint8Array(N);

    // Live screen positions & snapshot buffers for seamless transitions
    this.curX = new Float32Array(N);
    this.curY = new Float32Array(N);
    this.curW = new Float32Array(N);
    this.curA = new Float32Array(N);
    this.curColorIdx = new Uint8Array(N);

    this.snapX = new Float32Array(N);
    this.snapY = new Float32Array(N);
    this.snapW = new Float32Array(N);
    this.snapA = new Float32Array(N);

    // Per-particle swirl arc & stagger during morphs
    this.stagger = new Float32Array(N);
    this.arcAmp = new Float32Array(N);
    this.arcSign = new Float32Array(N);
    this.twinklePhase = new Float32Array(N);
    this.twinkleSpeed = new Float32Array(N);

    // Active portrait target coordinates (normalized 0..1 inside portrait box)
    this.pNX = new Float32Array(N);
    this.pNY = new Float32Array(N);
    this.pWidthFactor = new Float32Array(N);
    this.pAlpha = new Float32Array(N);
    this.pColorIdx = new Uint8Array(N);
    this.pIsHalo = new Uint8Array(N);

    // Bucketed draw index lists (by palette color) to minimize ctx.fillStyle changes
    this.buckets = Array.from({ length: this.paletteLen }, () => new Uint16Array(N));
    this.bucketCounts = new Int32Array(this.paletteLen);

    this.initGalaxyGeometry();
    this.resize();
    this.renderLoop = this.renderLoop.bind(this);
  }

  /**
   * Initializes 3D logarithmic spiral arms, galactic core, halo stardust,
   * and an initial luminous heart-swirl distribution for Scene 4 entrance.
   */
  initGalaxyGeometry() {
    const N = this.count;
    const armCount = 3;
    const spiralTwist = 4.6;

    // Generate raw galaxy descriptors then sort by angle for smooth galaxy->portrait unspooling
    const temp = new Array(N);

    for (let i = 0; i < N; i++) {
      const isCore = i < N * 0.16;
      const isHalo = i >= N * 0.88;

      let rNorm;
      let baseAngle;
      let heightZ;
      let dashBase;
      let alphaBase;
      let colorIdx;

      if (isCore) {
        // Luminous central bulge
        rNorm = Math.pow(Math.random(), 1.6) * 0.24;
        baseAngle = Math.random() * TWO_PI;
        heightZ = (Math.random() - 0.5) * 0.18 * (1 - rNorm * 2.5);
        dashBase = 1.8 + Math.random() * 2.6;
        alphaBase = 0.52 + (1 - rNorm / 0.24) * 0.44;
        colorIdx = Math.min(this.paletteLen - 1, 4 + Math.floor(Math.random() * 3));
      } else if (isHalo) {
        // Outer drifting cosmic halo dust
        rNorm = 0.35 + Math.random() * 0.78;
        baseAngle = Math.random() * TWO_PI;
        heightZ = (Math.random() - 0.5) * 0.26;
        dashBase = 1.1 + Math.random() * 1.8;
        alphaBase = 0.12 + Math.random() * 0.32;
        colorIdx = Math.floor(Math.random() * 4);
      } else {
        // Main 3-arm logarithmic spiral disk
        const arm = i % armCount;
        rNorm = 0.08 + Math.pow(Math.random(), 1.12) * 0.92;
        const armOffset = (arm / armCount) * TWO_PI;
        // Tighter scatter near core, wider wispy dust outward
        const spread = (Math.random() + Math.random() + Math.random() - 1.5) * (0.32 + rNorm * 0.55);
        baseAngle = armOffset + rNorm * spiralTwist + spread;
        heightZ = (Math.random() - 0.5) * 0.11 * (1.15 - rNorm * 0.75);
        dashBase = 1.5 + (1 - rNorm * 0.48) * 2.7 + Math.random() * 0.9;
        alphaBase = clamp(0.28 + (1 - rNorm * 0.65) * 0.64 - Math.abs(spread) * 0.22, 0.16, 0.96);

        const brightnessBias = clamp(1 - rNorm * 0.72 + (Math.random() - 0.45) * 0.35, 0, 0.999);
        colorIdx = Math.floor(brightnessBias * this.paletteLen);
      }

      // Parametric soft heart swirl start position for Letter -> Galaxy entrance
      const t = Math.random() * TWO_PI;
      const fillScale = Math.pow(Math.random(), 0.45);
      const hx = 16 * Math.pow(Math.sin(t), 3) / 17.5;
      const hy = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 17.5;
      const swirlExpand = 1.15 + Math.random() * 0.85;
      const jitterX = (Math.random() - 0.5) * 0.28;
      const jitterY = (Math.random() - 0.5) * 0.28;

      temp[i] = {
        rNorm,
        baseAngle,
        sortKey: ((baseAngle % TWO_PI) + TWO_PI) % TWO_PI,
        heightZ,
        orbitSpeed: 0.78 + (1 - Math.min(1, rNorm)) * 0.72,
        dashBase,
        alphaBase,
        colorIdx,
        heartNX: hx * fillScale * swirlExpand + jitterX,
        heartNY: hy * fillScale * swirlExpand + jitterY,
      };
    }

    // Sort gently by angular sector so spiral arms flow cleanly into portrait sectors
    temp.sort((a, b) => a.sortKey - b.sortKey);

    for (let i = 0; i < N; i++) {
      const p = temp[i];
      this.gRadiusNorm[i] = p.rNorm;
      this.gBaseAngle[i] = p.baseAngle;
      this.gHeightZ[i] = p.heightZ;
      this.gOrbitSpeed[i] = p.orbitSpeed;
      this.gDashBase[i] = p.dashBase;
      this.gAlphaBase[i] = p.alphaBase;
      this.gColorIdx[i] = p.colorIdx;

      this.heartNX[i] = p.heartNX;
      this.heartNY[i] = p.heartNY;

      this.stagger[i] = (p.rNorm * 0.12) + Math.random() * 0.06;
      this.arcAmp[i] = 18 + Math.random() * 44;
      this.arcSign[i] = Math.random() > 0.5 ? 1 : -1;
      this.twinklePhase[i] = Math.random() * TWO_PI;
      this.twinkleSpeed[i] = 1.2 + Math.random() * 2.2;
    }
  }

  /**
   * Computes crisp DPR canvas dimensions and responsive safe stage bounds.
   * Ensures zero overlap with bottom captions/buttons on any phone or desktop orientation.
   */
  resize() {
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2.25);

    this.canvas.width = Math.max(1, Math.round(this.width * this.dpr));
    this.canvas.height = Math.max(1, Math.round(this.height * this.dpr));
    this.canvas.style.width = `${this.width}px`;
    this.canvas.style.height = `${this.height}px`;
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

    const isCompactHeight = this.height < 700;
    const topPad = Math.max(24, this.height * 0.045);
    const bottomReserved = isCompactHeight ? 196 : 222;
    const availH = Math.max(200, this.height - topPad - bottomReserved);
    const availW = Math.min(this.width * 0.86, 440);

    // Centered 3:4 portrait frame inside the upper safe visual zone
    this.portraitH = Math.min(availH, availW * (4 / 3));
    this.portraitW = this.portraitH * 0.75;
    this.stageCX = this.width * 0.5;
    this.stageCY = topPad + availH * 0.5;
    this.portraitX = this.stageCX - this.portraitW * 0.5;
    this.portraitY = this.stageCY - this.portraitH * 0.5;

    this.colStepPx = this.portraitW / (this.config.particles.scanlineCols || 60);
    const rowStepPx = this.portraitH / (this.config.particles.scanlineRows || 88);
    this.dashHeight = clamp(rowStepPx * 0.45, 1.15, 2.25);

    this.galaxyRadius = Math.min(this.width * 0.44, availH * 0.54, 245);
  }

  /**
   * Preloads all configured images and samples each into scanline halftone targets.
   * Falls back seamlessly to a procedural glowing Rose & Star if images are empty or fail.
   */
  preloadPortraits() {
    if (this.readyPromise) {
      return this.readyPromise;
    }

    const imagePaths = Array.isArray(this.config.images) ? this.config.images : [];

    this.readyPromise = (async () => {
      const results = [];

      for (const src of imagePaths) {
        try {
          const img = await this.loadImage(src);
          const portraitData = this.sampleImageToPortraitData(img);
          if (portraitData) {
            results.push(portraitData);
          }
        } catch {
          // Skip broken/unreadable image gracefully
        }
      }

      if (results.length === 0) {
        results.push(this.createProceduralFallbackPortrait());
      }

      this.portraits = results;
      this.applyPortraitDataset(0);
      return this.portraits.length;
    })();

    return this.readyPromise;
  }

  getPortraitCount() {
    return this.portraits.length;
  }

  loadImage(src) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error(`Failed to load image: ${src}`));
      img.src = src;
    });
  }

  /**
   * Auto-crops image to centered 3:4 on offscreen canvas and runs halftone scanline sampler.
   */
  sampleImageToPortraitData(img) {
    const swCanvas = this.config.particles.sampleWidth || 240;
    const shCanvas = this.config.particles.sampleHeight || 320;
    const offscreen = document.createElement('canvas');
    offscreen.width = swCanvas;
    offscreen.height = shCanvas;
    const octx = offscreen.getContext('2d', { willReadFrequently: true });

    const iw = img.naturalWidth || img.width;
    const ih = img.naturalHeight || img.height;
    if (!iw || !ih) return null;

    const targetAspect = 3 / 4;
    const imgAspect = iw / ih;

    let sx = 0;
    let sy = 0;
    let sw = iw;
    let sh = ih;

    if (imgAspect > targetAspect) {
      // Wider than 3:4 -> center crop horizontally
      sw = ih * targetAspect;
      sx = (iw - sw) * 0.5;
    } else {
      // Taller than 3:4 -> gently bias crop upward to preserve head & face
      sh = iw / targetAspect;
      sy = (ih - sh) * 0.32;
    }

    octx.fillStyle = '#000000';
    octx.fillRect(0, 0, swCanvas, shCanvas);
    octx.drawImage(img, sx, sy, sw, sh, 0, 0, swCanvas, shCanvas);

    return this.sampleCanvasToPortraitData(offscreen, octx);
  }

  /**
   * Procedural fallback when ./images/ is empty:
   * Draws a luminous Little Prince Rose + Celestial Star onto an offscreen 3:4 canvas
   * and converts it using the exact same scanline halftone algorithm.
   */
  createProceduralFallbackPortrait() {
    const W = this.config.particles.sampleWidth || 240;
    const H = this.config.particles.sampleHeight || 320;
    const offscreen = document.createElement('canvas');
    offscreen.width = W;
    offscreen.height = H;
    const ctx = offscreen.getContext('2d', { willReadFrequently: true });

    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, W, H);

    // Soft celestial aura
    const bgGlow = ctx.createRadialGradient(W * 0.5, H * 0.44, 8, W * 0.5, H * 0.44, 118);
    bgGlow.addColorStop(0, 'rgba(220, 235, 255, 0.42)');
    bgGlow.addColorStop(0.55, 'rgba(130, 175, 230, 0.14)');
    bgGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = bgGlow;
    ctx.fillRect(0, 0, W, H);

    // Radiant 4-point star above the rose
    ctx.save();
    ctx.translate(W * 0.5, H * 0.16);
    const starGlow = ctx.createRadialGradient(0, 0, 1, 0, 0, 28);
    starGlow.addColorStop(0, '#ffffff');
    starGlow.addColorStop(0.4, 'rgba(210, 235, 255, 0.65)');
    starGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = starGlow;
    ctx.beginPath();
    ctx.arc(0, 0, 28, 0, TWO_PI);
    ctx.fill();

    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const r = i % 2 === 0 ? 22 : 5;
      const a = (i * Math.PI) / 4;
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Glowing Stem & Leaves
    ctx.strokeStyle = 'rgba(215, 230, 245, 0.85)';
    ctx.lineWidth = 4.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(W * 0.5, H * 0.48);
    ctx.quadraticCurveTo(W * 0.47, H * 0.64, W * 0.51, H * 0.82);
    ctx.stroke();

    // Left leaf
    ctx.fillStyle = 'rgba(205, 224, 242, 0.82)';
    ctx.beginPath();
    ctx.moveTo(W * 0.49, H * 0.64);
    ctx.quadraticCurveTo(W * 0.31, H * 0.56, W * 0.32, H * 0.68);
    ctx.quadraticCurveTo(W * 0.41, H * 0.72, W * 0.49, H * 0.64);
    ctx.fill();

    // Right leaf
    ctx.beginPath();
    ctx.moveTo(W * 0.495, H * 0.7);
    ctx.quadraticCurveTo(W * 0.68, H * 0.63, W * 0.67, H * 0.74);
    ctx.quadraticCurveTo(W * 0.58, H * 0.77, W * 0.495, H * 0.7);
    ctx.fill();

    // Layered Luminous Rose Blossom
    const cx = W * 0.5;
    const cy = H * 0.41;

    const petalLayers = [
      { rx: 38, ry: 30, dx: -16, dy: 4, rot: -0.35, lum: 190 },
      { rx: 38, ry: 30, dx: 16, dy: 4, rot: 0.35, lum: 195 },
      { rx: 34, ry: 32, dx: 0, dy: 12, rot: 0, lum: 215 },
      { rx: 30, ry: 26, dx: -10, dy: -6, rot: -0.25, lum: 230 },
      { rx: 30, ry: 26, dx: 10, dy: -6, rot: 0.25, lum: 235 },
      { rx: 22, ry: 20, dx: 0, dy: -2, rot: 0, lum: 255 },
    ];

    for (const p of petalLayers) {
      ctx.save();
      ctx.translate(cx + p.dx, cy + p.dy);
      ctx.rotate(p.rot);
      const grad = ctx.createRadialGradient(0, -4, 2, 0, 0, p.rx);
      grad.addColorStop(0, `rgb(${p.lum}, ${p.lum}, ${p.lum})`);
      grad.addColorStop(0.7, `rgb(${Math.round(p.lum * 0.65)}, ${Math.round(p.lum * 0.65)}, ${Math.round(p.lum * 0.65)})`);
      grad.addColorStop(1, 'rgba(30, 30, 30, 0.15)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(0, 0, p.rx, p.ry, 0, 0, TWO_PI);
      ctx.fill();
      ctx.restore();
    }

    // Subtle spiral rose heart crease
    ctx.strokeStyle = 'rgba(40, 40, 40, 0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let a = 0; a < Math.PI * 4.2; a += 0.15) {
      const r = 1.6 + a * 1.45;
      const x = cx + Math.cos(a) * r;
      const y = cy - 2 + Math.sin(a) * r * 0.78;
      if (a === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    // Little Prince curved planet horizon at bottom
    ctx.strokeStyle = 'rgba(180, 210, 240, 0.55)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(W * 0.5, H * 1.15, W * 0.52, Math.PI * 1.24, Math.PI * 1.76);
    ctx.stroke();

    return this.sampleCanvasToPortraitData(offscreen, ctx);
  }

  /**
   * Core Halftone Horizontal-Scanline Portrait Algorithm:
   * - Extracts perceptual luminance
   * - Adaptive percentile contrast stretch (works identically on bright, mid, or moody photos)
   * - Lightweight 3x3 unsharp detail enhancement for crisp facial features
   * - Samples into horizontal scanlines with dash width & alpha proportional to pixel brightness
   */
  sampleCanvasToPortraitData(offscreen, octx) {
    const W = offscreen.width;
    const H = offscreen.height;
    let imageData;

    try {
      imageData = octx.getImageData(0, 0, W, H).data;
    } catch {
      return null;
    }

    const totalPixels = W * H;
    const lum = new Float32Array(totalPixels);
    const hist = new Uint32Array(256);

    for (let i = 0; i < totalPixels; i++) {
      const idx = i * 4;
      const l = 0.299 * imageData[idx] + 0.587 * imageData[idx + 1] + 0.114 * imageData[idx + 2];
      lum[i] = l;
      hist[Math.min(255, Math.max(0, l | 0))] += 1;
    }

    // Adaptive percentile contrast normalization (5th to 98th percentile)
    const lowTarget = totalPixels * 0.05;
    const highTarget = totalPixels * 0.98;
    let pLow = 0;
    let pHigh = 255;
    let accum = 0;

    for (let b = 0; b < 256; b++) {
      accum += hist[b];
      if (accum >= lowTarget) {
        pLow = b;
        break;
      }
    }

    accum = 0;
    for (let b = 0; b < 256; b++) {
      accum += hist[b];
      if (accum >= highTarget) {
        pHigh = b;
        break;
      }
    }

    const range = Math.max(28, pHigh - pLow);
    const norm = new Float32Array(totalPixels);

    for (let i = 0; i < totalPixels; i++) {
      let v = clamp((lum[i] - pLow) / range, 0, 1);
      // Gentle S-curve contrast boost for luminous highlights & defined facial shadows
      const sCurve = v * v * (3 - 2 * v);
      v = v * 0.42 + sCurve * 0.58;
      // Subtle lift for crisp facial midtones
      norm[i] = Math.pow(v, 0.92);
    }

    // Lightweight 3x3 unsharp mask to sharpen eyes, lips & contours
    const sharp = new Float32Array(totalPixels);
    const amount = 0.46;

    for (let y = 0; y < H; y++) {
      const yPrev = y > 0 ? y - 1 : 0;
      const yNext = y < H - 1 ? y + 1 : H - 1;
      const row = y * W;
      const rowPrev = yPrev * W;
      const rowNext = yNext * W;

      for (let x = 0; x < W; x++) {
        const xPrev = x > 0 ? x - 1 : 0;
        const xNext = x < W - 1 ? x + 1 : W - 1;

        const center = norm[row + x];
        const avg =
          (norm[rowPrev + xPrev] + norm[rowPrev + x] + norm[rowPrev + xNext] +
           norm[row + xPrev] + center + norm[row + xNext] +
           norm[rowNext + xPrev] + norm[rowNext + x] + norm[rowNext + xNext]) / 9;

        sharp[row + x] = clamp(center + (center - avg) * amount, 0, 1);
      }
    }

    // Sample across horizontal scanlines
    const rows = this.config.particles.scanlineRows || 88;
    const cols = this.config.particles.scanlineCols || 60;
    const cellW = W / cols;
    const cellH = H / rows;
    const candidates = [];

    for (let r = 0; r < rows; r++) {
      const y0 = Math.floor(r * cellH);
      const y1 = Math.min(H, Math.ceil((r + 1) * cellH));
      const ny = (r + 0.5) / rows;
      const dy = (ny - 0.48) * 2; // normalized -1..1

      for (let c = 0; c < cols; c++) {
        const x0 = Math.floor(c * cellW);
        const x1 = Math.min(W, Math.ceil((c + 1) * cellW));
        const nx = (c + 0.5) / cols;
        const dx = (nx - 0.5) * 2;

        let sum = 0;
        let samples = 0;
        for (let py = y0; py < y1; py++) {
          const offset = py * W;
          for (let px = x0; px < x1; px++) {
            sum += sharp[offset + px];
            samples += 1;
          }
        }

        let b = samples > 0 ? sum / samples : 0;

        // Soft ethereal border feather so portrait floats organically in space
        const edgeDist = Math.sqrt(dx * dx * 0.92 + dy * dy * 0.88);
        if (edgeDist > 0.82) {
          const fade = clamp(1 - (edgeDist - 0.82) / 0.46, 0.14, 1);
          b *= fade;
        }

        if (b >= 0.085) {
          const angle = Math.atan2(ny - 0.5, nx - 0.5);
          candidates.push({
            nx,
            ny,
            b,
            angle: angle < 0 ? angle + TWO_PI : angle,
          });
        }
      }
    }

    // Reserve at least 180 particles for an ethereal surrounding stardust halo
    const N = this.count;
    const maxPortraitDots = Math.max(1000, N - 180);

    let chosen = candidates;
    if (chosen.length > maxPortraitDots) {
      chosen.sort((a, b) => b.b - a.b);
      chosen = chosen.slice(0, maxPortraitDots);
    }

    // Build remaining ethereal cosmic halo particles outside portrait edge
    const haloCount = N - chosen.length;
    for (let h = 0; h < haloCount; h++) {
      const angle = Math.random() * TWO_PI;
      const rad = 0.56 + Math.pow(Math.random(), 0.72) * 0.42;
      const nx = 0.5 + Math.cos(angle) * rad * 1.12;
      const ny = 0.5 + Math.sin(angle) * rad * 0.96;

      chosen.push({
        nx,
        ny,
        b: 0.08 + Math.random() * 0.22,
        angle,
        isHalo: true,
      });
    }

    // Sort by polar angle (with gentle jitter) to match spiral galaxy particle ordering
    chosen.sort((a, b) => a.angle - b.angle);

    const outNX = new Float32Array(N);
    const outNY = new Float32Array(N);
    const outWF = new Float32Array(N);
    const outA = new Float32Array(N);
    const outColor = new Uint8Array(N);
    const outHalo = new Uint8Array(N);

    for (let i = 0; i < N; i++) {
      const pt = chosen[i];
      outNX[i] = pt.nx;
      outNY[i] = pt.ny;

      if (pt.isHalo) {
        outWF[i] = 0.22 + Math.random() * 0.25;
        outA[i] = 0.07 + Math.random() * 0.22;
        outColor[i] = Math.floor(Math.random() * 4);
        outHalo[i] = 1;
      } else {
        const b = pt.b;
        // Horizontal dash width proportional to pixel brightness (silky continuous scanlines in highlights, crisp specks in shadows)
        outWF[i] = 0.18 + Math.pow(b, 0.9) * 0.8;
        // Opacity proportional to pixel brightness for rich 3D facial shading
        outA[i] = clamp(0.08 + Math.pow(b, 1.14) * 0.9, 0.08, 0.98);
        // Map luminance across deep sky-blue -> ice-white palette
        const ci = Math.min(this.paletteLen - 1, Math.floor(Math.pow(b, 0.92) * this.paletteLen));
        outColor[i] = ci;
        outHalo[i] = 0;
      }
    }

    return {
      nx: outNX,
      ny: outNY,
      widthFactor: outWF,
      alpha: outA,
      colorIdx: outColor,
      isHalo: outHalo,
    };
  }

  applyPortraitDataset(index) {
    if (!this.portraits.length) return;
    const safeIdx = ((index % this.portraits.length) + this.portraits.length) % this.portraits.length;
    this.currentPortraitIndex = safeIdx;
    const ds = this.portraits[safeIdx];

    this.pNX.set(ds.nx);
    this.pNY.set(ds.ny);
    this.pWidthFactor.set(ds.widthFactor);
    this.pAlpha.set(ds.alpha);
    this.pColorIdx.set(ds.colorIdx);
    this.pIsHalo.set(ds.isHalo);
  }

  /**
   * Starts the 60fps loop and plays the heart/stardust inward swirl into the 3D Spiral Galaxy.
   */
  enterGalaxy() {
    this.start();
    this.swipeDragX = 0;
    this.userSpinVelocity = 1.65; // Gentle opening momentum
    this.spinAccelFactor = 0;

    // Seed initial particle positions into the luminous heart/stardust swirl cloud
    const N = this.count;
    const spread = Math.min(this.width, this.height) * 0.44;
    for (let i = 0; i < N; i++) {
      this.snapX[i] = this.stageCX + this.heartNX[i] * spread;
      this.snapY[i] = this.stageCY + this.heartNY[i] * spread;
      this.snapW[i] = 1.6 + (i % 5) * 0.45;
      this.snapA[i] = 0.18 + (i % 7) * 0.1;
      this.curX[i] = this.snapX[i];
      this.curY[i] = this.snapY[i];
      this.curW[i] = this.snapW[i];
      this.curA[i] = this.snapA[i];
      this.curColorIdx[i] = this.gColorIdx[i];
    }

    return this.startTimedMode('ENTERING_GALAXY', this.config.cosmos.galaxyEntranceDurationMs || 1500);
  }

  /**
   * Accelerates galaxy spin for 1.1s, then morphs smoothly into the portrait at `portraitIndex`.
   */
  async morphToPortrait(portraitIndex) {
    this.applyPortraitDataset(portraitIndex);
    this.swipeDragX = 0;

    // Phase 1: Spin-up acceleration (1.1s)
    await this.startTimedMode('SPINNING_UP', this.config.cosmos.spinAccelerateDurationMs || 1100);

    // Snapshot live projected galaxy particle coordinates at peak spin
    this.snapX.set(this.curX);
    this.snapY.set(this.curY);
    this.snapW.set(this.curW);
    this.snapA.set(this.curA);
    this.spinAccelFactor = 0;
    this.userSpinVelocity = 0;

    // Phase 2: Smooth easeInOutCubic morph into horizontal-scanline portrait
    await this.startTimedMode('MORPHING_TO_PORTRAIT', this.config.cosmos.morphToPortraitDurationMs || 1450);
    this.mode = 'PORTRAIT';
  }

  /**
   * Scatters portrait particles smoothly back into the spinning 3D Spiral Galaxy.
   */
  async scatterToGalaxy(swipeDirection = 1) {
    // Snapshot live portrait positions (including current swipe drag offset)
    this.snapX.set(this.curX);
    this.snapY.set(this.curY);
    this.snapW.set(this.curW);
    this.snapA.set(this.curA);

    this.swipeDragX = 0;
    this.userSpinVelocity = (swipeDirection >= 0 ? 1 : -1) * 3.1;

    await this.startTimedMode('SCATTERING_TO_GALAXY', this.config.cosmos.scatterToGalaxyDurationMs || 1150);
    this.mode = 'GALAXY';
  }

  /**
   * Interactive galaxy drag impulse ("spin the galaxy").
   */
  applyGalaxyDrag(deltaX, deltaY) {
    if (this.mode !== 'GALAXY') return;
    this.userSpinVelocity = clamp(this.userSpinVelocity + deltaX * 0.024, -7.5, 7.5);
    this.targetTiltOffset = clamp(this.targetTiltOffset + deltaY * 0.0022, -0.34, 0.34);
  }

  releaseGalaxyDrag() {
    this.targetTiltOffset = 0;
  }

  /**
   * Subtle tactile feedback while swiping sideways on the portrait.
   */
  setPortraitDragging(isDragging) {
    this._isPointerDraggingPortrait = Boolean(isDragging);
  }

  setPortraitSwipePreview(dx) {
    if (this.mode !== 'PORTRAIT') return;
    this.swipeDragX = clamp(dx, -140, 140);
  }

  resetPortraitSwipePreview() {
    this.swipeDragX = 0;
  }

  startTimedMode(modeName, durationMs) {
    if (this.modeResolve) {
      const prev = this.modeResolve;
      this.modeResolve = null;
      prev();
    }

    this.mode = modeName;
    this.modeStartTime = performance.now();
    this.modeDuration = Math.max(16, durationMs);

    return new Promise((resolve) => {
      this.modeResolve = resolve;
    });
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.lastFrameTime = performance.now();
    this.rafId = requestAnimationFrame(this.renderLoop);
  }

  stop() {
    this.running = false;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  /**
   * Projects particle `i` in the live 3D Spiral Galaxy onto screen space.
   */
  computeGalaxyProjection(i, radiusScale, cosTilt, sinTilt, fov, out) {
    const r = this.gRadiusNorm[i] * this.galaxyRadius * radiusScale;
    const angle = this.gBaseAngle[i] + this.galaxyAngle * this.gOrbitSpeed[i];
    const x0 = Math.cos(angle) * r;
    const y0 = Math.sin(angle) * r;
    const z0 = this.gHeightZ[i] * this.galaxyRadius * radiusScale;

    const y1 = y0 * cosTilt - z0 * sinTilt;
    const z1 = y0 * sinTilt + z0 * cosTilt;
    const persp = fov / (fov + z1);

    out.x = this.stageCX + x0 * persp;
    out.y = this.stageCY + y1 * persp;
    out.w = this.gDashBase[i] * persp;
    out.a = clamp(this.gAlphaBase[i] * (0.65 + 0.45 * persp), 0.08, 1);
  }

  renderLoop(now) {
    if (!this.running) return;

    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastFrameTime) * 0.001));
    this.lastFrameTime = now;
    const timeSec = now * 0.001;

    // Update galaxy kinematics
    let radiusScale = 1;
    let glowBoost = 1;

    if (this.mode === 'SPINNING_UP') {
      const rawT = clamp((now - this.modeStartTime) / this.modeDuration, 0, 1);
      const accel = easeInQuad(rawT);
      this.spinAccelFactor = accel * 6.8;
      radiusScale = 1 - accel * 0.14;
      glowBoost = 1 + accel * 0.55;

      if (rawT >= 1 && this.modeResolve) {
        const done = this.modeResolve;
        this.modeResolve = null;
        done();
      }
    } else {
      this.spinAccelFactor = 0;
    }

    this.galaxyAngle += (this.baseSpinSpeed + this.userSpinVelocity + this.spinAccelFactor) * dt;
    this.userSpinVelocity *= Math.exp(-dt * 2.5);
    this.userTiltOffset += (this.targetTiltOffset - this.userTiltOffset) * Math.min(1, dt * 6);

    // Smoothly spring swipeDragX back to zero when released below threshold
    if (this.mode === 'PORTRAIT' && this.swipeDragX !== 0 && !this._isPointerDraggingPortrait) {
      this.swipeDragX *= Math.exp(-dt * 12);
      if (Math.abs(this.swipeDragX) < 0.35) this.swipeDragX = 0;
    }

    const tilt = this.galaxyTiltBase + this.userTiltOffset;
    const cosTilt = Math.cos(tilt);
    const sinTilt = Math.sin(tilt);
    const fov = this.galaxyRadius * 2.85;

    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.width, this.height);

    // Draw subtle ambient cosmic core glow behind galaxy/portrait
    this.drawAmbientAura(ctx, glowBoost);

    // Reset color buckets
    this.bucketCounts.fill(0);

    const N = this.count;
    const proj = { x: 0, y: 0, w: 0, a: 0 };

    if (this.mode === 'ENTERING_GALAXY') {
      const rawT = clamp((now - this.modeStartTime) / this.modeDuration, 0, 1);

      for (let i = 0; i < N; i++) {
        const localT = clamp((rawT - this.stagger[i] * 0.7) / (1 - this.stagger[i] * 0.7), 0, 1);
        const u = easeOutCubic(localT);
        this.computeGalaxyProjection(i, 1, cosTilt, sinTilt, fov, proj);

        const swirl = Math.sin(u * Math.PI) * this.arcAmp[i] * 0.75 * this.arcSign[i];
        this.curX[i] = this.snapX[i] + (proj.x - this.snapX[i]) * u + swirl * 0.45;
        this.curY[i] = this.snapY[i] + (proj.y - this.snapY[i]) * u - swirl * 0.25;
        this.curW[i] = this.snapW[i] + (proj.w - this.snapW[i]) * u;
        this.curA[i] = this.snapA[i] + (proj.a - this.snapA[i]) * u;
        this.curColorIdx[i] = this.gColorIdx[i];

        const ci = this.curColorIdx[i];
        this.buckets[ci][this.bucketCounts[ci]++] = i;
      }

      if (rawT >= 1) {
        this.mode = 'GALAXY';
        if (this.modeResolve) {
          const done = this.modeResolve;
          this.modeResolve = null;
          done();
        }
      }
    } else if (this.mode === 'GALAXY' || this.mode === 'SPINNING_UP') {
      for (let i = 0; i < N; i++) {
        this.computeGalaxyProjection(i, radiusScale, cosTilt, sinTilt, fov, proj);
        const twinkle = 0.86 + 0.14 * Math.sin(timeSec * this.twinkleSpeed[i] + this.twinklePhase[i]);

        this.curX[i] = proj.x;
        this.curY[i] = proj.y;
        this.curW[i] = proj.w * (1 + this.spinAccelFactor * 0.045);
        this.curA[i] = clamp(proj.a * twinkle * glowBoost, 0.06, 1);
        this.curColorIdx[i] = this.gColorIdx[i];

        const ci = this.curColorIdx[i];
        this.buckets[ci][this.bucketCounts[ci]++] = i;
      }
    } else if (this.mode === 'MORPHING_TO_PORTRAIT') {
      const rawT = clamp((now - this.modeStartTime) / this.modeDuration, 0, 1);

      for (let i = 0; i < N; i++) {
        const delay = this.stagger[i];
        const localT = clamp((rawT - delay) / (1 - delay), 0, 1);
        const u = easeInOutCubic(localT);

        const tx = this.portraitX + this.pNX[i] * this.portraitW;
        const ty = this.portraitY + this.pNY[i] * this.portraitH;
        const tw = this.pWidthFactor[i] * this.colStepPx;
        const ta = this.pAlpha[i];

        const dx = tx - this.snapX[i];
        const dy = ty - this.snapY[i];
        const dist = Math.sqrt(dx * dx + dy * dy) || 1;
        // Subtle perpendicular arc so spiral streams unfurl organically into the portrait
        const perpX = (-dy / dist) * this.arcSign[i];
        const perpY = (dx / dist) * this.arcSign[i];
        const arc = Math.sin(u * Math.PI) * Math.min(this.arcAmp[i], dist * 0.24);

        this.curX[i] = this.snapX[i] + dx * u + perpX * arc;
        this.curY[i] = this.snapY[i] + dy * u + perpY * arc;
        this.curW[i] = this.snapW[i] + (tw - this.snapW[i]) * u;
        this.curA[i] = this.snapA[i] + (ta - this.snapA[i]) * u;
        this.curColorIdx[i] = u > 0.55 ? this.pColorIdx[i] : this.gColorIdx[i];

        const ci = this.curColorIdx[i];
        this.buckets[ci][this.bucketCounts[ci]++] = i;
      }

      if (rawT >= 1 && this.modeResolve) {
        const done = this.modeResolve;
        this.modeResolve = null;
        done();
      }
    } else if (this.mode === 'PORTRAIT') {
      const dragNorm = clamp(Math.abs(this.swipeDragX) / 95, 0, 1);
      const dragDir = Math.sign(this.swipeDragX);

      for (let i = 0; i < N; i++) {
        const isHalo = this.pIsHalo[i] === 1;
        let x = this.portraitX + this.pNX[i] * this.portraitW;
        let y = this.portraitY + this.pNY[i] * this.portraitH;

        if (isHalo) {
          // Gentle stardust breath around the portrait
          x += Math.sin(timeSec * 0.65 + this.twinklePhase[i]) * 3.5;
          y += Math.cos(timeSec * 0.55 + this.twinklePhase[i]) * 3.5;
        }

        // Tactile micro-scatter feedback when swiping sideways
        if (dragNorm > 0.001) {
          const scatter = dragNorm * dragNorm * (14 + this.arcAmp[i] * 0.6);
          x += this.swipeDragX * 0.32 + dragDir * scatter * (0.4 + this.stagger[i] * 3);
          y += this.arcSign[i] * scatter * 0.26;
        }

        // Subtle stardust shimmer across horizontal scanlines
        const wave = isHalo
          ? 0.55 + 0.45 * Math.sin(timeSec * this.twinkleSpeed[i] + this.twinklePhase[i])
          : 0.93 + 0.07 * Math.sin(timeSec * 1.9 + this.pNY[i] * 9 + this.twinklePhase[i] * 0.35);

        this.curX[i] = x;
        this.curY[i] = y;
        this.curW[i] = this.pWidthFactor[i] * this.colStepPx;
        this.curA[i] = clamp(this.pAlpha[i] * wave, 0.04, 1);
        this.curColorIdx[i] = this.pColorIdx[i];

        const ci = this.curColorIdx[i];
        this.buckets[ci][this.bucketCounts[ci]++] = i;
      }
    } else if (this.mode === 'SCATTERING_TO_GALAXY') {
      const rawT = clamp((now - this.modeStartTime) / this.modeDuration, 0, 1);

      for (let i = 0; i < N; i++) {
        const delay = this.stagger[i] * 0.85;
        const localT = clamp((rawT - delay) / (1 - delay), 0, 1);
        const u = easeInOutCubic(localT);
        this.computeGalaxyProjection(i, 1, cosTilt, sinTilt, fov, proj);

        const burst = Math.sin(u * Math.PI) * (this.arcAmp[i] * 1.15);
        const angle = this.twinklePhase[i];

        this.curX[i] = this.snapX[i] + (proj.x - this.snapX[i]) * u + Math.cos(angle) * burst;
        this.curY[i] = this.snapY[i] + (proj.y - this.snapY[i]) * u + Math.sin(angle) * burst * 0.65;
        this.curW[i] = this.snapW[i] + (proj.w - this.snapW[i]) * u;
        this.curA[i] = this.snapA[i] + (proj.a - this.snapA[i]) * u;
        this.curColorIdx[i] = u > 0.45 ? this.gColorIdx[i] : this.pColorIdx[i];

        const ci = this.curColorIdx[i];
        this.buckets[ci][this.bucketCounts[ci]++] = i;
      }

      if (rawT >= 1 && this.modeResolve) {
        const done = this.modeResolve;
        this.modeResolve = null;
        done();
      }
    }

    // Batched horizontal-dash particle render (minimizes canvas state changes for 60fps)
    const isPortraitish = this.mode === 'PORTRAIT' || this.mode === 'MORPHING_TO_PORTRAIT';
    const dashH = isPortraitish ? this.dashHeight : 1.35;

    ctx.save();
    ctx.globalCompositeOperation = isPortraitish ? 'screen' : 'lighter';

    for (let c = 0; c < this.paletteLen; c++) {
      const count = this.bucketCounts[c];
      if (count === 0) continue;

      ctx.fillStyle = this.palette[c];
      const list = this.buckets[c];

      for (let j = 0; j < count; j++) {
        const idx = list[j];
        const a = this.curA[idx];
        if (a <= 0.02) continue;

        const w = this.curW[idx];
        ctx.globalAlpha = a;
        ctx.fillRect(this.curX[idx] - w * 0.5, this.curY[idx] - dashH * 0.5, w, dashH);
      }
    }

    ctx.restore();
    this.rafId = requestAnimationFrame(this.renderLoop);
  }

  drawAmbientAura(ctx, glowBoost) {
    const r = this.mode === 'PORTRAIT'
      ? Math.max(this.portraitW, this.portraitH) * 0.68
      : this.galaxyRadius * 1.15;

    const grad = ctx.createRadialGradient(
      this.stageCX,
      this.stageCY,
      r * 0.04,
      this.stageCX,
      this.stageCY,
      r
    );

    const coreAlpha = this.mode === 'PORTRAIT' ? 0.1 : Math.min(0.24, 0.14 * glowBoost);
    grad.addColorStop(0, `rgba(142, 197, 252, ${coreAlpha.toFixed(3)})`);
    grad.addColorStop(0.45, `rgba(74, 127, 181, ${(coreAlpha * 0.45).toFixed(3)})`);
    grad.addColorStop(1, 'rgba(15, 23, 30, 0)');

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(this.stageCX, this.stageCY, r, 0, TWO_PI);
    ctx.fill();
  }

  /**
   * Builds a crisp high-resolution offscreen canvas (1080x1440) of the current portrait (or galaxy).
   */
  renderHighResExportCanvas() {
    const outW = 1080;
    const outH = 1440;
    const exportCanvas = document.createElement('canvas');
    exportCanvas.width = outW;
    exportCanvas.height = outH;
    const ctx = exportCanvas.getContext('2d');

    // Deep midnight cosmic radial gradient background
    const bgGrad = ctx.createRadialGradient(
      outW * 0.5,
      outH * 0.42,
      40,
      outW * 0.5,
      outH * 0.46,
      outH * 0.72
    );
    bgGrad.addColorStop(0, '#1a2634');
    bgGrad.addColorStop(0.48, '#15202c');
    bgGrad.addColorStop(1, '#0f171e');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, outW, outH);

    // Delicate ambient background stars
    for (let i = 0; i < 110; i++) {
      // Deterministic pleasant scatter
      const sx = ((i * 397.3) % 1) * outW;
      const sy = ((i * 613.7 + 0.17) % 1) * outH;
      const sr = 0.8 + (i % 4) * 0.55;
      ctx.fillStyle = `rgba(224, 242, 254, ${(0.15 + (i % 5) * 0.11).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(sx, sy, sr, 0, TWO_PI);
      ctx.fill();
    }

    const exportPortraitMode = this.mode === 'PORTRAIT' || this.mode === 'MORPHING_TO_PORTRAIT';

    if (exportPortraitMode && this.portraits.length > 0) {
      // Soft blue stardust glow behind portrait
      const pW = 792;
      const pH = 1056; // Exact 3:4 aspect
      const pX = (outW - pW) * 0.5;
      const pY = 112;

      const aura = ctx.createRadialGradient(
        outW * 0.5,
        pY + pH * 0.5,
        40,
        outW * 0.5,
        pY + pH * 0.5,
        pH * 0.62
      );
      aura.addColorStop(0, 'rgba(142, 197, 252, 0.14)');
      aura.addColorStop(0.55, 'rgba(74, 127, 181, 0.05)');
      aura.addColorStop(1, 'rgba(15, 23, 30, 0)');
      ctx.fillStyle = aura;
      ctx.fillRect(0, 0, outW, outH);

      const cols = this.config.particles.scanlineCols || 60;
      const rows = this.config.particles.scanlineRows || 88;
      const stepX = pW / cols;
      const dashH = Math.max(3.2, (pH / rows) * 0.45);

      ctx.save();
      ctx.globalCompositeOperation = 'screen';

      const N = this.count;
      for (let i = 0; i < N; i++) {
        const a = this.pAlpha[i];
        if (a <= 0.02) continue;

        const x = pX + this.pNX[i] * pW;
        const y = pY + this.pNY[i] * pH;
        const w = this.pWidthFactor[i] * stepX;

        ctx.fillStyle = this.palette[this.pColorIdx[i]];
        ctx.globalAlpha = a;
        ctx.fillRect(x - w * 0.5, y - dashH * 0.5, w, dashH);
      }

      ctx.restore();

      // Handwritten keepsake caption at bottom
      ctx.save();
      ctx.textAlign = 'center';
      ctx.shadowColor = 'rgba(142, 197, 252, 0.35)';
      ctx.shadowBlur = 20;
      ctx.fillStyle = '#e0f2fe';
      ctx.font = '500 74px "Caveat", Georgia, cursive';
      ctx.fillText(this.config.cosmos.portraitName, outW * 0.5, 1278);

      ctx.shadowBlur = 10;
      ctx.fillStyle = 'rgba(224, 242, 254, 0.82)';
      ctx.font = 'italic 400 32px "Cormorant Garamond", Georgia, serif';
      ctx.fillText(this.config.cosmos.portraitSubtitle, outW * 0.5, 1332);
      ctx.restore();
    } else {
      // Export live 3D Spiral Galaxy at high resolution
      const cx = outW * 0.5;
      const cy = outH * 0.47;
      const rad = outW * 0.41;
      const tilt = this.galaxyTiltBase + this.userTiltOffset;
      const cosTilt = Math.cos(tilt);
      const sinTilt = Math.sin(tilt);
      const fov = rad * 2.85;

      const aura = ctx.createRadialGradient(cx, cy, 20, cx, cy, rad * 1.15);
      aura.addColorStop(0, 'rgba(142, 197, 252, 0.22)');
      aura.addColorStop(0.5, 'rgba(74, 127, 181, 0.08)');
      aura.addColorStop(1, 'rgba(15, 23, 30, 0)');
      ctx.fillStyle = aura;
      ctx.fillRect(0, 0, outW, outH);

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const scaleFactor = rad / Math.max(1, this.galaxyRadius);
      const dashH = Math.max(2.6, 1.35 * scaleFactor);

      for (let i = 0; i < this.count; i++) {
        const r = this.gRadiusNorm[i] * rad;
        const angle = this.gBaseAngle[i] + this.galaxyAngle * this.gOrbitSpeed[i];
        const x0 = Math.cos(angle) * r;
        const y0 = Math.sin(angle) * r;
        const z0 = this.gHeightZ[i] * rad;

        const y1 = y0 * cosTilt - z0 * sinTilt;
        const z1 = y0 * sinTilt + z0 * cosTilt;
        const persp = fov / (fov + z1);

        const sx = cx + x0 * persp;
        const sy = cy + y1 * persp;
        const w = this.gDashBase[i] * persp * scaleFactor;
        const a = clamp(this.gAlphaBase[i] * (0.65 + 0.45 * persp), 0.08, 1);

        ctx.fillStyle = this.palette[this.gColorIdx[i]];
        ctx.globalAlpha = a;
        ctx.fillRect(sx - w * 0.5, sy - dashH * 0.5, w, dashH);
      }
      ctx.restore();

      ctx.save();
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(224, 242, 254, 0.88)';
      ctx.font = '500 66px "Caveat", Georgia, cursive';
      ctx.fillText(this.config.cosmos.portraitName, outW * 0.5, 1300);
      ctx.restore();
    }

    return exportCanvas;
  }

  exportHighResDataURL() {
    return this.renderHighResExportCanvas().toDataURL('image/png');
  }

  exportHighResBlob() {
    const canvas = this.renderHighResExportCanvas();
    return new Promise((resolve) => {
      if (typeof canvas.toBlob === 'function') {
        canvas.toBlob((blob) => resolve(blob), 'image/png');
      } else {
        resolve(null);
      }
    });
  }
}
