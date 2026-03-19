export type TapResult = 'perfect' | 'good' | 'early' | 'late' | 'miss'

export interface TapScore {
  result: TapResult
  deviation: number  // ms off from target
  points: number
  noteIndex: number  // which note was matched (-1 for unmatched miss)
}

// Wider windows suit beginners and absorb mic/audio latency (~16-30ms)
const WINDOWS = {
  perfect: 120,    // ±120ms  (was ±80ms)
  good:    260,    // ±260ms  (was ±180ms)
  acceptable: 420  // ±420ms early/late  (was ±300ms)
}

const POINTS = {
  perfect: 100,
  good: 70,    // was 60
  early: 35,   // was 20
  late: 35,    // was 20
  miss: 0
}

// No offset needed: the React implementation schedules metronome clicks
// via setTimeout with no lookahead, so the timing engine starts in sync.
const START_OFFSET_MS = 0

export class TimingEngine {
  private expectedTimes: number[] = []
  private hitIndices: Set<number> = new Set()
  private startTime: number = 0

  init(expectedTimes: number[], _bpm: number) {
    this.expectedTimes = expectedTimes
    this.hitIndices = new Set()
    this.startTime = performance.now() - START_OFFSET_MS
  }

  // Use when the audio beat-0 time is known in advance (AudioContext-derived).
  initAt(expectedTimes: number[], perfBeat0: number) {
    this.expectedTimes = expectedTimes
    this.hitIndices = new Set()
    this.startTime = perfBeat0
  }

  recordTap(): TapScore {
    const now = performance.now()
    const elapsed = now - this.startTime

    // Find nearest unhit expected beat
    let bestIndex = -1
    let bestDev = Infinity

    this.expectedTimes.forEach((t, i) => {
      if (this.hitIndices.has(i)) return
      const dev = Math.abs(elapsed - t)
      if (dev < bestDev) {
        bestDev = dev
        bestIndex = i
      }
    })

    if (bestIndex === -1 || bestDev > WINDOWS.acceptable + 100) {
      return { result: 'miss', deviation: 9999, points: 0, noteIndex: -1 }
    }

    const deviation = elapsed - this.expectedTimes[bestIndex]
    this.hitIndices.add(bestIndex)

    let result: TapResult
    if (bestDev <= WINDOWS.perfect)     result = 'perfect'
    else if (bestDev <= WINDOWS.good)   result = 'good'
    else if (deviation < 0)             result = 'early'
    else                                result = 'late'

    return { result, deviation, points: POINTS[result], noteIndex: bestIndex }
  }

  isHit(index: number): boolean {
    return this.hitIndices.has(index)
  }

  getMissedNotes(): number {
    return this.expectedTimes.length - this.hitIndices.size
  }

  getTotalPossiblePoints(): number {
    return this.expectedTimes.length * POINTS.perfect
  }

  // More forgiving star thresholds for beginner learners
  calculateStars(totalPoints: number, totalPossible: number): number {
    if (totalPossible === 0) return 0
    const pct = totalPoints / totalPossible
    if (pct >= 0.80) return 3   // was 0.90
    if (pct >= 0.50) return 2   // was 0.65
    if (pct >= 0.25) return 1   // was 0.35
    return 0
  }
}
