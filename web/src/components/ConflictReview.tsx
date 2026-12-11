import { ui, formatLanguage, taskStatusLabel } from '../interfaceLocale'
import { useEffect, useRef, useState } from 'react'
import type { CloudAccount } from './AccountPanel'
import { conflictFingerprint, conflictRows, rowDifference, visibleConflictRows, type SyncRecoveryEntry } from '../syncConflicts'
import type { SyncAction, SyncPayload } from '../cloudSync'
import { syncRecordLabel } from '../syncProgress'
import { SyncProgressView } from './SyncProgressView'
import { canonical } from '../syncMerge'
import { mergeIssueDisplayLabel, displayMergeValue, differenceLabel, syncRecordDisplayLabel } from '../syncDisplay'

type Entry = Pick<SyncAction, 'key' | 'local' | 'remote' | 'merge' | 'mergeProblem'> & { id: string; at?: string }
function Version({ title, recordKey, payload, other, differences, emptyLabel }: {
  title: string; recordKey: string; payload: SyncPayload; other: SyncPayload; differences: boolean; emptyLabel: string;
}) {
  const all = conflictRows(recordKey, payload), opposite = conflictRows(recordKey, other)
  const rows = visibleConflictRows(all, opposite, differences)
  return <section className="cloud-version" aria-label={title}>
    <header><strong>{title}</strong><span>{all.length}</span></header>
    <div className="cloud-version-rows">
      {!payload ? <p className="cloud-version-empty">{emptyLabel}</p> : !all.length ? <p className="cloud-version-empty">{ui("Empty")}</p> : !rows.length ? <p className="cloud-version-empty">{ui("No differences here")}</p> : rows.map((row, index) => <div key={`${row.group}:${row.id}`}>
        {row.group && row.group !== rows[index - 1]?.group && <h5>{row.group}</h5>}
        <div className="cloud-version-row" style={{ paddingLeft: Math.min(row.depth, 6) * 9 }}>
          <div className="cloud-version-title"><span aria-label={taskStatusLabel(row.status)} title={taskStatusLabel(row.status)}>{({ done: '☑', partial: '◧', stopped: '−', question: '?' } as Record<string, string>)[row.status] ?? '□'}</span><span>{row.text || ui("(Blank task)")}</span></div>
          {rowDifference(row, opposite) && <small className="cloud-diff-label">{differenceLabel(rowDifference(row, opposite))}</small>}
          {row.details.map((detail, i) => <small className="cloud-version-detail" key={i}>{detail}</small>)}
        </div>
      </div>)}
    </div>
  </section>
}
function SavedInspector({ entry, account }: { entry: Entry; account: CloudAccount }) {
  const [differences, setDifferences] = useState(true)
  const cloud = entry.remote?.deleted ? null : entry.remote?.payload ?? null
  return <>
    <p className="cloud-sync-status">{ui("Saved before sync for recovery. No action needed here.")}</p>
    <div className="cloud-review-options"><label><input type="checkbox" checked={differences} onChange={e => setDifferences(e.target.checked)} />{ui("Differences only")}</label><span className="cloud-saved-label">{ui("Read-only backup")}</span></div>
    <div className="cloud-compare">
      <Version title={ui("Mac before sync")} recordKey={entry.key} payload={entry.local} other={cloud} differences={differences} emptyLabel={ui("Not on this Mac")} />
      <Version title={ui("Cloud before sync")} recordKey={entry.key} payload={cloud} other={entry.local} differences={differences} emptyLabel={entry.remote?.deleted ? ui("Deleted") : ui("Not in cloud")} />
    </div>
    <div className="cloud-review-footer">
      <button type="button" className="cloud-quiet" onClick={() => account.exportRecovery({ key: entry.key, at: entry.at })}>{ui("Export backup")}</button>
    </div>
  </>
}
function ItemInspector({ entry, account, onBack }: { entry: Entry; account: CloudAccount; onBack: () => void }) {
  const [picks, setPicks] = useState<Record<string, { fingerprint: string; choice: 'local' | 'cloud' }>>({})
  const issues = entry.merge?.issues ?? [{ path: '', label: syncRecordLabel(entry.key), local: entry.local, cloud: entry.remote?.deleted ? null : entry.remote?.payload ?? null }]
  const selected = Object.fromEntries(issues.filter(issue => picks[issue.path]?.fingerprint === canonical(issue)).map(issue => [issue.path, picks[issue.path].choice]))
  return <>
    {entry.mergeProblem && <p role="alert" className="settings-error">{entry.mergeProblem}</p>}
    <div className="cloud-review-options"><span>{ui("{0} remaining", [issues.length - Object.keys(selected).length])}</span><span className="cloud-saved-label">{ui("Both copies saved")}</span></div>
    <div className="cloud-item-conflicts">{issues.map(issue => <fieldset key={issue.path} className="cloud-item-conflict">
      <legend>{mergeIssueDisplayLabel(issue, entry.key)}</legend>
      <div className="cloud-item-versions">{(['local', 'cloud'] as const).map(choice => <label key={choice} className={selected[issue.path] === choice ? 'is-selected' : ''}>
        <span><input type="radio" name={`merge:${issue.path}`} checked={selected[issue.path] === choice} onChange={() => setPicks(previous => ({ ...previous, [issue.path]: { fingerprint: canonical(issue), choice } }))} />{choice === 'local' ? ui("This Mac") : ui("Cloud")}</span>
        <span className="cloud-item-value">{displayMergeValue(issue[choice], issue.path.split('/').slice(-1)[0])}</span>
      </label>)}</div>
    </fieldset>)}</div>
    <div className="cloud-review-footer">
      <button type="button" className="cloud-quiet" onClick={() => account.exportRecovery({ key: entry.key })}>{ui("Export copies")}</button>
      <button type="button" className="cloud-quiet" onClick={onBack}>{ui("Later")}</button>
      <button type="button" className="cloud-primary" disabled={!issues.length || Object.keys(selected).length !== issues.length || account.busy} onClick={() => {
        if (entry.merge) void account.resolveItems(entry.key, selected, conflictFingerprint(entry))
        else void account.resolve(entry.key, selected[''], conflictFingerprint(entry))
      }}>{ui("Apply choices")}</button>
    </div>
  </>
}
export function ConflictReview({ account, initialHistory, onBack }: { account: CloudAccount; initialHistory: boolean; onBack: () => void }) {
  const [history, setHistory] = useState(initialHistory)
  const [selected, setSelected] = useState('')
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => { heading.current?.focus() }, [])
  const entries: Entry[] = history
    ? account.recovery.map((copy: SyncRecoveryEntry, index) => ({ ...copy, id: `${copy.key}:${copy.at}:${index}` })).reverse()
    : account.conflicts.map(conflict => ({ ...conflict, id: conflict.key }))
  const entry = entries.find(item => item.id === selected) ?? entries[0]
  return <section className="cloud-account cloud-review" onKeyDown={e => { if (e.key === 'Escape') { e.stopPropagation(); onBack() } }} aria-labelledby="conflict-heading">
    <div className="cloud-review-heading"><button type="button" className="cloud-quiet" onClick={onBack}>{ui("← Account")}</button><h3 ref={heading} tabIndex={-1} id="conflict-heading">{history ? ui("Recovery backups") : ui("Review sync changes")}</h3></div>
    <div className="cloud-review-tabs" role="group" aria-label={ui("Review type")}><button type="button" aria-pressed={!history} onClick={() => { setHistory(false); setSelected('') }}>{ui("Needs review {0}", [account.conflicts.length])}</button><button type="button" aria-pressed={history} onClick={() => { setHistory(true); setSelected('') }}>{ui("Backups {0}", [account.recovery.length])}</button></div>
    {entry ? <>
      <label className="cloud-review-select">{history ? ui("Saved backup") : ui("Conflict")}<select aria-label={history ? ui("Saved backup") : ui("Conflict")} value={entry.id} onChange={e => setSelected(e.target.value)}>{entries.map(item => <option key={item.id} value={item.id}>{syncRecordDisplayLabel(item.key)}{item.at ? ` · ${new Date(item.at).toLocaleString(formatLanguage())}` : ''}</option>)}</select></label>
      {history ? <SavedInspector key={entry.id} entry={entry} account={account} /> : <ItemInspector key={entry.id} entry={entry} account={account} onBack={onBack} />}
    </> : <p className="cloud-review-empty">{history ? ui("No recovery backups") : ui("No conflicts to resolve")}</p>}
    {account.progress && !account.background && <SyncProgressView progress={account.progress} />}
    {account.error && <p role="alert" className="settings-error">{account.error}</p>}
  </section>
}
