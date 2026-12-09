/**
 * Hybrid Audio Engine: Background Music (./audio/music.mp3) + Web Audio API Magical SFX
 * - Unlocks cleanly on the first user gesture for iOS Safari & Android Chrome autoplay rules.
 * - Background music loops seamlessly and fades 0 -> 0.45 over 2 seconds; fails silently if missing.
 * - Synthesizes ethereal cosmic SFX (zero external audio files required):
 *     - playEnvelopeOpen(): warm harp/chime arpeggio
 *     - playDoveWhoosh(): airy cosmic shimmer & breeze whoosh
 *     - playPortraitReveal(): magical soft bell chord swell
 *     - playSwipeScatter(): light stardust sprinkle
 * - Top-right floating Mute/Unmute button controls both music and SFX together.
 */
export class AudioController {
  constructor(audioConfig, toggleButton) {
    this.config = audioConfig || {};
    this.toggleButton = toggleButton;

    // Background HTML5 Audio element
    this.musicEl = null;
    this.musicStarted = false;
    this.musicStarting = false;
    this.musicFailed = false;
    this.fadeRafId = null;

    // Web Audio API synthesizer graph
    this.ctx = null;
    this.masterSfxGain = null;
    this.sfxDryGain = null;
    this.sfxEchoSend = null;
    this.noiseBuffer = null;

    // Unified mute state for music + SFX
    this.isMuted = false;
    this.hasUnlocked = false;

    if (this.toggleButton) {
      this.toggleButton.hidden = true;
      this.toggleButton.addEventListener('click', (e) => {
        e.stopPropagation();
        this.toggleMute();
      });
    }
  }

  /**
   * Reveals the floating top-right Mute/Unmute button right after INTRO finishes.
   */
  showToggleButton() {
    if (!this.toggleButton) return;
    this.toggleButton.hidden = false;
    this.updateToggleUI();
    requestAnimationFrame(() => {
      this.toggleButton.classList.add('is-visible');
    });
  }

  /**
   * Ensures Web Audio context exists and is resumed inside a user gesture.
   */
  ensureAudioContext() {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;

    if (!this.ctx) {
      try {
        this.ctx = new AudioCtx();

        // Master SFX gain controlled by Mute/Unmute
        this.masterSfxGain = this.ctx.createGain();
        const targetGain = this.isMuted ? 0 : (this.config.sfxMasterVolume ?? 0.55);
        this.masterSfxGain.gain.setValueAtTime(targetGain, this.ctx.currentTime);
        this.masterSfxGain.connect(this.ctx.destination);

        // Dry path
        this.sfxDryGain = this.ctx.createGain();
        this.sfxDryGain.gain.setValueAtTime(0.88, this.ctx.currentTime);
        this.sfxDryGain.connect(this.masterSfxGain);

        // Lightweight dreamy cosmic shimmer delay tail
        const delay = this.ctx.createDelay(1.0);
        delay.delayTime.setValueAtTime(0.26, this.ctx.currentTime);

        const feedback = this.ctx.createGain();
        feedback.gain.setValueAtTime(0.32, this.ctx.currentTime);

        const dampFilter = this.ctx.createBiquadFilter();
        dampFilter.type = 'lowpass';
        dampFilter.frequency.setValueAtTime(2800, this.ctx.currentTime);

        const wetGain = this.ctx.createGain();
        wetGain.gain.setValueAtTime(0.34, this.ctx.currentTime);

        this.sfxEchoSend = this.ctx.createGain();
        this.sfxEchoSend.gain.setValueAtTime(0.65, this.ctx.currentTime);

        this.sfxEchoSend.connect(delay);
        delay.connect(dampFilter);
        dampFilter.connect(feedback);
        feedback.connect(delay);
        dampFilter.connect(wetGain);
        wetGain.connect(this.masterSfxGain);

        this.noiseBuffer = this.createSoftNoiseBuffer(this.ctx, 2.4);
      } catch {
        this.ctx = null;
        return null;
      }
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }

    return this.ctx;
  }

  /**
   * Generates a gentle pink-tinted noise buffer for airy dove-wing whooshes.
   */
  createSoftNoiseBuffer(ctx, durationSec) {
    const sampleRate = ctx.sampleRate;
    const length = Math.floor(sampleRate * durationSec);
    const buffer = ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);

    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.950 * b2 + white * 0.048;
      data[i] = (b0 + b1 + b2 + white * 0.06) * 0.8;
    }
    return buffer;
  }

  /**
   * Called on the user's first tap/interaction to unlock Web Audio & fade in ./audio/music.mp3.
   */
  unlockAndPlay() {
    this.hasUnlocked = true;
    this.ensureAudioContext();
    this.startBackgroundMusic();
  }

  startBackgroundMusic() {
    if (
      !this.config.enabled ||
      !this.config.src ||
      this.musicFailed ||
      this.musicStarted ||
      this.musicStarting
    ) {
      return;
    }

    if (!this.musicEl) {
      const audio = new Audio();
      audio.loop = true;
      audio.preload = 'auto';
      audio.volume = 0;
      audio.muted = this.isMuted;

      audio.addEventListener(
        'error',
        () => {
          this.handleMusicUnavailable();
        },
        { once: true }
      );

      audio.src = this.config.src;
      this.musicEl = audio;
    }

    this.musicStarting = true;
    const playPromise = this.musicEl.play();
    if (playPromise && typeof playPromise.then === 'function') {
      playPromise
        .then(() => {
          this.musicStarting = false;
          this.musicStarted = true;
          if (!this.isMuted) {
            this.fadeMusicTo(
              this.config.targetVolume ?? 0.45,
              this.config.fadeDurationMs ?? 2000
            );
          }
        })
        .catch(() => {
          this.musicStarting = false;
          // Silently ignore if missing or browser declined playback
        });
    } else {
      this.musicStarting = false;
      this.musicStarted = true;
      if (!this.isMuted) {
        this.fadeMusicTo(
          this.config.targetVolume ?? 0.45,
          this.config.fadeDurationMs ?? 2000
        );
      }
    }
  }

  toggleMute() {
    this.isMuted = !this.isMuted;
    this.updateToggleUI();

    // Unlock audio cleanly if user clicked the audio toggle as their first gesture
    if (!this.hasUnlocked && !this.isMuted) {
      this.unlockAndPlay();
    }

    // Update Web Audio API master SFX gain smoothly
    if (this.ctx && this.masterSfxGain) {
      const now = this.ctx.currentTime;
      const targetSfx = this.isMuted ? 0 : (this.config.sfxMasterVolume ?? 0.55);
      this.masterSfxGain.gain.cancelScheduledValues(now);
      this.masterSfxGain.gain.setTargetAtTime(targetSfx, now, 0.04);
    }

    // Update HTML5 background music smoothly
    if (this.musicEl && !this.musicFailed) {
      if (this.isMuted) {
        this.fadeMusicTo(0, 280, () => {
          if (this.isMuted && this.musicEl) {
            this.musicEl.muted = true;
          }
        });
      } else {
        this.musicEl.muted = false;
        if (this.musicEl.paused) {
          this.musicEl
            .play()
            .then(() => {
              this.musicStarted = true;
              this.fadeMusicTo(this.config.targetVolume ?? 0.45, 500);
            })
            .catch(() => {});
        } else {
          this.fadeMusicTo(this.config.targetVolume ?? 0.45, 450);
        }
      }
    }
  }

  fadeMusicTo(targetVolume, durationMs, onDone) {
    if (!this.musicEl || this.musicFailed) return;

    if (this.fadeRafId !== null) {
      cancelAnimationFrame(this.fadeRafId);
      this.fadeRafId = null;
    }

    const startVolume = this.musicEl.volume;
    const clampedTarget = Math.max(0, Math.min(1, targetVolume));
    const duration = Math.max(1, durationMs);
    const startTime = performance.now();

    const step = (now) => {
      if (!this.musicEl || this.musicFailed) return;
      const t = Math.min(1, (now - startTime) / duration);
      const eased = 1 - Math.pow(1 - t, 2.4);
      this.musicEl.volume = Math.max(
        0,
        Math.min(1, startVolume + (clampedTarget - startVolume) * eased)
      );

      if (t < 1) {
        this.fadeRafId = requestAnimationFrame(step);
      } else {
        this.fadeRafId = null;
        if (typeof onDone === 'function') {
          onDone();
        }
      }
    };

    this.fadeRafId = requestAnimationFrame(step);
  }

  updateToggleUI() {
    if (!this.toggleButton) return;
    this.toggleButton.classList.toggle('is-muted', this.isMuted);
    this.toggleButton.setAttribute('aria-pressed', String(this.isMuted));
    this.toggleButton.setAttribute(
      'aria-label',
      this.isMuted ? 'Unmute audio and sound effects' : 'Mute audio and sound effects'
    );
    this.toggleButton.setAttribute('title', this.isMuted ? 'Unmute sound' : 'Mute sound');
  }

  handleMusicUnavailable() {
    this.musicFailed = true;
    this.musicStarted = false;
    this.musicStarting = false;
    if (this.fadeRafId !== null) {
      cancelAnimationFrame(this.fadeRafId);
      this.fadeRafId = null;
    }
    if (this.musicEl) {
      try {
        this.musicEl.pause();
      } catch {
        // ignore
      }
      this.musicEl = null;
    }
    // Keep toggle button visible because Web Audio API SFX still remain active
  }

  /* ========================================================================
     Synthesized Magical Sound Effects (Web Audio API)
     Harmonized in dreamy D Major 9 for seamless pairing with romantic music
     ======================================================================== */

  /**
   * Helper: Plays a single warm bell/harp voice with gentle shimmer overtone.
   */
  scheduleTone({ freq, startTime, duration, peakGain, type = 'sine', attack = 0.015, shimmer = 0.2 }) {
    if (!this.ctx || !this.sfxDryGain) return;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);

    gain.gain.setValueAtTime(0.0001, startTime);
    gain.gain.linearRampToValueAtTime(peakGain, startTime + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc.connect(gain);
    gain.connect(this.sfxDryGain);
    if (this.sfxEchoSend) {
      gain.connect(this.sfxEchoSend);
    }

    osc.start(startTime);
    osc.stop(startTime + duration + 0.04);

    if (shimmer > 0) {
      const overtone = this.ctx.createOscillator();
      const overGain = this.ctx.createGain();
      overtone.type = 'sine';
      overtone.frequency.setValueAtTime(freq * 2, startTime);

      overGain.gain.setValueAtTime(0.0001, startTime);
      overGain.gain.linearRampToValueAtTime(peakGain * shimmer, startTime + attack * 0.8);
      overGain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration * 0.58);

      overtone.connect(overGain);
      overGain.connect(this.sfxDryGain);
      overtone.start(startTime);
      overtone.stop(startTime + duration * 0.62);
    }
  }

  /**
   * 1. Soft warm harp/chime arpeggio when opening the wax seal & envelope.
   */
  playEnvelopeOpen() {
    if (this.isMuted) return;
    const ctx = this.ensureAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime + 0.02;
    // Warm Dmaj9 ascending harp arpeggio (D4, F#4, A4, C#5, E5, A5)
    const notes = [293.66, 369.99, 440.0, 554.37, 659.25, 880.0];

    notes.forEach((freq, idx) => {
      this.scheduleTone({
        freq,
        startTime: now + idx * 0.088,
        duration: 1.35 + idx * 0.1,
        peakGain: 0.095 - idx * 0.008,
        type: idx < 3 ? 'triangle' : 'sine',
        attack: 0.012,
        shimmer: 0.24,
      });
    });
  }

  /**
   * 2. Airy, gentle cosmic shimmer & wing-breeze whoosh as the doves fly up into the galaxy.
   */
  playDoveWhoosh() {
    if (this.isMuted) return;
    const ctx = this.ensureAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime + 0.01;

    // Soft swept airy whoosh (filtered pink noise)
    if (this.noiseBuffer) {
      const noise = ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.Q.setValueAtTime(1.8, now);
      filter.frequency.setValueAtTime(360, now);
      filter.frequency.exponentialRampToValueAtTime(1750, now + 0.85);
      filter.frequency.exponentialRampToValueAtTime(640, now + 2.15);

      const env = ctx.createGain();
      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(0.11, now + 0.55);
      env.gain.exponentialRampToValueAtTime(0.0001, now + 2.25);

      noise.connect(filter);
      filter.connect(env);
      env.connect(this.sfxDryGain);
      if (this.sfxEchoSend) env.connect(this.sfxEchoSend);

      noise.start(now);
      noise.stop(now + 2.3);
    }

    // Rising airy stardust chime trail synchronized with dove wings
    const shimmerNotes = [587.33, 739.99, 880.0, 987.77, 1174.66, 1318.51, 1479.98, 1760.0];
    shimmerNotes.forEach((freq, i) => {
      this.scheduleTone({
        freq,
        startTime: now + 0.12 + i * 0.135,
        duration: 1.05,
        peakGain: 0.048,
        type: 'sine',
        attack: 0.03,
        shimmer: 0.18,
      });
    });
  }

  /**
   * 3. Magical soft bell chord swell when Tap! morphs the galaxy into the full-color portrait.
   */
  playPortraitReveal() {
    if (this.isMuted) return;
    const ctx = this.ensureAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime + 0.02;

    // Gentle rising cosmic swell pad across spin-up (1.1s) into portrait bloom
    const swellNotes = [293.66, 440.0, 587.33, 739.99];
    swellNotes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.048 - i * 0.006, now + 1.08);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 2.75);

      osc.connect(gain);
      gain.connect(this.sfxDryGain);
      if (this.sfxEchoSend) gain.connect(this.sfxEchoSend);

      osc.start(now);
      osc.stop(now + 2.8);
    });

    // Crystalline bell chord blossom timed right as portrait crystallizes
    const bellBloomStart = now + 0.92;
    const bellChord = [587.33, 659.25, 739.99, 880.0, 1174.66, 1479.98];
    bellChord.forEach((freq, idx) => {
      this.scheduleTone({
        freq,
        startTime: bellBloomStart + idx * 0.072,
        duration: 1.85,
        peakGain: 0.064 - idx * 0.005,
        type: 'sine',
        attack: 0.018,
        shimmer: 0.34,
      });
    });
  }

  /**
   * 4. Light stardust sprinkle when swiping the portrait back into stars.
   */
  playSwipeScatter() {
    if (this.isMuted) return;
    const ctx = this.ensureAudioContext();
    if (!ctx) return;

    const now = ctx.currentTime + 0.01;

    // Delicate airy brush
    if (this.noiseBuffer) {
      const noise = ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;

      const filter = ctx.createBiquadFilter();
      filter.type = 'highpass';
      filter.frequency.setValueAtTime(2200, now);

      const env = ctx.createGain();
      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(0.045, now + 0.08);
      env.gain.exponentialRampToValueAtTime(0.0001, now + 0.62);

      noise.connect(filter);
      filter.connect(env);
      env.connect(this.sfxDryGain);

      noise.start(now);
      noise.stop(now + 0.68);
    }

    // Sparkling stardust sprinkle chimes
    const sprinkle = [1760.0, 1479.98, 1318.51, 1174.66, 987.77, 1318.51, 1975.53];
    sprinkle.forEach((freq, idx) => {
      this.scheduleTone({
        freq: freq * (0.996 + Math.random() * 0.008),
        startTime: now + idx * 0.052,
        duration: 0.62,
        peakGain: 0.045,
        type: 'sine',
        attack: 0.008,
        shimmer: 0.25,
      });
    });
  }
}
