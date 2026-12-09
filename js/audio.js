/**
 * Optional Subtle Ambient Audio Controller
 * - Unlocked on the first user gesture (envelope tap) to satisfy iOS/Android autoplay rules.
 * - Produces zero network requests and zero console errors when audio is disabled or absent.
 */
export class AudioController {
  constructor(audioConfig, toggleButton) {
    this.config = audioConfig || {};
    this.toggleButton = toggleButton;
    this.audio = null;
    this.isAvailable = false;
    this.isMuted = false;
    this.fadeRafId = null;

    if (this.toggleButton) {
      this.toggleButton.hidden = true;
      this.toggleButton.addEventListener('click', () => this.toggleMute());
    }
  }

  /**
   * Called inside a direct user interaction (e.g., tapping the envelope).
   * Safely initializes and gently fades in audio only if configured & valid.
   */
  unlockAndPlay() {
    if (!this.config.enabled || !this.config.src) {
      return;
    }

    if (!this.audio) {
      this.audio = new Audio();
      this.audio.loop = true;
      this.audio.preload = 'auto';
      this.audio.volume = 0;

      this.audio.addEventListener(
        'error',
        () => {
          this.handleUnavailable();
        },
        { once: true }
      );

      this.audio.src = this.config.src;
    }

    const playPromise = this.audio.play();
    if (playPromise && typeof playPromise.then === 'function') {
      playPromise
        .then(() => {
          this.isAvailable = true;
          this.showToggleButton();
          this.fadeTo(this.isMuted ? 0 : (this.config.targetVolume ?? 0.34), this.config.fadeDurationMs ?? 2400);
        })
        .catch(() => {
          this.handleUnavailable();
        });
    } else {
      this.isAvailable = true;
      this.showToggleButton();
      this.fadeTo(this.isMuted ? 0 : (this.config.targetVolume ?? 0.34), this.config.fadeDurationMs ?? 2400);
    }
  }

  toggleMute() {
    if (!this.audio || !this.isAvailable) {
      return;
    }

    this.isMuted = !this.isMuted;
    this.updateToggleUI();

    if (this.isMuted) {
      this.fadeTo(0, 320, () => {
        if (this.isMuted && this.audio) {
          this.audio.muted = true;
        }
      });
    } else {
      this.audio.muted = false;
      if (this.audio.paused) {
        this.audio.play().catch(() => {});
      }
      this.fadeTo(this.config.targetVolume ?? 0.34, 480);
    }
  }

  fadeTo(targetVolume, durationMs, onDone) {
    if (!this.audio) return;

    if (this.fadeRafId) {
      cancelAnimationFrame(this.fadeRafId);
      this.fadeRafId = null;
    }

    const startVolume = this.audio.volume;
    const clampedTarget = Math.max(0, Math.min(1, targetVolume));
    const duration = Math.max(1, durationMs);
    const startTime = performance.now();

    const step = (now) => {
      if (!this.audio) return;
      const t = Math.min(1, (now - startTime) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      this.audio.volume = Math.max(0, Math.min(1, startVolume + (clampedTarget - startVolume) * eased));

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

  showToggleButton() {
    if (!this.toggleButton) return;
    this.toggleButton.hidden = false;
    this.updateToggleUI();
    requestAnimationFrame(() => {
      this.toggleButton.classList.add('is-visible');
    });
  }

  updateToggleUI() {
    if (!this.toggleButton) return;
    this.toggleButton.classList.toggle('is-muted', this.isMuted);
    this.toggleButton.setAttribute('aria-pressed', String(this.isMuted));
    this.toggleButton.setAttribute(
      'aria-label',
      this.isMuted ? 'Unmute background music' : 'Mute background music'
    );
  }

  handleUnavailable() {
    this.isAvailable = false;
    if (this.fadeRafId) {
      cancelAnimationFrame(this.fadeRafId);
      this.fadeRafId = null;
    }
    if (this.audio) {
      this.audio.pause();
      this.audio = null;
    }
    if (this.toggleButton) {
      this.toggleButton.classList.remove('is-visible');
      this.toggleButton.hidden = true;
    }
  }
}
