/**
 * Application Configuration
 * Strictly relative paths ensure identical behavior on localhost and GitHub Pages subpaths.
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

  // Background music + synthesized Web Audio API sound effects
  audio: {
    enabled: true,
    src: './audio/music.mp3',
    targetVolume: 0.45,
    fadeDurationMs: 2000,
    sfxMasterVolume: 0.55,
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
    morphToPortraitDurationMs: 1500,
    scatterToGalaxyDurationMs: 1150,
    doveTransitionDurationMs: 2500,
    galaxyEntranceDurationMs: 2350,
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
    burstDoveCount: 10,
    burstHeartCount: 16,
    ambientDoveCount: 3,
    // Vibrance & brightness boost so photo colors bloom vividly on #0f171e
    portraitVibranceBoost: 0.18,
    portraitBrightnessBoost: 1.15,
    // Cosmic stardust RGB colors for GALAXY state: soft white, pale sky-blue (#8ec5fc), warm gold
    galaxyColors: [
      [114, 174, 232], // twilight sky-blue
      [142, 197, 252], // pale sky-blue #8ec5fc
      [194, 226, 255], // luminous ice-blue
      [234, 245, 255], // stardust soft white
      [255, 252, 245], // warm starlight white
      [248, 218, 154], // warm cosmic gold
      [255, 233, 186], // pale champagne gold
    ],
  },
});
