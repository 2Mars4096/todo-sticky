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

/** Objects already complete inside the array under `key` in a JSON reply that is still being
 * written, such as the finished blocks of a day plan. */
export function partialObjects(text: string, key: string): Record<string, unknown>[] {
  const at = text.indexOf(`"${key}"`)
  const open = at < 0 ? -1 : text.indexOf('[', at)
  if (open < 0) return []
  const objects: Record<string, unknown>[] = []
  let depth = 0, start = -1, inString = false, escaped = false
  for (let i = open + 1; i < text.length; i++) {
    const char = text[i]
    if (inString) {
      if (escaped) escaped = false
      else if (char === '\\') escaped = true
      else if (char === '"') inString = false
      continue
    }
    if (char === '"') inString = true
    else if (char === '{') { if (depth === 0) start = i; depth++ }
    else if (char === '}') {
      depth--
      if (depth === 0 && start >= 0) {
        try {
          const value = JSON.parse(text.slice(start, i + 1))
          if (value && typeof value === 'object' && !Array.isArray(value)) objects.push(value)
        } catch { /* Not a whole object yet. */ }
        start = -1
      }
    } else if (char === ']' && depth === 0) break
  }
  return objects
}
