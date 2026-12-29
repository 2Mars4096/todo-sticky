import { createContext } from 'react'
export const AssignmentEntry = createContext<{
  requested?: string
  open: (id: string, date?: string) => void
  state?: (id: string) => 'ready' | 'working' | 'review' | 'approved' | undefined
  link?: (id: string) => string | undefined
  /** The chosen hosted workspace, the destination for Assign. */
  workspace?: string
  /** Whether the brief and its ready line show. */
  briefs?: boolean
} | undefined>(undefined)
