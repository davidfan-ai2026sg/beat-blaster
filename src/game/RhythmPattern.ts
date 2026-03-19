export type NoteType = 'quarter' | 'half' | 'whole' | 'eighth'

export interface Note {
  type: NoteType
  beats: number       // duration in beats (quarter=1, half=2, whole=4, eighth=0.5)
  tapBeat: number     // which beat to tap on (0-indexed from measure start)
}

export interface RhythmPattern {
  id: number
  name: string
  notes: Note[]
  timeSignature: [number, number]  // e.g. [4, 4]
  totalBeats: number
  description: string
}

// Given a pattern and BPM, returns array of tap timestamps in ms (relative to start)
export function getExpectedTapTimes(pattern: RhythmPattern, bpm: number): number[] {
  const msPerBeat = (60 / bpm) * 1000
  return pattern.notes.map(note => note.tapBeat * msPerBeat)
}

export function getNoteSymbol(type: NoteType): string {
  switch (type) {
    case 'quarter': return '♩'
    case 'half': return '𝅗𝅥'
    case 'whole': return '𝅝'
    case 'eighth': return '♪'
  }
}

export function getNoteColor(type: NoteType): number {
  switch (type) {
    case 'quarter': return 0xf59e0b
    case 'half': return 0x60a5fa
    case 'whole': return 0xa78bfa
    case 'eighth': return 0x34d399
  }
}
