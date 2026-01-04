class AudioService {
  private ctx: AudioContext | null = null;
  private ambientBuzz: { osc: OscillatorNode; lfo: OscillatorNode; gain: GainNode } | null = null;
  private isMuted: boolean = false;

  constructor() {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (AudioContextClass) {
      this.ctx = new AudioContextClass();
    }
  }

  public resumeContext = async () => {
    if (this.ctx && this.ctx.state === 'suspended') {
      await this.ctx.resume();
    }
  };

  public setMute(muted: boolean) {
    this.isMuted = muted;
    if (!this.ctx || !this.ambientBuzz) return;
    
    const targetGain = muted ? 0 : 0.04;
    this.ambientBuzz.gain.gain.setTargetAtTime(targetGain, this.ctx.currentTime, 0.1);
  }

  public startAmbientBuzz() {
    if (!this.ctx || this.ambientBuzz) return;

    const osc = this.ctx.createOscillator();
    const lfo = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    const lfoGain = this.ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.value = 140;

    lfo.type = 'sine';
    lfo.frequency.value = 3;

    lfoGain.gain.value = 50;
    
    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);

    const initialVolume = this.isMuted ? 0 : 0.04;
    gain.gain.value = initialVolume;

    osc.connect(gain);
    gain.connect(this.ctx.destination);

    osc.start();
    lfo.start();

    this.ambientBuzz = { osc, lfo, gain };
  }

  public stopAmbientBuzz() {
    if (this.ambientBuzz) {
        this.ambientBuzz.osc.stop();
        this.ambientBuzz.lfo.stop();
        this.ambientBuzz.gain.disconnect();
        this.ambientBuzz = null;
    }
  }

  public playShootSound() {
    this.playSynthSound(700, 'square', 0.08, 0.2);
  }

  public playSquashSound() {
    this.playSynthSound(100, 'sawtooth', 0.15, 0.3);
  }

  private playSynthSound(freq: number, type: OscillatorType, duration: number, volume: number = 0.1) {
    if (this.isMuted || !this.ctx) return;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, this.ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(10, this.ctx.currentTime + duration);

    gain.gain.setValueAtTime(volume, this.ctx.currentTime);
    gain.gain.linearRampToValueAtTime(0, this.ctx.currentTime + duration);

    osc.connect(gain);
    gain.connect(this.ctx.destination);

    osc.start();
    osc.stop(this.ctx.currentTime + duration);
  }
}

export const audioService = new AudioService();