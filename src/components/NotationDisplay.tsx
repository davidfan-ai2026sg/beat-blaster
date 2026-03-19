import { useEffect, useRef } from 'react'
import { Renderer, Stave, StaveNote, Voice, Formatter, Beam } from 'vexflow'
import type { RhythmPattern } from '../game/RhythmPattern'
import type { TapScore } from '../game/TimingEngine'

interface Props {
  pattern: RhythmPattern
  phase?: 'learn' | 'play'
  activeIndex?: number
  hitIndices?: Set<number>
  missedIndices?: Set<number>
  noteResults?: Map<number, TapScore>
}

const DUR: Record<string, string> = { quarter: 'q', half: 'h', whole: 'w', eighth: '8' }
const INK = '#1a1201'

// Only flag problematic notes. perfect/good are silent.
const PROBLEM_LABEL: Record<string, { symbol: string; color: string }> = {
  early: { symbol: '▲',  color: '#c2410c' },   // tapped before the beat
  late:  { symbol: '▼',  color: '#c2410c' },   // tapped after the beat
  miss:  { symbol: '✕',  color: '#b91c1c' },   // not tapped
}

export function NotationDisplay({
  pattern, phase = 'learn', activeIndex = -1,
  hitIndices, missedIndices, noteResults,
}: Props) {
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    el.innerHTML = ''

    const hasLabels = noteResults && noteResults.size > 0
    const W = el.offsetWidth || 640
    const H = hasLabels ? 150 : 130

    const renderer = new Renderer(el, Renderer.Backends.SVG)
    renderer.resize(W, H)
    const ctx = renderer.getContext()
    ctx.setFont('Arial', 10)

    const [beatsPerMeasure, beatValue] = pattern.timeSignature

    // Group notes into measures
    type MGroup = { globalIdx: number; note: RhythmPattern['notes'][0] }[]
    const measures: MGroup[] = []
    let cur: MGroup = []
    let beatAcc = 0
    pattern.notes.forEach((note, i) => {
      cur.push({ globalIdx: i, note })
      beatAcc += note.beats
      if (Math.round(beatAcc * 100) >= Math.round(beatsPerMeasure * 100)) {
        measures.push(cur); cur = []; beatAcc = 0
      }
    })
    if (cur.length > 0) measures.push(cur)

    const CLEF_EXTRA = 68
    const availW = W - 24
    const measureW = (availW - CLEF_EXTRA) / measures.length

    let x = 12
    const notePositions: { globalIdx: number; vn: StaveNote }[] = []

    measures.forEach((measure, mi) => {
      const staveW = mi === 0 ? measureW + CLEF_EXTRA : measureW
      const stave = new Stave(x, 18, staveW)
      stave.setStyle({ strokeStyle: INK, fillStyle: INK })
      if (mi === 0) stave.addClef('treble').addTimeSignature(`${beatsPerMeasure}/${beatValue}`)
      stave.setContext(ctx).draw()

      const vfNotes = measure.map(({ globalIdx, note }) => {
        const vn = new StaveNote({ keys: ['b/4'], duration: DUR[note.type] ?? 'q' })

        if (phase === 'play') {
          const color =
            missedIndices?.has(globalIdx) ? '#b91c1c' :
            hitIndices?.has(globalIdx)    ? '#9ca3af' :
            globalIdx === activeIndex     ? '#1d4ed8' : INK
          vn.setStyle({ fillStyle: color, strokeStyle: color })
        } else {
          vn.setStyle({ fillStyle: INK, strokeStyle: INK })
        }

        notePositions.push({ globalIdx, vn })
        return vn
      })

      const beams = Beam.generateBeams(vfNotes)
      const voice = new Voice({ numBeats: beatsPerMeasure, beatValue })
      voice.setStrict(false)
      voice.addTickables(vfNotes)
      new Formatter().joinVoices([voice]).format([voice], staveW - (mi === 0 ? 82 : 18))
      voice.draw(ctx, stave)
      beams.forEach(b => b.setContext(ctx).draw())
      x += staveW
    })

    // Per-note problem labels (result phase only, early/late/miss only)
    if (hasLabels) {
      const svgEl = el.querySelector('svg')
      if (svgEl) {
        notePositions.forEach(({ globalIdx, vn }) => {
          const score = noteResults!.get(globalIdx)
          if (!score) return
          const lbl = PROBLEM_LABEL[score.result]
          if (!lbl) return   // perfect/good: no label

          const noteX = vn.getAbsoluteX()
          // Position label just below the note head
          const noteY  = vn.getYs()[0]
          const labelY = noteY + 26

          const text = document.createElementNS('http://www.w3.org/2000/svg', 'text')
          text.setAttribute('x', String(noteX))
          text.setAttribute('y', String(labelY))
          text.setAttribute('text-anchor', 'middle')
          // Inline style has highest specificity — overrides any VexFlow CSS
          text.setAttribute('style',
            `fill:${lbl.color};font-size:12px;font-family:monospace;font-weight:700`)
          text.textContent = lbl.symbol
          svgEl.appendChild(text)
        })
      }
    }
  }, [pattern, phase, activeIndex, hitIndices, missedIndices, noteResults])

  return <div ref={ref} style={{ width: '100%', lineHeight: 0 }} />
}
