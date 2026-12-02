// All sound is synthesised live with WebAudio: no audio files, no network. A tiny blip for a
// shot, a noise burst for an explosion, a chime that climbs with the combo for a salvage cell,
// a low thud for a hit and a rising arpeggio for a cleared wave. The context is created on the
// first user gesture, so the title screen stays silent until the player launches.
export function createAudio() {
  let context = null;
  let muted = false;
  let master = null;

  function ensure() {
    if (context !== null) return true;
    try {
      const AudioContext = window.AudioContext ?? window.webkitAudioContext;
      if (!AudioContext) return false;
      context = new AudioContext();
      master = context.createGain();
      master.gain.value = 0.16;
      master.connect(context.destination);
    } catch {
      return false;
    }
    return true;
  }

  function tone(freq, dur, type, vol, slideTo) {
    if (!ensure() || muted || context.state !== 'running') return;
    const t0 = context.currentTime;
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo !== undefined) osc.frequency.exponentialRampToValueAtTime(Math.max(1, slideTo), t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  function noise(dur, vol, lowpass) {
    if (!ensure() || muted || context.state !== 'running') return;
    const t0 = context.currentTime;
    const length = Math.max(1, Math.floor(context.sampleRate * dur));
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = context.createBufferSource();
    source.buffer = buffer;
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass;
    const gain = context.createGain();
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    source.start(t0);
  }

  return {
    unlock() {
      if (ensure() && context.state === 'suspended') context.resume().catch(() => {});
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    isMuted() {
      return muted;
    },
    shoot() {
      tone(880, 0.07, 'square', 0.12, 320);
    },
    explode() {
      noise(0.35, 0.5, 900);
      tone(140, 0.3, 'sawtooth', 0.25, 40);
    },
    hit() {
      noise(0.5, 0.7, 500);
      tone(90, 0.45, 'sawtooth', 0.35, 30);
    },
    pickup(combo) {
      const step = Math.min(combo, 24);
      tone(520 * Math.pow(1.0595, step), 0.12, 'sine', 0.25);
      tone(780 * Math.pow(1.0595, step), 0.1, 'sine', 0.15);
    },
    gold() {
      tone(660, 0.1, 'triangle', 0.3);
      tone(990, 0.14, 'triangle', 0.3);
      tone(1320, 0.2, 'triangle', 0.25);
    },
    waveClear() {
      [523, 659, 784, 1047].forEach((freq, i) => {
        setTimeout(() => tone(freq, 0.16, 'triangle', 0.28), i * 90);
      });
    },
    gameOver() {
      [392, 311, 233, 175].forEach((freq, i) => {
        setTimeout(() => tone(freq, 0.3, 'sawtooth', 0.2), i * 160);
      });
    },
  };
}
