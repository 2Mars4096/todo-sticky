import { ui } from './interfaceLocale'

/** Tauri rejects Rust Result errors as strings, not JavaScript Error objects. */
export function aiErrorMessage(cause: unknown, fallback = 'The AI request failed. Try again.'): string {
  const message = typeof cause === 'string'
    ? cause
    : cause && typeof cause === 'object' && 'message' in cause && typeof cause.message === 'string'
      ? cause.message
      : ''
  // Browsers name a lost connection differently, and none of them in the person's words.
  if (/^(TypeError: )?(Failed to fetch|Load failed|fetch failed|NetworkError\b.*)$/i.test(message.trim())) return ui("Could not reach the service. Check your connection and try again.")
  return message.trim() || fallback
}
