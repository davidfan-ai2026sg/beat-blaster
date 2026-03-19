export class MicEngine {
  private ctx: AudioContext | null = null
  private analyser: AnalyserNode | null = null
  private source: MediaStreamAudioSourceNode | null = null
  private stream: MediaStream | null = null
  private isActive = false
  private lastTapTime = 0
  private animFrame: number | null = null
  private _onTapCallback: (() => void) | null = null
  private _debounceMs = 300
  private _rollingAvg = 0   // tracks background noise level

  public currentLevel = 0
  public debugPeak = 0
  public debugBg = 0
  public debugDetections = 0

  async startListening(): Promise<boolean> {
    try {
      this.stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      this.ctx = new AudioContext()
      this.analyser = this.ctx.createAnalyser()
      this.analyser.fftSize = 256
      this.source = this.ctx.createMediaStreamSource(this.stream)
      this.source.connect(this.analyser)
      this.isActive = true
      this.lastTapTime = 0
      this._rollingAvg = 0
      this.detectLoop()
      return true
    } catch (e) {
      console.error('[MicEngine] startListening failed:', e)
      return false
    }
  }

  enableDetection(onTap: () => void) { this._onTapCallback = onTap }
  disableDetection()                  { this._onTapCallback = null  }
  setDebounce(ms: number)             { this._debounceMs = ms       }

  stopListening() {
    this.isActive = false
    this._onTapCallback = null
    if (this.animFrame !== null) { cancelAnimationFrame(this.animFrame); this.animFrame = null }
    this.stream?.getTracks().forEach(t => t.stop())
    this.source?.disconnect()
    this.ctx?.close().catch(() => {})
    this.ctx = null; this.analyser = null; this.source = null; this.stream = null
    this.currentLevel = 0
  }

  get listening(): boolean                    { return this.isActive }
  get onTapCallback(): (() => void) | null    { return this._onTapCallback }

  private detectLoop() {
    if (!this.analyser) return
    const bufferLength = this.analyser.frequencyBinCount
    const dataArray = new Float32Array(bufferLength)

    const tick = () => {
      if (!this.isActive || !this.analyser) return
      this.animFrame = requestAnimationFrame(tick)

      this.analyser.getFloatTimeDomainData(dataArray)

      // Peak amplitude — far better than RMS for clap detection
      let peak = 0
      for (let i = 0; i < bufferLength; i++) {
        const abs = Math.abs(dataArray[i])
        if (abs > peak) peak = abs
      }

      this.currentLevel = Math.min(1, peak * 3)
      this.debugPeak = peak

      // Adaptive background: slow-tracking average of recent amplitude.
      // Claps are transient spikes; continuous noise inflates this average.
      // ALPHA=0.05 → half-life ~230ms, so a short clap won't raise the baseline.
      const ALPHA = 0.05
      this._rollingAvg = ALPHA * peak + (1 - ALPHA) * this._rollingAvg
      this.debugBg = this._rollingAvg

      const now = performance.now()
      // Must exceed both an absolute floor AND be 4× above background noise.
      // In a quiet room rollingAvg≈0.002 → threshold≈0.04 (soft claps work).
      // Near construction noise rollingAvg≈0.04 → threshold≈0.16 (only loud claps).
      const ABSOLUTE_MIN   = 0.04
      const RELATIVE_MULT  = 4
      const threshold = Math.max(ABSOLUTE_MIN, this._rollingAvg * RELATIVE_MULT)

      if (peak > threshold && now - this.lastTapTime > this._debounceMs) {
        this.lastTapTime = now
        this.debugDetections++
        console.log(`[MicEngine] HIT  peak=${peak.toFixed(3)}  bg=${this._rollingAvg.toFixed(3)}  thr=${threshold.toFixed(3)}`)
        if (this._onTapCallback) this._onTapCallback()
      }
    }

    tick()
  }
}

export const micEngine = new MicEngine()
