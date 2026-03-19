import { RhythmPattern } from './RhythmPattern'

export interface Level {
  id: number
  name: string
  planet: string        // name of the planet/world
  planetColor: number   // hex color for the planet circle
  pattern: RhythmPattern
  bpm: number
  requiredStars: number // stars needed to unlock this level
  worldDescription: string
}

export const LEVELS: Level[] = [
  // World 1: Pulse Prime (quarter notes only)
  {
    id: 1, name: 'Steady Beat', planet: 'Pulse Prime', planetColor: 0x60a5fa,
    bpm: 60, requiredStars: 0, worldDescription: 'Quarter notes - 1 beat each',
    pattern: {
      id: 1, name: 'Four Quarters', timeSignature: [4,4], totalBeats: 4,
      description: 'Four quarter notes',
      notes: [
        { type: 'quarter', beats: 1, tapBeat: 0 },
        { type: 'quarter', beats: 1, tapBeat: 1 },
        { type: 'quarter', beats: 1, tapBeat: 2 },
        { type: 'quarter', beats: 1, tapBeat: 3 },
      ]
    }
  },
  {
    id: 2, name: 'Stay on Beat', planet: 'Pulse Prime', planetColor: 0x60a5fa,
    bpm: 70, requiredStars: 1, worldDescription: 'Quarter notes faster',
    pattern: {
      id: 2, name: 'Four Quarters Fast', timeSignature: [4,4], totalBeats: 4,
      description: 'Four quarter notes, faster',
      notes: [
        { type: 'quarter', beats: 1, tapBeat: 0 },
        { type: 'quarter', beats: 1, tapBeat: 1 },
        { type: 'quarter', beats: 1, tapBeat: 2 },
        { type: 'quarter', beats: 1, tapBeat: 3 },
      ]
    }
  },
  {
    id: 3, name: 'Two and Rest', planet: 'Half Moon', planetColor: 0xa78bfa,
    bpm: 60, requiredStars: 3, worldDescription: 'Half notes - 2 beats each',
    pattern: {
      id: 3, name: 'Two Halves', timeSignature: [4,4], totalBeats: 4,
      description: 'Two half notes',
      notes: [
        { type: 'half', beats: 2, tapBeat: 0 },
        { type: 'half', beats: 2, tapBeat: 2 },
      ]
    }
  },
  {
    id: 4, name: 'Mix It Up', planet: 'Half Moon', planetColor: 0xa78bfa,
    bpm: 65, requiredStars: 5, worldDescription: 'Quarter and half notes',
    pattern: {
      id: 4, name: 'Quarter Half Mix', timeSignature: [4,4], totalBeats: 4,
      description: 'Quarter then half then quarter',
      notes: [
        { type: 'quarter', beats: 1, tapBeat: 0 },
        { type: 'half', beats: 2, tapBeat: 1 },
        { type: 'quarter', beats: 1, tapBeat: 3 },
      ]
    }
  },
  {
    id: 5, name: 'Big Hold', planet: 'Whole World', planetColor: 0xf59e0b,
    bpm: 60, requiredStars: 7, worldDescription: 'Whole note - 4 beats',
    pattern: {
      id: 5, name: 'Whole Note', timeSignature: [4,4], totalBeats: 4,
      description: 'One whole note',
      notes: [
        { type: 'whole', beats: 4, tapBeat: 0 },
      ]
    }
  },
  {
    id: 6, name: 'Whole + Quarters', planet: 'Whole World', planetColor: 0xf59e0b,
    bpm: 65, requiredStars: 9, worldDescription: 'Mix of all so far',
    pattern: {
      id: 6, name: 'Mixed Bag', timeSignature: [4,4], totalBeats: 8,
      description: 'Whole note then four quarters',
      notes: [
        { type: 'whole', beats: 4, tapBeat: 0 },
        { type: 'quarter', beats: 1, tapBeat: 4 },
        { type: 'quarter', beats: 1, tapBeat: 5 },
        { type: 'quarter', beats: 1, tapBeat: 6 },
        { type: 'quarter', beats: 1, tapBeat: 7 },
      ]
    }
  },
  {
    id: 7, name: 'Speed Burst', planet: 'Eighth Isle', planetColor: 0x34d399,
    bpm: 70, requiredStars: 11, worldDescription: 'Eighth notes intro',
    pattern: {
      id: 7, name: 'Eighth Intro', timeSignature: [4,4], totalBeats: 4,
      description: 'Four pairs of eighth notes',
      notes: [
        { type: 'eighth', beats: 0.5, tapBeat: 0 },
        { type: 'eighth', beats: 0.5, tapBeat: 0.5 },
        { type: 'eighth', beats: 0.5, tapBeat: 1 },
        { type: 'eighth', beats: 0.5, tapBeat: 1.5 },
        { type: 'quarter', beats: 1, tapBeat: 2 },
        { type: 'quarter', beats: 1, tapBeat: 3 },
      ]
    }
  },
  {
    id: 8, name: 'Eighth Frenzy', planet: 'Eighth Isle', planetColor: 0x34d399,
    bpm: 75, requiredStars: 14, worldDescription: 'More eighth notes',
    pattern: {
      id: 8, name: 'Eighth Frenzy', timeSignature: [4,4], totalBeats: 4,
      description: 'Eight eighth notes',
      notes: [
        { type: 'eighth', beats: 0.5, tapBeat: 0 },
        { type: 'eighth', beats: 0.5, tapBeat: 0.5 },
        { type: 'eighth', beats: 0.5, tapBeat: 1 },
        { type: 'eighth', beats: 0.5, tapBeat: 1.5 },
        { type: 'eighth', beats: 0.5, tapBeat: 2 },
        { type: 'eighth', beats: 0.5, tapBeat: 2.5 },
        { type: 'eighth', beats: 0.5, tapBeat: 3 },
        { type: 'eighth', beats: 0.5, tapBeat: 3.5 },
      ]
    }
  },
  {
    id: 9, name: 'Pattern Mix', planet: 'Combo Crater', planetColor: 0xf87171,
    bpm: 75, requiredStars: 17, worldDescription: 'All note types together',
    pattern: {
      id: 9, name: 'All Notes', timeSignature: [4,4], totalBeats: 4,
      description: 'Eighth, quarter, half mix',
      notes: [
        { type: 'eighth', beats: 0.5, tapBeat: 0 },
        { type: 'eighth', beats: 0.5, tapBeat: 0.5 },
        { type: 'quarter', beats: 1, tapBeat: 1 },
        { type: 'half', beats: 2, tapBeat: 2 },
      ]
    }
  },
  {
    id: 10, name: 'Rhythm Rider', planet: 'Combo Crater', planetColor: 0xf87171,
    bpm: 80, requiredStars: 20, worldDescription: 'Challenging combos',
    pattern: {
      id: 10, name: 'Combo 1', timeSignature: [4,4], totalBeats: 4,
      description: 'Half, eighth-eighth, quarter',
      notes: [
        { type: 'half', beats: 2, tapBeat: 0 },
        { type: 'eighth', beats: 0.5, tapBeat: 2 },
        { type: 'eighth', beats: 0.5, tapBeat: 2.5 },
        { type: 'quarter', beats: 1, tapBeat: 3 },
      ]
    }
  },
  {
    id: 11, name: 'Synco Star', planet: 'Sync Station', planetColor: 0xfbbf24,
    bpm: 80, requiredStars: 23, worldDescription: 'Off-beat rhythms',
    pattern: {
      id: 11, name: 'Syncopation 1', timeSignature: [4,4], totalBeats: 4,
      description: 'Quarter, two eighths, quarter, quarter',
      notes: [
        { type: 'quarter', beats: 1, tapBeat: 0 },
        { type: 'eighth', beats: 0.5, tapBeat: 1 },
        { type: 'eighth', beats: 0.5, tapBeat: 1.5 },
        { type: 'quarter', beats: 1, tapBeat: 2 },
        { type: 'quarter', beats: 1, tapBeat: 3 },
      ]
    }
  },
  {
    id: 12, name: 'Fast Fingers', planet: 'Sync Station', planetColor: 0xfbbf24,
    bpm: 85, requiredStars: 26, worldDescription: 'Fast and tricky',
    pattern: {
      id: 12, name: 'Syncopation 2', timeSignature: [4,4], totalBeats: 4,
      description: 'Two eighths, half, two eighths',
      notes: [
        { type: 'eighth', beats: 0.5, tapBeat: 0 },
        { type: 'eighth', beats: 0.5, tapBeat: 0.5 },
        { type: 'half', beats: 2, tapBeat: 1 },
        { type: 'eighth', beats: 0.5, tapBeat: 3 },
        { type: 'eighth', beats: 0.5, tapBeat: 3.5 },
      ]
    }
  },
  {
    id: 13, name: 'Boss Rush', planet: 'Nova Nexus', planetColor: 0xec4899,
    bpm: 85, requiredStars: 29, worldDescription: 'Boss level - two measures',
    pattern: {
      id: 13, name: 'Boss Pattern 1', timeSignature: [4,4], totalBeats: 8,
      description: 'Two measures of mixed rhythms',
      notes: [
        { type: 'quarter', beats: 1, tapBeat: 0 },
        { type: 'eighth', beats: 0.5, tapBeat: 1 },
        { type: 'eighth', beats: 0.5, tapBeat: 1.5 },
        { type: 'half', beats: 2, tapBeat: 2 },
        { type: 'eighth', beats: 0.5, tapBeat: 4 },
        { type: 'eighth', beats: 0.5, tapBeat: 4.5 },
        { type: 'quarter', beats: 1, tapBeat: 5 },
        { type: 'quarter', beats: 1, tapBeat: 6 },
        { type: 'quarter', beats: 1, tapBeat: 7 },
      ]
    }
  },
  {
    id: 14, name: 'Galaxy Master', planet: 'Nova Nexus', planetColor: 0xec4899,
    bpm: 90, requiredStars: 32, worldDescription: 'Near the end!',
    pattern: {
      id: 14, name: 'Boss Pattern 2', timeSignature: [4,4], totalBeats: 8,
      description: 'Complex two-measure pattern',
      notes: [
        { type: 'eighth', beats: 0.5, tapBeat: 0 },
        { type: 'eighth', beats: 0.5, tapBeat: 0.5 },
        { type: 'eighth', beats: 0.5, tapBeat: 1 },
        { type: 'eighth', beats: 0.5, tapBeat: 1.5 },
        { type: 'half', beats: 2, tapBeat: 2 },
        { type: 'quarter', beats: 1, tapBeat: 4 },
        { type: 'eighth', beats: 0.5, tapBeat: 5 },
        { type: 'eighth', beats: 0.5, tapBeat: 5.5 },
        { type: 'whole', beats: 4, tapBeat: 6 },
      ]
    }
  },
  {
    id: 15, name: 'Beat Blaster!', planet: 'Final Frontier', planetColor: 0xffffff,
    bpm: 95, requiredStars: 36, worldDescription: 'The ultimate challenge!',
    pattern: {
      id: 15, name: 'Final Boss', timeSignature: [4,4], totalBeats: 8,
      description: 'The ultimate rhythm',
      notes: [
        { type: 'quarter', beats: 1, tapBeat: 0 },
        { type: 'eighth', beats: 0.5, tapBeat: 1 },
        { type: 'eighth', beats: 0.5, tapBeat: 1.5 },
        { type: 'quarter', beats: 1, tapBeat: 2 },
        { type: 'eighth', beats: 0.5, tapBeat: 3 },
        { type: 'eighth', beats: 0.5, tapBeat: 3.5 },
        { type: 'half', beats: 2, tapBeat: 4 },
        { type: 'eighth', beats: 0.5, tapBeat: 6 },
        { type: 'eighth', beats: 0.5, tapBeat: 6.5 },
        { type: 'quarter', beats: 1, tapBeat: 7 },
      ]
    }
  },
]

export function getTotalStars(): number {
  return LEVELS.reduce((sum, _l) => sum + 3, 0) // max 3 stars per level
}

export function getLevelById(id: number): Level | undefined {
  return LEVELS.find(l => l.id === id)
}
