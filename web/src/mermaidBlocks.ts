/** Splits ```mermaid fenced blocks out of task text; the rest stays plain text. */
export function splitMermaid(text: string): { plain: string; diagrams: string[] } {
  const diagrams: string[] = []
  const plain = text.replace(/```mermaid[^\n]*\n([\s\S]*?)```/g, (_match, source: string) => {
    if (source.trim()) diagrams.push(source.trim())
    return ''
  })
  return diagrams.length ? { plain: plain.replace(/\n{3,}/g, '\n\n').trim(), diagrams } : { plain: text, diagrams }
}
