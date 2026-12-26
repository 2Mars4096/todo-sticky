// Kept identical in web/src and plugin/src (tests/unit/album-history.cjs compares them).
import { useEffect, useRef, useState } from 'react'
import { formatLanguage, ui } from '../interfaceLocale'
import type { AlbumBatch } from '../albumCuration'

interface Props {
  /** Oldest first. */
  history: AlbumBatch[]
  /** The open notebook day; its latest batch shows first. */
  date: string
  loading: boolean
  error?: string | null
  onClose: () => void
  onRegenerate?: () => void
}

function batchTime(at: string) {
  const date = new Date(at), now = new Date()
  const sameDay = date.toDateString() === now.toDateString()
  return new Intl.DateTimeFormat(formatLanguage(), {
    hour: 'numeric', minute: '2-digit',
    ...(sameDay ? {} : { month: 'short', day: 'numeric' }),
    ...(date.getFullYear() === now.getFullYear() ? {} : { year: 'numeric' }),
  }).format(date)
}

export function AlbumRecommendations({ history, date, loading, error, onClose, onRegenerate }: Props) {
  // The batch being read; null follows the newest, including one still loading.
  const [reading, setReading] = useState<string | null>(() => {
    const latest = history.filter(batch => batch.date === date).pop()
    return loading || !latest || latest === history[history.length - 1] ? null : latest.id
  })
  const body = useRef<HTMLDivElement>(null)
  const pages = history.length + (loading ? 1 : 0)
  const found = reading === null ? -1 : history.findIndex(batch => batch.id === reading)
  const page = found < 0 ? pages - 1 : found
  const batch = history[page]
  const newest = page === pages - 1
  useEffect(() => { if (body.current) body.current.scrollTop = 0 }, [page])
  const goTo = (next: number) => {
    if (next >= 0 && next < pages) setReading(next === pages - 1 ? null : history[next].id)
  }

  return (
    <section
      className="album-recommendations"
      aria-labelledby="album-recommendations-title"
      aria-busy={loading}
      onKeyDown={event => {
        if (event.key === 'ArrowLeft') goTo(page - 1)
        else if (event.key === 'ArrowRight') goTo(page + 1)
      }}
    >
      <header className="album-recommendations-header">
        <h2 id="album-recommendations-title">{ui("Albums for working")}</h2>
        {pages > 1 && (
          <div className="album-pages">
            <button onClick={() => goTo(page - 1)} aria-disabled={page === 0} aria-label={ui("Previous albums")} title={ui("Previous albums")}>‹</button>
            <span>{page + 1}/{pages}</span>
            <button onClick={() => goTo(page + 1)} aria-disabled={newest} aria-label={ui("Next albums")} title={ui("Next albums")}>›</button>
          </div>
        )}
        <button
          className="album-recommendations-close"
          onClick={onClose}
          aria-label={ui("Close album recommendations")}
          title={ui("Close")}
        >
          ×
        </button>
      </header>

      <div className="album-recommendations-body" aria-live="polite" ref={body}>
        {!loading && error && newest && (
          <p className="album-recommendations-error">
            <strong>{ui("Could not find albums")}</strong><br />
            {error}
          </p>
        )}
        {batch ? (
          <ol className="album-list">
            {batch.albums.map((album, index) => (
              <li className="album-row" key={`${album.artist}-${album.title}-${index}`}>
                <span className="album-disc" aria-hidden="true"><span /></span>
                <div className="album-copy">
                  <div className="album-title-line">
                    <strong>{album.title}</strong>
                    <span>{album.artist}{typeof album.year === 'number' ? ` · ${album.year}` : ''}</span>
                  </div>
                  <p>{album.fit}</p>
                </div>
                <span className="album-best-for">{album.bestFor}</span>
              </li>
            ))}
          </ol>
        ) : loading && (
          <div className="album-loading-list" aria-label={ui("Finding album recommendations")}>
            {[0, 1, 2, 3].map(index => (
              <div className="album-loading-row" key={index} aria-hidden="true">
                <span className="album-loading-disc" />
                <span className="album-loading-lines">
                  <span />
                  <span />
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      <footer className="album-recommendations-footer">
        <span className="album-context" title={batch?.tasks.join('\n')}>
          {batch && [batchTime(batch.at), batch.tasks[0]].filter(Boolean).join(' · ')}
          {batch && batch.tasks.length > 1 ? ` +${batch.tasks.length - 1}` : ''}
        </span>
        <button onClick={() => { setReading(null); onRegenerate?.() }} disabled={loading || !onRegenerate}>{ui("Regenerate")}</button>
      </footer>
    </section>
  )
}
