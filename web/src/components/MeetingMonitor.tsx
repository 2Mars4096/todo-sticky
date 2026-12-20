import { formatLanguage, ui } from '../interfaceLocale'
import { SourcePassage } from './MynitCitation';
import { useDialogFocus } from '../hooks/useDialogFocus';
import { groupByProject, readCopy, saveCopy, skipsOf, type Action, type AddBody, type Copy, type Op, type Preview, type ProjectGroup, type Review, type SavedPreview } from '../meetingFollowups';
import './meeting-monitor.css';
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode, type RefObject } from 'react';
import { createPortal } from 'react-dom';

export { forgetMeetingFollowups } from '../meetingFollowups';
export type ReviewRequest = <T>(path: string, body?: unknown) => Promise<T>;
type Page = { head?: number; reviews: Review[]; before: number | null };
type Receipt = { source_revision: number; records: { record_type: string; record_id: string }[] };
type Group = { review: Review; key: string; preview?: Preview; shown: number[]; waiting: number[]; complete: boolean };
type Mark = { meeting_id?: string; through: number };
/** Suggestions skipped by one tap: a single row, or every waiting row of a project. */
type Skipped = { key: string; indices: number[] }[];
const root = '/api/plugins/todo/meeting-monitor';
const pushPath = (meeting: string) => root + '/meetings/' + encodeURIComponent(meeting) + '/todo-push';
const reviewKey = (r: Review) => r.meeting_id + '/' + r.analysis_id;
const message = (e: unknown) => e instanceof Error ? e.message : String(e);
const actionText = (a: Action) => a.todo_text || a.text;
const omit = <T,>(record: Record<string, T>, key: string) => { if (!(key in record)) return record; const next = {...record}; delete next[key]; return next; };
const MAX_PREVIEWS = 3, CHUNK = 40, UNDO_MS = 6000, SETTLE_MS = 1200, STALE_MS = 10 * 60_000, POLL_MS = 60_000;

/** Offline, timed out, signed out for a moment or a busy server: the change stays and is sent on the next sync. */
function retryable(e: unknown) {
  if (e instanceof TypeError || (e as {name?: unknown} | null)?.name === 'AbortError') return true;
  if (e instanceof Error && (e.message === ui("Account changed. Reopen the meeting review.") || e.message === 'Account changed. Reopen the meeting review.')) return true;
  const status = (e as {status?: unknown} | null)?.status;
  return typeof status !== 'number' || status === 0 || status === 401 || status === 408 || status === 429 || status >= 500;
}
const listedOf = (copy: Copy) => copy.reviews.filter(r => !r.cleared && r.count > 0);
const addIndices = (pending: Op[], key: string) =>
  new Set(pending.flatMap(op => op.kind === 'add' && op.key === key ? op.body.actions.map(a => a.index) : []));
const clearMarks = (pending: Op[]): Mark[] =>
  pending.flatMap(op => op.kind === 'clear' ? [{meeting_id: op.meeting_id, through: op.through}] : op.kind === 'clearAll' ? [{through: op.through}] : []);
const clearedBy = (r: Review, marks: Mark[]) =>
  marks.some(m => (!m.meeting_id || m.meeting_id === r.meeting_id) && (r.sequence ?? Infinity) <= m.through);
/** Previews and skips are kept only for meetings still listed. */
function prune(copy: Copy): Copy {
  const keys = new Set(copy.reviews.map(reviewKey));
  const keep = <T,>(record: Record<string, T>) => Object.fromEntries(Object.entries(record).filter(([key]) => keys.has(key)));
  return {...copy, previews: keep(copy.previews), skipped: keep(copy.skipped)};
}
function confirms(receipt: Receipt | undefined, body: AddBody) {
  return receipt?.source_revision === body.transcript_revision && Array.isArray(receipt.records) &&
    receipt.records.some(row => row.record_type === 'task' && /^[A-Za-z0-9][A-Za-z0-9_.:-]{0,159}$/.test(row.record_id));
}

/** Status of one review: suggestions still shown, those waiting for a decision, and whether all are decided. */
function describe(review: Review, preview: Preview | undefined, skipped: number[] | undefined) {
  const skips = new Set(skipped ?? []);
  const indices = (preview?.todo_indices ?? review.indices).filter(i => !preview || preview.actions[i]);
  const shown = indices.filter(i => !skips.has(i));
  const waiting = shown.filter(i => !preview?.actions[i].pushed);
  return {preview, shown, waiting, complete: !waiting.length};
}

/** State mirrored in a ref, so background work always reads the latest value. */
function useLatest<T>(initial: T) {
  const [value, setValue] = useState(initial);
  const ref = useRef(value);
  const change = useCallback((next: (current: T) => T) => { ref.current = next(ref.current); setValue(ref.current); }, []);
  return [value, change, ref] as const;
}

const Icon = ({d, className = 'task-action-icon'}: {d: string; className?: string}) =>
  <svg className={className} viewBox="0 0 16 16" aria-hidden="true"><path d={d}/></svg>;
const MEETING_ICON = 'M2.5 3.5h11v7h-6l-3 2.5v-2.5h-2zM5 6h6M5 8h4';
const CHEVRON_ICON = 'm6 3.5 4.5 4.5L6 12.5';
const CLOSE_ICON = 'M4 4l8 8M12 4l-8 8';
const ADD_ICON = 'M8 3v10M3 8h10';
const QUOTE_ICON = 'M3 9.5h3.5V13H3zM3 9.5C3 6.5 4 4.5 6.5 3.5M9.5 9.5H13V13H9.5zM9.5 9.5c0-3 1-5 3.5-6';

function StepGlyph({added}: {added: boolean}) {
  return <svg className="meeting-step-glyph" viewBox="0 0 13 13" aria-hidden="true">
    <rect x=".75" y=".75" width="11.5" height="11.5" rx="2.25"/>{added && <path d="M3.6 6.7l1.9 1.9 3.9-4.1"/>}
  </svg>;
}

function SidePanel({onClose, labelledBy, initialFocus, onKeyDown, children}:
  {onClose: () => void; labelledBy: string; initialFocus: RefObject<HTMLElement>; onKeyDown: (event: KeyboardEvent) => void; children: ReactNode}) {
  const dialog = useDialogFocus(onClose, {initialFocusRef: initialFocus});
  // A control that leaves (a skipped row, a finished meeting) must not drop focus outside the dialog.
  useLayoutEffect(() => {
    if (dialog.current && (!document.activeElement || document.activeElement === document.body)) dialog.current.focus({preventScroll: true});
  });
  return createPortal(<div className="meeting-layer">
    <div className="meeting-scrim" aria-hidden="true" onClick={onClose}/>
    <div ref={dialog} className="meeting-panel" role="dialog" aria-modal="true" aria-labelledby={labelledBy} tabIndex={-1} onKeyDown={onKeyDown}>
      {children}
    </div>
  </div>, document.body);
}

/**
 * Meeting follow-ups work from a copy saved on this device: they show at once and offline, every change applies
 * here first and is saved, and a background sync sends the changes in order and refreshes the list and previews.
 */
export function MeetingMonitor({request, onAdded, owner}: {request: ReviewRequest; onAdded: () => void; owner: string}) {
  const [initial] = useState(() => readCopy(owner));
  const [copy, setCopy] = useState<Copy>(initial.copy);
  const copyRef = useRef(copy);
  const [hasCopy, setHasCopy] = useState(initial.found);
  const hasCopyRef = useRef(initial.found);
  const requestRef = useRef(request); requestRef.current = request;
  const onAddedRef = useRef(onAdded); onAddedRef.current = onAdded;
  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);

  /** Every change goes through here: applied in memory, shown, then saved (memory only when storage fails). */
  const update = useCallback((change: (current: Copy) => Copy) => {
    const next = change(copyRef.current);
    if (next === copyRef.current) return;
    copyRef.current = next;
    if (!alive.current) return;
    setCopy(next); saveCopy(owner, next);
  }, [owner]);

  const [previewErrors, setPreviewErrors, previewErrorsRef] = useLatest<Record<string, string>>({});
  const [addErrors, setAddErrors] = useLatest<Record<string, string>>({});
  const [clearErrors, setClearErrors] = useLatest<Record<string, string>>({});
  const [error, setError] = useState('');
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [flushing, setFlushing] = useState(false);
  const inflight = useRef(new Set<string>());
  const retryKeys = useRef(new Set<string>());
  const mismatched = useRef(new Set<string>());
  const confirmed = useRef(new Map<string, Set<number>>());
  const clearedMarks = useRef<Mark[]>([]);
  const clearBlocked = useRef(new Map<string, number>());
  const attemptIds = useRef(new Map<string, string>());
  const flushRun = useRef<Promise<boolean>>();
  const syncing = useRef(false), again = useRef(false);
  const finishTimers = useRef(new Map<string, number>());

  const [undo, setUndo] = useState<Skipped>();
  const undoTimer = useRef<number>();
  const [open, setOpen] = useState(false);
  const [confirmAll, setConfirmAll] = useState(false);
  const [skipAllError, setSkipAllError] = useState('');
  const [evidence, setEvidence] = useState<string>();
  // Projects are open unless closed here; the choice is kept by name through refreshes and older pages.
  const [closedProjects, setClosedProjects] = useState<ReadonlySet<string>>(() => new Set());
  // The project last opened or closed by pointer turns its chevron and fades its meetings in; keys act at once.
  const [pointerProject, setPointerProject] = useState<string>();
  const closeRef = useRef<HTMLButtonElement>(null);
  const id = useId();

  function merge(next: Page) {
    update(current => {
      // Meetings cleared here stay hidden even when the list was read before the server applied the clear.
      const marks = [...clearMarks(current.pending), ...clearedMarks.current];
      return prune({...current, head: typeof next.head === 'number' ? next.head : null, before: next.before ?? null,
        reviews: next.reviews.filter(r => !r.cleared && !clearedBy(r, marks))});
    });
  }
  async function refreshList() {
    const depth = copyRef.current.depth;
    let next = await requestRef.current<Page>(root + '/todo-reviews/refresh', {});
    for (let n = 1; n < depth && next.before; n++) {
      const older = await requestRef.current<Page>(root + '/todo-reviews?before=' + next.before);
      const ids = new Set(next.reviews.map(r => r.meeting_id));
      next = {...next, before: older.before, reviews: [...next.reviews, ...older.reviews.filter(r => !ids.has(r.meeting_id))]};
    }
    if (!alive.current) return;
    merge(next);
    hasCopyRef.current = true; setHasCopy(true); setError('');
  }

  // Each listed meeting's preview is fetched when missing or older than ten minutes, at most three at a time.
  function pumpPreviews() {
    const current = copyRef.current, now = Date.now();
    for (const review of listedOf(current)) {
      if (inflight.current.size >= MAX_PREVIEWS) break;
      const key = reviewKey(review);
      if (inflight.current.has(key)) continue;
      const failed = key in previewErrorsRef.current;
      if (failed && !retryKeys.current.has(key)) continue;
      const cached = current.previews[key];
      if (!failed && cached && now - cached.fetchedAt < STALE_MS) continue;
      retryKeys.current.delete(key);
      fetchPreview(review, key);
    }
  }
  function fetchPreview(review: Review, key: string) {
    inflight.current.add(key);
    requestRef.current<Preview>(pushPath(review.meeting_id)).then(preview => {
      if (!alive.current) return;
      if (preview?.analysis_id !== review.analysis_id) {
        update(current => ({...current, previews: omit(current.previews, key)}));
        setPreviewErrors(current => ({...current, [key]: ui("Meeting analysis changed. Refresh the review list.")}));
        if (!mismatched.current.has(key)) { mismatched.current.add(key); void sync(); }
        return;
      }
      update(current => {
        if (!listedOf(current).some(r => reviewKey(r) === key)) return current;
        // Suggestions added here stay added even when the server has not applied them yet.
        const waiting = addIndices(current.pending, key), done = confirmed.current.get(key);
        const saved: SavedPreview = {...preview, fetchedAt: Date.now(),
          actions: preview.actions.map((a, i) => ({...a, pushed: !!a.pushed || waiting.has(i) || !!done?.has(i)}))};
        return {...current, previews: {...current.previews, [key]: saved}};
      });
      setPreviewErrors(current => omit(current, key));
    }).catch(e => {
      // A saved preview keeps showing; only a meeting with nothing saved reports the failure.
      if (alive.current && !copyRef.current.previews[key]) setPreviewErrors(current => ({...current, [key]: message(e)}));
    }).finally(() => { inflight.current.delete(key); if (alive.current) pumpPreviews(); });
  }

  function revertAdd(op: Extract<Op, {kind: 'add'}>, reason: string) {
    const indices = new Set(op.body.actions.map(a => a.index));
    update(current => {
      const pending = current.pending.filter(o => o !== op);
      const still = addIndices(pending, op.key), done = confirmed.current.get(op.key);
      const preview = current.previews[op.key];
      // fetchedAt 0 makes the next pass fetch the meeting's preview again.
      return {...current, pending, previews: preview ? {...current.previews, [op.key]: {...preview, fetchedAt: 0,
        actions: preview.actions.map((a, i) => indices.has(i) && !still.has(i) && !done?.has(i) ? {...a, pushed: false} : a)}} : current.previews};
    });
    setAddErrors(current => ({...current, [op.key]: reason}));
  }
  /** Sends one change. 'retry' keeps it for the next sync; 'refresh' asks for the server's list after a rejected clear. */
  async function send(op: Op): Promise<'done' | 'retry' | 'refresh'> {
    const drop = () => update(current => ({...current, pending: current.pending.filter(o => o !== op)}));
    try {
      if (op.kind === 'add') {
        const receipt = await requestRef.current<Receipt>(pushPath(op.meeting_id), op.body);
        if (!confirms(receipt, op.body)) { revertAdd(op, ui("Dockit did not confirm these tasks. Reload or retry.")); return 'done'; }
        const done = confirmed.current.get(op.key) ?? new Set<number>();
        for (const a of op.body.actions) done.add(a.index);
        confirmed.current.set(op.key, done);
        drop();
        if (alive.current) onAddedRef.current();
        return 'done';
      }
      if (op.kind === 'skip') {
        await requestRef.current(root + '/todo-reviews/skip', {meeting_id: op.meeting_id, analysis_id: op.analysis_id, skip: op.skip, restore: op.restore});
        drop();
        return 'done';
      }
      await requestRef.current(root + '/todo-reviews/clear', op.kind === 'clear' ? {through: op.through, meeting_id: op.meeting_id} : {through: op.through});
      clearedMarks.current.push(op.kind === 'clear' ? {meeting_id: op.meeting_id, through: op.through} : {through: op.through});
      drop();
      return 'done';
    } catch (e) {
      if (retryable(e)) return 'retry';
      if (op.kind === 'add') { revertAdd(op, message(e)); return 'done'; }
      drop();
      // A skip on a meeting analyzed again since stays on this device; the refreshed list shows the new review.
      if (op.kind === 'skip') return 'refresh';
      // A review that changed meanwhile needs no message: the refreshed list shows it as it is now.
      const changed = (e as {status?: number}).status === 409;
      if (op.kind === 'clear') {
        if (changed) clearBlocked.current.set(op.key, op.through);
        else setClearErrors(current => ({...current, [op.key]: message(e)}));
      } else if (!changed) setSkipAllError(message(e));
      return 'refresh';
    }
  }
  /** Sends saved changes one at a time, in order; resolves true when none are left. */
  function flush(): Promise<boolean> {
    if (flushRun.current) return flushRun.current;
    let finished = false;
    const run = (async () => {
      try {
        for (;;) {
          let refresh = false;
          for (let op = copyRef.current.pending[0]; op; op = copyRef.current.pending[0]) {
            if (!alive.current) return false;
            setFlushing(true);
            const result = await send(op);
            if (result === 'retry') return false;
            if (result === 'refresh') refresh = true;
          }
          if (!refresh || !alive.current) return true;
          try { await refreshList(); } catch { /* The next sync brings the list back. */ }
        }
      } finally {
        finished = true; flushRun.current = undefined;
        if (alive.current) { setFlushing(false); pumpPreviews(); }
      }
    })();
    // With nothing to send the run ends before this line, and must not be kept as the one in progress.
    if (!finished) flushRun.current = run;
    return run;
  }
  /** Sends saved changes, refreshes the list and previews. Never runs twice at once; a request meanwhile runs once more. */
  async function sync() {
    if (syncing.current) { again.current = true; return; }
    syncing.current = true;
    try {
      do {
        again.current = false;
        await flush();
        try { await refreshList(); }
        catch (e) { if (alive.current && (!retryable(e) || !hasCopyRef.current)) setError(message(e)); }
        retryKeys.current = new Set(Object.keys(previewErrorsRef.current));
        pumpPreviews();
      } while (again.current && alive.current);
    } finally { syncing.current = false; if (alive.current) setLoadingOlder(false); }
  }
  useEffect(() => {
    pumpPreviews(); void sync();
    const poll = () => { if (document.visibilityState !== 'hidden') void sync(); };
    const timer = window.setInterval(poll, POLL_MS);
    document.addEventListener('visibilitychange', poll);
    window.addEventListener('online', poll);
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', poll); window.removeEventListener('online', poll); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const listed = listedOf(copy);
  const pendingAdds = new Map<string, Set<number>>();
  for (const op of copy.pending) if (op.kind === 'add') {
    const set = pendingAdds.get(op.key) ?? new Set<number>();
    for (const a of op.body.actions) set.add(a.index);
    pendingAdds.set(op.key, set);
  }

  function finishMeeting(review: Review) {
    const key = reviewKey(review), through = review.sequence!;
    setClearErrors(current => omit(current, key));
    update(current => prune({...current,
      reviews: current.reviews.filter(r => r.meeting_id !== review.meeting_id || (r.sequence ?? Infinity) > through),
      pending: [...current.pending, {kind: 'clear', key, meeting_id: review.meeting_id, through}]}));
    void flush();
  }

  // A meeting leaves by itself once each suggestion is added (and confirmed) or skipped, here or elsewhere.
  useEffect(() => {
    const due = new Map<string, {review: Review; delay: number}>();
    for (const review of listed) {
      const key = reviewKey(review);
      if (review.sequence === undefined || key in clearErrors || undo?.some(item => item.key === key) || pendingAdds.has(key) ||
          clearBlocked.current.get(key) === review.sequence) continue;
      const {preview, shown, complete} = describe(review, copy.previews[key], skipsOf(copy, review));
      // A just-added row keeps its check for a moment before the meeting leaves.
      if (complete) due.set(key, {review, delay: shown.some(i => preview?.actions[i].pushed) ? SETTLE_MS : 0});
    }
    for (const [key, timer] of finishTimers.current) if (!due.has(key)) { window.clearTimeout(timer); finishTimers.current.delete(key); }
    for (const [key, {review, delay}] of due) if (!finishTimers.current.has(key)) finishTimers.current.set(key, window.setTimeout(() => {
      finishTimers.current.delete(key);
      const current = listedOf(copyRef.current).find(r => reviewKey(r) === key && r.sequence === review.sequence);
      if (current) finishMeeting(current);
    }, delay));
  });
  useEffect(() => () => { for (const timer of finishTimers.current.values()) window.clearTimeout(timer); finishTimers.current.clear(); }, []);

  const groups: Group[] = listed.map(review => {
    const key = reviewKey(review);
    return {review, key, ...describe(review, copy.previews[key], skipsOf(copy, review))};
  }).filter(group => group.key in clearErrors ||
    // Added rows stay until their meeting is cleared; a meeting that cannot be cleared simply leaves.
    (!!group.shown.length && (!group.complete || group.review.sequence !== undefined)));
  // Count only meetings whose suggestions are known, so ones added elsewhere never inflate the line.
  const counted = groups.filter(g => g.preview);
  const total = counted.reduce((n, g) => n + g.waiting.length, 0);
  const meetings = counted.filter(g => g.waiting.length).length;

  /** Marks the suggestions added here at once and saves them as changes of at most 40, sent in order. */
  function add(group: Group, indices: number[]) {
    const {key, review} = group;
    const preview = copyRef.current.previews[key];
    const fresh = indices.filter(i => preview?.actions[i] && !preview.actions[i].pushed);
    if (!preview || !fresh.length) return;
    const now = new Date();
    const day = [now.getFullYear(), String(now.getMonth()+1).padStart(2,'0'), String(now.getDate()).padStart(2,'0')].join('-');
    const ops: Op[] = [];
    for (let start = 0; start < fresh.length; start += CHUNK) {
      const body = {kind: 'tasks' as const, task_date: day,
        transcript_revision: preview.transcript_revision, analysis_fingerprint: preview.analysis_fingerprint,
        actions: fresh.slice(start, start + CHUNK).map(index => {
          const action = preview.actions[index];
          return {index, text: actionText(action), due_date: /^\d{4}-\d{2}-\d{2}$/.test(action.due_date || '') ? action.due_date! : null};
        })};
      // Adding the same suggestions again after a failure reuses the request id, so the server never adds them twice.
      const attempt = pushPath(review.meeting_id) + JSON.stringify(body);
      const request_id = attemptIds.current.get(attempt) ?? crypto.randomUUID();
      attemptIds.current.set(attempt, request_id);
      ops.push({kind: 'add', key, meeting_id: review.meeting_id, body: {...body, request_id}});
    }
    const marked = new Set(fresh);
    setAddErrors(current => omit(current, key));
    update(current => {
      const latest = current.previews[key];
      if (!latest) return current;
      return {...current, pending: [...current.pending, ...ops], previews: {...current.previews, [key]: {...latest,
        actions: latest.actions.map((a, i) => marked.has(i) ? {...a, pushed: true} : a)}}};
    });
    void flush();
  }

  /** Records skips (or their Undo) here at once and queues one change per meeting, so the account's other devices hide them too. */
  function sendSkips(items: Skipped, skipped: boolean) {
    update(current => ({...current, pending: [...current.pending, ...items.map(({key, indices}): Op => {
      const [meeting_id, analysis_id] = [key.slice(0, key.lastIndexOf('/')), key.slice(key.lastIndexOf('/') + 1)];
      return {kind: 'skip', key, meeting_id, analysis_id, skip: skipped ? indices : [], restore: skipped ? [] : indices};
    })]}));
    void flush();
  }
  function skip(items: Skipped) {
    items = items.filter(item => item.indices.length);
    if (!items.length) return;
    update(current => {
      const skipped = {...current.skipped};
      for (const {key, indices} of items) skipped[key] = [...new Set([...(skipped[key] ?? []), ...indices])];
      return {...current, skipped};
    });
    sendSkips(items, true);
    window.clearTimeout(undoTimer.current);
    setUndo(items);
    undoTimer.current = window.setTimeout(() => setUndo(undefined), UNDO_MS);
  }
  function undoSkip() {
    if (!undo) return;
    window.clearTimeout(undoTimer.current);
    update(current => {
      let skipped = current.skipped;
      for (const {key, indices} of undo) {
        const rest = (skipped[key] ?? []).filter(i => !indices.includes(i));
        skipped = rest.length ? {...skipped, [key]: rest} : omit(skipped, key);
      }
      return {...current, skipped};
    });
    sendSkips(undo, false);
    setUndo(undefined);
  }
  useEffect(() => () => window.clearTimeout(undoTimer.current), []);

  function skipAll() {
    const through = copyRef.current.head;
    if (!through) return;
    update(current => prune({...current, reviews: current.reviews.filter(r => (r.sequence ?? Infinity) > through),
      pending: [...current.pending, {kind: 'clearAll', through}]}));
    setConfirmAll(false); setSkipAllError('');
    void flush();
  }
  function loadOlder() {
    update(current => ({...current, depth: current.depth + 1}));
    setLoadingOlder(true);
    void sync();
  }

  const close = useCallback(() => { setOpen(false); setConfirmAll(false); setSkipAllError(''); setPointerProject(undefined); }, []);
  // Nothing left to decide: the panel closes and the line disappears, once a clear being sent has been answered.
  useEffect(() => { if (open && hasCopy && !groups.length && !flushing) close(); });
  function onPanelKey(event: KeyboardEvent) {
    // Escape first dismisses the Skip all question; the dialog hook closes the panel otherwise.
    if (event.key === 'Escape' && confirmAll) { event.preventDefault(); setConfirmAll(false); setSkipAllError(''); }
  }

  const dayLabel = (stamp: string) => stamp ? new Date(stamp).toLocaleDateString(formatLanguage(), {year: 'numeric', month: 'short', day: 'numeric'}) : '';
  const lineText = total === 1 ? ui("1 follow-up from 1 meeting")
    : meetings === 1 ? ui("{0} follow-ups from 1 meeting", [total]) : ui("{0} follow-ups from {1} meetings", [total, meetings]);

  function renderGroup(group: Group, nested = false) {
    const {review, key, preview, shown, waiting} = group;
    const Heading = nested ? 'h4' : 'h3';
    const headingId = id + key;
    const adding = pendingAdds.get(key);
    return <section key={key} className="meeting-group" aria-labelledby={headingId}>
      <div className="meeting-group-header">
        <div className="meeting-group-title">
          <Heading id={headingId}>{review.title}</Heading>
          {review.reviewed_at && <span className="meeting-quiet">{ui("Reviewed {0}", [dayLabel(review.reviewed_at)])}</span>}
        </div>
        {waiting.length >= 2 && <button type="button" className="meeting-text-button"
          onClick={() => add(group, waiting)}>{ui("Add all")}</button>}
      </div>
      {!preview && previewErrors[key] && <p className="meeting-error" role="alert">{previewErrors[key]}{' '}
        <button type="button" className="meeting-text-button" onClick={() => { setPreviewErrors(current => omit(current, key)); void sync(); }}>{ui("Retry")}</button></p>}
      {addErrors[key] && <p className="meeting-error" role="alert">{addErrors[key]}</p>}
      {key in clearErrors && <p className="meeting-error" role="alert">{clearErrors[key]}{' '}
        <button type="button" className="meeting-text-button" onClick={() => finishMeeting(review)}>{ui("Retry")}</button></p>}
      {!preview && !previewErrors[key] && <p className="meeting-quiet meeting-note" role="status">{ui("Loading suggestions…")}</p>}
      {preview && <ul className="meeting-suggestions">{shown.map(index => {
        const action = preview.actions[index];
        const text = actionText(action);
        const meta = [action.owner, action.due_date].filter(Boolean).join(' · ');
        const evidenceId = headingId + '-' + index;
        const showing = evidence === evidenceId;
        return <li key={index} className={'meeting-suggestion' + (action.pushed ? ' is-added' : '')}>
          <StepGlyph added={action.pushed}/>
          <div className="meeting-suggestion-body">
            <p className="meeting-suggestion-text">{text}</p>
            {(meta || action.pushed || !!action.evidence.length) && <div className="meeting-suggestion-meta">
              {meta && <span>{meta}</span>}
              {action.pushed && <span>{adding?.has(index) ? ui("Waiting to add") : ui("Added to your Dockit notebook")}</span>}
              {!!action.evidence.length && <button type="button" className="meeting-icon-button meeting-quote"
                aria-expanded={showing} aria-controls={evidenceId}
                onClick={() => setEvidence(showing ? undefined : evidenceId)}><Icon d={QUOTE_ICON}/><span>{ui("Transcript")}</span></button>}
            </div>}
            {showing && <div id={evidenceId} className="meeting-evidence">
              {text !== action.text && <p className="meeting-suggestion-detail">{action.text}</p>}
              {action.evidence.map((e, i) => <SourcePassage key={i} meeting={review.meeting_id} revision={preview.transcript_revision} excerpt={e}/>)}
            </div>}
          </div>
          {!action.pushed && <div className="meeting-suggestion-actions">
            <button type="button" className="meeting-icon-button" title={ui("Skip")}
              aria-label={ui("Skip “{0}”", [text])} onClick={() => skip([{key, indices: [index]}])}><Icon d={CLOSE_ICON}/></button>
            <button type="button" className="meeting-icon-button meeting-add" title={ui("Add to today")}
              aria-label={ui("Add “{0}” to today", [text])} onClick={() => add(group, [index])}><Icon d={ADD_ICON}/></button>
          </div>}
        </li>;
      })}</ul>}
    </section>;
  }

  /**
   * A project's meetings sit under one row with its open count and the same Skip and Add as a suggestion, for all of them.
   * Add sends one change per meeting, as Add all does; Skip hides them with one Undo, and each meeting then clears as usual.
   */
  function renderProject(project: ProjectGroup<Group>, position: number) {
    const known = project.items.filter(g => g.preview && g.waiting.length);
    const waiting = known.reduce((n, g) => n + g.waiting.length, 0);
    const expanded = !closedProjects.has(project.key);
    const listId = id + 'project' + position;
    return <section key={'project/' + project.key} className={'meeting-project' + (expanded ? '' : ' is-collapsed')} aria-labelledby={listId + 'title'}
      data-pointer-disclosure={pointerProject === project.key || undefined}>
      <div className="meeting-project-header">
        <h3 className="meeting-project-title">
          <button type="button" id={listId + 'title'} className="meeting-project-toggle" aria-expanded={expanded} aria-controls={listId}
            onClick={event => {
              setPointerProject(event.detail > 0 ? project.key : undefined);
              setClosedProjects(current => {
                const next = new Set(current);
                if (!next.delete(project.key)) next.add(project.key);
                return next;
              });
            }}>
            <span className="meeting-project-name">{project.label}</span>
            {!!waiting && <span className="meeting-project-count">{waiting}</span>}
            <Icon d={CHEVRON_ICON} className="task-action-icon meeting-project-chevron"/>
          </button>
        </h3>
        {!!waiting && <div className="meeting-project-actions">
          <button type="button" className="meeting-icon-button" title={ui("Skip")} aria-label={ui("Skip “{0}”", [project.label])}
            onClick={() => skip(known.map(g => ({key: g.key, indices: g.waiting})))}><Icon d={CLOSE_ICON}/></button>
          <button type="button" className="meeting-icon-button meeting-add" title={ui("Add {0} to today", [waiting])}
            onClick={() => { for (const g of known) add(g, g.waiting); }}><Icon d={ADD_ICON}/></button>
        </div>}
      </div>
      <div id={listId} className="meeting-project-meetings" hidden={!expanded}>{project.items.map(group => renderGroup(group, true))}</div>
    </section>;
  }
  const projects = groupByProject(groups, group => group.review);

  return <>
    {total > 0 && <button type="button" className="meeting-line" aria-haspopup="dialog" aria-expanded={open}
      onClick={() => { setOpen(true); pumpPreviews(); }}>
      <Icon d={MEETING_ICON} className="task-action-icon meeting-line-icon"/>
      <span>{lineText}</span>
      <Icon d={CHEVRON_ICON} className="task-action-icon meeting-line-chevron"/>
    </button>}
    {open && <SidePanel onClose={close} labelledBy={id + 'title'} initialFocus={closeRef} onKeyDown={onPanelKey}>
      <div className="meeting-panel-header">
        <h2 id={id + 'title'}>{ui("Meeting follow-ups")}</h2>
        {!!copy.head && !confirmAll && <button type="button" className="meeting-text-button meeting-quiet"
          onClick={() => setConfirmAll(true)}>{ui("Skip all")}</button>}
        <button ref={closeRef} type="button" className="meeting-icon-button" aria-label={ui("Close")} title={ui("Close")} onClick={close}>
          <Icon d={CLOSE_ICON}/></button>
      </div>
      {confirmAll && <div className="meeting-confirm" role="group" aria-labelledby={id + 'confirm'}>
        <p id={id + 'confirm'} className="meeting-confirm-title">{ui("Skip all meeting follow-ups?")}</p>
        <p className="meeting-quiet">{ui("Your meetings and tasks already added will stay.")}</p>
        <div className="meeting-confirm-actions">
          <button type="button" className="meeting-text-button"
            onClick={() => { setConfirmAll(false); setSkipAllError(''); }}>{ui("Cancel")}</button>
          <button type="button" className="meeting-text-button meeting-confirm-primary"
            onClick={skipAll}>{ui("Skip all")}</button>
        </div>
      </div>}
      <div className="meeting-panel-body">
        {error && <p className="meeting-error" role="alert">{error}{' '}
          <button type="button" className="meeting-text-button" onClick={() => { setError(''); void sync(); }}>{ui("Retry")}</button></p>}
        {skipAllError && <p className="meeting-error" role="alert">{skipAllError}</p>}
        {!error && !hasCopy && <p className="meeting-quiet meeting-note" role="status">{ui("Checking meetings…")}</p>}
        {projects.groups.map(renderProject)}
        {projects.loose.map(group => renderGroup(group))}
        {!!copy.before && <button type="button" className="meeting-text-button meeting-older" disabled={loadingOlder}
          onClick={loadOlder}>{loadingOlder ? ui("Loading older reviews…") : ui("Older reviews")}</button>}
      </div>
      <div className="meeting-undo" role="status">{undo && <>
        <span>{ui("Skipped")}</span>
        <button type="button" className="meeting-text-button" onClick={undoSkip}>{ui("Undo")}</button>
      </>}</div>
    </SidePanel>}
  </>;
}
