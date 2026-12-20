// @vitest-environment happy-dom
import { act, createElement as h, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { applyBriefDraftWithUndo, briefBlocker, briefLookup, fillEmptyBrief, normalizeBrief, parseBriefDraft, patchBrief, readinessBlocker, validBrief, withBrief } from '../briefModel';
import { TaskBriefContext, useBriefDrafts } from '../TaskBrief';
import { TaskFinish } from '../components/TaskFinish';
import { carriedTasks, flattenTasks, moveCarriedToToday } from '../taskRollover';
import { restoreTaskChange } from '../taskHistory';
import { applyStepsWithUndo } from '../stepProposal';
import { mergeSyncPayload } from '../syncMerge';
import { formatAgentPrompt } from '../taskTransfer';
import type { AggregatedTask, FinishPromise, TaskBrief } from '../types';

const brief: TaskBrief = {
  outcome: 'Visitors compare plans alone', deliverable: 'Published pricing page',
  inputs: [{ id: 'i1', text: 'Final prices', done: true }, { id: 'i2', text: 'Refund copy', done: false, note: 'kept' }],
  dependsOn: ['feedback'], futureField: { kept: true },
};
const finish = (): FinishPromise => ({ doneWhen: 'Linked from the header', by: '2026-12-24', laterKey: 'kept', brief: structuredClone(brief) });
const task = (patch: Partial<AggregatedTask> = {}): AggregatedTask => ({ id: 'pricing', text: 'Ship the pricing page', status: 'todo', todaySubtasks: [], otherSubtasks: [], ...patch });
const tasks = () => [task({ finish: finish() }), task({ id: 'feedback', text: 'Collect pricing feedback\nwith notes', status: 'todo' }), task({ id: 'launch', text: 'Write the launch', status: 'done' })];

describe('brief contract', () => {
  it('drops empty fields, removes an empty brief and keeps unknown keys', () => {
    expect(normalizeBrief({ outcome: '  ', deliverable: '', inputs: [{ id: 'a', text: ' ', done: false }], dependsOn: [] })).toBeUndefined();
    expect(normalizeBrief({ outcome: ' Trim ', dependsOn: ['a', 'a', ''], extra: 1 })).toEqual({ outcome: 'Trim', dependsOn: ['a'], extra: 1 });
    const edited = patchBrief(finish(), { deliverable: 'New page' })!;
    expect(edited).toMatchObject({ doneWhen: 'Linked from the header', laterKey: 'kept', brief: { deliverable: 'New page', futureField: { kept: true } } });
    expect(edited.brief!.inputs![1]).toEqual({ id: 'i2', text: 'Refund copy', done: false, note: 'kept' });
    expect(withBrief({ doneWhen: 'x', laterKey: 1 }, { outcome: '' })).toEqual({ doneWhen: 'x', laterKey: 1 });
    expect(withBrief(undefined, {})).toBeUndefined();
    expect(JSON.parse(JSON.stringify(finish()))).toEqual(finish());
    expect(validBrief(brief)).toBe(true);
    for (const bad of [[], { outcome: 7 }, { inputs: [{ id: 'a', text: 'A' }] }, { dependsOn: [''] }]) expect(validBrief(bad)).toBe(false);
  });

  it('keeps the brief and unknown keys through every path that rebuilds finish', () => {
    const list = tasks();
    expect(flattenTasks(list)[0].finish).toEqual(finish());
    const carried = carriedTasks([{ date: '2026-12-19', filePath: 'f', tasks: flattenTasks(list).map(item => ({ ...item })) }] as never, '2026-12-20');
    expect(carried[0].finish).toEqual(finish());
    const promoted = moveCarriedToToday(carried, carried[0].id, () => 'new-id');
    expect(promoted.find(item => !item.sourceDate)!.finish).toEqual(finish());
    const steps = applyStepsWithUndo(list, '2026-12-20', 'pricing', ['Write copy'], () => 'step-1')!;
    expect(steps.tasks[0].finish).toEqual({ ...finish(), reviewReady: false });
    expect(restoreTaskChange(steps.tasks, steps.undo)[0].finish).toEqual(finish());
    const ancestor = { date: '2026-12-20', tasks: [{ id: 'pricing', text: 'Ship the pricing page', status: 'todo', subtasks: [], finish: { doneWhen: 'Linked from the header' } }] };
    const local = { ...ancestor, tasks: [{ ...ancestor.tasks[0], finish: finish() }] };
    const cloud = { ...ancestor, tasks: [{ ...ancestor.tasks[0], text: 'Ship the new pricing page' }] };
    const merged = mergeSyncPayload('day:2026-12-20', ancestor, local, cloud, true);
    expect(merged.issues).toEqual([]);
    expect((merged.payload!.tasks as any)[0]).toMatchObject({ text: 'Ship the new pricing page', finish: finish() });
    const prompt = formatAgentPrompt({ text: 'Ship the pricing page', subtasks: [], finish: finish() });
    expect(prompt).toContain('Deliverable: Published pricing page');
    expect(prompt).toContain('- [ ] Refund copy');
    expect(prompt).toContain('Done when: Linked from the header');
  });

  it('reports the first missing item in the shared order', () => {
    const lookup = briefLookup(tasks());
    expect(readinessBlocker(false, finish(), lookup)).toBe('Choose a destination');
    // No brief, no advice.
    expect(briefBlocker({}, lookup)).toBeUndefined();
    expect(briefBlocker({ doneWhen: 'Live' }, lookup)).toBeUndefined();
    expect(readinessBlocker(false, { doneWhen: 'Live' }, lookup)).toBeUndefined();
    expect(briefBlocker({ brief: { outcome: 'Why' } }, lookup)).toBe('Add a deliverable');
    expect(briefBlocker({ brief: { deliverable: 'Page' } }, lookup)).toBe("Add when it's done");
    expect(briefBlocker({ doneWhen: 'Live', brief: { deliverable: 'Page', inputs: [{ id: 'a', text: 'A', done: false }, { id: 'b', text: 'B', done: false }] } }, lookup)).toBe('2 inputs still open');
    expect(briefBlocker(finish(), lookup)).toBe('1 inputs still open');
    const ready = patchBrief(finish(), { inputs: [{ id: 'i1', text: 'Final prices', done: true }] });
    expect(briefBlocker(ready, lookup)).toBe('Waiting on Collect pricing feedback');
    expect(briefBlocker(patchBrief(ready, { dependsOn: ['launch', 'missing-task'] }), lookup)).toBeUndefined();
  });

  it('fills only empty fields from a draft and undoes only that draft', () => {
    const draft = parseBriefDraft({ finishSuggestion: 'Approved', brief: { outcome: 'AI outcome', deliverable: 'AI page', inputs: ['Logo', { text: 'Quote' }, 'Logo'] } });
    expect(draft).toEqual({ doneWhen: 'Approved', outcome: 'AI outcome', deliverable: 'AI page', inputs: ['Logo', 'Quote'] });
    let id = 0;
    const filled = fillEmptyBrief({ brief: { outcome: 'Mine' }, laterKey: 1 }, draft, () => `n${++id}`, new Set(['deliverable']));
    expect(filled.finish).toEqual({ laterKey: 1, doneWhen: 'Approved', reviewReady: false, brief: { outcome: 'Mine', inputs: [{ id: 'n1', text: 'Logo', done: false }, { id: 'n2', text: 'Quote', done: false }] } });
    expect(fillEmptyBrief(finish(), { outcome: 'x', deliverable: 'y', doneWhen: 'z', inputs: ['w'] }, () => 'q').filled).toEqual([]);
    const list = [task({ finish: { brief: { outcome: 'Mine' } } })];
    const applied = applyBriefDraftWithUndo(list, '2026-12-20', 'pricing', draft, () => 'k')!;
    expect(applied.undo.label).toBe('Brief drafted');
    expect(applied.tasks[0].finish!.brief).toMatchObject({ outcome: 'Mine', deliverable: 'AI page' });
    expect(restoreTaskChange(applied.tasks, applied.undo)[0].finish).toEqual({ brief: { outcome: 'Mine' } });
    // The user edited after the draft: undo keeps their text.
    const edited = applied.tasks.map(item => ({ ...item, finish: patchBrief(item.finish, { deliverable: 'User page' }) }));
    expect(restoreTaskChange(edited, applied.undo)[0].finish!.brief!.deliverable).toBe('User page');
    expect(applyBriefDraftWithUndo([task({ status: 'done' })], '2026-12-20', 'pricing', draft, () => 'k')).toBeNull();
  });
});

describe('brief section', () => {
  let host: HTMLDivElement, root: ReturnType<typeof createRoot>;
  beforeEach(() => {
    Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
    // Focus moves after the next paint, as in the browser.
    vi.spyOn(globalThis, 'requestAnimationFrame').mockImplementation(callback => setTimeout(() => callback(0), 0) as unknown as number);
    host = document.createElement('div'); document.body.append(host); root = createRoot(host);
  });
  afterEach(() => { act(() => root.unmount()); host.remove(); vi.restoreAllMocks(); });

  type Api = { taskRecord: ReturnType<typeof vi.fn>; llmBreakdown: ReturnType<typeof vi.fn> };
  function Harness({ api, initial, onTasks }: { api: Api; initial: AggregatedTask[]; onTasks: (list: AggregatedTask[]) => void }) {
    const [list, setList] = useState(initial);
    const set = (next: AggregatedTask[]) => { onTasks(next); setList(next); };
    const update = (taskId: string, patch: Partial<TaskBrief>) => set(list.map(item => item.id === taskId ? { ...item, finish: patchBrief(item.finish, patch) } : item));
    const context = useBriefDrafts({
      api: api as never, tasks: list, date: '2026-12-20', flush: async () => {}, update,
      apply: (taskId, draft, date, skip) => { const result = applyBriefDraftWithUndo(list, date, taskId, draft, () => 'drafted', skip); if (result) set(result.tasks); },
    });
    const current = list[0];
    return h(TaskBriefContext.Provider, { value: context }, h(TaskFinish, {
      taskId: current.id, recordId: current.id, finish: current.finish, closed: false, selected: true,
      onUpdate: (patch: Partial<FinishPromise>) => set(list.map(item => item.id === current.id ? { ...item, finish: { ...item.finish, ...patch } } : item)),
      onReview: () => {},
    } as never));
  }
  const api = (): Api => ({
    taskRecord: vi.fn(async () => ({ text: 'Ship the pricing page', extensions: { meeting_context: { title: 'Pricing sync' } } })),
    llmBreakdown: vi.fn(async () => ({ subtasks: [], finishSuggestion: 'AI done when', brief: { outcome: 'AI outcome', deliverable: 'AI page', inputs: ['Logo'] } })),
  });
  const button = (text: string) => [...host.querySelectorAll<HTMLButtonElement>('button')].find(item => item.textContent === text || item.getAttribute('aria-label') === text)!;
  const type = async (input: HTMLInputElement | HTMLTextAreaElement, value: string) => act(async () => {
    Object.getOwnPropertyDescriptor(Object.getPrototypeOf(input), 'value')!.set!.call(input, value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
  const paint = () => act(async () => { await new Promise(resolve => setTimeout(resolve, 0)); });
  const key = async (target: Element, name: string) => { await act(async () => { target.dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true })); }); await paint(); };

  it('adds, ticks, edits and removes inputs from the keyboard and picks a dependency', async () => {
    let latest: AggregatedTask[] = [];
    await act(async () => root.render(h(Harness, { api: api(), initial: [task({ finish: { laterKey: 'kept' } }), task({ id: 'feedback', text: 'Collect pricing feedback' })], onTasks: list => { latest = list; } })));
    const labels = [...host.querySelectorAll('.finish-field-label')].map(label => label.textContent);
    expect(labels).toEqual(['Due', 'Outcome', 'Deliverable', 'Done when', 'Inputs', 'Depends on']);
    await act(async () => button('Add input').click());
    let field = host.querySelector<HTMLInputElement>('input[aria-label="Add input"]')!;
    await type(field, 'Final prices'); await key(field, 'Enter');
    field = host.querySelector<HTMLInputElement>('input[aria-label="Add input"]')!;
    expect(field).toBeTruthy();
    await type(field, 'Refund copy'); await key(field, 'Enter');
    await key(host.querySelector('input[aria-label="Add input"]')!, 'Escape');
    expect(latest[0].finish).toMatchObject({ laterKey: 'kept', brief: { inputs: [{ text: 'Final prices', done: false }, { text: 'Refund copy', done: false }] } });
    expect(document.activeElement?.textContent).toBe('Add input');
    await act(async () => host.querySelector<HTMLInputElement>('input[type="checkbox"][aria-label="Final prices"]')!.click());
    expect(latest[0].finish!.brief!.inputs![0].done).toBe(true);
    await act(async () => button('Edit Refund copy').click());
    field = host.querySelector<HTMLInputElement>('input[aria-label="Edit Refund copy"]')!;
    await type(field, 'Refund policy'); await key(field, 'Enter');
    expect(latest[0].finish!.brief!.inputs![1].text).toBe('Refund policy');
    expect(document.activeElement?.textContent).toBe('Refund policy');
    await act(async () => button('Remove Refund policy').click()); await paint();
    expect(document.activeElement?.getAttribute('aria-label')).toBe('Edit Final prices');
    expect(latest[0].finish!.brief!.inputs!.map(item => item.text)).toEqual(['Final prices']);
    const picker = host.querySelector<HTMLSelectElement>('select[aria-label="Depends on"]')!;
    await act(async () => { picker.value = 'feedback'; picker.dispatchEvent(new Event('change', { bubbles: true })); });
    expect(latest[0].finish!.brief!.dependsOn).toEqual(['feedback']);
    expect(host.querySelector('.brief-chip-text')!.textContent).toBe('Collect pricing feedback');
    expect(host.querySelector('select[aria-label="Depends on"]')).toBeNull();
    await act(async () => button('Remove Collect pricing feedback').click());
    expect(latest[0].finish!.brief?.dependsOn).toBeUndefined();
  });

  it('drafts through the step-suggestion request, filling only empty fields', async () => {
    const mocked = api();
    let latest: AggregatedTask[] = [];
    await act(async () => root.render(h(Harness, { api: mocked, initial: [task({ finish: { brief: { deliverable: 'My page' } } })], onTasks: list => { latest = list; } })));
    await act(async () => button('Draft brief').click());
    expect(mocked.llmBreakdown).toHaveBeenCalledTimes(1);
    const [input] = mocked.llmBreakdown.mock.calls[0];
    expect(input).toMatchObject({ taskText: 'Ship the pricing page\nMeeting: Pricing sync', suggestBrief: true, suggestFinish: true, currentBrief: { deliverable: 'My page', outcome: '' } });
    expect(latest[0].finish).toEqual({ doneWhen: 'AI done when', reviewReady: false, brief: { deliverable: 'My page', outcome: 'AI outcome', inputs: [{ id: 'drafted', text: 'Logo', done: false }] } });
    expect(host.querySelector('.finish-brief-draft')).toBeNull();
  });

  it('keeps a draft error local and offers a retry', async () => {
    const mocked = api();
    mocked.llmBreakdown.mockRejectedValueOnce(Error('Provider unavailable'));
    await act(async () => root.render(h(Harness, { api: mocked, initial: [task()], onTasks: () => {} })));
    await act(async () => button('Draft brief').click());
    expect(host.querySelector('.finish-brief-error')!.textContent).toContain('Provider unavailable');
    expect(button('Retry')).toBeTruthy();
    expect(button('Add input')).toBeTruthy();
  });
});
