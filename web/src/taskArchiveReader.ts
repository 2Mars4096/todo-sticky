import { ui } from './interfaceLocale'
import { api } from './api'

const pending = new Map<string, ReturnType<typeof api.extractTaskApi>>()
type Archive = Awaited<ReturnType<typeof api.extractTaskApi>>
const last = new Map<string, Archive>()
/** The last history read for this folder, shown at once while a fresh read runs. */
export const cachedTaskArchive = (folder: string) => last.get(folder)
/** Share only in-flight reads. A timeout/retry must not accumulate native archive workers. */
export async function readTaskArchive(folder: string) {
  let request = pending.get(folder)
  if (!request) {
    request = api.extractTaskApi({ all: true, skipUnavailable: true, canonicalDates: true })
    pending.set(folder, request)
    const clear = () => { if (pending.get(folder) === request) pending.delete(folder) }
    const keep = (data: Archive) => { last.set(folder, data); clear() }
    void request.then(keep, clear)
  }
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    return await Promise.race([request, new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error(ui("History is taking too long. Try again."))), 8000)
    })])
  } finally { clearTimeout(timer) }
}
