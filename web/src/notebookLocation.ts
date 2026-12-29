import type { AppSettings } from './types'

type Location = Pick<AppSettings, 'kbPath' | 'defaultKbPath' | 'defaultNotebookScope'>

// Only folder is a filesystem path. Scope is the existing local metadata namespace.
// Keeping it stable also preserves historical provider mappings and dispatch IDs.
export function notebookLocation(settings?: Location | null) {
  const folder = settings?.kbPath || settings?.defaultKbPath || ''
  const prior = settings?.defaultNotebookScope
  if (prior && folder === settings?.defaultKbPath) return { folder, scope: prior }
  // Reusing the vacated directory must never attach the moved notebook's baseline.
  if (prior && folder === prior) return { folder, scope: 'custom:' + folder }
  return { folder, scope: settings?.kbPath || '' }
}
