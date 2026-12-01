import { formatLanguage, ui } from '../interfaceLocale'
import { SourcePassage } from './MynitCitation';
import type { MynitExcerpt } from '../mynitSource';
import { useDialogFocus } from '../hooks/useDialogFocus';
import './meeting-monitor.css';
import { useCallback, useEffect, useId, useLayoutEffect, useReducer, useRef, useState, type KeyboardEvent, type ReactNode, type RefObject } from 'react';
import { createPortal } from 'react-dom';

export type ReviewRequest = <T>(path: string, body?: unknown) => Promise<T>;
type Review = { sequence?: number; cleared?: boolean; meeting_id: string; analysis_id: string; title: string; indices: number[]; count: number; reviewed_at: string };
type Page = { head?: number; reviews: Review[]; before: number | null };
type Action = { text: string; todo_text?: string; owner?: string; due_date?: string; evidence: MynitExcerpt[]; pushed: boolean };
type Preview = { todo_indices?: number[]; analysis_id: string; analysis_fingerprint: string; transcript_revision: number; actions: Action[] };
type Entry = { state: 'loading' } | { state: 'ready'; preview: Preview } | { state: 'error'; message: string };
type Skips = Record<string, number[]>;
type Group = { review: Review; key: string; preview?: Preview; shown: number[]; waiting: number[]; complete: boolean };
const root = '/api/plugins/todo/meeting-monitor';
const pushPath = (meeting: string) => root + '/meetings/' + encodeURIComponent(meeting) + '/todo-push';
const reviewKey = (r: Review) => r.meeting_id + '/' + r.analysis_id;
const message = (e: unknown) => e instanceof Error ? e.message : String(e);
const actionText = (a: Action) => a.todo_text || a.text;
const MAX_PREVIEWS = 3, CHUNK = 40, UNDO_MS = 6000;

// Skips stay on this device for this account: the server has no per-suggestion dismissal.
const skipStore = (owner: string) => 'dockit.meeting-skips.v1.' + owner;
function readSkips(owner: string): Skips {
  try {
    const value = JSON.parse(localStorage.getItem(skipStore(owner)) || '{}');
    if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
    const out: Skips = {};
    for (const [key, list] of Object.entries(value))
      if (Array.isArray(list)) out[key] = list.filter((n): n is number => Number.isInteger(n));
    return out;
  } catch { return {}; }
}
function writeSkips(owner: string, skips: Skips) {
  try {
    if (Object.keys(skips).length) localStorage.setItem(skipStore(owner), JSON.stringify(skips));
    else localStorage.removeItem(skipStore(owner));
  } catch { /* Without storage, skips last until the app closes. */ }
}

/** Status of one review: suggestions still shown, those waiting for a decision, and whether all are decided. */
function describe(review: Review, entry: Entry | undefined, skipped: number[] | undefined) {
  const preview = entry?.state === 'ready' ? entry.preview : undefined;
  const skips = new Set(skipped ?? []);
  const indices = (preview?.todo_indices ?? review.indices).filter(i => !preview || preview.actions[i]);
  const shown = indices.filter(i => !skips.has(i));
  const waiting = shown.filter(i => !preview?.actions[i].pushed);
  return {preview, shown, waiting, complete: !waiting.length};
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

export function MeetingMonitor({request, onAdded, owner}: {request: ReviewRequest; onAdded: () => void; owner: string}) {
  const [page, setPage] = useState<Page>();
  const [depth, setDepth] = useState(1);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [error, setError] = useState('');
  const [refresh, setRefresh] = useState(0);
  const loaded = useRef<{depth: number; page: Page} | undefined>(undefined);
  const version = useRef(0);
  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);

  const previews = useRef(new Map<string, Entry>());
  const [, rerender] = useReducer((n: number) => n + 1, 0);
  const [skips, setSkips] = useState<Skips>(() => readSkips(owner));
  const skipsRef = useRef(skips);
  const updateSkips = useCallback((change: (current: Skips) => Skips) => {
    const next = change(skipsRef.current);
    skipsRef.current = next; setSkips(next); writeSkips(owner, next);
  }, [owner]);
  const [undo, setUndo] = useState<{key: string; index: number}>();
  const undoTimer = useRef<number>();
  const [busy, setBusy] = useState<ReadonlySet<string>>(() => new Set());
  const locks = useRef(new Set<string>());
  const attemptIds = useRef(new Map<string, string>());
  const [addErrors, setAddErrors] = useState<Record<string, string>>({});
  const clearing = useRef(new Set<string>());
  const [clearErrors, setClearErrors] = useState<Record<string, string>>({});
  const [open, setOpen] = useState(false);
  const [confirmAll, setConfirmAll] = useState(false);
  const [skippingAll, setSkippingAll] = useState(false);
  const [skipAllError, setSkipAllError] = useState('');
  const [evidence, setEvidence] = useState<string>();
  const closeRef = useRef<HTMLButtonElement>(null);
  const id = useId();

  useEffect(() => {
    let active = true, loading = false;
    async function load(extend = false) {
      if (loading || document.visibilityState === 'hidden') return;
      loading = true;
      const generation = version.current;
      const previous = extend && loaded.current?.depth === depth - 1 ? loaded.current : undefined;
      if (previous) setLoadingOlder(true);
      try {
        let next = previous?.page ?? await request<Page>(root + '/todo-reviews/refresh', {});
        for (let n = previous?.depth ?? 1; n < depth && next.before; n++) {
          const older = await request<Page>(root + '/todo-reviews?before=' + next.before);
          const ids = new Set(next.reviews.map(r => r.meeting_id));
          next = {...next, before: older.before, reviews: [...next.reviews, ...older.reviews.filter(r => !ids.has(r.meeting_id))]};
        }
        if (active && generation === version.current) {
          next = {...next, reviews: next.reviews.filter(r => !r.cleared)};
          loaded.current = {depth, page: next};
          setPage(next); setError('');
          // A meeting analysed again brings new suggestions, so skips of its earlier analysis are dropped.
          const current = new Map(next.reviews.map(r => [r.meeting_id, r.analysis_id]));
          const stale = (key: string) => {
            const split = key.indexOf('/'), meeting = key.slice(0, split);
            return current.has(meeting) && current.get(meeting) !== key.slice(split + 1);
          };
          if (Object.keys(skipsRef.current).some(stale))
            updateSkips(skips => Object.fromEntries(Object.entries(skips).filter(([key]) => !stale(key))));
        }
      } catch(e) { if (active) setError(message(e)); }
      finally { loading = false; if (active) setLoadingOlder(false); }
    }
    void load(true);
    const poll = () => void load();
    const timer = window.setInterval(poll, 60000);
    document.addEventListener('visibilitychange', poll);
    return () => { active = false; clearInterval(timer); document.removeEventListener('visibilitychange', poll); };
  }, [request, depth, refresh, updateSkips]);

  const listed = (page?.reviews ?? []).filter(r => !r.cleared && r.count > 0);

  // Each review's preview is fetched once per analysis, at most three at a time, so counts are exact before opening.
  useEffect(() => {
    const cache = previews.current;
    let running = [...cache.values()].filter(entry => entry.state === 'loading').length;
    for (const review of listed) {
      if (running >= MAX_PREVIEWS) break;
      const key = reviewKey(review);
      if (cache.has(key)) continue;
      cache.set(key, {state: 'loading'}); running++;
      request<Preview>(pushPath(review.meeting_id)).then(preview => {
        if (preview.analysis_id !== review.analysis_id) throw Error(ui("Meeting analysis changed. Refresh the review list."));
        cache.set(key, {state: 'ready', preview});
      }).catch(e => { cache.set(key, {state: 'error', message: message(e)}); })
        .finally(() => { if (alive.current) rerender(); });
    }
  });

  const clearMeeting = useCallback(async (review: Review) => {
    const key = reviewKey(review), through = review.sequence!;
    if (clearing.current.has(key)) return;
    clearing.current.add(key);
    setClearErrors(current => { const next = {...current}; delete next[key]; return next; });
    try {
      await request(root + '/todo-reviews/clear', {through, meeting_id: review.meeting_id});
      version.current++;
      loaded.current = undefined;
      if (!alive.current) return;
      setPage(current => current && ({...current, reviews: current.reviews.filter(r =>
        r.meeting_id !== review.meeting_id || (r.sequence ?? Infinity) > through)}));
      updateSkips(skips => { const next = {...skips}; delete next[key]; return next; });
      previews.current.delete(key);
    } catch(e) {
      if (alive.current) setClearErrors(current => ({...current, [key]: message(e)}));
    } finally { clearing.current.delete(key); }
  }, [request, updateSkips]);

  // A meeting leaves by itself once each suggestion is added or skipped, here or elsewhere.
  useEffect(() => {
    for (const review of listed) {
      const key = reviewKey(review);
      if (review.sequence === undefined || clearing.current.has(key) || key in clearErrors || undo?.key === key || busy.has(key)) continue;
      if (describe(review, previews.current.get(key), skips[key]).complete) void clearMeeting(review);
    }
  });

  const groups: Group[] = listed.map(review => {
    const key = reviewKey(review);
    return {review, key, ...describe(review, previews.current.get(key), skips[key])};
  }).filter(group => group.key in clearErrors ||
    // Added rows stay until their meeting is cleared; a meeting that cannot be cleared simply leaves.
    (!!group.shown.length && (!group.complete || group.review.sequence !== undefined)));
  // Count only meetings whose suggestions have loaded, so ones added elsewhere never inflate the line.
  const counted = groups.filter(g => g.preview);
  const total = counted.reduce((n, g) => n + g.waiting.length, 0);
  const meetings = counted.filter(g => g.waiting.length).length;

  async function add(group: Group, indices: number[]) {
    const {key, review} = group;
    const entry = previews.current.get(key);
    if (entry?.state !== 'ready' || locks.current.has(key) || !indices.length || indices.length > CHUNK) return false;
    const preview = entry.preview;
    const path = pushPath(review.meeting_id);
    const now = new Date();
    const day = [now.getFullYear(), String(now.getMonth()+1).padStart(2,'0'), String(now.getDate()).padStart(2,'0')].join('-');
    locks.current.add(key);
    try {
      const body = {kind: 'tasks', task_date: day,
        transcript_revision: preview.transcript_revision, analysis_fingerprint: preview.analysis_fingerprint,
        actions: indices.map(index => {
          const action = preview.actions[index];
          return {index, text: actionText(action), due_date: /^\d{4}-\d{2}-\d{2}$/.test(action.due_date || '') ? action.due_date : null};
        })};
      const attempt = path + JSON.stringify(body);
      const request_id = attemptIds.current.get(attempt) ?? crypto.randomUUID();
      attemptIds.current.set(attempt, request_id);
      const receipt = await request<{source_revision: number; records: {record_type: string; record_id: string}[]}>(path, {...body, request_id});
      if (receipt?.source_revision !== preview.transcript_revision || !Array.isArray(receipt.records) ||
          !receipt.records.some(row => row.record_type === 'task' && /^[A-Za-z0-9][A-Za-z0-9_.:-]{0,159}$/.test(row.record_id)))
        throw Error(ui("Dockit did not confirm these tasks. Reload or retry."));
      const latest = previews.current.get(key);
      if (latest?.state === 'ready') previews.current.set(key, {state: 'ready', preview: {...latest.preview,
        actions: latest.preview.actions.map((a, i) => indices.includes(i) ? {...a, pushed: true} : a)}});
      onAdded();
      return true;
    } catch(e) {
      if (alive.current) setAddErrors(current => ({...current, [key]: message(e)}));
      return false;
    } finally { locks.current.delete(key); if (alive.current) rerender(); }
  }
  /** Adds in chunks the server accepts, one after another; stops at the first failure. */
  async function addChunks(group: Group, indices: number[]) {
    if (busy.has(group.key)) return;
    setBusy(current => new Set(current).add(group.key));
    setAddErrors(current => { const next = {...current}; delete next[group.key]; return next; });
    for (let start = 0; start < indices.length; start += CHUNK)
      if (!await add(group, indices.slice(start, start + CHUNK))) break;
    if (alive.current) setBusy(current => { const next = new Set(current); next.delete(group.key); return next; });
  }

  function skip(key: string, index: number) {
    updateSkips(skips => ({...skips, [key]: [...new Set([...(skips[key] ?? []), index])]}));
    window.clearTimeout(undoTimer.current);
    setUndo({key, index});
    undoTimer.current = window.setTimeout(() => setUndo(undefined), UNDO_MS);
  }
  function undoSkip() {
    if (!undo) return;
    const {key, index} = undo;
    window.clearTimeout(undoTimer.current);
    updateSkips(skips => {
      const rest = (skips[key] ?? []).filter(i => i !== index);
      const next = {...skips};
      if (rest.length) next[key] = rest; else delete next[key];
      return next;
    });
    setUndo(undefined);
  }
  useEffect(() => () => window.clearTimeout(undoTimer.current), []);

  async function skipAll() {
    const through = page?.head;
    if (!through || skippingAll) return;
    setSkippingAll(true); setSkipAllError('');
    try {
      await request(root + '/todo-reviews/clear', {through});
      version.current++;
      loaded.current = undefined;
      if (!alive.current) return;
      const removed = new Set((page?.reviews ?? []).filter(r => (r.sequence ?? Infinity) <= through).map(reviewKey));
      setPage(current => current && ({...current, reviews: current.reviews.filter(r => (r.sequence ?? Infinity) > through)}));
      updateSkips(skips => Object.fromEntries(Object.entries(skips).filter(([key]) => !removed.has(key))));
      setConfirmAll(false);
    } catch(e) { if (alive.current) setSkipAllError(message(e)); }
    finally { if (alive.current) setSkippingAll(false); }
  }

  const close = useCallback(() => { setOpen(false); setConfirmAll(false); setSkipAllError(''); }, []);
  // Nothing left to decide: the panel closes and the line disappears.
  useEffect(() => { if (open && page && !groups.length) close(); });
  function onPanelKey(event: KeyboardEvent) {
    // Escape first dismisses the Skip all question; the dialog hook closes the panel otherwise.
    if (event.key === 'Escape' && confirmAll) { event.preventDefault(); setConfirmAll(false); setSkipAllError(''); }
  }

  const dayLabel = (stamp: string) => stamp ? new Date(stamp).toLocaleDateString(formatLanguage(), {year: 'numeric', month: 'short', day: 'numeric'}) : '';
  const lineText = total === 1 ? ui("1 follow-up from 1 meeting")
    : meetings === 1 ? ui("{0} follow-ups from 1 meeting", [total]) : ui("{0} follow-ups from {1} meetings", [total, meetings]);

  function renderGroup(group: Group) {
    const {review, key, preview, shown, waiting} = group;
    const entry = previews.current.get(key);
    const working = busy.has(key);
    const headingId = id + key;
    return <section key={key} className="meeting-group" aria-labelledby={headingId} aria-busy={working || undefined}>
      <div className="meeting-group-header">
        <div className="meeting-group-title">
          <h3 id={headingId}>{review.title}</h3>
          {review.reviewed_at && <span className="meeting-quiet">{ui("Reviewed {0}", [dayLabel(review.reviewed_at)])}</span>}
        </div>
        {waiting.length >= 2 && <button type="button" className="meeting-text-button" disabled={working}
          onClick={() => void addChunks(group, waiting)}>{ui("Add all")}</button>}
      </div>
      {entry?.state === 'error' && <p className="meeting-error" role="alert">{entry.message}{' '}
        <button type="button" className="meeting-text-button" onClick={() => { previews.current.delete(key); setRefresh(n => n + 1); rerender(); }}>{ui("Retry")}</button></p>}
      {addErrors[key] && <p className="meeting-error" role="alert">{addErrors[key]}</p>}
      {key in clearErrors && <p className="meeting-error" role="alert">{clearErrors[key]}{' '}
        <button type="button" className="meeting-text-button" onClick={() => void clearMeeting(review)}>{ui("Retry")}</button></p>}
      {(!entry || entry.state === 'loading') && <p className="meeting-quiet meeting-note" role="status">{ui("Loading suggestions…")}</p>}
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
              {action.pushed && <span>{ui("Added to your Dockit notebook")}</span>}
              {!!action.evidence.length && <button type="button" className="meeting-icon-button meeting-quote"
                aria-expanded={showing} aria-controls={evidenceId}
                onClick={() => setEvidence(showing ? undefined : evidenceId)}><Icon d={QUOTE_ICON}/><span>{ui("Transcript")}</span></button>}
            </div>}
            {showing && <div id={evidenceId} className="meeting-evidence">
              {action.evidence.map((e, i) => <SourcePassage key={i} meeting={review.meeting_id} revision={preview.transcript_revision} excerpt={e}/>)}
            </div>}
          </div>
          {!action.pushed && <div className="meeting-suggestion-actions">
            <button type="button" className="meeting-icon-button" disabled={working} title={ui("Skip")}
              aria-label={ui("Skip “{0}”", [text])} onClick={() => skip(key, index)}><Icon d={CLOSE_ICON}/></button>
            <button type="button" className="meeting-icon-button meeting-add" disabled={working} title={ui("Add to today")}
              aria-label={ui("Add “{0}” to today", [text])} onClick={() => void addChunks(group, [index])}><Icon d={ADD_ICON}/></button>
          </div>}
        </li>;
      })}</ul>}
    </section>;
  }

  return <>
    {total > 0 && <button type="button" className="meeting-line" aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(true)}>
      <Icon d={MEETING_ICON} className="task-action-icon meeting-line-icon"/>
      <span>{lineText}</span>
      <Icon d={CHEVRON_ICON} className="task-action-icon meeting-line-chevron"/>
    </button>}
    {open && <SidePanel onClose={close} labelledBy={id + 'title'} initialFocus={closeRef} onKeyDown={onPanelKey}>
      <div className="meeting-panel-header">
        <h2 id={id + 'title'}>{ui("Meeting follow-ups")}</h2>
        {!!page?.head && !confirmAll && <button type="button" className="meeting-text-button meeting-quiet"
          onClick={() => setConfirmAll(true)}>{ui("Skip all")}</button>}
        <button ref={closeRef} type="button" className="meeting-icon-button" aria-label={ui("Close")} title={ui("Close")} onClick={close}>
          <Icon d={CLOSE_ICON}/></button>
      </div>
      {confirmAll && <div className="meeting-confirm" role="group" aria-labelledby={id + 'confirm'}>
        <p id={id + 'confirm'} className="meeting-confirm-title">{ui("Skip all meeting follow-ups?")}</p>
        <p className="meeting-quiet">{ui("Your meetings and tasks already added will stay.")}</p>
        {skipAllError && <p className="meeting-error" role="alert">{skipAllError}</p>}
        <div className="meeting-confirm-actions">
          <button type="button" className="meeting-text-button" disabled={skippingAll}
            onClick={() => { setConfirmAll(false); setSkipAllError(''); }}>{ui("Cancel")}</button>
          <button type="button" className="meeting-text-button meeting-confirm-primary" disabled={skippingAll}
            onClick={() => void skipAll()}>{ui("Skip all")}</button>
        </div>
      </div>}
      <div className="meeting-panel-body">
        {error && <p className="meeting-error" role="alert">{error}{' '}
          <button type="button" className="meeting-text-button" onClick={() => { setError(''); setRefresh(n => n + 1); }}>{ui("Retry")}</button></p>}
        {!error && !page && <p className="meeting-quiet meeting-note" role="status">{ui("Checking meetings…")}</p>}
        {groups.map(renderGroup)}
        {page?.before && <button type="button" className="meeting-text-button meeting-older" disabled={loadingOlder}
          onClick={() => setDepth(depth + 1)}>{loadingOlder ? ui("Loading older reviews…") : ui("Older reviews")}</button>}
      </div>
      <div className="meeting-undo" role="status">{undo && <>
        <span>{ui("Skipped")}</span>
        <button type="button" className="meeting-text-button" onClick={undoSkip}>{ui("Undo")}</button>
      </>}</div>
    </SidePanel>}
  </>;
}
