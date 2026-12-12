const midi = (hz: number) => 69 + 12 * Math.log2(hz / 440);

// Estimate f0 from a short monophonic window using YIN's normalized difference.
// Downsampling first keeps the per-frame work small on phones.
export function vocalPitch(input: Float32Array, rate: number) {
  const stride = Math.max(1, Math.floor(rate / 12000));
  const sampleRate = rate / stride;
  const maxLag = Math.floor(sampleRate / 70);
  const minLag = Math.floor(sampleRate / 1000);
  const count = Math.min(Math.floor(input.length / stride), maxLag * 4);
  const samples = new Float32Array(count);
  const start = input.length - count * stride;
  let power = 0;
  for (let i = 0; i < count; i++) {
    let value = 0;
    for (let j = 0; j < stride; j++) value += input[start + i * stride + j];
    samples[i] = value / stride;
    power += samples[i] ** 2;
  }
  if (count <= 2 * maxLag || power / count < 0.000004) return 0;

  const diff = new Float32Array(maxLag + 1);
  let sum = 0;
  for (let lag = 1; lag <= maxLag; lag++) {
    let energy = 0;
    for (let i = 0; i < count - maxLag; i++) energy += (samples[i] - samples[i + lag]) ** 2;
    sum += energy;
    diff[lag] = sum > 0 ? energy * lag / sum : 1;
  }
  for (let lag = minLag; lag < maxLag; lag++) {
    if (diff[lag] >= 0.23 || diff[lag] > diff[lag - 1] || diff[lag] > diff[lag + 1]) continue;
    const curve = diff[lag - 1] + diff[lag + 1] - 2 * diff[lag];
    const offset = curve ? (diff[lag - 1] - diff[lag + 1]) / (2 * curve) : 0;
    const pitch = Math.round(4 * midi(sampleRate / (lag + offset)));
    if (pitch >= 120 && pitch <= 360) return pitch;
  }
  return 0;
}

// The opening has instruments as well as vocals. Keep several plausible
// pitch classes rather than treating the loudest frequency as the singer.
export function musicFrame(spectrum: Float32Array, binHz: number) {
  const energy = new Float32Array(12);
  let loudest = -Infinity;
  let meanPower = 0;
  let bins = 0;
  for (let i = Math.max(1, Math.floor(100 / binHz)); i * binHz < 1800 && i + 1 < spectrum.length; i++) {
    const low = spectrum[i - 1], peak = spectrum[i], high = spectrum[i + 1];
    bins++;
    if (Number.isFinite(peak)) {
      loudest = Math.max(loudest, peak);
      meanPower += 10 ** (peak / 10);
    }
    if (!Number.isFinite(peak) || peak < -77 || peak <= low || peak <= high) continue;
    const shift = Number.isFinite(low + high) ? (low - high) / (2 * (low + high - 2 * peak)) : 0;
    const frequency = (i + shift) * binHz;
    const weight = frequency < 155 || frequency > 950 ? 0.45 : 1;
    energy[Math.round(midi(frequency)) % 12] += weight * 10 ** (peak / 30);
  }
  const maximum = Math.max(...energy);
  // Reject broadband noise before reducing the spectrum to its strongest notes.
  if (maximum < 0.003 || 10 ** (loudest / 10) * bins < 7 * meanPower) return '000000000000';
  const threshold = [...energy].sort((a,b) => b - a)[3];
  const profile = [...energy].map(value => value >= threshold ? Math.round(15 * value / maximum) : 0);
  if (profile.reduce((a,b) => a + b, 0) > 90) return '000000000000';
  return profile.map(value => value.toString(16)).join('');
}
