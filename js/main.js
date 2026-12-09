import { CONFIG } from './config.js';
import { AudioController } from './audio.js';
import { LetterTypewriter } from './letter.js';
import { StarfieldRenderer, ParticleEngine } from './particleEngine.js';

/**
 * Strict Finite State Machine
 * INTRO -> ENVELOPE -> LETTER -> GALAXY <-> PORTRAIT
 */
const STATES = Object.freeze({
  INTRO: 'INTRO',
  ENVELOPE: 'ENVELOPE',
  LETTER: 'LETTER',
  GALAXY: 'GALAXY',
  PORTRAIT: 'PORTRAIT',
});

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

class RomanticGiftApp {
  constructor() {
    this.state = STATES.INTRO;
    this.isTransitioning = false;
    this.currentPhotoIndex = 0;
    this.toastTimerId = null;

    // Pointer / Touch Gesture State
    this.dragActive = false;
    this.dragSource = null; // 'touch' | 'mouse'
    this.dragStartX = 0;
    this.dragStartY = 0;
    this.dragLastX = 0;
    this.dragLastY = 0;
    this.dragTotalX = 0;
    this.dragTotalY = 0;

    this.dom = this.queryDom();
    this.applyConfigCopy();

    this.audio = new AudioController(CONFIG.audio, this.dom.audioToggle);
    this.starfield = new StarfieldRenderer(this.dom.starfieldCanvas, CONFIG.particles.starfieldCount);
    this.particles = new ParticleEngine(this.dom.particleCanvas, CONFIG);
    this.letter = new LetterTypewriter({
      cardEl: this.dom.letterCard,
      scrollEl: this.dom.letterScroll,
      titleEl: this.dom.letterTitle,
      bodyEl: this.dom.letterBody,
      signatureEl: this.dom.letterSignature,
      config: CONFIG.letter,
    });

    this.bindEvents();
    this.boot();
  }

  queryDom() {
    return {
      app: document.getElementById('app'),
      starfieldCanvas: document.getElementById('starfield-canvas'),
      particleCanvas: document.getElementById('particle-canvas'),
      audioToggle: document.getElementById('audio-toggle'),

      // Scene 1: Intro
      sceneIntro: document.getElementById('scene-intro'),
      introText: document.getElementById('intro-text'),

      // Scene 2: Envelope
      sceneEnvelope: document.getElementById('scene-envelope'),
      envelopeTrigger: document.getElementById('envelope-trigger'),
      envelope3D: document.getElementById('envelope-3d'),
      envelopeCaption: document.getElementById('envelope-caption'),

      // Scene 3: Letter
      sceneLetter: document.getElementById('scene-letter'),
      letterCard: document.getElementById('letter-card'),
      letterScroll: document.getElementById('letter-scroll'),
      letterTitle: document.getElementById('letter-title'),
      letterBody: document.getElementById('letter-body'),
      letterSignature: document.getElementById('letter-signature'),
      letterAction: document.getElementById('letter-action'),
      letterContinueBtn: document.getElementById('letter-continue-btn'),

      // Scene 4 & 5: Cosmos (Galaxy & Portrait)
      sceneCosmos: document.getElementById('scene-cosmos'),
      galaxyControls: document.getElementById('galaxy-controls'),
      galaxyTapBtn: document.getElementById('galaxy-tap-btn'),
      portraitCaption: document.getElementById('portrait-caption'),
      portraitName: document.getElementById('portrait-name'),
      portraitSubtitle: document.getElementById('portrait-subtitle'),
      portraitSwipeHint: document.getElementById('portrait-swipe-hint'),
      portraitCounter: document.getElementById('portrait-counter'),
      cosmosFooter: document.getElementById('cosmos-footer'),
      shareBtn: document.getElementById('share-btn'),
      saveBtn: document.getElementById('save-btn'),

      toast: document.getElementById('toast'),
    };
  }

  applyConfigCopy() {
    this.dom.introText.textContent = CONFIG.intro.text;
    this.dom.envelopeCaption.textContent = CONFIG.envelope.captionIdle;
    this.dom.letterContinueBtn.querySelector('span').textContent = CONFIG.letter.ctaText;
    this.dom.portraitName.textContent = CONFIG.cosmos.portraitName;
    this.dom.portraitSubtitle.textContent = CONFIG.cosmos.portraitSubtitle;
    this.dom.portraitSwipeHint.textContent = CONFIG.cosmos.swipeHint;
  }

  setState(nextState) {
    this.state = nextState;
    this.dom.app.dataset.state = nextState;
  }

  setSceneActive(sceneEl, active) {
    if (!sceneEl) return;
    sceneEl.classList.toggle('is-active', active);
    sceneEl.setAttribute('aria-hidden', String(!active));
  }

  async boot() {
    this.starfield.start();
    // Preload and pre-sample all portraits immediately during Intro/Envelope/Letter for zero morph lag
    this.particles.preloadPortraits();

    await this.runIntroSequence();
  }

  /* ========================================================================
     Scene 1: INTRO -> ENVELOPE
     ======================================================================== */
  async runIntroSequence() {
    this.isTransitioning = true;
    this.setState(STATES.INTRO);
    this.setSceneActive(this.dom.sceneIntro, true);

    await wait(CONFIG.intro.fadeInDelayMs);
    this.dom.sceneIntro.classList.add('is-showing');

    // Hold centered serif text for 2.2 seconds
    await wait(CONFIG.intro.holdDurationMs);

    this.dom.sceneIntro.classList.add('is-fading');
    await wait(CONFIG.intro.fadeOutDurationMs);

    this.setSceneActive(this.dom.sceneIntro, false);
    this.dom.sceneIntro.classList.remove('is-showing', 'is-fading');

    this.setState(STATES.ENVELOPE);
    this.setSceneActive(this.dom.sceneEnvelope, true);
    this.audio.showToggleButton();
    this.isTransitioning = false;
  }

  /* ========================================================================
     Scene 2: ENVELOPE -> LETTER
     ======================================================================== */
  async handleEnvelopeOpen() {
    if (this.state !== STATES.ENVELOPE || this.isTransitioning) {
      return;
    }

    this.isTransitioning = true;
    this.dom.envelopeTrigger.classList.add('is-opening');
    this.dom.envelopeTrigger.disabled = true;

    this.dom.envelopeCaption.textContent = CONFIG.envelope.captionOpening;
    this.dom.envelopeCaption.classList.add('is-opening');

    // Unlock background music (0 -> 0.45 over 2s) + play warm harp/chime envelope open SFX
    this.audio.unlockAndPlay();
    this.audio.playEnvelopeOpen();

    // 1. Wax seal dissolves
    this.dom.envelope3D.classList.add('is-unsealing');
    await wait(230);

    // 2. Top flap opens in 3D (rotateX 180deg)
    this.dom.envelope3D.classList.add('is-flap-open');
    await wait(340);

    // 3. Swap flap z-index behind letter as it crosses 90deg
    this.dom.envelope3D.classList.add('is-flap-behind');
    await wait(110);

    // 4. Folded cream letter slides upward out of the envelope
    this.dom.envelope3D.classList.add('is-letter-rising');
    await wait(640);

    // 5. Smoothly transition envelope out and unfold full letter card to center screen
    this.dom.sceneEnvelope.classList.add('is-exiting');
    await wait(440);

    this.setSceneActive(this.dom.sceneEnvelope, false);
    this.setState(STATES.LETTER);
    this.setSceneActive(this.dom.sceneLetter, true);
    this.isTransitioning = false;

    this.letter.start(() => {
      if (this.state === STATES.LETTER) {
        this.dom.letterAction.classList.add('is-visible');
      }
    });
  }

  /* ========================================================================
     Scene 3: LETTER -> GALAXY
     ======================================================================== */
  async handleLetterContinue() {
    if (this.state !== STATES.LETTER || this.isTransitioning) {
      return;
    }

    this.isTransitioning = true;
    this.letter.stop();
    this.dom.sceneLetter.classList.add('is-exiting');

    // Ensure audio context is active and play airy dove whoosh shimmer immediately
    this.audio.unlockAndPlay();
    this.audio.playDoveWhoosh();

    // Ensure all photos are preloaded & sampled before launching the doves into the galaxy
    await this.particles.preloadPortraits();

    // Reveal particle canvas immediately so the 2.5s glowing doves soar up as the letter dissolves
    this.dom.particleCanvas.classList.add('is-visible');
    const entrancePromise = this.particles.enterGalaxy();

    await wait(520);
    this.setSceneActive(this.dom.sceneLetter, false);
    this.setSceneActive(this.dom.sceneCosmos, true);
    this.setState(STATES.GALAXY);
    this.dom.cosmosFooter.classList.add('is-visible');

    await entrancePromise;
    this.isTransitioning = false;
    this.dom.galaxyControls.classList.add('is-visible');
  }

  /* ========================================================================
     Scene 4 <-> 5: GALAXY -> PORTRAIT
     ======================================================================== */
  async handleGalaxyReveal() {
    if (this.state !== STATES.GALAXY || this.isTransitioning) {
      return;
    }

    this.isTransitioning = true;
    this.endPointerDrag();
    this.dom.galaxyControls.classList.remove('is-visible');

    this.audio.unlockAndPlay();
    this.audio.playPortraitReveal();

    await this.particles.morphToPortrait(this.currentPhotoIndex);

    this.updatePortraitCounter();
    this.setState(STATES.PORTRAIT);
    this.dom.portraitCaption.classList.add('is-visible');
    this.isTransitioning = false;
  }

  /* ========================================================================
     Scene 5 -> 4: PORTRAIT -> GALAXY (Swipe Sideways)
     ======================================================================== */
  async handleReturnToGalaxy(swipeDirection = 1) {
    if (this.state !== STATES.PORTRAIT || this.isTransitioning) {
      return;
    }

    this.isTransitioning = true;
    this.endPointerDrag();
    this.dom.portraitCaption.classList.remove('is-visible');

    this.audio.playSwipeScatter();

    await this.particles.scatterToGalaxy(swipeDirection);

    const total = Math.max(1, this.particles.getPortraitCount());
    this.currentPhotoIndex = (this.currentPhotoIndex + 1) % total;

    this.setState(STATES.GALAXY);
    this.dom.galaxyControls.classList.add('is-visible');
    this.isTransitioning = false;
  }

  updatePortraitCounter() {
    const total = this.particles.getPortraitCount();
    if (total > 1) {
      this.dom.portraitCounter.textContent = `${this.currentPhotoIndex + 1} / ${total}`;
      this.dom.portraitCounter.hidden = false;
    } else {
      this.dom.portraitCounter.textContent = '';
      this.dom.portraitCounter.hidden = true;
    }
  }

  /* ========================================================================
     Touch & Mouse Gesture Physics (Galaxy Spin + Portrait Sideways Swipe)
     ======================================================================== */
  bindEvents() {
    this.dom.envelopeTrigger.addEventListener('click', () => this.handleEnvelopeOpen());
    this.dom.letterContinueBtn.addEventListener('click', () => this.handleLetterContinue());
    this.dom.galaxyTapBtn.addEventListener('click', () => this.handleGalaxyReveal());
    this.dom.shareBtn.addEventListener('click', () => this.handleShare());
    this.dom.saveBtn.addEventListener('click', () => this.handleSavePortrait());

    // Unlock background music & Web Audio on the very first tap anywhere (excluding mute button)
    const unlockOnFirstTap = (e) => {
      if (e.target && e.target.closest && e.target.closest('#audio-toggle')) {
        return;
      }
      this.audio.unlockAndPlay();
      document.removeEventListener('pointerdown', unlockOnFirstTap);
      document.removeEventListener('touchstart', unlockOnFirstTap);
    };
    document.addEventListener('pointerdown', unlockOnFirstTap, { passive: true });
    document.addEventListener('touchstart', unlockOnFirstTap, { passive: true });

    const canvas = this.dom.particleCanvas;

    // Touch events
    canvas.addEventListener(
      'touchstart',
      (e) => {
        if (e.touches.length !== 1) return;
        const touch = e.touches[0];
        this.startPointerDrag('touch', touch.clientX, touch.clientY);
      },
      { passive: true }
    );

    canvas.addEventListener(
      'touchmove',
      (e) => {
        if (!this.dragActive || this.dragSource !== 'touch' || e.touches.length !== 1) return;
        const touch = e.touches[0];
        e.preventDefault();
        this.movePointerDrag(touch.clientX, touch.clientY);
      },
      { passive: false }
    );

    canvas.addEventListener(
      'touchend',
      () => {
        if (this.dragSource === 'touch') {
          this.finishPointerDrag();
        }
      },
      { passive: true }
    );

    canvas.addEventListener(
      'touchcancel',
      () => {
        if (this.dragSource === 'touch') {
          this.endPointerDrag();
        }
      },
      { passive: true }
    );

    // Mouse events
    canvas.addEventListener('mousedown', (e) => {
      if (e.button !== 0) return;
      this.startPointerDrag('mouse', e.clientX, e.clientY);
    });

    window.addEventListener('mousemove', (e) => {
      if (!this.dragActive || this.dragSource !== 'mouse') return;
      this.movePointerDrag(e.clientX, e.clientY);
    });

    window.addEventListener('mouseup', () => {
      if (this.dragActive && this.dragSource === 'mouse') {
        this.finishPointerDrag();
      }
    });

    // Keyboard accessibility for returning from portrait to stars
    window.addEventListener('keydown', (e) => {
      if (this.state === STATES.PORTRAIT && !this.isTransitioning) {
        if (e.key === 'ArrowLeft') {
          this.handleReturnToGalaxy(-1);
        } else if (e.key === 'ArrowRight') {
          this.handleReturnToGalaxy(1);
        }
      }
    });

    // Clean window resize & mobile orientation handling
    let resizeRaf = null;
    const handleViewportResize = () => {
      if (resizeRaf !== null) {
        cancelAnimationFrame(resizeRaf);
      }
      resizeRaf = requestAnimationFrame(() => {
        resizeRaf = null;
        this.starfield.resize();
        this.particles.resize();
      });
    };

    window.addEventListener('resize', handleViewportResize, { passive: true });
    window.addEventListener(
      'orientationchange',
      () => {
        handleViewportResize();
        setTimeout(handleViewportResize, 180);
      },
      { passive: true }
    );
  }

  startPointerDrag(source, x, y) {
    if (this.isTransitioning) return;
    if (this.state !== STATES.GALAXY && this.state !== STATES.PORTRAIT) return;

    this.dragActive = true;
    this.dragSource = source;
    this.dragStartX = x;
    this.dragStartY = y;
    this.dragLastX = x;
    this.dragLastY = y;
    this.dragTotalX = 0;
    this.dragTotalY = 0;

    if (this.state === STATES.PORTRAIT) {
      this.particles.setPortraitDragging(true);
    }
  }

  movePointerDrag(x, y) {
    if (!this.dragActive || this.isTransitioning) return;

    const deltaX = x - this.dragLastX;
    const deltaY = y - this.dragLastY;
    this.dragLastX = x;
    this.dragLastY = y;
    this.dragTotalX = x - this.dragStartX;
    this.dragTotalY = y - this.dragStartY;

    if (this.state === STATES.GALAXY) {
      this.particles.applyGalaxyDrag(deltaX, deltaY);
      return;
    }

    if (this.state === STATES.PORTRAIT) {
      const absX = Math.abs(this.dragTotalX);
      const absY = Math.abs(this.dragTotalY);

      if (absX > absY * 0.75) {
        this.particles.setPortraitSwipePreview(this.dragTotalX);
      }

      // Trigger immediately on an unmistakable wide horizontal swipe (> 95px)
      if (absX > 95 && absX > absY * 1.2) {
        const dir = Math.sign(this.dragTotalX) || 1;
        this.handleReturnToGalaxy(dir);
      }
    }
  }

  finishPointerDrag() {
    if (!this.dragActive) return;

    const totalX = this.dragTotalX;
    const totalY = this.dragTotalY;
    const absX = Math.abs(totalX);
    const absY = Math.abs(totalY);

    if (
      this.state === STATES.PORTRAIT &&
      !this.isTransitioning &&
      absX > CONFIG.cosmos.swipeThresholdPx &&
      absX > absY * 1.1
    ) {
      const dir = Math.sign(totalX) || 1;
      this.handleReturnToGalaxy(dir);
      return;
    }

    this.endPointerDrag();
  }

  endPointerDrag() {
    this.dragActive = false;
    this.dragSource = null;
    this.particles.releaseGalaxyDrag();
    this.particles.setPortraitDragging(false);
    this.particles.resetPortraitSwipePreview();
  }

  /* ========================================================================
     Bottom Actions: Share & Save It
     ======================================================================== */
  async handleShare() {
    const shareUrl = window.location.href;
    const sharePayload = {
      title: CONFIG.cosmos.shareTitle,
      text: CONFIG.cosmos.shareText,
      url: shareUrl,
    };

    if (typeof navigator.share === 'function') {
      try {
        await navigator.share(sharePayload);
        return;
      } catch (err) {
        if (err && err.name === 'AbortError') {
          return;
        }
      }
    }

    // Clipboard fallback
    const copied = await this.copyTextToClipboard(shareUrl);
    this.showToast(copied ? 'Link copied ✨' : 'Unable to copy link');
  }

  async copyTextToClipboard(text) {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      try {
        await navigator.clipboard.writeText(text);
        return true;
      } catch {
        // Fall through to legacy textarea copy
      }
    }

    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.top = '-9999px';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return ok;
    } catch {
      return false;
    }
  }

  async handleSavePortrait() {
    try {
      const blob = await this.particles.exportHighResBlob();
      const link = document.createElement('a');
      link.download = CONFIG.cosmos.exportFilename;

      if (blob && typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
        const objectUrl = URL.createObjectURL(blob);
        link.href = objectUrl;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        setTimeout(() => URL.revokeObjectURL(objectUrl), 4000);
      } else {
        link.href = this.particles.exportHighResDataURL();
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
      }

      this.showToast(`Saved ${CONFIG.cosmos.exportFilename} ✨`);
    } catch {
      this.showToast('Could not save image');
    }
  }

  showToast(message) {
    const el = this.dom.toast;
    if (!el) return;

    el.textContent = message;
    el.classList.add('is-visible');

    if (this.toastTimerId !== null) {
      clearTimeout(this.toastTimerId);
    }

    this.toastTimerId = setTimeout(() => {
      el.classList.remove('is-visible');
      this.toastTimerId = null;
    }, 2200);
  }
}

document.addEventListener('DOMContentLoaded', () => {
  new RomanticGiftApp();
});
