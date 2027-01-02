// Short sounds, made in the browser with Web Audio, so there are no files. A browser
// that has no sound, or forbids it, leaves the game silent.
import { settings } from "../settings.ts";

export type SoundSet = keyof typeof settings.sounds.sets;
export type Sound = keyof typeof settings.sounds.sets.tones.notes;

/** Rises fast from silence, and then dies away. */
function envelope(
  context: AudioContext,
  out: AudioNode,
  start: number,
  end: number,
  volume: number,
): GainNode {
  const gain = context.createGain();
  gain.gain.setValueAtTime(0.001, start);
  gain.gain.exponentialRampToValueAtTime(volume, start + 0.005);
  gain.gain.exponentialRampToValueAtTime(0.001, end);
  gain.connect(out);
  return gain;
}

/** A very short burst of noise around one pitch, as when wood hits wood. */
function click(
  context: AudioContext,
  out: AudioNode,
  start: number,
  frequency: number,
  { ms, sharp, volume }: { ms: number; sharp: number; volume: number },
): void {
  const length = Math.ceil((context.sampleRate * ms) / 1000);
  const buffer = context.createBuffer(1, length, context.sampleRate);
  const samples = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) samples[i] = Math.random() * 2 - 1;
  const source = context.createBufferSource();
  source.buffer = buffer;
  const filter = context.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.value = frequency;
  filter.Q.value = sharp;
  const end = start + ms / 1000;
  source.connect(filter).connect(envelope(context, out, start, end, volume));
  source.start(start);
}

export function createSounds(): {
  unlock(): void;
  play(sound: Sound): void;
  /** The sound set used from now on. */
  use(set: SoundSet): void;
  /** Plays a move, a capture, a check and the end, one after another. */
  preview(): void;
} {
  let context: AudioContext | null = null;
  let chosen: SoundSet = "tones";
  /** What the preview plays into, so that a new one can silence the one before. */
  let previewing: GainNode | null = null;

  function sound(
    context: AudioContext,
    out: AudioNode,
    name: Sound,
    delayMs: number,
  ): void {
    const { wave, partials, click: knock, notes } = settings.sounds.sets[chosen];
    const { volume } = settings.sounds;
    for (const note of notes[name]) {
      const start = context.currentTime + (delayMs + note.at) / 1000;
      const end = start + note.ms / 1000;
      for (const [times, loud] of partials) {
        const tone = context.createOscillator();
        tone.type = wave;
        tone.frequency.value = note.frequency * (times as number);
        tone.connect(envelope(context, out, start, end, volume * (loud as number)));
        tone.start(start);
        tone.stop(end);
      }
      if (knock) {
        click(context, out, start, note.frequency * knock.ratio, {
          ...knock,
          volume: volume * knock.volume,
        });
      }
    }
  }

  return {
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
    play(name) {
      if (!context) return;
      try {
        sound(context, context.destination, name, 0);
      } catch {
        // No sound is better than a game that stops.
      }
    },
    use(set) {
      chosen = set;
    },
    preview() {
      if (!context) return;
      try {
        previewing?.disconnect();
        previewing = context.createGain();
        previewing.connect(context.destination);
        const all: Sound[] = ["move", "capture", "check", "end"];
        for (const [i, name] of all.entries()) {
          sound(context, previewing, name, i * settings.sounds.previewGapMs);
        }
      } catch {
        // As above.
      }
    },
  };
}
