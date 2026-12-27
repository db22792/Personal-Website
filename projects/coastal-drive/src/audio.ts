/**
 * Self-contained Web Audio manager (no private dependencies).
 * Graph: sfxGain / bgmGain -> masterGain -> destination.
 * The AudioContext is created lazily on the first user gesture (unlock),
 * mute state persists in localStorage, and dispose() tears everything down.
 */
export interface AudioManager {
  readonly context: AudioContext | null;
  readonly masterGain: GainNode | null;
  readonly sfxGain: GainNode | null;
  readonly bgmGain: GainNode | null;
  unlock(): void;
  toggleMute(): boolean;
  isMuted(): boolean;
  dispose(): void;
}

interface AudioManagerOptions {
  bgmVolume: number;
  sfxVolume: number;
  muteStorageKey: string;
}

function createAudio(options: AudioManagerOptions): AudioManager {
  let ctx: AudioContext | null = null;
  let masterGain: GainNode | null = null;
  let sfxGain: GainNode | null = null;
  let bgmGain: GainNode | null = null;
  let muted = false;
  try {
    muted = window.localStorage.getItem(options.muteStorageKey) === '1';
  } catch {
    muted = false;
  }

  function applyMute(): void {
    if (ctx && masterGain) {
      masterGain.gain.setTargetAtTime(muted ? 0 : 1, ctx.currentTime, 0.02);
    }
  }

  return {
    get context() { return ctx; },
    get masterGain() { return masterGain; },
    get sfxGain() { return sfxGain; },
    get bgmGain() { return bgmGain; },

    unlock() {
      if (!ctx) {
        const Ctor = window.AudioContext
          ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!Ctor) return;
        ctx = new Ctor();
        masterGain = ctx.createGain();
        masterGain.gain.setValueAtTime(muted ? 0 : 1, ctx.currentTime);
        masterGain.connect(ctx.destination);
        sfxGain = ctx.createGain();
        sfxGain.gain.setValueAtTime(options.sfxVolume, ctx.currentTime);
        sfxGain.connect(masterGain);
        bgmGain = ctx.createGain();
        bgmGain.gain.setValueAtTime(options.bgmVolume, ctx.currentTime);
        bgmGain.connect(masterGain);
      }
      if (ctx.state === 'suspended') {
        void ctx.resume().catch(() => undefined);
      }
    },

    toggleMute(): boolean {
      muted = !muted;
      try {
        window.localStorage.setItem(options.muteStorageKey, muted ? '1' : '0');
      } catch {
        // Private-mode storage failures must never break audio.
      }
      applyMute();
      return muted;
    },

    isMuted(): boolean {
      return muted;
    },

    dispose() {
      try { sfxGain?.disconnect(); } catch { /* already gone */ }
      try { bgmGain?.disconnect(); } catch { /* already gone */ }
      try { masterGain?.disconnect(); } catch { /* already gone */ }
      const old = ctx;
      ctx = null;
      masterGain = null;
      sfxGain = null;
      bgmGain = null;
      if (old && old.state !== 'closed') {
        void old.close().catch(() => undefined);
      }
    },
  };
}


export interface ProceduralAudioEngine {
  manager: AudioManager;
  unlock(): void;
  update(params: {
    playing: boolean;
    rpm: number;
    speedKmh: number;
    slipAngle: number;
    isNitro: boolean;
    scrapeIntensity: number;
    dt: number;
  }): void;
  playGearShift(upshift: boolean): void;
  playTurboChirp(): void;
  playGuardrailImpact(intensity: number): void;
  playUpgradeToggle(enabled: boolean): void;
  toggleMute(): boolean;
  isMuted(): boolean;
  dispose(): void;
}

export function createProceduralAudio(): ProceduralAudioEngine {
  const manager = createAudio({
    bgmVolume: 0.24,
    sfxVolume: 0.72,
    muteStorageKey: 'coastal_drive_muted',
  });

  let initialized = false;
  let engOsc1: OscillatorNode | null = null;
  let engOsc2: OscillatorNode | null = null;
  let engSub: OscillatorNode | null = null;
  let engFilter: BiquadFilterNode | null = null;
  let engGain: GainNode | null = null;

  let screechFilter: BiquadFilterNode | null = null;
  let screechGain: GainNode | null = null;

  let windFilter: BiquadFilterNode | null = null;
  let windGain: GainNode | null = null;

  let scrapeGain: GainNode | null = null;

  let bgmTimer: number | null = null;
  let chordStep = 0;

  let shiftDipTimer = 0;

  function createNoiseBuffer(ctx: AudioContext, seconds = 2): AudioBuffer {
    const len = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buf;
  }

  function initGraph(): void {
    if (initialized) return;
    const ctx = manager.context;
    const sfxBus = manager.sfxGain;
    const bgmBus = manager.bgmGain;
    if (!ctx || !sfxBus || !bgmBus) return;
    initialized = true;

    const now = ctx.currentTime;

    // 1. Multi-harmonic Engine RPM Synth (sawtooth + triangle + sub + resonant exhaust filter)
    engFilter = ctx.createBiquadFilter();
    engFilter.type = 'lowpass';
    engFilter.frequency.setValueAtTime(280, now);
    engFilter.Q.setValueAtTime(3.2, now);

    engGain = ctx.createGain();
    engGain.gain.setValueAtTime(0.0001, now);

    engOsc1 = ctx.createOscillator();
    engOsc1.type = 'sawtooth';
    engOsc1.frequency.setValueAtTime(55, now);

    engOsc2 = ctx.createOscillator();
    engOsc2.type = 'triangle';
    engOsc2.frequency.setValueAtTime(110, now);

    engSub = ctx.createOscillator();
    engSub.type = 'sine';
    engSub.frequency.setValueAtTime(27.5, now);

    const osc2Gain = ctx.createGain();
    osc2Gain.gain.setValueAtTime(0.45, now);
    const subGain = ctx.createGain();
    subGain.gain.setValueAtTime(0.55, now);

    engOsc1.connect(engFilter);
    engOsc2.connect(osc2Gain).connect(engFilter);
    engSub.connect(subGain).connect(engFilter);
    engFilter.connect(engGain).connect(sfxBus);

    engOsc1.start(now);
    engOsc2.start(now);
    engSub.start(now);

    const noiseBuf = createNoiseBuffer(ctx, 2.5);

    // 2. Filtered-noise Tire Screech tied to drift slip angle
    const screechSrc = ctx.createBufferSource();
    screechSrc.buffer = noiseBuf;
    screechSrc.loop = true;
    screechFilter = ctx.createBiquadFilter();
    screechFilter.type = 'bandpass';
    screechFilter.frequency.setValueAtTime(1280, now);
    screechFilter.Q.setValueAtTime(6.5, now);
    screechGain = ctx.createGain();
    screechGain.gain.setValueAtTime(0.0001, now);
    screechSrc.connect(screechFilter).connect(screechGain).connect(sfxBus);
    screechSrc.start(now);

    // 3. Wind-rush noise scaling above 140 km/h
    const windSrc = ctx.createBufferSource();
    windSrc.buffer = noiseBuf;
    windSrc.loop = true;
    windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.setValueAtTime(520, now);
    windFilter.Q.setValueAtTime(1.1, now);
    windGain = ctx.createGain();
    windGain.gain.setValueAtTime(0.0001, now);
    windSrc.connect(windFilter).connect(windGain).connect(sfxBus);
    windSrc.start(now);

    // 4. Metallic Guardrail Scrape loop
    const scrapeSrc = ctx.createBufferSource();
    scrapeSrc.buffer = noiseBuf;
    scrapeSrc.loop = true;
    const scrapeFilter = ctx.createBiquadFilter();
    scrapeFilter.type = 'bandpass';
    scrapeFilter.frequency.setValueAtTime(2400, now);
    scrapeFilter.Q.setValueAtTime(4.0, now);
    scrapeGain = ctx.createGain();
    scrapeGain.gain.setValueAtTime(0.0001, now);
    scrapeSrc.connect(scrapeFilter).connect(scrapeGain).connect(sfxBus);
    scrapeSrc.start(now);

    // 5. Golden-Hour Ambient Synth Music Loop (warm coastal major-7th pad + soft arpeggio)
    const chords = [
      [261.63, 329.63, 392.0, 493.88], // Cmaj7
      [220.0, 261.63, 329.63, 392.0],  // Am7
      [174.61, 220.0, 261.63, 329.63], // Fmaj7
      [196.0, 246.94, 293.66, 392.0],  // G6
    ];
    const playBar = () => {
      const ctx = manager.context;
      const bgmBus = manager.bgmGain;
      if (!ctx || !bgmBus || ctx.state !== 'running') return;
      const t = ctx.currentTime;
      const chord = chords[chordStep % chords.length];
      chordStep++;

      // Warm pad voices
      for (const freq of chord) {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        const flt = ctx.createBiquadFilter();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq * 0.5, t);
        flt.type = 'lowpass';
        flt.frequency.setValueAtTime(950, t);
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(0.075, t + 0.8);
        g.gain.exponentialRampToValueAtTime(0.0008, t + 3.8);
        osc.connect(flt).connect(g).connect(bgmBus);
        osc.start(t);
        osc.stop(t + 3.9);
      }

      // Gentle sunlit coastal arpeggio
      chord.forEach((freq, idx) => {
        const nt = t + idx * 0.48;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq * 2, nt);
        g.gain.setValueAtTime(0.0001, nt);
        g.gain.linearRampToValueAtTime(0.045, nt + 0.04);
        g.gain.exponentialRampToValueAtTime(0.0008, nt + 0.75);
        osc.connect(g).connect(bgmBus);
        osc.start(nt);
        osc.stop(nt + 0.8);
      });
    };

    playBar();
    bgmTimer = window.setInterval(playBar, 3800);
  }

  return {
    manager,
    unlock() {
      manager.unlock();
      initGraph();
    },

    update({ playing, rpm, speedKmh, slipAngle, isNitro, scrapeIntensity, dt }) {
      if (!initialized || !manager.context || manager.context.state !== 'running') return;
      const ctx = manager.context;
      const now = ctx.currentTime;

      if (shiftDipTimer > 0) shiftDipTimer = Math.max(0, shiftDipTimer - dt);

      // Engine pitch & harmonic filter
      const dip = shiftDipTimer > 0 ? 0.86 : 1.0;
      const baseHz = (34 + (rpm / 8400) * 148) * dip;
      engOsc1?.frequency.setTargetAtTime(baseHz, now, 0.04);
      engOsc2?.frequency.setTargetAtTime(baseHz * 2.01, now, 0.04);
      engSub?.frequency.setTargetAtTime(baseHz * 0.5, now, 0.04);
      engFilter?.frequency.setTargetAtTime(
        260 + (rpm / 8400) * 1400 + (isNitro ? 700 : 0),
        now,
        0.05
      );
      const targetEngGain = playing ? (0.09 + (rpm / 8400) * 0.09 + (isNitro ? 0.04 : 0)) : 0.0001;
      engGain?.gain.setTargetAtTime(targetEngGain, now, 0.06);

      // Tire screech tied to drift slip angle
      const screechLevel = playing && slipAngle > 0.18 && speedKmh > 42
        ? Math.min(0.2, (slipAngle - 0.16) * 0.42)
        : 0.0001;
      screechFilter?.frequency.setTargetAtTime(1180 + Math.min(500, speedKmh * 1.8), now, 0.05);
      screechGain?.gain.setTargetAtTime(screechLevel, now, 0.05);

      // Wind rush scaling above 140 km/h
      const windLevel = playing && speedKmh > 140
        ? Math.min(0.18, ((speedKmh - 140) / 170) * 0.18)
        : 0.0001;
      windFilter?.frequency.setTargetAtTime(420 + (speedKmh - 140) * 3.5, now, 0.08);
      windGain?.gain.setTargetAtTime(windLevel, now, 0.08);

      // Guardrail scrape
      const scrapeLevel = playing && scrapeIntensity > 0.05 ? scrapeIntensity * 0.22 : 0.0001;
      scrapeGain?.gain.setTargetAtTime(scrapeLevel, now, 0.03);
    },

    playGearShift(upshift: boolean) {
      shiftDipTimer = 0.11;
      if (upshift) this.playTurboChirp();
    },

    playTurboChirp() {
      const ctx = manager.context;
      const bus = manager.sfxGain;
      if (!ctx || !bus || ctx.state !== 'running') return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(2400, now);
      osc.frequency.exponentialRampToValueAtTime(880, now + 0.14);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.075, now + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0008, now + 0.16);
      osc.connect(g).connect(bus);
      osc.start(now);
      osc.stop(now + 0.17);
    },

    playGuardrailImpact(intensity: number) {
      const ctx = manager.context;
      const bus = manager.sfxGain;
      if (!ctx || !bus || ctx.state !== 'running') return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(190, now);
      osc.frequency.exponentialRampToValueAtTime(62, now + 0.14);
      g.gain.setValueAtTime(Math.min(0.24, intensity * 0.24), now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
      osc.connect(g).connect(bus);
      osc.start(now);
      osc.stop(now + 0.17);
    },

    playUpgradeToggle(enabled: boolean) {
      const ctx = manager.context;
      const bus = manager.sfxGain;
      if (!ctx || !bus || ctx.state !== 'running') return;
      const now = ctx.currentTime;
      // Soft whoosh + crisp UI click
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(enabled ? 460 : 620, now);
      osc.frequency.exponentialRampToValueAtTime(enabled ? 880 : 340, now + 0.11);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.09, now + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0008, now + 0.12);
      osc.connect(g).connect(bus);
      osc.start(now);
      osc.stop(now + 0.13);
    },

    toggleMute(): boolean {
      return manager.toggleMute();
    },

    isMuted(): boolean {
      return manager.isMuted();
    },

    dispose() {
      if (bgmTimer !== null) {
        clearInterval(bgmTimer);
        bgmTimer = null;
      }
      for (const osc of [engOsc1, engOsc2, engSub]) {
        try { osc?.stop(); } catch { /* already stopped */ }
        try { osc?.disconnect(); } catch { /* already gone */ }
      }
      engOsc1 = engOsc2 = engSub = null;
      engFilter = null;
      engGain = null;
      screechFilter = null;
      screechGain = null;
      windFilter = null;
      windGain = null;
      scrapeGain = null;
      initialized = false;
      manager.dispose();
    },
  };
}
