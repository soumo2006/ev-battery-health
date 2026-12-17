let audioContext;
let muted = false;

function context() {
  if (typeof window === "undefined") return null;
  const AudioContext = window.AudioContext || window.webkitAudioContext;
  if (!AudioContext) return null;
  audioContext ??= new AudioContext();
  if (audioContext.state === "suspended") audioContext.resume();
  return audioContext;
}

function tone(frequency, start, duration, volume, type = "sine", endFrequency) {
  const ctx = context();
  if (!ctx || muted) return;
  const oscillator = ctx.createOscillator();
  const gain = ctx.createGain();
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(frequency, start);
  if (endFrequency) {
    oscillator.frequency.exponentialRampToValueAtTime(endFrequency, start + duration);
  }
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(volume, start + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  oscillator.connect(gain);
  gain.connect(ctx.destination);
  oscillator.start(start);
  oscillator.stop(start + duration + 0.03);
}

export const soundEngine = {
  setMuted(value) {
    muted = value;
  },
  click() {
    const ctx = context();
    if (ctx) tone(720, ctx.currentTime, 0.045, 0.025, "square", 570);
  },
  enter() {
    const ctx = context();
    if (!ctx) return;
    tone(330, ctx.currentTime, 0.42, 0.035, "sine", 660);
    tone(495, ctx.currentTime + 0.14, 0.44, 0.025, "sine", 990);
  },
  prediction(risk) {
    const ctx = context();
    if (!ctx) return;
    const now = ctx.currentTime;
    if (risk === "High") {
      tone(185, now, 0.22, 0.035, "triangle", 130);
      tone(130, now + 0.2, 0.3, 0.03, "triangle", 100);
    } else {
      tone(risk === "Moderate" ? 440 : 523, now, 0.22, 0.03);
      tone(risk === "Moderate" ? 554 : 659, now + 0.13, 0.3, 0.025);
    }
  },
  suggestion() {
    const ctx = context();
    if (!ctx) return;
    tone(370, ctx.currentTime, 0.28, 0.025, "sine", 740);
  },
  download() {
    const ctx = context();
    if (!ctx) return;
    tone(660, ctx.currentTime, 0.14, 0.03);
    tone(880, ctx.currentTime + 0.1, 0.25, 0.03);
  },
};
