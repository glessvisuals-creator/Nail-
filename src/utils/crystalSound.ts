// Procedural Web Audio API soft crystal click sound with zero external assets

let audioCtx: AudioContext | null = null;
let globalMuted = false;

export function detectDefaultMobileMute(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(max-width: 768px)').matches ||
    window.matchMedia('(pointer: coarse)').matches
  );
}

export function setCrystalSoundMuted(muted: boolean): void {
  globalMuted = muted;
}

export function playCrystalClick(): void {
  if (globalMuted || typeof window === 'undefined') return;

  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    if (!audioCtx) {
      audioCtx = new AudioCtx();
    }
    if (audioCtx.state === 'suspended') {
      void audioCtx.resume();
    }

    const now = audioCtx.currentTime;

    // Master envelope (subtle, airy luxury crystal tap)
    const masterGain = audioCtx.createGain();
    masterGain.gain.setValueAtTime(0.0001, now);
    masterGain.gain.exponentialRampToValueAtTime(0.045, now + 0.004);
    masterGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.068);
    masterGain.connect(audioCtx.destination);

    // Primary crystal glass harmonic
    const osc1 = audioCtx.createOscillator();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(2480, now);
    osc1.frequency.exponentialRampToValueAtTime(2290, now + 0.06);
    osc1.connect(masterGain);

    // Delicate upper overtone
    const overtoneGain = audioCtx.createGain();
    overtoneGain.gain.setValueAtTime(0.32, now);
    overtoneGain.connect(masterGain);

    const osc2 = audioCtx.createOscillator();
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(4220, now);
    osc2.frequency.exponentialRampToValueAtTime(3860, now + 0.045);
    osc2.connect(overtoneGain);

    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + 0.072);
    osc2.stop(now + 0.055);
  } catch {
    // Gracefully ignore audio errors in restricted browser environments
  }
}
