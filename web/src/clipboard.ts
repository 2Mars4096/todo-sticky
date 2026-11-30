import { writeText as writeClipboardText } from '@tauri-apps/plugin-clipboard-manager'
import { isTauri } from '@tauri-apps/api/core'

export async function copyText(text: string) {
  await writeClipboardText(text)
}

/** Plain text everywhere; browsers also receive an HTML version for rich editors. */
export async function copyRichText(text: string, html?: string) {
  if (isTauri()) return copyText(text)
  if (html && typeof ClipboardItem !== 'undefined' && navigator.clipboard?.write) {
    try {
      await navigator.clipboard.write([new ClipboardItem({
        'text/plain': new Blob([text], { type: 'text/plain' }),
        'text/html': new Blob([html], { type: 'text/html' }),
      })])
      return
    } catch { /* Fall back to plain text. */ }
  }
  await navigator.clipboard.writeText(text)
}
