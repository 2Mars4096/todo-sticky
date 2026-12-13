/** Steps already complete in a JSON reply that is still being written: every
 * finished "text" string inside "subtasks", at most eight. */
export function partialSteps(text: string): string[] {
  const start = text.indexOf('"subtasks"')
  if (start < 0) return []
  const steps: string[] = []
  const pattern = /"text"\s*:\s*"((?:[^"\\]|\\.)*)"/g
  pattern.lastIndex = start
  for (let match = pattern.exec(text); match && steps.length < 8; match = pattern.exec(text)) {
    try {
      const step = (JSON.parse(`"${match[1]}"`) as string).trim()
      if (step && step.length <= 2000) steps.push(step)
    } catch { /* An escape cut off mid-way finishes in a later piece. */ }
  }
  return steps
}
