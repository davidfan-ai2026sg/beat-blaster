import { useEffect, useRef, useState } from 'react'
import { NotationDisplay } from '../components/NotationDisplay'
import { getLevelById, LEVELS } from '../game/levels'
import { TimingEngine, type TapScore } from '../game/TimingEngine'
import { getExpectedTapTimes } from '../game/RhythmPattern'
import { audioEngine } from '../game/AudioEngine'
import { micEngine } from '../game/MicEngine'

interface Props {
  levelId: number
  onNextLevel: (id: number) => void
  onBack: () => void
}

const NAV_ENABLE_DELAY_MS  = 1500
const DOUBLE_CLAP_WINDOW   = 1200   // ms between first and second nav clap
const RHYTHM_DEBOUNCE_MS   = 300    // prevents echo triggering double-tap during rhythm
const NAV_DEBOUNCE_MS      = 100    // lower during navigation so double-clap can register
const TRIPLE_CLAP_WINDOW   = 1200   // all 3 pause-claps must land within this window
const BEAT_COLORS = ['#b91c1c', '#a16207', '#15803d', '#1d4ed8']
const MAX_REPLAYS = 3

type Phase = 'idle' | 'playing' | 'countin' | 'clap' | 'result'

function getProgress() {
  try { return JSON.parse(localStorage.getItem('beatblaster_progress') || '{}') as { stars?: Record<number,number>; settings?: { metronome?: boolean } } }
  catch { return {} }
}
function saveProgress(levelId: number, stars: number) {
  const p = getProgress()
  const s = p.stars ?? {}
  if ((s[levelId] ?? 0) < stars) { s[levelId] = stars; localStorage.setItem('beatblaster_progress', JSON.stringify({ ...p, stars: s })) }
}

export function PracticePage({ levelId, onNextLevel, onBack }: Props) {
  const level = getLevelById(levelId)

  // ── Render state ────────────────────────────────
  const [phase, setPhase]             = useState<Phase>('idle')
  const [activeNoteIdx, setActive]    = useState(-1)
  const [hitIndices,   setHit]        = useState(new Set<number>())
  const [missedIndices, setMissed]    = useState(new Set<number>())
  const [beatDisplay,  setBeat]       = useState(-1)
  const [countInBeat,  setCountIn]    = useState(-1)
  const [feedbackKey,  setFbKey]      = useState(0)
  const [feedbackText, setFbText]     = useState('')
  const [feedbackColor,setFbColor]    = useState('#15803d')
  const [feedbackBig,  setFbBig]      = useState(false)
  const [micLive,      setMicLive]    = useState<'pending'|'live'|'failed'>('pending')
  const [micLevel,     setMicLevel]   = useState(0)
  const [replayCount,  setReplayCount]= useState(0)
  const [stars,        setStars]      = useState(0)
  const [navReady,     setNavReady]   = useState(false)
  const [noteResults,  setNoteResults]= useState<Map<number, TapScore>>(new Map())
  const [micPaused,    setMicPaused]  = useState(false)
  const [debugLog,     setDebugLog]   = useState<string[]>([])
  const [showDebug,    setShowDebug]  = useState(false)

  // ── Stable refs (never cause re-render) ─────────
  const timingEngine   = useRef(new TimingEngine())
  const tapResultsRef  = useRef<TapScore[]>([])
  const noteResultsRef = useRef<Map<number, TapScore>>(new Map())
  const audioBeat0Ref  = useRef(0)   // AudioContext time of clap beat 0
  const scoreRef       = useRef(0)
  const timers         = useRef<ReturnType<typeof setTimeout>[]>([])
  const cancelPattern  = useRef<(()=>void)|null>(null)
  const micLevelTimer  = useRef<ReturnType<typeof setTimeout>|null>(null)

  // KEY: single stable callback passed to micEngine once.
  // Swap activeMic.current to change what happens on a clap.
  const activeMic      = useRef<(()=>void)|null>(null)

  // Always-current ref to onNextLevel so stale closures can still navigate
  const onNextLevelRef = useRef(onNextLevel)
  onNextLevelRef.current = onNextLevel

  // For clap-navigation double-tap detection
  const firstNavClap   = useRef<number|null>(null)
  const singleClapTmr  = useRef<ReturnType<typeof setTimeout>|null>(null)

  // Triple-clap pause tracking
  const phaseRef       = useRef<Phase>('idle')
  const tripleClap     = useRef({ count: 0, firstTime: 0 })
  const micCbRef       = useRef<() => void>(() => {})

  const t_add   = (t: ReturnType<typeof setTimeout>) => { timers.current.push(t); return t }
  const t_clear = () => { timers.current.forEach(clearTimeout); timers.current = [] }

  function dbg(msg: string) {
    const ts = (performance.now() / 1000).toFixed(2)
    const line = `[${ts}] ${msg}`
    console.log(line)
    setDebugLog(prev => [line, ...prev].slice(0, 30))
  }

  // ── Mount: start mic with one stable listener ────
  useEffect(() => {
    audioEngine.resume()

    // Build stable mic callback (uses only refs → safe to reuse across reconnects)
    const micCb = () => {
      const now = performance.now()
      const tc  = tripleClap.current
      const ph  = phaseRef.current

      // Triple-clap pause: active in all phases except clap (beat tapping conflicts)
      if (ph !== 'clap') {
        if (tc.count > 0 && now - tc.firstTime <= TRIPLE_CLAP_WINDOW) {
          tc.count++
          if (tc.count >= 3) {
            tc.count = 0
            doPause()
            return
          }
        } else {
          tc.count = 1
          tc.firstTime = now
        }
      } else {
        tc.count = 0
      }

      dbg(`MIC HIT  activeMic=${activeMic.current ? 'SET' : 'null'}`)
      activeMic.current?.()
    }
    micCbRef.current = micCb

    micEngine.startListening().then(ok => {
      setMicLive(ok ? 'live' : 'failed')
      if (ok) {
        micEngine.enableDetection(micCb)
        micEngine.setDebounce(NAV_DEBOUNCE_MS)
        activeMic.current = handleIdleClap
        dbg('mount: activeMic=handleIdleClap')
      }
    })

    const pollLevel = () => { setMicLevel(micEngine.currentLevel); micLevelTimer.current = setTimeout(pollLevel, 40) }
    micLevelTimer.current = setTimeout(pollLevel, 40)

    return () => {
      t_clear()
      if (cancelPattern.current) cancelPattern.current()
      if (micLevelTimer.current) clearTimeout(micLevelTimer.current)
      if (singleClapTmr.current) clearTimeout(singleClapTmr.current)
      activeMic.current = null
      micEngine.stopListening()
    }
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // ── helpers that read current level via closure ──
  if (!level) return <div className="page">Level not found.</div>
  const lvl = level  // TypeScript narrowing: lvl is Level (not undefined)

  phaseRef.current = phase   // keep ref in sync for use inside stable closures

  const msPerBeat        = 60000 / lvl.bpm
  const beatsPerMeasure  = lvl.pattern.timeSignature[0]
  const withMetronome    = () => getProgress().settings?.metronome !== false
  const hasNextLevel     = LEVELS.some(l => l.id === levelId + 1)

  // ── Phase functions (all plain functions, no useCallback) ────────────

  function resetForPlay() {
    t_clear()
    if (cancelPattern.current) { cancelPattern.current(); cancelPattern.current = null }
    activeMic.current = null
    if (singleClapTmr.current) { clearTimeout(singleClapTmr.current); singleClapTmr.current = null }
    firstNavClap.current = null
    setActive(-1); setHit(new Set()); setMissed(new Set())
    setCountIn(-1); setBeat(-1); setStars(0); setNavReady(false); setNoteResults(new Map())
    scoreRef.current = 0; tapResultsRef.current = []; noteResultsRef.current = new Map()
  }

  function startPlayingPattern(isReplay: boolean) {
    resetForPlay()
    setPhase('playing')
    if (isReplay) setReplayCount(c => c + 1)

    cancelPattern.current = audioEngine.schedulePattern(
      lvl.pattern, lvl.bpm, withMetronome(),
      (beat) => setActive(lvl.pattern.notes.findIndex(n => n.tapBeat === beat)),
      () => startCountIn()
    )
  }

  function startCountIn() {
    setPhase('countin')
    setActive(-1)

    // Use AudioContext for precise click scheduling (no setTimeout jitter in audio)
    const actx   = audioEngine.getContext()
    const secPerBeat = 60 / lvl.bpm
    const lookahead  = 0.05                          // 50 ms lookahead
    const audioStart = actx.currentTime + lookahead  // AudioContext time of count-in beat 0

    // Schedule 3 count-in clicks via AudioContext
    for (let i = 0; i < 3; i++) {
      audioEngine.playClick(audioStart + i * secPerBeat, i === 0)
    }
    // Record AudioContext time of clap beat 0 (right after count-in)
    audioBeat0Ref.current = audioStart + 3 * secPerBeat

    // Visual-only updates via setTimeout (small jitter acceptable for display)
    for (let i = 0; i < 3; i++) {
      t_add(setTimeout(() => setCountIn(i), i * msPerBeat + 50))
    }
    t_add(setTimeout(() => { setCountIn(-1); startClapPhase() }, 3 * msPerBeat + 50))
  }

  function startClapPhase() {
    setPhase('clap')
    setHit(new Set()); setMissed(new Set()); setActive(0)
    scoreRef.current = 0; tapResultsRef.current = []; noteResultsRef.current = new Map()

    const expected   = getExpectedTapTimes(lvl.pattern, lvl.bpm)
    const actx       = audioEngine.getContext()
    const secPerBeat = 60 / lvl.bpm
    const audioBeat0 = audioBeat0Ref.current

    // Align timing engine to the AudioContext-scheduled beat 0
    const perfBeat0  = performance.now() + (audioBeat0 - actx.currentTime) * 1000
    timingEngine.current.initAt(expected, perfBeat0)

    // Schedule metronome via AudioContext (in sync with count-in)
    if (withMetronome()) {
      for (let b = 0; b < lvl.pattern.totalBeats; b++) {
        audioEngine.playClick(audioBeat0 + b * secPerBeat, b % beatsPerMeasure === 0)
      }
    }

    // All setTimeout delays are relative to perfBeat0 (may be a few ms in the future)
    const futureMs = Math.max(0, perfBeat0 - performance.now())

    // Active note advancement + miss checks
    expected.forEach((t, i) => {
      t_add(setTimeout(() => setActive(i), futureMs + Math.max(0, t - 150)))
      t_add(setTimeout(() => {
        if (!timingEngine.current.isHit(i)) setMissed(prev => new Set([...prev, i]))
        setActive(i + 1)
      }, futureMs + t + 700))
    })

    // Visual beat counter
    for (let b = 0; b < lvl.pattern.totalBeats; b++) {
      t_add(setTimeout(() => setBeat(b % beatsPerMeasure), futureMs + b * msPerBeat))
    }

    // Enable rhythm tap detection
    micEngine.setDebounce(RHYTHM_DEBOUNCE_MS)
    activeMic.current = handleRhythmTap
    dbg('phase=clap  activeMic=handleRhythmTap')

    // End of clap phase
    const totalMs = lvl.pattern.totalBeats * msPerBeat
    t_add(setTimeout(() => {
      activeMic.current = null
      startResultPhase()
    }, futureMs + totalMs + 1000))
  }

  function handleRhythmTap() {
    const result = timingEngine.current.recordTap()
    tapResultsRef.current.push(result)
    scoreRef.current += result.points

    // Store per-note result for post-exercise annotation
    if (result.noteIndex >= 0) {
      noteResultsRef.current.set(result.noteIndex, result)
    }

    // Sync React hit-set from timing engine (note color changes only, no toast/sound)
    setHit(() => {
      const next = new Set<number>()
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      ;(timingEngine.current as any).hitIndices.forEach((i: number) => next.add(i))
      return next
    })
  }

  function startResultPhase() {
    const finalScore  = scoreRef.current
    const possible    = timingEngine.current.getTotalPossiblePoints()
    const missed      = timingEngine.current.getMissedNotes()
    const earnedStars = timingEngine.current.calculateStars(finalScore, possible)

    // Build per-note result map; fill untapped notes as 'miss'
    const resultMap = new Map(noteResultsRef.current)
    lvl.pattern.notes.forEach((_, i) => {
      if (!resultMap.has(i)) {
        resultMap.set(i, { result: 'miss', deviation: 9999, points: 0, noteIndex: i })
      }
    })
    setNoteResults(resultMap)

    setStars(earnedStars)
    setPhase('result')
    setActive(-1)
    saveProgress(lvl.id, earnedStars)
    if (missed === 0) audioEngine.playLevelComplete()

    // Flash the earned stars as a large toast
    const starStr = earnedStars > 0 ? '★'.repeat(earnedStars) + '☆'.repeat(3 - earnedStars) : '☆☆☆'
    const starColor = earnedStars === 3 ? '#ca8a04' : earnedStars === 2 ? '#a16207' : earnedStars === 1 ? '#6b7280' : '#b91c1c'
    setFbBig(true); setFbText(starStr); setFbColor(starColor); setFbKey(k => k + 1)

    // Wait before enabling navigation so the last rhythm clap doesn't fire it
    t_add(setTimeout(() => {
      setNavReady(true)
      firstNavClap.current = null
      micEngine.setDebounce(NAV_DEBOUNCE_MS)  // looser debounce so double-clap registers
      activeMic.current = handleNavClap        // ← direct assignment, no closure chain
      dbg('phase=result  navReady=true  activeMic=handleNavClap')
    }, NAV_ENABLE_DELAY_MS))
  }

  function handleNavClap() {
    const now = performance.now()
    dbg(`NAV CLAP  firstClap=${firstNavClap.current !== null ? 'waiting' : 'none'}`)

    if (firstNavClap.current === null) {
      firstNavClap.current = now
      setFbBig(false); setFbText('👏 ×1  →  retry'); setFbColor('#a16207'); setFbKey(k => k+1)

      singleClapTmr.current = setTimeout(() => {
        if (firstNavClap.current !== null) {
          dbg('NAV: single clap → RETRY')
          firstNavClap.current = null
          activeMic.current = null
          resetForPlay()
          setReplayCount(0)
          t_add(setTimeout(() => startPlayingPattern(false), 300))
        }
      }, DOUBLE_CLAP_WINDOW)
    } else {
      const nextId = levelId + 1
      const resolvedId = LEVELS.some(l => l.id === nextId) ? nextId : 1
      dbg(`NAV: double clap → NEXT LEVEL id=${resolvedId}`)
      setFbBig(false); setFbText('👏 ×2  →  next level'); setFbColor('#1d4ed8'); setFbKey(k => k+1)
      if (singleClapTmr.current) { clearTimeout(singleClapTmr.current); singleClapTmr.current = null }
      firstNavClap.current = null
      activeMic.current = null
      onNextLevelRef.current(resolvedId)
    }
  }

  // Idle-phase handler: single clap = start, double clap = next level
  function handleIdleClap() {
    const now = performance.now()
    dbg(`IDLE CLAP  firstClap=${firstNavClap.current !== null ? 'waiting' : 'none'}`)

    if (firstNavClap.current === null) {
      firstNavClap.current = now
      setFbBig(false); setFbText('👏 ×1  →  start'); setFbColor('#15803d'); setFbKey(k => k+1)

      singleClapTmr.current = setTimeout(() => {
        if (firstNavClap.current !== null) {
          dbg('IDLE: single clap → START')
          firstNavClap.current = null
          activeMic.current = null
          startPlayingPattern(false)
        }
      }, DOUBLE_CLAP_WINDOW)
    } else {
      const nextId = levelId + 1
      const resolvedId = LEVELS.some(l => l.id === nextId) ? nextId : 1
      dbg(`IDLE: double clap → NEXT LEVEL id=${resolvedId}`)
      setFbBig(false); setFbText('👏 ×2  →  next level'); setFbColor('#1d4ed8'); setFbKey(k => k+1)
      if (singleClapTmr.current) { clearTimeout(singleClapTmr.current); singleClapTmr.current = null }
      firstNavClap.current = null
      activeMic.current = null
      onNextLevelRef.current(resolvedId)
    }
  }

  // Triple-clap pause
  function doPause() {
    dbg('TRIPLE CLAP → PAUSE')
    t_clear()
    if (cancelPattern.current) { cancelPattern.current(); cancelPattern.current = null }
    if (singleClapTmr.current) { clearTimeout(singleClapTmr.current); singleClapTmr.current = null }
    activeMic.current = null
    firstNavClap.current = null
    tripleClap.current.count = 0
    micEngine.stopListening()
    setMicLive('failed')
    setMicPaused(true)
    setPhase('idle')
    setActive(-1); setBeat(-1); setCountIn(-1); setNavReady(false)
  }

  function reconnectMic() {
    setMicLive('pending')
    setMicPaused(false)
    micEngine.startListening().then(ok => {
      setMicLive(ok ? 'live' : 'failed')
      if (ok) {
        micEngine.enableDetection(micCbRef.current)
        micEngine.setDebounce(NAV_DEBOUNCE_MS)
        activeMic.current = handleIdleClap
        dbg('mic reconnected')
      }
    })
  }

  // ── Render ───────────────────────────────────────
  const earnedStars    = getProgress().stars?.[lvl.id] ?? 0
  const barColor       = micLevel > 0.6 ? '#b91c1c' : micLevel > 0.3 ? '#a16207' : '#15803d'
  const canReplay      = replayCount < MAX_REPLAYS && (phase === 'idle' || phase === 'playing' || phase === 'countin')

  return (
    <div className="page">
      {/* Top bar */}
      <div className="topbar">
        <button className="btn-ghost" onClick={() => { t_clear(); activeMic.current = null; micEngine.stopListening(); onBack() }}>← Back</button>
        <div style={{ textAlign: 'center' }}>
          <span className="serif" style={{ fontSize: 18, fontWeight: 600 }}>{lvl.name}</span>
          <div style={{ fontSize: 12, color: 'var(--ink3)', fontStyle: 'italic', marginTop: 2 }}>
            {lvl.planet} · ♩ = {lvl.bpm}
          </div>
        </div>
        <div style={{ display: 'flex', gap: 3 }}>
          {[1,2,3].map(s => <span key={s} style={{ fontSize: 16, color: s <= earnedStars ? '#ca8a04' : 'var(--rule)' }}>★</span>)}
        </div>
      </div>

      {/* Card */}
      <div className="card" style={{ position: 'relative' }}>

        {/* Notation */}
        <div className="notation-card">
          <div className="notation-label">
            <span className="dot" style={{ background:
              phase === 'clap'   ? '#1d4ed8' :
              phase === 'playing'|| phase === 'countin' ? '#15803d' :
              phase === 'result' ? '#ca8a04' : 'var(--rule)' }} />
            {phase === 'idle'    && 'Score'}
            {phase === 'playing' && 'Listen'}
            {phase === 'countin' && 'Get ready…'}
            {phase === 'clap'    && 'Clap to the beat'}
            {phase === 'result'  && <span style={{ color:'#ca8a04' }}>{'★'.repeat(stars)}{'☆'.repeat(3-stars)}</span>}
          </div>
          <NotationDisplay
            pattern={lvl.pattern}
            phase={phase === 'clap' || phase === 'result' ? 'play' : 'learn'}
            activeIndex={activeNoteIdx}
            hitIndices={hitIndices}
            missedIndices={missedIndices}
            noteResults={phase === 'result' ? noteResults : undefined}
          />
        </div>

        {/* Count-in / result hint */}
        <div className="countin-display">
          {phase === 'countin' && countInBeat >= 0 &&
            <span style={{ color: BEAT_COLORS[countInBeat] }}>{3 - countInBeat}</span>}

          {(phase === 'idle') && (
            <div style={{ textAlign:'center', fontFamily:'inherit' }}>
              {micLive === 'live'
                ? <div style={{ fontSize:14, color:'var(--ink3)', lineHeight:2.2 }}>
                    <div>👏 &nbsp;start</div>
                    <div>👏👏 &nbsp;{hasNextLevel ? 'next level' : 'back to level 1'}</div>
                  </div>
                : <span style={{ fontSize:14, color:'var(--ink3)' }}>Press Listen to start</span>}
            </div>
          )}

          {phase === 'playing' &&
            <span style={{ fontSize:14, color:'var(--ink3)', fontFamily:'inherit' }}>Listen carefully…</span>}

          {phase === 'result' && (
            <div style={{ textAlign:'center', fontFamily:'inherit' }}>
              {navReady
                ? <div style={{ fontSize:14, color:'var(--ink3)', lineHeight:2.2 }}>
                    <div>👏 &nbsp;try again</div>
                    <div>👏👏 &nbsp;{hasNextLevel ? 'next level' : 'back to level 1'}</div>
                  </div>
                : <span style={{ fontSize:13, color:'var(--ink3)' }}>…</span>}
            </div>
          )}
        </div>

        {/* Beat dots: 3 countdown circles + beat circles */}
        <div className="beat-row">
          {[3, 2, 1].map((n, i) => {
            const active = phase === 'countin' && countInBeat === i
            return (
              <div key={`cd-${i}`}
                className={`beat-dot beat-dot--countdown${active ? ' active' : ''}`}
                style={active ? { background: BEAT_COLORS[i], borderColor: BEAT_COLORS[i] } : {}}>
                {n}
              </div>
            )
          })}

          <div className="beat-row-divider" />

          {Array.from({ length: beatsPerMeasure }).map((_, i) => (
            <div key={i} className={`beat-dot ${beatDisplay === i && phase !== 'result' ? 'active' : ''}`}
              style={beatDisplay === i && phase !== 'result' ? { background: BEAT_COLORS[i], borderColor: BEAT_COLORS[i] } : {}}>
              {i + 1}
            </div>
          ))}
        </div>

        {/* Controls */}
        <div className="controls-row">
          <button className="btn-ghost" disabled={!canReplay} onClick={() => canReplay && startPlayingPattern(true)}>
            ↩ Replay {replayCount > 0 ? `(${MAX_REPLAYS - replayCount} left)` : ''}
          </button>

          {phase === 'idle'    && <button className="btn-primary" onClick={() => { firstNavClap.current = null; activeMic.current = null; startPlayingPattern(false) }}>▶ Listen</button>}
          {(phase === 'playing'|| phase === 'countin') &&
            <span style={{ fontSize:13, color:'var(--ink3)', fontStyle:'italic' }}>{phase === 'playing' ? 'Playing…' : 'Count-in…'}</span>}
          {phase === 'clap'   && <span style={{ fontSize:13, color:'var(--ink3)', fontStyle:'italic' }}>👏 Clap!</span>}
          {phase === 'result' && (
            <div style={{ display:'flex', gap:10 }}>
              <button className="btn-ghost"    onClick={() => { resetForPlay(); setReplayCount(0); t_add(setTimeout(() => startPlayingPattern(false), 300)) }}>↩ Try again</button>
              {hasNextLevel && <button className="btn-primary" onClick={() => onNextLevel(levelId + 1)}>Next →</button>}
            </div>
          )}
        </div>

        {/* Feedback toast */}
        {feedbackText && <div key={feedbackKey} className={`feedback-toast${feedbackBig ? ' feedback-toast--stars' : ''}`} style={{ color: feedbackColor }}>{feedbackText}</div>}
      </div>

      {/* Mic bar */}
      <div className="mic-bar-row" style={{ maxWidth:700 }}>
        <div className={`mic-dot ${micLive==='live'?'live':micLive==='failed'?'failed':''}`} />
        <div className="mic-bar-track">
          <div className="mic-bar-fill" style={{ width:`${micLevel*100}%`, background:barColor }} />
        </div>
        <span className="mic-hint">
          {micLive==='pending'               ? 'Connecting mic…'                   :
           micPaused                         ? 'Mic paused (👏×3)'                :
           micLive==='failed'                ? 'No mic — tap Listen'               :
           phase==='idle'                    ? '👏 clap to start  ·  👏×3 pause'  :
           phase==='clap'                    ? 'Clap to the beat'                  :
           phase==='result' && navReady      ? '👂 👏×3 pause'                     :
           'Mic ready'}
        </span>

        {micPaused && (
          <button onClick={reconnectMic}
            style={{ marginLeft:8, fontSize:11, padding:'3px 10px', background:'var(--blue)',
                     border:'none', borderRadius:4, cursor:'pointer', color:'#fff', fontFamily:'inherit' }}>
            🎙 Reconnect
          </button>
        )}
        <button
          onClick={() => setShowDebug(v => !v)}
          style={{ marginLeft:8, fontSize:10, padding:'2px 6px', background:'transparent', border:'1px solid var(--rule)', borderRadius:4, cursor:'pointer', color:'var(--ink3)' }}>
          {showDebug ? 'hide log' : 'debug'}
        </button>
      </div>

      {/* Debug overlay */}
      {showDebug && (
        <div style={{ maxWidth:700, margin:'8px auto 0', fontFamily:'monospace', fontSize:11, background:'#1a1a2e', color:'#a5f3fc', borderRadius:6, padding:'10px 14px', lineHeight:1.6, maxHeight:220, overflowY:'auto' }}>
          <div style={{ marginBottom:6, color:'#fbbf24', fontWeight:700 }}>
            phase={phase} | navReady={String(navReady)} | activeMic={activeMic.current ? 'SET' : 'null'} | mic={micLive}
          </div>
          <div style={{ marginBottom:6, color:'#86efac' }}>
            bg={micEngine.debugBg.toFixed(3)} | peak={micEngine.debugPeak.toFixed(3)} | thr={Math.max(0.04, micEngine.debugBg*4).toFixed(3)}
          </div>
          {debugLog.map((l, i) => <div key={i}>{l}</div>)}
        </div>
      )}
    </div>
  )
}
