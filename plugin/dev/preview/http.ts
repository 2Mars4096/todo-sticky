/** In-memory stand-in for the host's Dockit compat service. Preview only; never shipped. */
import type { PluginRecord } from '../host-contract/client';
import type { RequestOptions } from '../host-contract/http';
import type { Task } from '../../src/types';
export type { RequestOptions };
export class ApiError extends Error {
  constructor(readonly status: number, message: string, readonly detail?: unknown) { super(`${status}: ${message}`); }
}
type Day = { date: string; tasks: Task[]; revision: number };
export const preview = {
  days: new Map<string, Day>(), revisions: new Map<string, number>(), ai: { delay: 900, fail: false },
  saved: [] as { date: string; tasks: Task[] }[],
};
const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));
const weekStart = (date: string) => { const day = new Date(date + 'T12:00:00'); day.setDate(day.getDate() - ((day.getDay() + 6) % 7)); return day.toISOString().slice(0, 10); };
const snapshot = (day: Day) => ({ date: day.date, tasks: structuredClone(day.tasks), filePath: 'diane:' + day.date, weekStart: weekStart(day.date), revision: 'r' + day.revision });
const dayFor = (date: string) => preview.days.get(date) ?? { date, tasks: [], revision: 0 };
const find = (tasks: Task[], id: string): Task | undefined => { for (const task of tasks) { if (task.id === id) return task; const child = find(task.subtasks, id); if (child) return child; } };
const bump = (tasks: Task[]) => { for (const task of tasks) { preview.revisions.set(task.id, (preview.revisions.get(task.id) ?? 0) + 1); bump(task.subtasks); } };
export function record(id: string): PluginRecord {
  for (const day of preview.days.values()) {
    const task = find(day.tasks, id);
    if (task) return { _scope: 'preview', plugin_id: 'todo', record_type: 'task', record_id: id, revision: preview.revisions.get(id) ?? 1, schema_version: 1,
      title: task.text.slice(0, 200), text: task.text, status: task.status, tags: [], relationships: [], attachments: [], created_at: '', updated_at: '',
      extensions: { date: day.date, ...(task.finish?.doneWhen ? { outcome: task.finish.doneWhen } : {}), ...(task.finish?.brief ? { brief: task.finish.brief } : {}) } } as PluginRecord;
  }
  throw new ApiError(404, 'Task not found');
}
export async function requestJson<T>(url: string, options: RequestOptions = {}): Promise<T> {
  await wait(30);
  const body = options.body ? JSON.parse(String(options.body)) : {};
  if (url.startsWith('/api/plugins/todo/workflows')) {
    const ids = new URL(url, location.origin).searchParams.get('task_ids')?.split(',') ?? [];
    return { workflows: Object.fromEntries(ids.map(id => [id, null])) } as T;
  }
  if (url.startsWith('/api/sticky-todo/')) return { queued: 0, scope: 'preview' } as T;
  const command = url.split('/').pop();
  const payload = body.payload ?? {};
  switch (command) {
    case 'get_tasks': {
      const day = snapshot(dayFor(payload.dateStr));
      return { ...day, briefs: !new URLSearchParams(location.search).has("oldHost"), tasks: day.tasks.map(task => ({ ...task, todaySubtasks: task.subtasks, otherSubtasks: [] })) } as T;
    }
    case 'extract': {
      if (payload.date) return { dates: [snapshot(dayFor(payload.date))] } as T;
      return { dates: [...preview.days.values()].filter(day => !payload.toDate || day.date <= payload.toDate).map(snapshot) } as T;
    }
    case 'save_day': {
      const day = dayFor(payload.dateStr);
      if (payload.expectedRevision !== 'r' + day.revision) throw new ApiError(409, 'This day changed in another window.');
      const next = { date: day.date, tasks: structuredClone(payload.tasks), revision: day.revision + 1 };
      preview.days.set(day.date, next); bump(next.tasks); preview.saved.push({ date: day.date, tasks: next.tasks });
      return { ...snapshot(next), ok: true } as T;
    }
    case 'record': return record(payload.id) as T;
    case 'goals': return { items: [] } as T;
    case 'preferences': return { revision: 0, machines: [], planningPreferences: {} } as T;
    case 'ai': {
      await wait(preview.ai.delay);
      if (preview.ai.fail) throw new ApiError(502, 'Shiprite’s analysis provider could not return a usable result; saved sources are unchanged');
      return { finishSuggestion: 'The plan is shared with the leads and has an owner per role.', subtasks: [],
        brief: { outcome: 'Hiring for Q1 is agreed before the budget review.', deliverable: 'A one-page hiring plan in the team folder',
          inputs: ['Headcount budget from finance', 'Role priorities from each lead'] } } as T;
    }
  }
  throw new ApiError(404, `Preview has no ${command}`);
}
