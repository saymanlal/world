// Zero-asset procedural Web Audio ambient sound bed (wind/ocean + city murmur) with mute toggle.

let ctx: AudioContext | null = null;
let gainNode: GainNode | null = null;
let filterNode: BiquadFilterNode | null = null;
let muted = true;

function ensureContext(): boolean {
  if (typeof window === 'undefined') return false;
  if (ctx) return true;
  const AudioCtor = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtor) return false;
  try {
    ctx = new AudioCtor();
    const bufferSize = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    // Pink-ish soft ambient noise buffer
    let last = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.03 * white) / 1.03;
      data[i] = last * 1.8;
    }

    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;

    filterNode = ctx.createBiquadFilter();
    filterNode.type = 'lowpass';
    filterNode.frequency.value = 340;

    gainNode = ctx.createGain();
    gainNode.gain.value = 0;

    src.connect(filterNode);
    filterNode.connect(gainNode);
    gainNode.connect(ctx.destination);
    src.start();
    return true;
  } catch {
    return false;
  }
}

export function setAmbientMuted(nextMuted: boolean, zoom = 2): void {
  muted = nextMuted;
  if (!muted) {
    if (!ensureContext() || !ctx || !gainNode) return;
    if (ctx.state === 'suspended') void ctx.resume();
    updateAmbientForZoom(zoom);
  } else if (gainNode && ctx) {
    gainNode.gain.setTargetAtTime(0, ctx.currentTime, 0.15);
  }
}

export function updateAmbientForZoom(zoom: number): void {
  if (muted || !ctx || !gainNode || !filterNode) return;
  const cityBlend = Math.max(0, Math.min(1, (zoom - 6) / 8));
  filterNode.frequency.setTargetAtTime(260 + cityBlend * 480, ctx.currentTime, 0.35);
  gainNode.gain.setTargetAtTime(0.06 + cityBlend * 0.05, ctx.currentTime, 0.35);
}

export function isAmbientMuted(): boolean {
  return muted;
}
