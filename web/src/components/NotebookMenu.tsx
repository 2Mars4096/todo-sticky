import { createElement, useRef } from 'react'
import { ui } from '../interfaceLocale'
import { InterfaceLanguage } from './InterfaceLanguage'

interface Props {
  disabled: boolean
  syncLabel: string
  syncState: 'attention' | 'offline' | 'local' | 'synced' | 'syncing' | 'waiting'
  updateReady: boolean
  onSettings: () => void
  onFinished: () => void
  onAccount: () => void
}

export function NotebookMenu({ disabled, syncLabel, syncState, updateReady, onSettings, onFinished, onAccount }: Props) {
  const trigger = useRef<HTMLButtonElement>(null)
  const panel = useRef<HTMLDialogElement>(null)
  const select = (action: () => void) => {
    panel.current?.close()
    trigger.current?.focus({ preventScroll: true })
    action()
  }
  const settings = updateReady ? ui("Settings · Update ready") : ui("Settings")
  const badge = {attention: '!', offline: '−', local: '', synced: '✓', syncing: '↻', waiting: '·'}[syncState]
  return <>
    <button type="button" disabled={disabled} ref={trigger} className="notebook-menu-trigger" data-archive-entry="finished"
      aria-label="Dockit" aria-haspopup="dialog" title={['Dockit', syncLabel, updateReady && settings].filter(Boolean).join(' · ')}
      onClick={event => { event.currentTarget.focus(); panel.current?.showModal() }}>
      <span className="notebook-mark">
        <img src={`${import.meta.env.BASE_URL}brand/pipedreams-ink/icon-48.png`} width="24" height="24" alt="" />
        {(updateReady || syncState !== 'local') && <span className={`notebook-badge ${syncState}`} aria-hidden="true">{updateReady && !['attention', 'offline'].includes(syncState) ? '↑' : badge}</span>}
      </span>
    </button>
    <dialog className="notebook-menu" aria-label="Dockit" ref={panel}
      onClick={event => { if (event.target === event.currentTarget) panel.current?.close() }}>
      <div className="notebook-menu-body">
        <header>
          <strong>Dockit</strong>
          {createElement('pipedreams-app-menu', {product: 'dockit'})}
          <InterfaceLanguage />
          <button type="button" aria-label={ui("Close")} onClick={() => panel.current?.close()}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg>
          </button>
        </header>
        <button type="button" onClick={() => select(onSettings)}
          aria-label={updateReady ? ui("Settings, update ready") : ui("Settings")}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h6m4 0h6M4 17h10m4 0h2"/><circle cx="12" cy="7" r="2.5"/><circle cx="16" cy="17" r="2.5"/></svg>
          {settings}
        </button>
        <button type="button" onClick={() => select(onFinished)}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="3"/><path d="m8 12 3 3 5-6"/></svg>
          {ui("Finished")}
        </button>
        <button type="button" aria-label={ui("{0}. Open Account", [syncLabel])} onClick={() => select(onAccount)}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></svg>
          <span>{ui("Account & sync")}<small>{syncLabel}</small></span>
        </button>
      </div>
    </dialog>
  </>
}
