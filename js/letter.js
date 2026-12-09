/**
 * Smooth Typewriter Animation Engine for the Handwritten Letter
 * - Grapheme-aware splitting prevents broken emoji surrogate pairs.
 * - Supports instant tap-to-complete without duplicate callbacks.
 * - Auto-scrolls gently on compact mobile screens unless the user scrolls manually.
 */

function splitGraphemes(text) {
  if (typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function') {
    const segmenter = new Intl.Segmenter('en', { granularity: 'grapheme' });
    return Array.from(segmenter.segment(text), (item) => item.segment);
  }
  return Array.from(text);
}

export class LetterTypewriter {
  constructor({ cardEl, scrollEl, titleEl, bodyEl, signatureEl, config }) {
    this.cardEl = cardEl;
    this.scrollEl = scrollEl;
    this.titleEl = titleEl;
    this.bodyEl = bodyEl;
    this.signatureEl = signatureEl;
    this.config = config;

    this.segments = [];
    this.segmentIndex = 0;
    this.charIndex = 0;
    this.timerId = null;
    this.isRunning = false;
    this.isCompleted = false;
    this.userScrolledUp = false;
    this.onCompleteCallback = null;

    this.handleCardTap = this.handleCardTap.bind(this);
    this.handleCardKeyDown = this.handleCardKeyDown.bind(this);
    this.handleScroll = this.handleScroll.bind(this);

    if (this.cardEl) {
      this.cardEl.addEventListener('click', this.handleCardTap);
      this.cardEl.addEventListener('keydown', this.handleCardKeyDown);
    }

    if (this.scrollEl) {
      this.scrollEl.addEventListener('scroll', this.handleScroll, { passive: true });
    }
  }

  /**
   * Builds DOM nodes and begins typing character-by-character.
   */
  start(onComplete) {
    this.stop();
    this.isCompleted = false;
    this.isRunning = true;
    this.userScrolledUp = false;
    this.onCompleteCallback = typeof onComplete === 'function' ? onComplete : null;

    this.titleEl.textContent = '';
    this.bodyEl.innerHTML = '';
    this.signatureEl.textContent = '';

    this.segments = [
      {
        el: this.titleEl,
        chars: splitGraphemes(this.config.title),
        fullText: this.config.title,
        afterPauseMs: 360,
        speedMultiplier: 1.12,
      },
    ];

    for (const paragraphText of this.config.paragraphs) {
      const p = document.createElement('p');
      p.className = 'letter-paragraph';
      this.bodyEl.appendChild(p);
      this.segments.push({
        el: p,
        chars: splitGraphemes(paragraphText),
        fullText: paragraphText,
        afterPauseMs: 340,
        speedMultiplier: 1,
      });
    }

    this.segments.push({
      el: this.signatureEl,
      chars: splitGraphemes(this.config.signature),
      fullText: this.config.signature,
      afterPauseMs: 200,
      speedMultiplier: 1.25,
    });

    this.segmentIndex = 0;
    this.charIndex = 0;

    if (this.scrollEl) {
      this.scrollEl.scrollTop = 0;
    }

    this.setCaretTarget(this.segments[0].el);
    this.scheduleNext(260);
  }

  stop() {
    if (this.timerId !== null) {
      clearTimeout(this.timerId);
      this.timerId = null;
    }
    this.isRunning = false;
    this.clearCaret();
  }

  /**
   * Immediately renders the entire letter and fires completion once.
   */
  completeImmediately() {
    if (this.isCompleted || !this.segments.length) {
      return;
    }

    this.stop();

    for (const segment of this.segments) {
      segment.el.textContent = segment.fullText;
    }

    this.finish();
  }

  handleCardTap() {
    if (this.isRunning && !this.isCompleted) {
      this.completeImmediately();
    }
  }

  handleCardKeyDown(event) {
    if ((event.key === 'Enter' || event.key === ' ') && this.isRunning && !this.isCompleted) {
      event.preventDefault();
      this.completeImmediately();
    }
  }

  handleScroll() {
    if (!this.scrollEl) return;
    const distanceFromBottom =
      this.scrollEl.scrollHeight - this.scrollEl.scrollTop - this.scrollEl.clientHeight;
    this.userScrolledUp = distanceFromBottom > 32;
  }

  scheduleNext(delayMs) {
    this.timerId = setTimeout(() => {
      this.timerId = null;
      this.tick();
    }, delayMs);
  }

  tick() {
    if (!this.isRunning || this.isCompleted) {
      return;
    }

    const current = this.segments[this.segmentIndex];
    if (!current) {
      this.finish();
      return;
    }

    if (this.charIndex < current.chars.length) {
      const char = current.chars[this.charIndex];
      current.el.textContent += char;
      this.charIndex += 1;

      this.keepInView();

      const delay = this.computeCharDelay(char, current.speedMultiplier);
      this.scheduleNext(delay);
      return;
    }

    // Move to next paragraph/block
    this.segmentIndex += 1;
    this.charIndex = 0;

    if (this.segmentIndex >= this.segments.length) {
      this.finish();
      return;
    }

    this.setCaretTarget(this.segments[this.segmentIndex].el);
    this.scheduleNext(current.afterPauseMs);
  }

  computeCharDelay(char, multiplier) {
    const base = (this.config.typeSpeedMs || 32) * multiplier;
    const jitter = (Math.random() - 0.5) * 10;

    if (char === '.' || char === '?' || char === '!') {
      return base + 175 + jitter;
    }
    if (char === '—' || char === '–') {
      return base + 145 + jitter;
    }
    if (char === ',' || char === ';') {
      return base + 95 + jitter;
    }
    if (char === ' ') {
      return Math.max(14, base * 0.65);
    }
    // Slight beat after emoji graphemes
    if (char.length > 1 || char.codePointAt(0) > 0x2600) {
      return base + 120;
    }

    return Math.max(16, base + jitter);
  }

  keepInView() {
    if (!this.scrollEl || this.userScrolledUp) return;
    if (this.scrollEl.scrollHeight > this.scrollEl.clientHeight) {
      this.scrollEl.scrollTop = this.scrollEl.scrollHeight;
    }
  }

  setCaretTarget(el) {
    this.clearCaret();
    if (el) {
      el.classList.add('typing-caret');
    }
  }

  clearCaret() {
    for (const segment of this.segments) {
      segment.el.classList.remove('typing-caret');
    }
  }

  finish() {
    if (this.isCompleted) return;
    this.isCompleted = true;
    this.isRunning = false;
    this.clearCaret();

    if (this.cardEl) {
      this.cardEl.style.cursor = 'default';
    }

    if (this.onCompleteCallback) {
      const cb = this.onCompleteCallback;
      this.onCompleteCallback = null;
      cb();
    }
  }
}
