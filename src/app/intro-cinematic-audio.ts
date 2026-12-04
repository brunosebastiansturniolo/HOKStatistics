export class IntroCinematicAudio {
  private context: AudioContext | null = null;
  private master: GainNode | null = null;
  private sequenceTimer?: number;
  private closeTimer?: number;
  private noteIndex = 0;
  private readonly melody = [293.66, 349.23, 440, 523.25, 392, 349.23, 329.63, 261.63];

  start(): void {
    this.stop();
    const AudioContextType = window.AudioContext;
    if (!AudioContextType) return;

    try {
      const context = new AudioContextType();
      const master = context.createGain();
      master.gain.setValueAtTime(0, context.currentTime);
      master.gain.linearRampToValueAtTime(0.22, context.currentTime + 1.4);
      master.connect(context.destination);
      this.context = context;
      this.master = master;
      this.noteIndex = 0;

      for (const [frequency, volume] of [[55, 0.1], [82.41, 0.055], [110, 0.035], [164.81, 0.018]]) {
        const oscillator = context.createOscillator();
        const gain = context.createGain();
        const filter = context.createBiquadFilter();
        oscillator.type = 'sine';
        oscillator.frequency.value = frequency;
        filter.type = 'lowpass';
        filter.frequency.value = 380;
        gain.gain.value = volume;
        oscillator.connect(filter).connect(gain).connect(master);
        oscillator.start();
      }

      const playNote = () => {
        if (this.context !== context || !this.master) return;
        const startAt = context.currentTime + 0.04;
        const frequency = this.melody[this.noteIndex % this.melody.length];
        this.noteIndex += 1;
        const oscillator = context.createOscillator();
        const overtone = context.createOscillator();
        const envelope = context.createGain();
        const filter = context.createBiquadFilter();
        oscillator.type = 'sine';
        oscillator.frequency.setValueAtTime(frequency, startAt);
        overtone.type = 'triangle';
        overtone.frequency.setValueAtTime(frequency * 2.01, startAt);
        filter.type = 'lowpass';
        filter.frequency.value = 1500;
        envelope.gain.setValueAtTime(0.0001, startAt);
        envelope.gain.exponentialRampToValueAtTime(0.18, startAt + 0.12);
        envelope.gain.exponentialRampToValueAtTime(0.0001, startAt + 1.3);
        oscillator.connect(filter);
        overtone.connect(filter);
        filter.connect(envelope).connect(master);
        oscillator.start(startAt);
        overtone.start(startAt);
        oscillator.stop(startAt + 1.35);
        overtone.stop(startAt + 1.35);
      };

      playNote();
      this.sequenceTimer = window.setInterval(playNote, 1450);
      void context.resume().catch(() => {
        if (this.context === context) this.stop();
      });
    } catch {
      this.stop();
    }
  }

  stop(): void {
    if (this.sequenceTimer !== undefined) window.clearInterval(this.sequenceTimer);
    if (this.closeTimer !== undefined) window.clearTimeout(this.closeTimer);
    this.sequenceTimer = undefined;
    this.closeTimer = undefined;
    const context = this.context;
    const master = this.master;
    this.context = null;
    this.master = null;
    if (!context || context.state === 'closed') return;

    try {
      if (master) {
        master.gain.cancelScheduledValues(context.currentTime);
        master.gain.setTargetAtTime(0, context.currentTime, 0.16);
      }
      this.closeTimer = window.setTimeout(() => {
        void context.close();
        this.closeTimer = undefined;
      }, 700);
    } catch {
      void context.close();
    }
  }
}