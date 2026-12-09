/**
 * High-Performance 60fps HTML5 Canvas Particle & Cinematic Dove Engine
 * - Ambient twinkling cosmic starfield background
 * - 3D-perspective interactive Spiral Galaxy (~4,400 cosmic stardust dashes: soft white, pale sky-blue #8ec5fc, warm gold)
 * - Full-color Scanline Halftone Portrait Sampler with true pixel (r, g, b), vibrance/brightness lift,
 *   adaptive contrast, centered 3:4 auto-crop, and vibrant procedural Rose/Star fallback
 * - Smooth RGB color & position interpolation (GALAXY <-> PORTRAIT)
 * - Cinematic 2.5s Flying Glowing Doves & Soft-Pink Hearts launch transition + subtle background doves
 * - High-resolution full-color 1080x1440 PNG keepsake export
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
 * Creates a small offscreen radial glow sprite once (avoids expensive per-frame shadowBlur).
 */
function createGlowSprite(size, innerRgba, midRgba) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  const half = size * 0.5;
  const grad = ctx.createRadialGradient(half, half, 0, half, half, half);
  grad.addColorStop(0, innerRgba);
  grad.addColorStop(0.42, midRgba);
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return c;
}

/**
 * Draws an articulated glowing white dove oriented along its velocity angle.
 */
function drawGlowingDove(ctx, glowSprite, x, y, angle, scale, wingPhase, alpha) {
  if (alpha <= 0.01) return;

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(scale, scale);

  // Soft luminous halo behind dove (cheap sprite blit)
  if (glowSprite) {
    ctx.globalAlpha = alpha * 0.52;
    ctx.drawImage(glowSprite, -26, -26, 52, 52);
  }

  // Smooth organic wing articulation (primary stroke + subtle trailing tip flex)
  const flap = Math.sin(wingPhase);
  const tipLag = Math.sin(wingPhase - 0.58);

  // Back wing (softly translucent for 3D depth)
  const backLift = -14 * flap - 4;
  const backTipX = -6 - tipLag * 4.5;
  const backTipY = backLift * 1.25 - 6;

  ctx.globalAlpha = alpha * 0.62;
  ctx.fillStyle = '#dceeff';
  ctx.beginPath();
  ctx.moveTo(2, -1);
  ctx.quadraticCurveTo(-2, backLift * 0.72 - 5, backTipX, backTipY);
  ctx.quadraticCurveTo(-11, backLift * 0.45 - 1, -7, 1);
  ctx.closePath();
  ctx.fill();

  // Streamlined glowing dove body + graceful forked/fanned tail
  ctx.globalAlpha = alpha * 0.96;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(13.5, 0); // beak tip
  ctx.quadraticCurveTo(9.5, -2.6, 5.5, -2.1); // head crown
  ctx.quadraticCurveTo(0, -3.1, -7.5, -1.6); // upper back
  ctx.lineTo(-15.5, -4.4); // upper tail feather
  ctx.quadraticCurveTo(-13.2, -0.3, -15.2, 3.6); // lower tail feather
  ctx.quadraticCurveTo(-6.5, 2.2, 1, 2.6); // breast curve
  ctx.quadraticCurveTo(7.5, 2.5, 10.2, 1.0); // throat
  ctx.closePath();
  ctx.fill();

  // Front wing (luminous pearlescent white with sweeping feathered arch)
  const frontLift = 16.5 * flap;
  const frontMidY = frontLift * 0.62 - 2;
  const frontTipX = -5.5 - tipLag * 5.2;
  const frontTipY = frontLift * 1.18 - 1.5;

  ctx.globalAlpha = alpha * 0.98;
  ctx.fillStyle = '#f8fcff';
  ctx.beginPath();
  ctx.moveTo(4.2, -0.6);
  ctx.quadraticCurveTo(2.5, frontMidY, frontTipX, frontTipY);
  ctx.quadraticCurveTo(-8.5, frontLift * 0.5 + 1.5, -5.8, 1.4);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

/**
 * Draws a tiny glowing soft-pink heart for the dove launch stardust burst.
 */
function drawSoftPinkHeart(ctx, pinkGlowSprite, x, y, size, rotation, alpha) {
  if (alpha <= 0.01) return;

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rotation);

  if (pinkGlowSprite) {
    const gSize = size * 4.4;
    ctx.globalAlpha = alpha * 0.55;
    ctx.drawImage(pinkGlowSprite, -gSize * 0.5, -gSize * 0.5, gSize, gSize);
  }

  ctx.scale(size / 10, size / 10);
  ctx.globalAlpha = alpha;
  ctx.fillStyle = '#ffc4d6';
  ctx.beginPath();
  ctx.moveTo(0, 3.2);
  ctx.bezierCurveTo(-5.5, -1.2, -5.5, -5.8, -2.5, -5.8);
  ctx.bezierCurveTo(-0.8, -5.8, 0, -4.3, 0, -3.2);
  ctx.bezierCurveTo(0, -4.3, 0.8, -5.8, 2.5, -5.8);
  ctx.bezierCurveTo(5.5, -5.8, 5.5, -1.2, 0, 3.2);
  ctx.closePath();
  ctx.fill();

  // Tiny warm-white highlight glint
  ctx.globalAlpha = alpha * 0.72;
  ctx.fillStyle = '#fff3f7';
  ctx.beginPath();
  ctx.arc(-1.8, -3.5, 1.0, 0, TWO_PI);
  ctx.fill();

  ctx.restore();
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

    this.stars = Array.from({ length: count }, () => {
      const r = Math.random();
      const tint = r > 0.78 ? '248, 224, 170' : r > 0.35 ? '224, 242, 254' : '142, 197, 252';
      return {
        nx: Math.random(),
        ny: Math.random(),
        radius: 0.45 + Math.pow(Math.random(), 2.2) * 1.45,
        baseAlpha: 0.14 + Math.random() * 0.48,
        phase: Math.random() * TWO_PI,
        speed: 0.45 + Math.random() * 1.15,
        tint,
      };
    });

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
 * Main Galaxy, Full-Color Halftone Scanline Portrait & Flying Dove Engine
 */
export class ParticleEngine {
  constructor(canvas, config) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: true });
    this.config = config;

    this.galaxyColors = config.particles.galaxyColors || [
      [114, 174, 232],
      [142, 197, 252],
      [194, 226, 255],
      [234, 245, 255],
      [255, 252, 245],
      [248, 218, 154],
      [255, 233, 186],
    ];
    this.galaxyColorStrings = this.galaxyColors.map(([r, g, b]) => `rgb(${r},${g},${b})`);
    this.galaxyPaletteLen = this.galaxyColors.length;

    // 15-bit quantized RGB string cache (32x32x32 = 32,768 visually lossless true colors, zero GC)
    this.rgbStringCache = new Array(32768);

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
    this._isPointerDraggingPortrait = false;

    // Preloaded full-color portrait datasets
    this.portraits = [];
    this.currentPortraitIndex = 0;
    this.readyPromise = null;

    // Pre-rendered glow sprites for doves & hearts (fast 60fps mobile rendering)
    this.doveGlowSprite = createGlowSprite(
      64,
      'rgba(255, 255, 255, 0.82)',
      'rgba(186, 224, 255, 0.28)'
    );
    this.pinkHeartGlowSprite = createGlowSprite(
      48,
      'rgba(255, 188, 210, 0.85)',
      'rgba(255, 146, 182, 0.24)'
    );

    // Flying dove & soft-pink heart cinematic transition state
    this.burstDoves = [];
    this.burstHearts = [];
    this.doveSparks = [];
    this.ambientDoves = [];

    // Allocate Structure-of-Arrays TypedArrays for GC-free 60fps performance
    const N = this.count;

    // Entrance stardust swirl start coordinates (normalized around center)
    this.heartNX = new Float32Array(N);
    this.heartNY = new Float32Array(N);

    // Parametric 3D Spiral Galaxy coordinates & cosmic stardust colors
    this.gRadiusNorm = new Float32Array(N);
    this.gBaseAngle = new Float32Array(N);
    this.gHeightZ = new Float32Array(N);
    this.gOrbitSpeed = new Float32Array(N);
    this.gDashBase = new Float32Array(N);
    this.gAlphaBase = new Float32Array(N);
    this.gColorIdx = new Uint8Array(N);
    this.gR = new Uint8Array(N);
    this.gG = new Uint8Array(N);
    this.gB = new Uint8Array(N);

    // Live screen positions, colors & snapshot buffers for seamless transitions
    this.curX = new Float32Array(N);
    this.curY = new Float32Array(N);
    this.curW = new Float32Array(N);
    this.curA = new Float32Array(N);
    this.curR = new Float32Array(N);
    this.curG = new Float32Array(N);
    this.curB = new Float32Array(N);

    this.snapX = new Float32Array(N);
    this.snapY = new Float32Array(N);
    this.snapW = new Float32Array(N);
    this.snapA = new Float32Array(N);
    this.snapR = new Float32Array(N);
    this.snapG = new Float32Array(N);
    this.snapB = new Float32Array(N);

    // Per-particle swirl arc & stagger during morphs
    this.stagger = new Float32Array(N);
    this.arcAmp = new Float32Array(N);
    this.arcSign = new Float32Array(N);
    this.twinklePhase = new Float32Array(N);
    this.twinkleSpeed = new Float32Array(N);

    // Active full-color portrait target coordinates (normalized 0..1 inside portrait box)
    this.pNX = new Float32Array(N);
    this.pNY = new Float32Array(N);
    this.pWidthFactor = new Float32Array(N);
    this.pAlpha = new Float32Array(N);
    this.pR = new Uint8Array(N);
    this.pG = new Uint8Array(N);
    this.pB = new Uint8Array(N);
    this.pIsHalo = new Uint8Array(N);

    // Fast color bucket draw lists for pure GALAXY mode
    this.galaxyBuckets = Array.from({ length: this.galaxyPaletteLen }, () => new Uint16Array(N));
    this.galaxyBucketCounts = new Int32Array(this.galaxyPaletteLen);

    this.initGalaxyGeometry();
    this.resize();
    this.initAmbientDoves();
    this.renderLoop = this.renderLoop.bind(this);
  }

  /**
   * Returns a cached CSS rgb() string for 5-bit quantized (r, g, b) — zero string allocation in hot loop.
   */
  getQuantizedRgbString(r, g, b) {
    const rq = r & 0xf8;
    const gq = g & 0xf8;
    const bq = b & 0xf8;
    const key = (rq << 7) | (gq << 2) | (bq >> 3);
    let str = this.rgbStringCache[key];
    if (str === undefined) {
      const re = rq | (rq >> 5);
      const ge = gq | (gq >> 5);
      const be = bq | (bq >> 5);
      str = `rgb(${re},${ge},${be})`;
      this.rgbStringCache[key] = str;
    }
    return str;
  }

  /**
   * Initializes 3D logarithmic spiral arms, galactic core, halo stardust (soft white, pale sky-blue, warm gold),
   * and an initial luminous swirl distribution for Scene 4 entrance.
   */
  initGalaxyGeometry() {
    const N = this.count;
    const armCount = 3;
    const spiralTwist = 4.6;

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
        // Radiant central bulge: soft white & champagne gold
        rNorm = Math.pow(Math.random(), 1.6) * 0.24;
        baseAngle = Math.random() * TWO_PI;
        heightZ = (Math.random() - 0.5) * 0.18 * (1 - rNorm * 2.5);
        dashBase = 1.8 + Math.random() * 2.6;
        alphaBase = 0.52 + (1 - rNorm / 0.24) * 0.44;
        const pick = Math.random();
        colorIdx = pick < 0.34 ? 4 : pick < 0.64 ? 6 : pick < 0.82 ? 3 : 5;
      } else if (isHalo) {
        // Outer drifting cosmic halo dust: twilight blue, soft white & faint gold
        rNorm = 0.35 + Math.random() * 0.78;
        baseAngle = Math.random() * TWO_PI;
        heightZ = (Math.random() - 0.5) * 0.26;
        dashBase = 1.1 + Math.random() * 1.8;
        alphaBase = 0.12 + Math.random() * 0.32;
        const pick = Math.random();
        colorIdx = pick < 0.42 ? 0 : pick < 0.74 ? 1 : pick < 0.88 ? 3 : 5;
      } else {
        // Main 3-arm logarithmic spiral disk: sky-blue #8ec5fc, soft white & warm gold highlights
        const arm = i % armCount;
        rNorm = 0.08 + Math.pow(Math.random(), 1.12) * 0.92;
        const armOffset = (arm / armCount) * TWO_PI;
        const spread = (Math.random() + Math.random() + Math.random() - 1.5) * (0.32 + rNorm * 0.55);
        baseAngle = armOffset + rNorm * spiralTwist + spread;
        heightZ = (Math.random() - 0.5) * 0.11 * (1.15 - rNorm * 0.75);
        dashBase = 1.5 + (1 - rNorm * 0.48) * 2.7 + Math.random() * 0.9;
        alphaBase = clamp(0.28 + (1 - rNorm * 0.65) * 0.64 - Math.abs(spread) * 0.22, 0.16, 0.96);

        const pick = Math.random();
        if (pick < 0.21) {
          // Warm gold stardust glints
          colorIdx = rNorm < 0.45 ? 6 : 5;
        } else if (pick < 0.52) {
          // Soft white / ice-white starlight
          colorIdx = rNorm < 0.4 ? 4 : 3;
        } else {
          // Pale sky-blue #8ec5fc & luminous ice-blue
          colorIdx = rNorm < 0.38 ? 2 : rNorm < 0.74 ? 1 : 0;
        }
      }

      // Parametric soft heart / stardust swirl start position for Letter -> Galaxy entrance
      const t = Math.random() * TWO_PI;
      const fillScale = Math.pow(Math.random(), 0.48);
      const hx = (16 * Math.pow(Math.sin(t), 3)) / 17.5;
      const hy = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 17.5;
      const swirlExpand = 1.15 + Math.random() * 0.9;
      const jitterX = (Math.random() - 0.5) * 0.34;
      const jitterY = (Math.random() - 0.5) * 0.34;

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
        heartNY: hy * fillScale * swirlExpand + jitterY + 0.18,
      };
    }

    temp.sort((a, b) => a.sortKey - b.sortKey);

    for (let i = 0; i < N; i++) {
      const p = temp[i];
      const rgb = this.galaxyColors[p.colorIdx] || [234, 245, 255];

      this.gRadiusNorm[i] = p.rNorm;
      this.gBaseAngle[i] = p.baseAngle;
      this.gHeightZ[i] = p.heightZ;
      this.gOrbitSpeed[i] = p.orbitSpeed;
      this.gDashBase[i] = p.dashBase;
      this.gAlphaBase[i] = p.alphaBase;
      this.gColorIdx[i] = p.colorIdx;
      this.gR[i] = rgb[0];
      this.gG[i] = rgb[1];
      this.gB[i] = rgb[2];

      this.heartNX[i] = p.heartNX;
      this.heartNY[i] = p.heartNY;

      this.stagger[i] = p.rNorm * 0.12 + Math.random() * 0.06;
      this.arcAmp[i] = 18 + Math.random() * 44;
      this.arcSign[i] = Math.random() > 0.5 ? 1 : -1;
      this.twinklePhase[i] = Math.random() * TWO_PI;
      this.twinkleSpeed[i] = 1.2 + Math.random() * 2.2;
    }
  }

  /**
   * Computes crisp DPR canvas dimensions and responsive safe stage bounds.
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
    this.dashHeight = clamp(rowStepPx * 0.48, 1.2, 2.35);

    this.galaxyRadius = Math.min(this.width * 0.44, availH * 0.54, 245);
  }

  /**
   * Initializes 3 subtle faint background doves that occasionally glide across the deep stars
   * along outer/upper sky arcs (never obstructing the central portrait face).
   */
  initAmbientDoves() {
    const count = this.config.particles.ambientDoveCount || 3;
    this.ambientDoves = [];

    for (let i = 0; i < count; i++) {
      this.ambientDoves.push(this.createAmbientDove(i, true));
    }
  }

  createAmbientDove(slotIndex, initialStagger = false) {
    const dir = slotIndex % 2 === 0 ? 1 : -1;
    // Route along upper sky or outer gentle diagonal well clear of face center
    const laneYNorm = slotIndex === 0 ? 0.095 : slotIndex === 1 ? 0.165 : 0.74;
    const durationMs = 11500 + Math.random() * 4800;
    const cooldownMs = initialStagger ? slotIndex * 3400 + 800 : 3200 + Math.random() * 5200;

    return {
      slotIndex,
      dir,
      laneYNorm,
      arcDip: (Math.random() - 0.5) * 0.08,
      durationMs,
      cooldownMs,
      elapsedMs: -cooldownMs,
      scale: 0.44 + Math.random() * 0.14,
      maxAlpha: 0.14 + Math.random() * 0.08,
      wingPhase: Math.random() * TWO_PI,
      wingSpeed: 4.8 + Math.random() * 1.4,
      trail: [],
    };
  }

  /**
   * Launches the cinematic 2.5-second burst of 10 glowing white doves (with motion-blur trails
   * & stardust sparkles) plus tiny glowing soft-pink hearts swirling upward from the bottom edge
   * into the forming 3D Spiral Galaxy.
   */
  triggerDoveBurst() {
    const doveCount = this.config.particles.burstDoveCount || 10;
    const heartCount = this.config.particles.burstHeartCount || 16;
    const totalDuration = this.config.cosmos.doveTransitionDurationMs || 2500;
    const now = performance.now();

    this.burstDoves = [];
    this.burstHearts = [];
    this.doveSparks = [];

    for (let i = 0; i < doveCount; i++) {
      const frac = doveCount > 1 ? i / (doveCount - 1) : 0.5;
      const side = i % 2 === 0 ? -1 : 1;
      const delayMs = i * 44 + Math.random() * 65;
      const flightDurationMs = Math.max(1550, totalDuration - delayMs - Math.random() * 140);

      const startX = this.width * (0.1 + frac * 0.8 + (Math.random() - 0.5) * 0.06);
      const startY = this.height + 28 + Math.random() * 46;

      // Wide graceful curved upward path sweeping around and curling inward into galaxy plane
      const ctrlX = this.stageCX + side * (this.width * (0.28 + Math.random() * 0.24));
      const ctrlY = this.height * (0.42 + Math.random() * 0.24);

      this.burstDoves.push({
        startTime: now + delayMs,
        durationMs: flightDurationMs,
        startX,
        startY,
        ctrlX,
        ctrlY,
        swirlDir: -side,
        baseOrbitAngle: (i / doveCount) * TWO_PI + (Math.random() - 0.5) * 0.45,
        startOrbitScale: 0.96 + Math.random() * 0.35,
        scale: 0.78 + Math.random() * 0.34,
        wingPhase: Math.random() * TWO_PI,
        wingSpeed: 10.5 + Math.random() * 3.0,
        x: startX,
        y: startY,
        prevX: startX,
        prevY: startY + 2,
        angle: -Math.PI * 0.5,
        trail: [],
        sparkAcc: 0,
      });
    }

    // Tiny glowing soft-pink hearts rising gracefully alongside the doves
    for (let h = 0; h < heartCount; h++) {
      const delayMs = 60 + Math.random() * 420;
      const durationMs = 1550 + Math.random() * 750;
      const startX = this.width * (0.14 + Math.random() * 0.72);
      const startY = this.height + 16 + Math.random() * 55;
      const swaySide = Math.random() > 0.5 ? 1 : -1;

      this.burstHearts.push({
        startTime: now + delayMs,
        durationMs,
        startX,
        startY,
        targetX: this.stageCX + (Math.random() - 0.5) * this.galaxyRadius * 1.45,
        targetY: this.stageCY + (Math.random() - 0.5) * this.galaxyRadius * 0.95,
        swayAmp: 24 + Math.random() * 48,
        swayFreq: 1.5 + Math.random() * 1.4,
        swaySide,
        size: 5.5 + Math.random() * 5.2,
        rotOffset: (Math.random() - 0.5) * 0.5,
        phase: Math.random() * TWO_PI,
      });
    }
  }

  /**
   * Preloads all configured images and samples each into full-color scanline halftone targets.
   * Falls back seamlessly to a vibrant full-color procedural Rose & Star if images are empty or fail.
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
          // Skip unreadable image gracefully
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
   * Auto-crops image to centered 3:4 on offscreen canvas and runs full-color halftone sampler.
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
      sw = ih * targetAspect;
      sx = (iw - sw) * 0.5;
    } else {
      sh = iw / targetAspect;
      sy = (ih - sh) * 0.32;
    }

    octx.fillStyle = '#000000';
    octx.fillRect(0, 0, swCanvas, shCanvas);
    octx.drawImage(img, sx, sy, sw, sh, 0, 0, swCanvas, shCanvas);

    return this.sampleCanvasToPortraitData(offscreen, octx);
  }

  /**
   * Vibrant full-color procedural fallback when ./images/ is empty:
   * Luminous rose-pink Little Prince rose, emerald leaves, and warm golden star.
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

    // Soft rose-gold celestial aura
    const bgGlow = ctx.createRadialGradient(W * 0.5, H * 0.44, 8, W * 0.5, H * 0.44, 118);
    bgGlow.addColorStop(0, 'rgba(255, 168, 198, 0.36)');
    bgGlow.addColorStop(0.55, 'rgba(130, 185, 245, 0.14)');
    bgGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = bgGlow;
    ctx.fillRect(0, 0, W, H);

    // Radiant golden 4-point star above the rose
    ctx.save();
    ctx.translate(W * 0.5, H * 0.16);
    const starGlow = ctx.createRadialGradient(0, 0, 1, 0, 0, 28);
    starGlow.addColorStop(0, '#fff9e6');
    starGlow.addColorStop(0.42, 'rgba(255, 218, 130, 0.68)');
    starGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = starGlow;
    ctx.beginPath();
    ctx.arc(0, 0, 28, 0, TWO_PI);
    ctx.fill();

    ctx.fillStyle = '#ffefba';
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

    // Luminous emerald stem & leaves
    ctx.strokeStyle = 'rgba(92, 206, 152, 0.9)';
    ctx.lineWidth = 4.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(W * 0.5, H * 0.48);
    ctx.quadraticCurveTo(W * 0.47, H * 0.64, W * 0.51, H * 0.82);
    ctx.stroke();

    ctx.fillStyle = 'rgba(84, 198, 146, 0.86)';
    ctx.beginPath();
    ctx.moveTo(W * 0.49, H * 0.64);
    ctx.quadraticCurveTo(W * 0.31, H * 0.56, W * 0.32, H * 0.68);
    ctx.quadraticCurveTo(W * 0.41, H * 0.72, W * 0.49, H * 0.64);
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(W * 0.495, H * 0.7);
    ctx.quadraticCurveTo(W * 0.68, H * 0.63, W * 0.67, H * 0.74);
    ctx.quadraticCurveTo(W * 0.58, H * 0.77, W * 0.495, H * 0.7);
    ctx.fill();

    // Layered luminous rose-crimson petals
    const cx = W * 0.5;
    const cy = H * 0.41;
    const petalLayers = [
      { rx: 38, ry: 30, dx: -16, dy: 4, rot: -0.35, c1: '#e84a76', c2: '#8a1f41' },
      { rx: 38, ry: 30, dx: 16, dy: 4, rot: 0.35, c1: '#ee527d', c2: '#8f2245' },
      { rx: 34, ry: 32, dx: 0, dy: 12, rot: 0, c1: '#f6628c', c2: '#9a284c' },
      { rx: 30, ry: 26, dx: -10, dy: -6, rot: -0.25, c1: '#ff7da3', c2: '#b8355e' },
      { rx: 30, ry: 26, dx: 10, dy: -6, rot: 0.25, c1: '#ff85a9', c2: '#bc3962' },
      { rx: 22, ry: 20, dx: 0, dy: -2, rot: 0, c1: '#ffc2d6', c2: '#e2547e' },
    ];

    for (const p of petalLayers) {
      ctx.save();
      ctx.translate(cx + p.dx, cy + p.dy);
      ctx.rotate(p.rot);
      const grad = ctx.createRadialGradient(0, -4, 2, 0, 0, p.rx);
      grad.addColorStop(0, p.c1);
      grad.addColorStop(0.72, p.c2);
      grad.addColorStop(1, 'rgba(30, 10, 20, 0.12)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(0, 0, p.rx, p.ry, 0, 0, TWO_PI);
      ctx.fill();
      ctx.restore();
    }

    // Little Prince curved starlight planet horizon
    ctx.strokeStyle = 'rgba(142, 197, 252, 0.65)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(W * 0.5, H * 1.15, W * 0.52, Math.PI * 1.24, Math.PI * 1.76);
    ctx.stroke();

    return this.sampleCanvasToPortraitData(offscreen, ctx);
  }

  /**
   * Full-Color Halftone Horizontal-Scanline Portrait Algorithm:
   * - Extracts true pixel (r, g, b) AND perceptual luminance
   * - Adaptive percentile contrast stretch + 3x3 unsharp detail enhancement on luminance
   * - Gentle +15–18% vibrance & brightness lift so colors bloom vividly against #0f171e
   * - Converts bright pixels into horizontal dashes with true color, width & alpha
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
      const sCurve = v * v * (3 - 2 * v);
      v = v * 0.45 + sCurve * 0.55;
      norm[i] = Math.pow(v, 0.9);
    }

    // Lightweight 3x3 unsharp mask to sharpen eyes, smile & facial detail
    const sharp = new Float32Array(totalPixels);
    const amount = 0.44;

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

    // Sample across horizontal scanlines storing both brightness and vibrance-boosted RGB
    const rows = this.config.particles.scanlineRows || 88;
    const cols = this.config.particles.scanlineCols || 60;
    const vibranceBoost = this.config.particles.portraitVibranceBoost ?? 0.18;
    const brightnessBoost = this.config.particles.portraitBrightnessBoost ?? 1.15;
    const cellW = W / cols;
    const cellH = H / rows;
    const candidates = [];

    for (let r = 0; r < rows; r++) {
      const y0 = Math.floor(r * cellH);
      const y1 = Math.min(H, Math.ceil((r + 1) * cellH));
      const ny = (r + 0.5) / rows;
      const dy = (ny - 0.48) * 2;

      for (let c = 0; c < cols; c++) {
        const x0 = Math.floor(c * cellW);
        const x1 = Math.min(W, Math.ceil((c + 1) * cellW));
        const nx = (c + 0.5) / cols;
        const dx = (nx - 0.5) * 2;

        let sumSharp = 0;
        let sumNorm = 0;
        let sumR = 0;
        let sumG = 0;
        let sumB = 0;
        let samples = 0;

        for (let py = y0; py < y1; py++) {
          const offset = py * W;
          for (let px = x0; px < x1; px++) {
            const pIdx = offset + px;
            const dIdx = pIdx * 4;
            sumSharp += sharp[pIdx];
            sumNorm += norm[pIdx];
            sumR += imageData[dIdx];
            sumG += imageData[dIdx + 1];
            sumB += imageData[dIdx + 2];
            samples += 1;
          }
        }

        if (samples === 0) continue;

        let b = sumSharp / samples;
        const sharpDelta = b - sumNorm / samples;
        let cr = sumR / samples;
        let cg = sumG / samples;
        let cb = sumB / samples;

        // Apply gentle vibrance boost (~+15–18% saturation without clipping skin tones)
        const gray = 0.299 * cr + 0.587 * cg + 0.114 * cb;
        const maxC = Math.max(cr, cg, cb);
        const minC = Math.min(cr, cg, cb);
        const currentSat = maxC > 1 ? (maxC - minC) / maxC : 0;
        const satGain = 1 + vibranceBoost * (1.15 - currentSat * 0.45);

        cr = gray + (cr - gray) * satGain;
        cg = gray + (cg - gray) * satGain;
        cb = gray + (cb - gray) * satGain;

        // Luminous brightness boost + subtle micro-contrast lift against #0f171e
        const lumLift = brightnessBoost + sharpDelta * 0.35;
        cr = clamp(cr * lumLift + 8, 0, 255);
        cg = clamp(cg * lumLift + 8, 0, 255);
        cb = clamp(cb * lumLift + 10, 0, 255);

        // Soft ethereal border feather so portrait floats organically in space
        const edgeDist = Math.sqrt(dx * dx * 0.92 + dy * dy * 0.88);
        if (edgeDist > 0.82) {
          const fade = clamp(1 - (edgeDist - 0.82) / 0.46, 0.14, 1);
          b *= fade;
        }

        if (b >= 0.082) {
          const angle = Math.atan2(ny - 0.5, nx - 0.5);
          candidates.push({
            nx,
            ny,
            b,
            r: cr | 0,
            g: cg | 0,
            bl: cb | 0,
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
      const haloRgb = this.galaxyColors[Math.floor(Math.random() * this.galaxyPaletteLen)];

      chosen.push({
        nx,
        ny,
        b: 0.08 + Math.random() * 0.22,
        r: haloRgb[0],
        g: haloRgb[1],
        bl: haloRgb[2],
        angle,
        isHalo: true,
      });
    }

    // Sort by polar angle to match spiral galaxy particle ordering for silky unspooling
    chosen.sort((a, b) => a.angle - b.angle);

    const outNX = new Float32Array(N);
    const outNY = new Float32Array(N);
    const outWF = new Float32Array(N);
    const outA = new Float32Array(N);
    const outR = new Uint8Array(N);
    const outG = new Uint8Array(N);
    const outB = new Uint8Array(N);
    const outHalo = new Uint8Array(N);

    for (let i = 0; i < N; i++) {
      const pt = chosen[i];
      outNX[i] = pt.nx;
      outNY[i] = pt.ny;
      outR[i] = pt.r;
      outG[i] = pt.g;
      outB[i] = pt.bl;

      if (pt.isHalo) {
        outWF[i] = 0.22 + Math.random() * 0.24;
        outA[i] = 0.07 + Math.random() * 0.2;
        outHalo[i] = 1;
      } else {
        const b = pt.b;
        // Horizontal dash width proportional to pixel brightness (luminous continuous scanlines in highlights)
        outWF[i] = 0.22 + Math.pow(b, 0.86) * 0.78;
        // Opacity proportional to pixel brightness with crisp color fidelity
        outA[i] = clamp(0.16 + Math.pow(b, 0.96) * 0.84, 0.16, 1.0);
        outHalo[i] = 0;
      }
    }

    return {
      nx: outNX,
      ny: outNY,
      widthFactor: outWF,
      alpha: outA,
      r: outR,
      g: outG,
      b: outB,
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
    this.pR.set(ds.r);
    this.pG.set(ds.g);
    this.pB.set(ds.b);
    this.pIsHalo.set(ds.isHalo);
  }

  /**
   * Starts the 60fps loop, triggers the 2.5s glowing doves + soft-pink hearts burst,
   * and swirls stardust inward into the 3D Spiral Galaxy.
   */
  enterGalaxy() {
    this.start();
    this.swipeDragX = 0;
    this.userSpinVelocity = 2.0;
    this.spinAccelFactor = 0;

    // Trigger 2.5-second flying white doves & soft-pink hearts burst
    this.triggerDoveBurst();

    // Seed initial particle positions in a gentle rising stardust/heart cloud
    const N = this.count;
    const spread = Math.min(this.width, this.height) * 0.46;
    for (let i = 0; i < N; i++) {
      this.snapX[i] = this.stageCX + this.heartNX[i] * spread;
      this.snapY[i] = this.stageCY + this.heartNY[i] * spread;
      this.snapW[i] = 1.5 + (i % 5) * 0.42;
      this.snapA[i] = 0.04 + (i % 6) * 0.05;
      this.snapR[i] = this.gR[i];
      this.snapG[i] = this.gG[i];
      this.snapB[i] = this.gB[i];

      this.curX[i] = this.snapX[i];
      this.curY[i] = this.snapY[i];
      this.curW[i] = this.snapW[i];
      this.curA[i] = this.snapA[i];
      this.curR[i] = this.gR[i];
      this.curG[i] = this.gG[i];
      this.curB[i] = this.gB[i];
    }

    return this.startTimedMode(
      'ENTERING_GALAXY',
      this.config.cosmos.galaxyEntranceDurationMs || 2350
    );
  }

  /**
   * Accelerates galaxy spin for 1.1s, then morphs position AND smoothly lerps color
   * from cosmic stardust tones into the rich full-color scanline portrait.
   */
  async morphToPortrait(portraitIndex) {
    this.applyPortraitDataset(portraitIndex);
    this.swipeDragX = 0;

    // Phase 1: Spin-up acceleration (1.1s)
    await this.startTimedMode('SPINNING_UP', this.config.cosmos.spinAccelerateDurationMs || 1100);

    // Snapshot live projected galaxy particle coordinates & stardust colors at peak spin
    this.snapX.set(this.curX);
    this.snapY.set(this.curY);
    this.snapW.set(this.curW);
    this.snapA.set(this.curA);
    this.snapR.set(this.curR);
    this.snapG.set(this.curG);
    this.snapB.set(this.curB);
    this.spinAccelFactor = 0;
    this.userSpinVelocity = 0;

    // Phase 2: Smooth easeInOutCubic position + RGB color morph into full-color portrait
    await this.startTimedMode(
      'MORPHING_TO_PORTRAIT',
      this.config.cosmos.morphToPortraitDurationMs || 1500
    );
    this.mode = 'PORTRAIT';
  }

  /**
   * Scatters full-color portrait particles smoothly back into the spinning 3D Spiral Galaxy,
   * interpolating colors back into cosmic stardust tones.
   */
  async scatterToGalaxy(swipeDirection = 1) {
    this.snapX.set(this.curX);
    this.snapY.set(this.curY);
    this.snapW.set(this.curW);
    this.snapA.set(this.curA);
    this.snapR.set(this.curR);
    this.snapG.set(this.curG);
    this.snapB.set(this.curB);

    this.swipeDragX = 0;
    this.userSpinVelocity = (swipeDirection >= 0 ? 1 : -1) * 3.1;

    await this.startTimedMode(
      'SCATTERING_TO_GALAXY',
      this.config.cosmos.scatterToGalaxyDurationMs || 1150
    );
    this.mode = 'GALAXY';
  }

  applyGalaxyDrag(deltaX, deltaY) {
    if (this.mode !== 'GALAXY') return;
    this.userSpinVelocity = clamp(this.userSpinVelocity + deltaX * 0.024, -7.5, 7.5);
    this.targetTiltOffset = clamp(this.targetTiltOffset + deltaY * 0.0022, -0.34, 0.34);
  }

  releaseGalaxyDrag() {
    this.targetTiltOffset = 0;
  }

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

  /**
   * Renders 2–3 subtle faint glowing doves gently crossing the deep background stars
   * during GALAXY and PORTRAIT scenes without distracting from the face.
   */
  updateAndDrawAmbientDoves(ctx, dt) {
    if (this.mode === 'IDLE' || this.mode === 'ENTERING_GALAXY') return;

    const dtMs = dt * 1000;
    const margin = 72;

    for (let i = 0; i < this.ambientDoves.length; i++) {
      const d = this.ambientDoves[i];
      d.elapsedMs += dtMs;

      if (d.elapsedMs < 0) continue;

      const t = d.elapsedMs / d.durationMs;
      if (t >= 1) {
        this.ambientDoves[i] = this.createAmbientDove(d.slotIndex, false);
        continue;
      }

      const startX = d.dir > 0 ? -margin : this.width + margin;
      const endX = d.dir > 0 ? this.width + margin : -margin;
      const x = startX + (endX - startX) * t;
      const baseY = this.height * d.laneYNorm;
      const y = baseY + Math.sin(t * Math.PI) * (this.height * d.arcDip) + Math.sin(t * TWO_PI * 1.4) * 10;

      const dx = (endX - startX) / d.durationMs;
      const dy =
        (Math.cos(t * Math.PI) * Math.PI * (this.height * d.arcDip) +
          Math.cos(t * TWO_PI * 1.4) * TWO_PI * 1.4 * 10) /
        d.durationMs;
      const angle = Math.atan2(dy, dx);

      d.wingPhase += d.wingSpeed * dt;

      // Soft fade in/out at screen edges
      const edgeFade = Math.min(1, t / 0.14) * Math.min(1, (1 - t) / 0.14);
      // Even gentler during PORTRAIT so the face remains 100% hero
      const sceneDim = this.mode === 'PORTRAIT' ? 0.72 : 1.0;
      const alpha = d.maxAlpha * edgeFade * sceneDim;

      d.trail.push({ x, y });
      if (d.trail.length > 10) d.trail.shift();

      // Whisper-soft translucent flight trail
      if (d.trail.length > 2) {
        ctx.save();
        ctx.lineCap = 'round';
        for (let k = 1; k < d.trail.length; k++) {
          const frac = k / d.trail.length;
          ctx.strokeStyle = `rgba(224, 242, 254, ${(alpha * frac * 0.25).toFixed(3)})`;
          ctx.lineWidth = 1.4 * frac;
          ctx.beginPath();
          ctx.moveTo(d.trail[k - 1].x, d.trail[k - 1].y);
          ctx.lineTo(d.trail[k].x, d.trail[k].y);
          ctx.stroke();
        }
        ctx.restore();
      }

      drawGlowingDove(ctx, this.doveGlowSprite, x, y, angle, d.scale, d.wingPhase, alpha);
    }
  }

  /**
   * Renders the 2.5-second burst of glowing white doves, soft translucent motion-blur trails,
   * stardust wing sparkles, and tiny soft-pink hearts launching upward into the forming galaxy.
   */
  updateAndDrawBurstEffects(ctx, now, dt) {
    const hasDoves = this.burstDoves.length > 0;
    const hasHearts = this.burstHearts.length > 0;
    const hasSparks = this.doveSparks.length > 0;

    if (!hasDoves && !hasHearts && !hasSparks) return;

    ctx.save();

    // 1. Update & render trailing stardust sparkles shed by dove wings
    if (hasSparks) {
      ctx.globalCompositeOperation = 'lighter';
      for (let i = this.doveSparks.length - 1; i >= 0; i--) {
        const sp = this.doveSparks[i];
        sp.age += dt;
        if (sp.age >= sp.life) {
          this.doveSparks.splice(i, 1);
          continue;
        }
        const remain = 1 - sp.age / sp.life;
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;
        sp.vx *= 0.96;
        sp.vy *= 0.96;

        ctx.globalAlpha = sp.alpha * remain * remain;
        ctx.fillStyle = sp.color;
        ctx.fillRect(sp.x - sp.w * 0.5, sp.y - 0.75, sp.w * (0.4 + 0.6 * remain), 1.5);
      }
    }

    // 2. Update & render tiny glowing soft-pink hearts
    if (hasHearts) {
      ctx.globalCompositeOperation = 'screen';
      for (let i = this.burstHearts.length - 1; i >= 0; i--) {
        const h = this.burstHearts[i];
        const elapsed = now - h.startTime;
        if (elapsed < 0) continue;

        const t = elapsed / h.durationMs;
        if (t >= 1) {
          this.burstHearts.splice(i, 1);
          continue;
        }

        const u = easeOutCubic(t);
        const sway = Math.sin(t * Math.PI * h.swayFreq + h.phase) * h.swayAmp * h.swaySide * (1 - t * 0.5);
        const x = h.startX + (h.targetX - h.startX) * u + sway;
        const y = h.startY + (h.targetY - h.startY) * u;
        const rot = h.rotOffset + Math.sin(t * 5 + h.phase) * 0.22;
        const fadeIn = Math.min(1, t / 0.16);
        const fadeOut = Math.min(1, (1 - t) / 0.28);
        const alpha = 0.78 * fadeIn * fadeOut;

        drawSoftPinkHeart(ctx, this.pinkHeartGlowSprite, x, y, h.size * (0.75 + 0.35 * fadeIn), rot, alpha);
      }
    }

    // 3. Update & render flying glowing white doves + translucent motion-blur ribbon trails
    if (hasDoves) {
      ctx.globalCompositeOperation = 'screen';
      for (let i = this.burstDoves.length - 1; i >= 0; i--) {
        const d = this.burstDoves[i];
        const elapsed = now - d.startTime;
        if (elapsed < 0) continue;

        const t = elapsed / d.durationMs;
        if (t >= 1) {
          this.burstDoves.splice(i, 1);
          continue;
        }

        // Smooth C-infinity curve from bottom launch into the tilted 3D galaxy spiral plane
        const orbitR = this.galaxyRadius * (d.startOrbitScale - (d.startOrbitScale - 0.14) * easeInOutCubic(t));
        const orbitAngle = d.baseOrbitAngle + d.swirlDir * t * Math.PI * 1.68;
        const tx = this.stageCX + Math.cos(orbitAngle) * orbitR;
        const ty = this.stageCY + Math.sin(orbitAngle) * orbitR * 0.56;

        const mt = 1 - t;
        const nx = mt * mt * d.startX + 2 * mt * t * d.ctrlX + t * t * tx;
        const ny = mt * mt * d.startY + 2 * mt * t * d.ctrlY + t * t * ty;

        const vx = nx - d.x;
        const vy = ny - d.y;
        if (vx * vx + vy * vy > 0.04) {
          d.angle = Math.atan2(vy, vx);
        }

        d.prevX = d.x;
        d.prevY = d.y;
        d.x = nx;
        d.y = ny;
        d.wingPhase += d.wingSpeed * dt;

        const fadeIn = Math.min(1, t / 0.12);
        const fadeOut = t > 0.76 ? clamp(1 - (t - 0.76) / 0.24, 0, 1) : 1;
        const alpha = 0.94 * fadeIn * fadeOut;

        // Store trail point for soft translucent motion-blur ribbon + ghost wings
        d.trail.push({ x: d.x, y: d.y, angle: d.angle, wingPhase: d.wingPhase });
        if (d.trail.length > 16) d.trail.shift();

        // Spawn gentle wingtip stardust sparkles
        d.sparkAcc += dt * 42;
        while (d.sparkAcc >= 1) {
          d.sparkAcc -= 1;
          const sparkPalette = ['#ffffff', '#e0f2fe', '#8ec5fc', '#fae1a4', '#ffc7d9'];
          this.doveSparks.push({
            x: d.x + (Math.random() - 0.5) * 14,
            y: d.y + (Math.random() - 0.5) * 14,
            vx: -vx * 3.5 + (Math.random() - 0.5) * 28,
            vy: -vy * 3.5 + (Math.random() - 0.5) * 28,
            w: 2.2 + Math.random() * 2.8,
            alpha: (0.45 + Math.random() * 0.45) * alpha,
            age: 0,
            life: 0.42 + Math.random() * 0.45,
            color: sparkPalette[Math.floor(Math.random() * sparkPalette.length)],
          });
        }

        // Draw translucent luminous motion-blur ribbon behind dove
        if (d.trail.length > 2) {
          ctx.lineCap = 'round';
          for (let k = 1; k < d.trail.length; k++) {
            const frac = k / d.trail.length;
            ctx.strokeStyle = `rgba(224, 242, 254, ${(alpha * frac * frac * 0.34).toFixed(3)})`;
            ctx.lineWidth = (1.2 + frac * 6.5) * d.scale;
            ctx.beginPath();
            ctx.moveTo(d.trail[k - 1].x, d.trail[k - 1].y);
            ctx.lineTo(d.trail[k].x, d.trail[k].y);
            ctx.stroke();
          }

          // Two soft motion-blur wing afterimages right behind the dove
          const ghostIdx1 = Math.max(0, d.trail.length - 4);
          const ghostIdx2 = Math.max(0, d.trail.length - 7);
          const g1 = d.trail[ghostIdx1];
          const g2 = d.trail[ghostIdx2];
          drawGlowingDove(ctx, null, g2.x, g2.y, g2.angle, d.scale * 0.92, g2.wingPhase, alpha * 0.14);
          drawGlowingDove(ctx, null, g1.x, g1.y, g1.angle, d.scale * 0.96, g1.wingPhase, alpha * 0.24);
        }

        // Draw primary crisp glowing white dove
        const dynamicScale = d.scale * (0.72 + 0.34 * Math.sin(Math.min(1, t) * Math.PI * 0.78));
        drawGlowingDove(ctx, this.doveGlowSprite, d.x, d.y, d.angle, dynamicScale, d.wingPhase, alpha);
      }
    }

    ctx.restore();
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

    // 1. Deep background subtle ambient doves (rendered BEHIND galaxy & portrait)
    this.updateAndDrawAmbientDoves(ctx, dt);

    // 2. Subtle cosmic aura behind galaxy/portrait
    this.drawAmbientAura(ctx, glowBoost);

    const N = this.count;
    const proj = { x: 0, y: 0, w: 0, a: 0 };
    const isPureGalaxy =
      this.mode === 'ENTERING_GALAXY' || this.mode === 'GALAXY' || this.mode === 'SPINNING_UP';

    if (isPureGalaxy) {
      this.galaxyBucketCounts.fill(0);
    }

    if (this.mode === 'ENTERING_GALAXY') {
      const rawT = clamp((now - this.modeStartTime) / this.modeDuration, 0, 1);

      for (let i = 0; i < N; i++) {
        // Gentle staggered swirl inward while the glowing doves soar toward the center
        const localT = clamp((rawT - this.stagger[i] * 0.85) / (1 - this.stagger[i] * 0.85), 0, 1);
        const u = easeOutCubic(localT);
        this.computeGalaxyProjection(i, 1, cosTilt, sinTilt, fov, proj);

        const swirl = Math.sin(u * Math.PI) * this.arcAmp[i] * 0.9 * this.arcSign[i];
        this.curX[i] = this.snapX[i] + (proj.x - this.snapX[i]) * u + swirl * 0.45;
        this.curY[i] = this.snapY[i] + (proj.y - this.snapY[i]) * u - swirl * 0.25;
        this.curW[i] = this.snapW[i] + (proj.w - this.snapW[i]) * u;
        this.curA[i] = this.snapA[i] + (proj.a - this.snapA[i]) * u;
        this.curR[i] = this.gR[i];
        this.curG[i] = this.gG[i];
        this.curB[i] = this.gB[i];

        const ci = this.gColorIdx[i];
        this.galaxyBuckets[ci][this.galaxyBucketCounts[ci]++] = i;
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
        this.curR[i] = this.gR[i];
        this.curG[i] = this.gG[i];
        this.curB[i] = this.gB[i];

        const ci = this.gColorIdx[i];
        this.galaxyBuckets[ci][this.galaxyBucketCounts[ci]++] = i;
      }
    } else if (this.mode === 'MORPHING_TO_PORTRAIT') {
      const rawT = clamp((now - this.modeStartTime) / this.modeDuration, 0, 1);

      for (let i = 0; i < N; i++) {
        const delay = this.stagger[i];
        const localT = clamp((rawT - delay) / (1 - delay), 0, 1);
        const u = easeInOutCubic(localT);
        // Smooth bloom into rich photo RGB color as particles arrive
        const colorU = easeInOutCubic(clamp((localT - 0.08) / 0.92, 0, 1));

        const tx = this.portraitX + this.pNX[i] * this.portraitW;
        const ty = this.portraitY + this.pNY[i] * this.portraitH;
        const tw = this.pWidthFactor[i] * this.colStepPx;
        const ta = this.pAlpha[i];

        const dx = tx - this.snapX[i];
        const dy = ty - this.snapY[i];
        const dist = Math.sqrt(dx * dx + dy * dy) || 1;
        const perpX = (-dy / dist) * this.arcSign[i];
        const perpY = (dx / dist) * this.arcSign[i];
        const arc = Math.sin(u * Math.PI) * Math.min(this.arcAmp[i], dist * 0.24);

        this.curX[i] = this.snapX[i] + dx * u + perpX * arc;
        this.curY[i] = this.snapY[i] + dy * u + perpY * arc;
        this.curW[i] = this.snapW[i] + (tw - this.snapW[i]) * u;
        this.curA[i] = this.snapA[i] + (ta - this.snapA[i]) * u;

        // Smooth RGB lerp: cosmic stardust -> true photo color
        this.curR[i] = this.snapR[i] + (this.pR[i] - this.snapR[i]) * colorU;
        this.curG[i] = this.snapG[i] + (this.pG[i] - this.snapG[i]) * colorU;
        this.curB[i] = this.snapB[i] + (this.pB[i] - this.snapB[i]) * colorU;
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
          x += Math.sin(timeSec * 0.65 + this.twinklePhase[i]) * 3.5;
          y += Math.cos(timeSec * 0.55 + this.twinklePhase[i]) * 3.5;
        }

        if (dragNorm > 0.001) {
          const scatter = dragNorm * dragNorm * (14 + this.arcAmp[i] * 0.6);
          x += this.swipeDragX * 0.32 + dragDir * scatter * (0.4 + this.stagger[i] * 3);
          y += this.arcSign[i] * scatter * 0.26;
        }

        const wave = isHalo
          ? 0.55 + 0.45 * Math.sin(timeSec * this.twinkleSpeed[i] + this.twinklePhase[i])
          : 0.94 + 0.06 * Math.sin(timeSec * 1.7 + this.pNY[i] * 9 + this.twinklePhase[i] * 0.35);

        this.curX[i] = x;
        this.curY[i] = y;
        this.curW[i] = this.pWidthFactor[i] * this.colStepPx;
        this.curA[i] = clamp(this.pAlpha[i] * wave, 0.04, 1);
        this.curR[i] = this.pR[i];
        this.curG[i] = this.pG[i];
        this.curB[i] = this.pB[i];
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

        // Smooth RGB lerp: full photo color -> cosmic stardust tones
        this.curR[i] = this.snapR[i] + (this.gR[i] - this.snapR[i]) * u;
        this.curG[i] = this.snapG[i] + (this.gG[i] - this.snapG[i]) * u;
        this.curB[i] = this.snapB[i] + (this.gB[i] - this.snapB[i]) * u;
      }

      if (rawT >= 1 && this.modeResolve) {
        const done = this.modeResolve;
        this.modeResolve = null;
        done();
      }
    }

    // 3. High-Performance Horizontal-Dash Particle Pass
    ctx.save();

    if (isPureGalaxy) {
      // Ultra-fast bucketed cosmic stardust render (7 fillStyle switches total)
      const dashH = 1.38;
      ctx.globalCompositeOperation = 'lighter';

      for (let c = 0; c < this.galaxyPaletteLen; c++) {
        const count = this.galaxyBucketCounts[c];
        if (count === 0) continue;

        ctx.fillStyle = this.galaxyColorStrings[c];
        const list = this.galaxyBuckets[c];

        for (let j = 0; j < count; j++) {
          const idx = list[j];
          const a = this.curA[idx];
          if (a <= 0.02) continue;
          const w = this.curW[idx];
          ctx.globalAlpha = a;
          ctx.fillRect(this.curX[idx] - w * 0.5, this.curY[idx] - dashH * 0.5, w, dashH);
        }
      }
    } else {
      // Vivid full-color scanline portrait & smooth color-lerp morph render
      const isSettledPortrait = this.mode === 'PORTRAIT';
      const dashH = isSettledPortrait ? this.dashHeight : (this.dashHeight + 1.4) * 0.5;
      ctx.globalCompositeOperation = isSettledPortrait ? 'source-over' : 'screen';

      let lastColorKey = -1;

      for (let i = 0; i < N; i++) {
        const a = this.curA[i];
        if (a <= 0.02) continue;

        const r = this.curR[i] | 0;
        const g = this.curG[i] | 0;
        const b = this.curB[i] | 0;
        const key = ((r & 0xf8) << 7) | ((g & 0xf8) << 2) | ((b & 0xf8) >> 3);

        if (key !== lastColorKey) {
          ctx.fillStyle = this.getQuantizedRgbString(r, g, b);
          lastColorKey = key;
        }

        const w = this.curW[i];
        ctx.globalAlpha = a;
        ctx.fillRect(this.curX[i] - w * 0.5, this.curY[i] - dashH * 0.5, w, dashH);
      }
    }

    ctx.restore();

    // 4. Foreground Cinematic 2.5s Dove Burst + Soft-Pink Hearts + Wing Stardust
    this.updateAndDrawBurstEffects(ctx, now, dt);

    this.rafId = requestAnimationFrame(this.renderLoop);
  }

  drawAmbientAura(ctx, glowBoost) {
    const r =
      this.mode === 'PORTRAIT'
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

    const coreAlpha = this.mode === 'PORTRAIT' ? 0.095 : Math.min(0.24, 0.14 * glowBoost);
    grad.addColorStop(0, `rgba(142, 197, 252, ${coreAlpha.toFixed(3)})`);
    grad.addColorStop(0.45, `rgba(74, 127, 181, ${(coreAlpha * 0.42).toFixed(3)})`);
    grad.addColorStop(1, 'rgba(15, 23, 30, 0)');

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(this.stageCX, this.stageCY, r, 0, TWO_PI);
    ctx.fill();
  }

  /**
   * Builds a crisp high-resolution full-color offscreen canvas (1080x1440) of the current portrait (or galaxy).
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
      const sx = ((i * 397.3) % 1) * outW;
      const sy = ((i * 613.7 + 0.17) % 1) * outH;
      const sr = 0.8 + (i % 4) * 0.55;
      const tint = i % 5 === 0 ? '248, 224, 170' : '224, 242, 254';
      ctx.fillStyle = `rgba(${tint}, ${(0.15 + (i % 5) * 0.11).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(sx, sy, sr, 0, TWO_PI);
      ctx.fill();
    }

    const exportPortraitMode = this.mode === 'PORTRAIT' || this.mode === 'MORPHING_TO_PORTRAIT';

    if (exportPortraitMode && this.portraits.length > 0) {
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
      aura.addColorStop(0, 'rgba(142, 197, 252, 0.12)');
      aura.addColorStop(0.55, 'rgba(74, 127, 181, 0.045)');
      aura.addColorStop(1, 'rgba(15, 23, 30, 0)');
      ctx.fillStyle = aura;
      ctx.fillRect(0, 0, outW, outH);

      const cols = this.config.particles.scanlineCols || 60;
      const rows = this.config.particles.scanlineRows || 88;
      const stepX = pW / cols;
      const dashH = Math.max(3.4, (pH / rows) * 0.48);

      ctx.save();
      ctx.globalCompositeOperation = 'source-over';

      const N = this.count;
      for (let i = 0; i < N; i++) {
        const a = this.pAlpha[i];
        if (a <= 0.02) continue;

        const x = pX + this.pNX[i] * pW;
        const y = pY + this.pNY[i] * pH;
        const w = this.pWidthFactor[i] * stepX;

        ctx.fillStyle = `rgb(${this.pR[i]},${this.pG[i]},${this.pB[i]})`;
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
      // Export live 3D Spiral Galaxy in full cosmic stardust palette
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
      const dashH = Math.max(2.6, 1.38 * scaleFactor);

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

        ctx.fillStyle = `rgb(${this.gR[i]},${this.gG[i]},${this.gB[i]})`;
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
