import type { FinishPromise } from './types'
import { readBrief } from './taskBrief'

export interface TransferTask {
  finish?: FinishPromise
  text: string
  subtasks: string[]
}

export function formatAgentPrompt(task: TransferTask) {
  const steps = task.subtasks
    .map(step => step.trim())
    .filter(Boolean)
  const brief = readBrief(task.finish)

  return [
    'Execute the following task completely.',
    '',
    'Objective',
    task.text.trim(),
    ...(brief.outcome ? [`Outcome: ${brief.outcome}`] : []),
    ...(brief.deliverable ? [`Deliverable: ${brief.deliverable}`] : []),
    ...(task.finish?.doneWhen ? [`Done when: ${task.finish.doneWhen}`] : []),
    ...(task.finish?.by ? [`Committed deadline: ${task.finish.by}`] : []),
    ...(brief.inputs.length ? ['', 'Inputs', ...brief.inputs.map(item => `- [${item.done ? 'x' : ' '}] ${item.text}`)] : []),
    '',
    'Checklist',
    ...(steps.length
      ? steps.map(step => `- ${step}`)
      : ['- Determine the concrete steps needed to complete the objective.']),
    '',
    'Working rules',
    '- Inspect the relevant context before making changes.',
    '- Preserve existing work and avoid unrelated changes.',
    '- Complete the checklist, then verify the result in proportion to risk.',
    '- If blocked, report the exact blocker and the safest next action.',
    '',
    'Return',
    '- Outcome',
    '- Changes made',
    '- Verification performed',
    '- Remaining blockers or follow-ups',
  ].join('\n')
}

export interface ChecklistTask {
  text: string
  status: string
  subtasks?: ChecklistTask[]
}
// The same marks the phone and Mac importers read back: x done, ~ in progress,
// ? needs a decision, - stopped.
const checklistMarks: Record<string, string> = { done: 'x', partial: '~', question: '?', stopped: '-' }

/** A Markdown checklist with two-space nesting; pastes into notes, chat and Dockit. */
export function formatChecklist(tasks: ChecklistTask[], depth = 0): string {
  return tasks.map(task => {
    const pad = '  '.repeat(depth)
    const [first = '', ...rest] = task.text.trim().split('\n')
    const lines = [`${pad}- [${checklistMarks[task.status] ?? ' '}] ${first.trim()}`,
      ...rest.map(line => line.trim() ? `${pad}  ${line.trimEnd()}` : '')]
    const children = task.subtasks?.length ? '\n' + formatChecklist(task.subtasks, depth + 1) : ''
    return lines.join('\n') + children
  }).join('\n')
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"]/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[char]!))
}

/** Nested list for rich-text editors; the Markdown stays the plain-text copy. */
export function checklistHtml(tasks: ChecklistTask[]): string {
  return '<ul>' + tasks.map(task => `<li>${task.status === 'done' ? '☑' : '☐'} ${escapeHtml(task.text.trim()).replace(/\n/g, '<br>')}${task.subtasks?.length ? checklistHtml(task.subtasks) : ''}</li>`).join('') + '</ul>'
}
