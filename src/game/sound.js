// Hit and miss sounds, generated in code.
const SOUNDS = { hit: ['sine', 880, 0.06], miss: ['triangle', 170, 0.09] };

export function createSound() {
  let context = null;
  return {
    /** Call from a click or key press, which browsers require before audio can start. */
    unlock() {
      context ??= new AudioContext();
      if (context.state === 'suspended') void context.resume();
    },
    play(kind, volume) {
      if (!context || !volume) return;
      const [type, frequency, seconds] = SOUNDS[kind];
      const now = context.currentTime;
      const tone = context.createOscillator();
      const gain = context.createGain();
      tone.type = type;
      tone.frequency.value = frequency;
      gain.gain.setValueAtTime(volume * 0.4, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + seconds);
      tone.connect(gain).connect(context.destination);
      tone.start(now);
      tone.stop(now + seconds);
    },
  };
}
