import { ui } from './interfaceLocale'
import { DeleteAction } from './components/DeleteAction';
import './meeting-monitor.css';
import { useEffect, useRef, useState, type MouseEvent, type ReactNode } from 'react';

export type ReviewRequest = <T>(path: string, body?: unknown) => Promise<T>;
/** `project` is the meeting's project from the host, "" or missing (an older host) when it has none. */
type Review = { sequence?: number; cleared?: boolean; skipped?: number[]; project?: string; meeting_id: string; analysis_id: string; title: string; indices: number[]; count: number; reviewed_at: string };
type Page = { head?: number; reviews: Review[]; before: number | null };
type Action = { text: string; todo_text?: string; owner?: string; due_date?: string; evidence: {quote: string}[]; pushed: boolean };
type Preview = { todo_indices?: number[]; analysis_id: string; analysis_fingerprint: string; transcript_revision: number; actions: Action[] };
const root = '/api/plugins/todo/meeting-monitor';
const pushPath = (review: Review) => root + '/meetings/' + encodeURIComponent(review.meeting_id) + '/todo-push';
const reviewKey = (review: Review) => review.meeting_id + '/' + review.analysis_id;
const message = (e: unknown) => e instanceof Error ? e.message : String(e);
const today = () => {
  const now = new Date();
  return [now.getFullYear(), String(now.getMonth()+1).padStart(2,'0'), String(now.getDate()).padStart(2,'0')].join('-');
};
/** Suggestions still to decide: listed, not skipped on any device and not added yet. */
const availableOf = (review: Review, preview: Preview | undefined) => !preview ? [] :
  (preview.todo_indices ?? review.indices).filter(i => !review.skipped?.includes(i) && preview.actions[i] && !preview.actions[i].pushed);

type Project = { key: string; label: string; reviews: Review[] };
/**
 * Meetings of one project, matched as the host's push does (case and repeated spaces ignored), gather in one group
 * labelled as on its most recent review. Meetings without a project stay on their own after the groups.
 */
export function groupByProject(reviews: Review[]): { projects: Project[]; loose: Review[] } {
  const projects = new Map<string, Project & { latest: Review }>(), loose: Review[] = [];
  for (const review of reviews) {
    const label = typeof review.project === 'string' ? review.project.replace(/\s+/g, ' ').trim() : '';
    const key = label.toLowerCase();
    if (!key) { loose.push(review); continue; }
    const project = projects.get(key);
    if (!project) projects.set(key, {key, label, reviews: [review], latest: review});
    else {
      project.reviews.push(review);
      if ((review.sequence ?? -Infinity) > (project.latest.sequence ?? -Infinity)) { project.latest = review; project.label = label; }
    }
  }
  return {projects: [...projects.values()].map(({key, label, reviews}) => ({key, label, reviews})), loose};
}

function MeetingDrafts({review, preview, loadError, onRetry, onAdd}:
  {review: Review; preview?: Preview; loadError?: string; onRetry: () => void; onAdd: (indices: number[]) => Promise<void>}) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const locked = useRef(false);
  const [chosen, setChosen] = useState<number[]>([]);
  async function add(indices: number[]) {
    if (!preview || locked.current || !indices.length || indices.length > 40) return;
    locked.current = true; setBusy(true); setError('');
    try {
      await onAdd(indices);
      setChosen([]);
    } catch(e) { setError(message(e)); }
    finally { locked.current = false; setBusy(false); }
  }
  // Suggestions skipped on another of the account's devices stay hidden here.
  const indices = (preview?.todo_indices ?? review.indices).filter(i => !review.skipped?.includes(i));
  const available = indices.filter(i => preview?.actions[i] && !preview.actions[i].pushed);
  const single = available.length === 1;
  const selected = single ? available : available.filter(i => chosen.includes(i));
  const shownError = error || (!preview && loadError);
  return <div className="meeting-drafts">{shownError && <p role="alert">{shownError} <button onClick={() => { setError(''); onRetry(); }}>{ui("Reload")}</button></p>}
    {!preview && !shownError && <p role="status">{ui("Loading suggestions…")}</p>}
    {preview && <ul>{indices.map(index => {
      const action = preview.actions[index];
      if (!action) return null;
      const title = action.todo_text || action.text;
      return <li key={index}>
        {action.pushed || single ? <div>{title}</div> : <label className="meeting-choice">
          <input type="checkbox" checked={chosen.includes(index)} disabled={busy}
            onChange={e => setChosen(e.target.checked ? [...chosen,index] : chosen.filter(i => i !== index))}/>
          <span>{title}</span>
        </label>}
        {(action.owner || action.due_date) && <span className="meeting-meta">{[action.owner, action.due_date].filter(Boolean).join(' · ')}</span>}
        <div className="meeting-actions"><details><summary>{ui("Transcript")}</summary>{title !== action.text && <p className="meeting-detail">{action.text}</p>}{action.evidence.map((e,i) => <blockquote key={i}>{e.quote}</blockquote>)}</details>
          {action.pushed && <span className="meeting-meta">{ui("Added to Dockit")}</span>}
        </div>
      </li>;
    })}</ul>}
    {!!selected.length && <div className="meeting-commit">
      {selected.length > 40 && <span role="status">{ui("Choose up to 40 at a time.")}</span>}
      <button disabled={busy || selected.length > 40} onClick={() => void add(selected)}>
        {busy ? ui("Adding…") : single ? ui("Add to today") : ui("Add {0} to today", [selected.length])}
      </button>
    </div>}
  </div>;
}

export function MeetingMonitor({request, onAdded}: {request: ReviewRequest; onAdded: () => void}) {
  const [page, setPage] = useState<Page>();
  const [depth, setDepth] = useState(1);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const loaded = useRef<{depth:number; page:Page} | undefined>(undefined);
  // Meetings by analysis and projects by name; both stay open or closed through refreshes and older pages.
  const [expanded, setExpanded] = useState<Map<string, boolean>>(() => new Map());
  const [confirm, setConfirm] = useState<number>();
  const [clearing, setClearing] = useState(false);
  const version = useRef(0);
  const clearLock = useRef(false);
  // Suggestions of each opened meeting (or of every meeting in an opened project), fetched once and kept.
  const [previews, setPreviews] = useState<Record<string, Preview>>({});
  const [previewErrors, setPreviewErrors] = useState<Record<string, string>>({});
  const fetching = useRef(new Set<string>());
  const mounted = useRef(true);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  const [projectBusy, setProjectBusy] = useState<string>();
  const [projectErrors, setProjectErrors] = useState<Record<string, string>>({});
  function toggle(key: string, event: MouseEvent<HTMLButtonElement>) {
    // Pointer clicks turn the chevron; keys show the end state at once, as the task disclosure does.
    event.currentTarget.toggleAttribute('data-pointer', event.detail > 0);
    setExpanded(current => {
      const next = new Map(current);
      next.set(key, !next.get(key));
      return next;
    });
  }
  /** Clears one meeting, every meeting of a project (one request each), or with no meeting all reviews through `through`. */
  async function clear(through: number, meeting_id?: string, more: {through: number; meeting_id: string}[] = []) {
    if (clearLock.current) return;
    clearLock.current = true; setClearing(true);
    const cleared: {through: number; meeting_id?: string}[] = [];
    try {
      for (const target of [{through, meeting_id}, ...more]) {
        await request(root + '/todo-reviews/clear', target);
        cleared.push(target);
      }
      setConfirm(undefined); setError('');
    } catch(e) { setError(e instanceof Error ? e.message : String(e)); }
    finally {
      if (cleared.length) {
        version.current++;
        loaded.current = undefined;
        setPage(current => current && ({...current, reviews:current.reviews.filter(r => cleared.every(({through, meeting_id}) =>
          (r.sequence ?? Infinity) > through || (meeting_id && r.meeting_id !== meeting_id)))}));
      }
      clearLock.current = false; setClearing(false);
    }
  }
  function bulkClearControl(through: number) {
    if (confirm !== undefined) return <div className="meeting-clear-confirm" role="group" aria-label={ui("Confirm clearing suggestions")}>
      <span>{ui("Clear suggestions from all reviewed meetings?")}</span>
      <button disabled={clearing} onClick={() => setConfirm(undefined)}>{ui("Cancel")}</button>
      <button disabled={clearing} onClick={() => void clear(confirm)}>{ui("Clear suggestions")}</button>
    </div>;
    return <button className="meeting-clear" disabled={clearing} onClick={() => setConfirm(through)}>{ui("Clear all suggestions")}</button>;
  }
  const [error, setError] = useState('');
  const [refresh, setRefresh] = useState(0);
  useEffect(() => {
    let alive = true, loading = false;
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
          next = {...next, before:older.before, reviews:[...next.reviews, ...older.reviews.filter(r => !ids.has(r.meeting_id))]};
        }
        if (alive && generation === version.current) {
          next = {...next, reviews:next.reviews.filter(r => !r.cleared)};
          loaded.current = {depth, page:next};
          setPage(next); setError('');
        }
      } catch(e) { if (alive) setError(e instanceof Error ? e.message : String(e)); }
      finally { loading = false; if (alive) setLoadingOlder(false); }
    }
    void load(true);
    const poll = () => void load();
    const timer = window.setInterval(poll, 60000);
    document.addEventListener('visibilitychange', poll);
    return () => { alive = false; clearInterval(timer); document.removeEventListener('visibilitychange', poll); };
  }, [request, depth, refresh]);

  const reviews = page?.reviews ?? [];
  const {projects, loose} = groupByProject(reviews);
  const projectOpen = (project: Project) => !!expanded.get('project/' + project.key);
  const wanted = [...loose.filter(r => expanded.get(r.analysis_id)),
    ...projects.flatMap(p => projectOpen(p) ? p.reviews : [])].filter(r => r.count);
  const wantedKeys = wanted.map(reviewKey).join('\n');
  useEffect(() => {
    for (const review of wanted) {
      const key = reviewKey(review);
      if (previews[key] || previewErrors[key] || fetching.current.has(key)) continue;
      fetching.current.add(key);
      request<Preview>(pushPath(review)).then(value => {
        if (value.analysis_id !== review.analysis_id) throw Error(ui("Meeting analysis changed. Refresh the review list."));
        if (mounted.current) setPreviews(current => ({...current, [key]: value}));
      }).catch(e => { if (mounted.current) setPreviewErrors(current => ({...current, [key]: message(e)})); })
        .finally(() => fetching.current.delete(key));
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [request, wantedKeys, previews, previewErrors]);
  function retryPreview(review: Review) {
    const key = reviewKey(review);
    setPreviews(current => { const next = {...current}; delete next[key]; return next; });
    setPreviewErrors(current => { const next = {...current}; delete next[key]; return next; });
  }
  /** Adds suggestions of one meeting in one request, and marks them added here. */
  async function addTo(review: Review, indices: number[]) {
    const key = reviewKey(review), preview = previews[key];
    if (!preview) return;
    await request(pushPath(review), {request_id: crypto.randomUUID(), kind: 'tasks', task_date: today(),
      transcript_revision: preview.transcript_revision, analysis_fingerprint: preview.analysis_fingerprint,
      actions: indices.map(index => {
        const action = preview.actions[index];
        return {index, text: action.todo_text || action.text, due_date: /^\d{4}-\d{2}-\d{2}$/.test(action.due_date || '') ? action.due_date : null};
      })});
    setPreviews(current => current[key] ? {...current, [key]: {...current[key],
      actions: current[key].actions.map((a, i) => indices.includes(i) ? {...a, pushed: true} : a)}} : current);
    onAdded();
  }
  /** Adds every open suggestion of a project: one request per meeting (at most 40 each), as a meeting's own Add does. */
  async function addProject(project: Project) {
    if (projectBusy) return;
    setProjectBusy(project.key);
    setProjectErrors(current => { const next = {...current}; delete next[project.key]; return next; });
    try {
      for (const review of project.reviews) {
        const available = availableOf(review, previews[reviewKey(review)]);
        for (let start = 0; start < available.length; start += 40) await addTo(review, available.slice(start, start + 40));
      }
    } catch(e) { setProjectErrors(current => ({...current, [project.key]: message(e)})); }
    finally { setProjectBusy(undefined); }
  }

  const dayLabel = (stamp: string) => stamp ? new Date(stamp).toLocaleDateString(undefined, {year:'numeric', month:'short', day:'numeric'}) : '';
  const latest = (list: Review[]) => list.reduce((a, b) => (b.sequence ?? -Infinity) > (a.sequence ?? -Infinity) ? b : a);
  // One date per run of reviews from the same day, among the top rows and again among a project's meetings.
  const dayRow = (stamp: string, previous: string | undefined, tools?: ReactNode) =>
    (previous === undefined || dayLabel(stamp) !== dayLabel(previous) || tools) && <div className="meeting-list-tools">
      {stamp && (previous === undefined || dayLabel(stamp) !== dayLabel(previous)) &&
        <span className="meeting-day">{ui("Reviewed") + " "}<time dateTime={stamp}>{dayLabel(stamp)}</time></span>}
      {tools}
    </div>;
  const clearControl = !!page?.head && (reviews.some(row => row.count) || page.before) ? bulkClearControl(page.head) : undefined;

  function renderMeeting(r: Review, previous: string | undefined, tools?: ReactNode) {
    const key = reviewKey(r);
    return <div key={r.meeting_id + r.analysis_id} className="meeting-item">
      {dayRow(r.reviewed_at, previous, tools)}
      <div className="meeting-row">
      <button className="meeting-trigger" disabled={!r.count} aria-label={r.title + (r.cleared ? ', cleared' : ', ' + r.count + ' suggested')}
        aria-expanded={!!r.count && expanded.get(r.analysis_id)} onClick={event => toggle(r.analysis_id, event)}>
        <span>{r.title}</span><span className="meeting-count">{r.cleared ? ui("Cleared") : r.count || ui("Reviewed · no follow-ups")}</span>
      </button>
      {!!r.sequence && <DeleteAction label={ui("Dismiss follow-ups: {0}", [r.title])} disabled={clearing}
        onClick={() => void clear(r.sequence!, r.meeting_id)}/>}
      </div>
      {expanded.has(r.analysis_id) && !!r.count && <div hidden={!expanded.get(r.analysis_id)}>
        <MeetingDrafts review={r} preview={previews[key]} loadError={previewErrors[key]}
          onRetry={() => retryPreview(r)} onAdd={indices => addTo(r, indices)}/>
      </div>}
    </div>;
  }
  function renderProject(project: Project, previous: string | undefined, tools?: ReactNode) {
    const id = 'project/' + project.key, open = projectOpen(project);
    const newest = latest(project.reviews);
    const total = project.reviews.reduce((n, r) => n + r.count, 0);
    const available = project.reviews.reduce((n, r) => n + availableOf(r, previews[reviewKey(r)]).length, 0);
    const clearable = project.reviews.filter(r => r.sequence);
    return <div key={id} className="meeting-item meeting-project">
      {dayRow(newest.reviewed_at, previous, tools)}
      <div className="meeting-row">
        <button className="meeting-trigger meeting-project-trigger" aria-expanded={open} onClick={event => toggle(id, event)}
          aria-label={project.label + ', ' + ui("{0} suggested", [total])}>
          <span>{project.label}</span><span className="meeting-count">{total}</span>
        </button>
        {!!clearable.length && <DeleteAction label={ui("Dismiss follow-ups: {0}", [project.label])} disabled={clearing}
          onClick={() => void clear(clearable[0].sequence!, clearable[0].meeting_id,
            clearable.slice(1).map(r => ({through: r.sequence!, meeting_id: r.meeting_id})))}/>}
      </div>
      {expanded.has(id) && <div className="meeting-project-meetings" hidden={!open}>
        {project.reviews.map((r, i) => renderMeeting(r, i ? project.reviews[i - 1].reviewed_at : newest.reviewed_at))}
        {(!!available || projectErrors[project.key]) && <div className="meeting-commit">
          {projectErrors[project.key] && <span role="alert">{projectErrors[project.key]}</span>}
          {!!available && <button disabled={!!projectBusy} onClick={() => void addProject(project)}>
            {projectBusy === project.key ? ui("Adding…") : ui("Add {0} to today", [available])}</button>}
        </div>}
      </div>}
    </div>;
  }
  // Projects first, each where its newest meeting is; meetings without a project after them, as listed.
  const rows: {stamp: string; render: (previous: string | undefined, tools?: ReactNode) => ReactNode}[] = [
    ...projects.map(p => ({stamp: latest(p.reviews).reviewed_at, render: (previous: string | undefined, tools?: ReactNode) => renderProject(p, previous, tools)})),
    ...loose.map(r => ({stamp: r.reviewed_at, render: (previous: string | undefined, tools?: ReactNode) => renderMeeting(r, previous, tools)})),
  ];

  return <details className="meeting-monitor"><summary className="meeting-heading">
    <span>{ui("Meeting follow-ups")}</span><span className="meeting-total">{reviews.length ? ui("{0} suggested", [reviews.reduce((n,r) => n+r.count,0)]) : ''}</span>
  </summary><div className="meeting-scroll">
    {error && <p role="status">{error} <button onClick={() => setRefresh(n => n+1)}>{ui("Retry")}</button></p>}
    {!error && !page && <p role="status">{ui("Checking meetings…")}</p>}
    {page && !reviews.length && <p>{ui("No current meeting reviews on this page.")}</p>}
    {rows.map((row, index) => row.render(index ? rows[index - 1].stamp : undefined, index ? undefined : clearControl))}
    {!reviews.length && page?.before && clearControl}
    {page?.before && <button disabled={loadingOlder} onClick={() => setDepth(depth + 1)}>{loadingOlder ? ui("Loading older reviews…") : ui("Older reviews")}</button>}
  </div></details>;
}
