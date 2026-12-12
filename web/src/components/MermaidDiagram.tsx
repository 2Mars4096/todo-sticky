import { ui } from '../interfaceLocale'
import { useId, useLayoutEffect, useRef, useState } from 'react'

type Mermaid = typeof import('mermaid')['default']
let loader: Promise<Mermaid> | null = null
// The library is bundled with the app and loaded only when a diagram appears.
function loadMermaid() {
  loader ??= import('mermaid').then(module => {
    module.default.initialize({ startOnLoad: false, securityLevel: 'strict', theme: 'neutral', fontFamily: 'inherit', suppressErrorRendering: true })
    return module.default
  }).catch(cause => { loader = null; throw cause })
  return loader
}
// Drawn diagrams by source, so a row that remounts shows its diagram at once instead of the source.
const drawn = new Map<string, string>()

/** Draws a Mermaid diagram; on failure the source stays readable with a short note. */
export function MermaidDiagram({ source }: { source: string }) {
  const id = 'dockit-mermaid-' + useId().replace(/[^a-zA-Z0-9_-]/g, '')
  const host = useRef<HTMLDivElement>(null)
  const [state, setState] = useState<{ kind: 'drawing' | 'drawn' } | { kind: 'failed'; message: string }>(() => ({ kind: drawn.has(source) ? 'drawn' : 'drawing' }))
  useLayoutEffect(() => {
    let current = true
    const cached = drawn.get(source)
    if (cached !== undefined && host.current) { host.current.innerHTML = cached; setState({ kind: 'drawn' }); return }
    setState({ kind: 'drawing' })
    loadMermaid()
      .then(async mermaid => { await mermaid.parse(source); return mermaid.render(id, source) })
      .then(({ svg }) => { if (drawn.size > 50) drawn.clear(); drawn.set(source, svg); if (current && host.current) { host.current.innerHTML = svg; setState({ kind: 'drawn' }) } })
      .catch(cause => { document.getElementById(id)?.remove(); document.getElementById('d' + id)?.remove(); if (current) setState({ kind: 'failed', message: cause instanceof Error ? cause.message.split('\n')[0] : String(cause) }) })
    return () => { current = false; document.getElementById(id)?.remove(); document.getElementById('d' + id)?.remove() }
  }, [id, source])
  return <figure className={`task-diagram is-${state.kind}`} aria-label={ui("Diagram")}>
    <div ref={host} className="task-diagram-canvas" hidden={state.kind !== 'drawn'} />
    {state.kind !== 'drawn' && <pre className="task-diagram-source">{source}</pre>}
    {state.kind === 'failed' && <figcaption role="status">{ui("This diagram could not be drawn: {0}", [state.message])}</figcaption>}
  </figure>
}
