// All sound is synthesised live with WebAudio: a slow harbour chord pad,
// gull cries, shard chimes that climb a scale, and a beacon fanfare.
// Nothing is downloaded; the first click or keypress wakes the context.

export function createAudio() {
  let ctx = null;
  let master = null;

  function ensure() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return true;
    }
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
    } catch {
      return false;
    }
    master = ctx.createGain();
    master.gain.value = 0.5;
    master.connect(ctx.destination);
    startPad();
    return true;
  }

  function tone(freq, start, length, type = 'sine', volume = 0.16) {
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(volume, start + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
    osc.connect(gain).connect(master);
    osc.start(start);
    osc.stop(start + length + 0.05);
  }

  function startPad() {
    // A warm open fifth under everything, breathing with two slow LFOs.
    const chord = [196, 294, 392, 493.88];
    for (const freq of chord) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.value = freq;
      gain.gain.value = 0.018;
      lfo.frequency.value = 0.07 + freq * 0.00012;
      lfoGain.gain.value = 0.011;
      lfo.connect(lfoGain).connect(gain.gain);
      osc.connect(gain).connect(master);
      osc.start();
      lfo.start();
    }
  }

  const scale = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.51];

  return {
    wake() { ensure(); },
    shardChime(count) {
      if (!ensure()) return;
      const now = ctx.currentTime;
      tone(scale[count % scale.length], now, 0.55, 'sine', 0.18);
      tone(scale[count % scale.length] * 2, now + 0.05, 0.4, 'sine', 0.07);
    },
    beaconChime(lit) {
      if (!ensure()) return;
      const now = ctx.currentTime;
      [392, 523.25, 659.25, 783.99].forEach((freq, i) => tone(freq, now + i * 0.13, 1.1, 'triangle', 0.2));
      tone(196 * (1 + lit * 0.12), now, 1.6, 'sine', 0.22);
    },
    discoverChime() {
      if (!ensure()) return;
      const now = ctx.currentTime;
      tone(659.25, now, 0.5, 'sine', 0.13);
      tone(987.77, now + 0.16, 0.7, 'sine', 0.13);
    },
    blip() {
      if (!ensure()) return;
      tone(740, ctx.currentTime, 0.16, 'sine', 0.1);
    },
    splash() {
      if (!ensure()) return;
      const now = ctx.currentTime;
      const buffer = ctx.createBuffer(1, ctx.sampleRate * 0.4, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
      const source = ctx.createBufferSource();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      source.buffer = buffer;
      filter.type = 'lowpass';
      filter.frequency.value = 900;
      gain.gain.value = 0.22;
      source.connect(filter).connect(gain).connect(master);
      source.start(now);
    },
    fanfare() {
      if (!ensure()) return;
      const now = ctx.currentTime;
      [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5].forEach((freq, i) => {
        tone(freq, now + i * 0.19, 1.0, 'triangle', 0.2);
        tone(freq / 2, now + i * 0.19, 1.0, 'sine', 0.12);
      });
    },
  };
}
