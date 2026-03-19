export class AudioEngine {
  private ctx: AudioContext | null = null
  private enabled: boolean = true
  private volume: number = 0.7

  private getCtx(): AudioContext {
    if (!this.ctx) {
      this.ctx = new AudioContext()
    }
    return this.ctx
  }

  // Public access for timing alignment
  getContext(): AudioContext { return this.getCtx() }

  setEnabled(enabled: boolean) { this.enabled = enabled }
  setVolume(v: number) { this.volume = v }

  playClick(time?: number, isAccent: boolean = false) {
    if (!this.enabled) return
    const ctx = this.getCtx()
    const t = time ?? ctx.currentTime

    // Wood-block style: square wave with fast pitch sweep (high→low)
    // gives a short "tok/tik" that is timbrally distinct from the musical note tones
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.connect(gain)
    gain.connect(ctx.destination)

    osc.type = 'square'
    // Accent (beat 1): deeper "tok"  |  Regular: lighter "tik"
    osc.frequency.setValueAtTime(isAccent ? 1400 : 900, t)
    osc.frequency.exponentialRampToValueAtTime(isAccent ? 280 : 200, t + 0.018)

    gain.gain.setValueAtTime(this.volume * (isAccent ? 0.55 : 0.35), t)
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.022)

    osc.start(t)
    osc.stop(t + 0.025)
  }

  playNoteSound(noteType: 'quarter' | 'half' | 'whole' | 'eighth', time?: number) {
    if (!this.enabled) return
    const ctx = this.getCtx()
    const t = time ?? ctx.currentTime
    const freqMap = { quarter: 440, half: 370, whole: 330, eighth: 523 }
    const durMap = { quarter: 0.15, half: 0.25, whole: 0.4, eighth: 0.1 }
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.type = 'triangle'
    osc.frequency.value = freqMap[noteType]
    gain.gain.setValueAtTime(this.volume * 0.5, t)
    gain.gain.exponentialRampToValueAtTime(0.001, t + durMap[noteType])
    osc.start(t)
    osc.stop(t + durMap[noteType])
  }

  playFeedbackSound(type: 'perfect' | 'good' | 'miss') {
    const ctx = this.getCtx()
    const t = ctx.currentTime
    if (type === 'miss') {
      // Low thud
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.connect(gain); gain.connect(ctx.destination)
      osc.frequency.value = 150
      gain.gain.setValueAtTime(0.3, t)
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.2)
      osc.start(t); osc.stop(t + 0.2)
    } else {
      // Rising chime
      const freq = type === 'perfect' ? 880 : 660
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.connect(gain); gain.connect(ctx.destination)
      osc.type = 'sine'
      osc.frequency.value = freq
      gain.gain.setValueAtTime(0.4, t)
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.15)
      osc.start(t); osc.stop(t + 0.15)
    }
  }

  playLevelComplete() {
    const ctx = this.getCtx()
    const notes = [523, 659, 784, 1047]
    notes.forEach((freq, i) => {
      const t = ctx.currentTime + i * 0.15
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.connect(gain); gain.connect(ctx.destination)
      osc.type = 'sine'
      osc.frequency.value = freq
      gain.gain.setValueAtTime(0.4, t)
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.3)
      osc.start(t); osc.stop(t + 0.3)
    })
  }

  // Schedule a full pattern playback with metronome
  schedulePattern(
    pattern: import('./RhythmPattern').RhythmPattern,
    bpm: number,
    withMetronome: boolean,
    onBeat?: (beat: number) => void,
    onPatternEnd?: () => void
  ): () => void {
    const ctx = this.getCtx()
    const msPerBeat = (60 / bpm) * 1000
    const startTime = ctx.currentTime + 0.1
    const timeouts: number[] = []

    if (withMetronome) {
      for (let beat = 0; beat < pattern.totalBeats; beat++) {
        const t = startTime + (beat * msPerBeat / 1000)
        this.playClick(t, beat === 0)
      }
    }

    pattern.notes.forEach(note => {
      const delay = note.tapBeat * msPerBeat
      const t = startTime + delay / 1000
      this.playNoteSound(note.type, t)
      if (onBeat) {
        const timeout = window.setTimeout(() => onBeat(note.tapBeat), delay + 100)
        timeouts.push(timeout)
      }
    })

    if (onPatternEnd) {
      const totalMs = pattern.totalBeats * msPerBeat
      const timeout = window.setTimeout(onPatternEnd, totalMs + 200)
      timeouts.push(timeout)
    }

    return () => timeouts.forEach(clearTimeout)
  }

  resume() {
    if (this.ctx?.state === 'suspended') this.ctx.resume()
  }
}

export const audioEngine = new AudioEngine()
