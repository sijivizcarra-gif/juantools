// Iisang Pomodoro timer para sa buong app: iisang state at iisang interval.
import { useSyncExternalStore } from 'react';

export const modes = [['Pomodoro', 25], ['Long', 15], ['Short', 5]] as const;
export const tones = { bell: [880, 1320, 880], chime: [523, 659, 784, 1047], digital: [1000, 1000, 1000] } as const;
export type Tone = keyof typeof tones;
const KEY = 'juantools-timer', SOUND = 'juantools-sound';
type State = { mode: number; left: number; end: number; tone: Tone; notice: string };

const read = (key: string) => { try { return JSON.parse(localStorage.getItem(key) ?? 'null'); } catch { return null; } };
const write = (key: string, v: unknown) => { try { localStorage.setItem(key, JSON.stringify(v)); } catch { /* walang storage */ } };
const loadTimer = () => {
  const t = read(KEY);
  if (!(t && modes[t.mode] && Number.isFinite(t.left) && Number.isFinite(t.end))) return { mode: 0, left: 25 * 60, end: 0 };
  const total = modes[t.mode as number][1] * 60;
  // Ayusin ang lumang save na hindi tugma sa mode (hal. Short pero 15:00).
  const stale = !t.end && (t.left > total || modes.some(([, m]) => m * 60 === t.left));
  return { mode: t.mode as number, left: stale ? total : t.left as number, end: t.end as number };
};
const sound = read(SOUND);
let state: State = { ...loadTimer(), tone: sound?.tone in tones ? sound.tone : 'bell', notice: '' };
const subs = new Set<() => void>();
const set = (part: Partial<State>) => {
  state = { ...state, ...part };
  write(KEY, { mode: state.mode, left: state.left, end: state.end });
  write(SOUND, { tone: state.tone });
  subs.forEach(f => f());
};

let audio: AudioContext | undefined;
/** Dapat tawagin mula sa pindot ng user, kung hindi ay haharangin ng browser ang tunog. */
const unlock = () => { try { audio ??= new AudioContext(); void audio.resume(); } catch { /* walang audio */ } };
/** Gawang tunog (walang audio file). Mas mababa ang tono kapag break ang natapos. */
export function play(tone: Tone, isBreak = false) {
  unlock();
  if (!audio) return;
  tones[tone].forEach((f, i) => {
    const o = audio!.createOscillator(), g = audio!.createGain(), at = audio!.currentTime + i * 0.25;
    o.type = tone === 'digital' ? 'square' : 'sine';
    o.frequency.value = isBreak ? f * 0.75 : f;
    g.gain.setValueAtTime(tone === 'digital' ? 0.12 : 0.3, at);
    g.gain.exponentialRampToValueAtTime(0.001, at + (tone === 'digital' ? 0.15 : 0.6));
    o.connect(g).connect(audio!.destination);
    o.start(at); o.stop(at + 0.7);
  });
}

function tick() {
  if (!state.end) return;
  const left = Math.max(0, Math.round((state.end - Date.now()) / 1000));
  if (left) { if (left !== state.left) set({ left }); return; }
  // Kapag may ibang tab na nakauna, huwag nang tumunog ulit.
  if (read(KEY)?.end !== state.end) return set({ ...loadTimer() });
  const isBreak = state.mode !== 0;
  if (!isBreak) dispatchEvent(new Event('juantools-activity'));
  set({ left: 0, end: 0, notice: isBreak ? 'Break is over. Time to focus.' : 'Focus session done. Take a break.' });
  play(state.tone, isBreak);
  navigator.vibrate?.([200, 100, 200]);
}
setInterval(tick, 250);
addEventListener('visibilitychange', tick);
addEventListener('storage', e => { if (e.key === KEY) set({ ...loadTimer() }); });

export const timer = {
  toggle() {
    unlock();
    const total = modes[state.mode][1] * 60;
    set(state.end ? { end: 0 } : { end: Date.now() + (state.left || total) * 1000, left: state.left || total, notice: '' });
  },
  pick(mode: number) { set({ mode, end: 0, left: modes[mode][1] * 60, notice: '' }); },
  tone(tone: Tone) { set({ tone }); },
  dismiss() { set({ notice: '' }); },
};
export const useTimer = () => useSyncExternalStore(f => { subs.add(f); return () => { subs.delete(f); }; }, () => state);
export const clock = (s: number) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
