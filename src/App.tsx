import { useState } from 'react'
import { LevelSelectPage } from './pages/LevelSelectPage'
import { PracticePage } from './pages/PracticePage'

type Page =
  | { name: 'levelSelect' }
  | { name: 'practice'; levelId: number }

export function App() {
  const [page, setPage] = useState<Page>({ name: 'levelSelect' })

  if (page.name === 'levelSelect') {
    return (
      <LevelSelectPage
        onSelectLevel={id => setPage({ name: 'practice', levelId: id })}
      />
    )
  }

  if (page.name === 'practice') {
    return (
      <PracticePage
        key={page.levelId}
        levelId={page.levelId}
        onNextLevel={id => setPage({ name: 'practice', levelId: id })}
        onBack={() => setPage({ name: 'levelSelect' })}
      />
    )
  }

  return null
}
