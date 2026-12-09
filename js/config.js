/**
 * Application Configuration
 * Relative paths ensure identical behavior on localhost and GitHub Pages subpaths.
 */
export const CONFIG = Object.freeze({
  recipient: 'Sevara',
  sender: 'Azizjon',

  // Auto-discovered from ./images/
  images: [
    './images/photo_2026-12-09_21-48-44.jpg',
    './images/photo_2026-12-09_21-48-58.jpg',
    './images/photo_2026-12-09_21-49-03.jpg',
  ],

  // Optional background audio.
  // Verified ./audio/music.mp3 does not currently exist; keep enabled: false to avoid 404 console errors.
  // If you add ./audio/music.mp3 later, set enabled: true.
  audio: {
    enabled: false,
    src: './audio/music.mp3',
    targetVolume: 0.34,
    fadeDurationMs: 2400,
  },

  intro: {
    text: 'something for you, Sevara ✨',
    fadeInDelayMs: 140,
    holdDurationMs: 2200,
    fadeOutDurationMs: 820,
  },

  envelope: {
    captionIdle: 'open me',
    captionOpening: 'opening...',
  },

  letter: {
    title: 'Sevara, this is for you',
    paragraphs: [
      'Remember how in The Little Prince, out of all the roses in the world, only one is truly special to him? 🌹',
      'It didn’t happen all at once — maybe somewhere between 101 certificates, your "miyyamda majlis" moments, and those wedding photos, I realized my planet already had its rose all along.',
      'I admire your goals, your honesty, and your dream of studying abroad. No rush, no pressure — I just wanted you to have something small that stays.',
      'Tap below ✨ This is you, the way I see you.',
    ],
    signature: 'yours, Azizjon 💙',
    ctaText: 'tap if you want to see ✨',
    typeSpeedMs: 32,
  },

  cosmos: {
    portraitName: 'Sevara',
    portraitSubtitle: "my planet's rose 🌹",
    swipeHint: 'swipe sideways to turn back into stars',
    swipeThresholdPx: 50,
    spinAccelerateDurationMs: 1100,
    morphToPortraitDurationMs: 1450,
    scatterToGalaxyDurationMs: 1150,
    galaxyEntranceDurationMs: 1250,
    exportFilename: 'for-sevara.png',
    shareTitle: 'For Sevara ✨',
    shareText: 'Something small that stays — for Sevara 💙',
  },

  particles: {
    count: 4400,
    starfieldCount: 96,
    sampleWidth: 240,
    sampleHeight: 320,
    scanlineRows: 88,
    scanlineCols: 60,
    palette: [
      '#5d94cc',
      '#7cb4ea',
      '#8ec5fc',
      '#b6dcfe',
      '#d5ecff',
      '#e0f2fe',
      '#f4faff',
    ],
  },
});
