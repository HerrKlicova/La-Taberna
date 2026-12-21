// Golpes del dado contra la mesa, sintetizados (sin archivos de audio).
let ctx: AudioContext | null = null;

/** Debe llamarse dentro de un toque del usuario para que el navegador deje sonar. */
export function prepararSonido() {
  try {
    ctx ??= new AudioContext();
    void ctx.resume();
  } catch {
    ctx = null;
  }
}

export function golpe(fuerza: number) {
  if (!ctx || ctx.state !== "running") return;
  const t = ctx.currentTime;
  const vol = 0.05 + fuerza * 0.4;
  const dur = 0.07;
  const buf = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * dur), ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 5);
  const ruido = ctx.createBufferSource();
  ruido.buffer = buf;
  const banda = ctx.createBiquadFilter();
  banda.type = "bandpass";
  banda.frequency.value = 1300 + Math.random() * 1300;
  banda.Q.value = 1.6;
  const g1 = ctx.createGain();
  g1.gain.value = vol;
  ruido.connect(banda).connect(g1).connect(ctx.destination);
  ruido.start(t);
  const madera = ctx.createOscillator();
  madera.frequency.setValueAtTime(210, t);
  madera.frequency.exponentialRampToValueAtTime(85, t + 0.09);
  const g2 = ctx.createGain();
  g2.gain.setValueAtTime(vol * 0.7, t);
  g2.gain.exponentialRampToValueAtTime(0.001, t + 0.12);
  madera.connect(g2).connect(ctx.destination);
  madera.start(t);
  madera.stop(t + 0.13);
}
