// Short sounds, made in the browser with Web Audio, so there are no files. A browser
// that has no sound, or forbids it, leaves the game silent.
import { settings } from "../settings.ts";

export type Sound = keyof typeof settings.sounds.notes;

export function createSounds(): {
  unlock(): void;
  play(sound: Sound): void;
  /** How many sounds have been asked for, to tell whether a press made one. */
  readonly asked: number;
} {
  let context: AudioContext | null = null;
  let asked = 0;
  return {
    get asked() {
      return asked;
    },
    /** Browsers allow sound only after a click or tap, so call this on each one. */
    unlock() {
      try {
        context ??= new AudioContext();
        // Not only "suspended": an iPhone also says "interrupted", after a call.
        if (context.state !== "running" && context.state !== "closed") {
          context.resume().catch(() => {});
        }
      } catch {
        context = null;
      }
    },
    play(sound) {
      asked++;
      if (!context) return;
      try {
        for (const note of settings.sounds.notes[sound]) {
          const start = context.currentTime + note.at / 1000;
          const end = start + note.ms / 1000;
          const loud = settings.sounds.volume * ("loud" in note ? note.loud : 1);
          const tone = context.createOscillator();
          tone.type = "triangle";
          tone.frequency.value = note.frequency;
          // A soft start, and then it dies away.
          const volume = context.createGain();
          volume.gain.setValueAtTime(0.001, start);
          volume.gain.exponentialRampToValueAtTime(loud, start + 0.005);
          volume.gain.exponentialRampToValueAtTime(0.001, end);
          tone.connect(volume).connect(context.destination);
          tone.start(start);
          tone.stop(end);
        }
      } catch {
        // No sound is better than a game that stops.
      }
    },
  };
}
