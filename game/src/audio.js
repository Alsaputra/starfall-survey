// Sound, synthesized live with WebAudio: no audio files, no network. A soft thrust
// rumble while the engine burns, a ping while a scan runs, a small chime when a world
// is surveyed, a blip for a pickup, and a low alarm when the hull is hit. M toggles mute.
export function createAudio() {
  let context = null;
  let muted = false;
  let thrustNodes = null;

  function ensure() {
    if (context) return context;
    try {
      const Ctor = window.AudioContext || window.webkitAudioContext;
      if (!Ctor) return null;
      context = new Ctor();
    } catch {
      context = null;
    }
    return context;
  }

  function tone(freq, dur, type, gain, when = 0, slideTo = null) {
    const ctx = ensure();
    if (!ctx || muted) return;
    const t0 = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    amp.gain.setValueAtTime(0, t0);
    amp.gain.linearRampToValueAtTime(gain, t0 + 0.012);
    amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(amp);
    amp.connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  return {
    /** Call from a user gesture at least once: browsers keep audio locked until then. */
    unlock() {
      const ctx = ensure();
      if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
    },
    toggleMute() {
      muted = !muted;
      if (muted) this.setThrust(false);
      return muted;
    },
    isMuted() {
      return muted;
    },
    /** Start or stop the continuous thrust rumble. */
    setThrust(on) {
      const ctx = ensure();
      if (!ctx || muted) {
        if (thrustNodes) {
          try { thrustNodes.gain.gain.setTargetAtTime(0, ctx ? ctx.currentTime : 0, 0.05); } catch { /* already gone */ }
          const nodes = thrustNodes;
          thrustNodes = null;
          setTimeout(() => { try { nodes.osc.stop(); } catch { /* stopped */ } }, 300);
        }
        return;
      }
      if (on && !thrustNodes) {
        const osc = ctx.createOscillator();
        const amp = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.value = 52;
        amp.gain.value = 0;
        amp.gain.setTargetAtTime(0.05, ctx.currentTime, 0.08);
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 320;
        osc.connect(filter);
        filter.connect(amp);
        amp.connect(ctx.destination);
        osc.start();
        thrustNodes = { osc, gain: amp };
      } else if (!on && thrustNodes) {
        const nodes = thrustNodes;
        thrustNodes = null;
        nodes.gain.gain.setTargetAtTime(0, ctx.currentTime, 0.05);
        setTimeout(() => { try { nodes.osc.stop(); } catch { /* stopped */ } }, 300);
      }
    },
    scanTick() {
      tone(1180, 0.09, 'sine', 0.05);
    },
    pickup() {
      tone(880, 0.08, 'triangle', 0.08);
      tone(1320, 0.1, 'triangle', 0.06, 0.06);
    },
    discovery() {
      tone(523, 0.16, 'triangle', 0.09);
      tone(659, 0.16, 'triangle', 0.09, 0.1);
      tone(784, 0.28, 'triangle', 0.1, 0.2);
    },
    alarm() {
      tone(220, 0.22, 'square', 0.06, 0, 110);
    },
    complete() {
      tone(523, 0.18, 'triangle', 0.09);
      tone(659, 0.18, 'triangle', 0.09, 0.12);
      tone(784, 0.18, 'triangle', 0.09, 0.24);
      tone(1047, 0.4, 'triangle', 0.1, 0.36);
    },
  };
}
