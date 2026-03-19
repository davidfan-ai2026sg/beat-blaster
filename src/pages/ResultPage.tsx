import { useEffect, useState } from 'react'
import type { TapScore } from '../game/TimingEngine'
import { LEVELS } from '../game/levels'

interface Props {
  levelId: number
  score: number
  totalPossible: number
  stars: number
  tapResults: TapScore[]
  missed: number
  onRetry: () => void
  onLevelSelect: () => void
  onNextLevel: () => void
}

export function ResultPage({ levelId, score, totalPossible, stars, tapResults, missed, onRetry, onLevelSelect, onNextLevel }: Props) {
  const [shownStars, setShownStars] = useState(0)

  useEffect(() => {
    // Animate stars in
    let i = 0
    const tick = setInterval(() => {
      i++
      setShownStars(i)
      if (i >= stars) clearInterval(tick)
    }, 350)
    return () => clearInterval(tick)
  }, [stars])

  const pct = totalPossible > 0 ? Math.round((score / totalPossible) * 100) : 0
  const perfect = tapResults.filter(r => r.result === 'perfect').length
  const good    = tapResults.filter(r => r.result === 'good').length
  const hasNextLevel = LEVELS.some(l => l.id === levelId + 1)

  const grade =
    pct >= 90 ? 'Excellent!' :
    pct >= 70 ? 'Well done!' :
    pct >= 40 ? 'Keep going!' :
    'Try again!'

  return (
    <div className="page" style={{ paddingTop: 60 }}>
      <div className="card" style={{ maxWidth: 480 }}>
        <div className="result-card">
          <div className="result-title serif">{grade}</div>
          <div className="result-subtitle">Level {levelId}</div>

          <div className="result-stars">
            {[1, 2, 3].map(s => (
              <span key={s} className={`result-star ${s <= shownStars ? 'earned' : ''}`}>★</span>
            ))}
          </div>

          <div className="stat-grid">
            <div className="stat-cell">
              <div className="stat-label">Score</div>
              <div className="stat-value">{score}</div>
            </div>
            <div className="stat-cell">
              <div className="stat-label">Accuracy</div>
              <div className="stat-value">{pct}%</div>
            </div>
            <div className="stat-cell">
              <div className="stat-label">Perfect</div>
              <div className="stat-value" style={{ color: '#15803d' }}>{perfect}</div>
            </div>
            <div className="stat-cell">
              <div className="stat-label">Missed</div>
              <div className="stat-value" style={{ color: missed > 0 ? '#b91c1c' : 'inherit' }}>{missed}</div>
            </div>
            {good > 0 && (
              <div className="stat-cell" style={{ gridColumn: '1 / -1' }}>
                <div className="stat-label">Good</div>
                <div className="stat-value" style={{ color: '#1d4ed8' }}>{good}</div>
              </div>
            )}
          </div>

          <div className="result-actions">
            <button className="btn-ghost" onClick={onRetry}>↩ Try Again</button>
            <button className="btn-ghost" onClick={onLevelSelect}>All Levels</button>
            {hasNextLevel && (
              <button className="btn-primary" onClick={onNextLevel}>Next Level →</button>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
