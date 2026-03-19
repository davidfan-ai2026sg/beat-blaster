import { LEVELS } from '../game/levels'

interface Props {
  onSelectLevel: (id: number) => void
}

function getProgress(): { stars: Record<number, number> } {
  try { return JSON.parse(localStorage.getItem('beatblaster_progress') || '{}') }
  catch { return { stars: {} } }
}

function Stars({ earned }: { earned: number }) {
  return (
    <div className="stars">
      {[1, 2, 3].map(s => (
        <span key={s} className={`star ${s <= earned ? 'filled' : ''}`}>★</span>
      ))}
    </div>
  )
}

export function LevelSelectPage({ onSelectLevel }: Props) {
  const progress = getProgress()
  const stars: Record<number, number> = progress.stars || {}
  const totalStars = Object.values(stars).reduce((a, b) => a + (b as number), 0)

  // Group levels by planet
  const worlds: string[] = []
  LEVELS.forEach(l => { if (!worlds.includes(l.planet)) worlds.push(l.planet) })

  return (
    <div className="page" style={{ paddingTop: 40 }}>
      {/* Header */}
      <div className="topbar">
        <h1 className="topbar-title serif">Beat Blaster</h1>
        <span style={{ fontSize: 14, color: 'var(--ink3)' }}>
          ★ {totalStars} stars earned
        </span>
      </div>

      <div className="level-grid">
        {worlds.map(world => {
          const worldLevels = LEVELS.filter(l => l.planet === world)
          return (
            <div key={world}>
              <div className="world-header">{world}</div>
              {worldLevels.map(level => {
                const earned = stars[level.id] || 0
                const isUnlocked = totalStars >= level.requiredStars
                return (
                  <div
                    key={level.id}
                    className={`level-row ${isUnlocked ? '' : 'locked'}`}
                    onClick={() => isUnlocked && onSelectLevel(level.id)}
                  >
                    <div className={`level-num ${isUnlocked ? 'unlocked' : ''}`}>
                      {isUnlocked ? level.id : '🔒'}
                    </div>
                    <div className="level-info">
                      <div className="level-name">{level.name}</div>
                      <div className="level-desc">{level.worldDescription}</div>
                      <div className="level-bpm">♩ = {level.bpm}</div>
                    </div>
                    <Stars earned={earned} />
                  </div>
                )
              })}
            </div>
          )
        })}
      </div>
    </div>
  )
}
