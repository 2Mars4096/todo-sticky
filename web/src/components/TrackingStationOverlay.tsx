import { journeyStopLabel } from '../starFocusLabels'
import { formatLanguage } from '../interfaceLocale'
import { ui } from '../interfaceLocale'
import { Component, Suspense, lazy, useEffect, useRef, useState, type ReactNode } from 'react'
import { focusTask } from '../focusHistory'
import { effectiveProject } from '../projectPlanning'
import type { AggregatedTask, GoalItem, StarFocusMissionRecord, StarFocusSession } from '../types'
import {
  STAR_FOCUS_ARCHIVE_LIMIT_OPTIONS,
  STAR_FOCUS_PHASES,
  type StarFocusSnapshot,
} from '../hooks/useStarFocus'
import {
  getJourneyLeg,
  getNextJourneyLeg,
  type StarFocusJourneyLeg,
} from '../starFocusJourney'
import { StarFocusOrbitalMap } from './StarFocusOrbitalMap'
import { skippedRoutine } from '../routines'
import '../styles/focus-refinements.css'

const TrackingStationOrbitalMap3D = lazy(async () => {
  const module = await import('./StarFocusOrbitalMap3D')
  return { default: module.StarFocusOrbitalMap3D }
})

// Isolate graphics and chunk-loading failures from the running focus session.
class FocusMapBoundary extends Component<{ children: ReactNode; fallback: ReactNode }, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() { return { failed: true } }

  componentDidCatch(error: unknown) {
    console.warn('Focus map unavailable; using the simplified map.', error)
  }

  render() { return this.state.failed ? this.props.fallback : this.props.children }
}

interface Props {
  projects: GoalItem[]
  tasks: AggregatedTask[]
  selectedTaskId: string | null
  onSelectTask: (id: string, text: string) => void
  selectedTaskText: string | null
  sessionDurationMinutes: number
  archiveRetentionLimit: number
  activeSession: StarFocusSession | null
  activeSnapshot: StarFocusSnapshot | null
  missionHistory: StarFocusMissionRecord[]
  latestCompletedMission: StarFocusMissionRecord | null
  restoredSession: boolean
  onClose: () => void
  onSelectDuration: (minutes: number) => void
  onSelectArchiveRetentionLimit: (limit: number) => void
  onLaunch: () => void
  onPause: () => void
  onResume: () => void
  onCancel: () => void
  onComplete: () => void
  onClearSelection: () => void
  onReviewTask?: () => void
  onDismissCompletion: () => void
  onClearHistory: () => void
  onResetOrbitMap: () => void
}

const durationOptions = [15, 25, 45]
const RECENT_ARCHIVE_MISSION_COUNT = 6
const phaseCopy = {
  get ignition(){ return ui("Clamp release") },
  get ascent(){ return ui("Outbound burn") },
  get heating(){ return ui("Peak focus") },
  get staging(){ return ui("Course correction") },
  get orbit(){ return ui("Arrival window") },
} as const

function formatClock(ms: number) {
  const totalSeconds = Math.max(0, Math.ceil(ms / 1000))
  const minutes = Math.floor(totalSeconds / 60)
  const seconds = totalSeconds % 60
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
}

function formatDuration(minutes: number) {
  return `${minutes}m`
}

function formatCompletedAt(timestamp: number) {
  return new Date(timestamp).toLocaleString(formatLanguage(), {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
}

function RouteReadout({
  leg,
  progress,
  arrived = false,
}: {
  leg: StarFocusJourneyLeg
  progress: number
  arrived?: boolean
}) {
  return (
    <div className="solar-route-readout">
      <div className="solar-route-stop origin">
        <span>{ui("From")}</span>
        <strong>{journeyStopLabel(leg.origin)}</strong>
      </div>
      <div className="solar-route-track" aria-label={ui("{0} to {1}", [journeyStopLabel(leg.origin), journeyStopLabel(leg.destination)])}>
        <span className="solar-route-line" />
        {/* The carrier spans the track and moves by transform, so the marker glides without layout work. */}
        <span className="solar-route-carrier" style={{ transform: `translateX(${Math.max(4, Math.min(96, progress * 100))}%)` }}>
          <span className={`solar-route-craft ${arrived ? 'arrived' : ''}`} />
        </span>
      </div>
      <div className="solar-route-stop destination">
        <span>{ui("To")}</span>
        <strong>{journeyStopLabel(leg.destination)}</strong>
      </div>
    </div>
  )
}

function PhaseRoute({ activeSnapshot }: { activeSnapshot: StarFocusSnapshot | null }) {
  const currentIndex = activeSnapshot
    ? STAR_FOCUS_PHASES.findIndex(phase => phase.id === activeSnapshot.phase)
    : -1

  return (
    <div className="focus-phase-route" aria-label={ui("Focus session phases")}>
      {STAR_FOCUS_PHASES.map((phase, index) => (
        <div
          key={phase.id}
          className={`focus-phase-step ${index < currentIndex ? 'done' : ''} ${index === currentIndex ? 'current' : ''}`}
          aria-current={index === currentIndex ? 'step' : undefined}
        >
          <span className="focus-phase-node" />
          <span>{phase.label}</span>
        </div>
      ))}
    </div>
  )
}

export function FocusPage({
  tasks, projects, selectedTaskId, onSelectTask,
  selectedTaskText,
  sessionDurationMinutes,
  archiveRetentionLimit,
  activeSession,
  activeSnapshot,
  missionHistory,
  latestCompletedMission,
  restoredSession,
  onClose,
  onSelectDuration,
  onSelectArchiveRetentionLimit,
  onLaunch,
  onPause,
  onResume,
  onCancel,
  onComplete,
  onClearSelection,
  onReviewTask,
  onDismissCompletion,
  onClearHistory,
  onResetOrbitMap,
}: Props) {
  const [archiveView, setArchiveView] = useState<'recent' | 'full'>('recent')
  const [showAllTasks, setShowAllTasks] = useState(false)
  const [mapUnavailable, setMapUnavailable] = useState(false)
  const [mapAttempt, setMapAttempt] = useState(0)
  const closeButtonRef = useRef<HTMLButtonElement>(null)
  const scroller = useRef<HTMLDivElement>(null)
  useEffect(() => { closeButtonRef.current?.focus({preventScroll:true}) }, [])
  useEffect(() => { scroller.current?.scrollTo(0, 0) }, [activeSession?.taskId, selectedTaskId, latestCompletedMission?.id])
  const available = tasks.filter(task => !skippedRoutine(task) && task.status !== 'done' && task.status !== 'stopped')
  const choices = showAllTasks ? available : available.slice(0, 4)
  const projectName = (id?: string) => id ? projects.find(project => project.id === id)?.text.split('\n')[0] : undefined
  const currentProject = projectName(activeSession ? activeSession.goalId : selectedTaskId ? focusTask(tasks, projects, selectedTaskId)?.goalId : undefined)
  const orbitCount = missionHistory.length
  const canBrowseFullArchive = missionHistory.length > RECENT_ARCHIVE_MISSION_COUNT
  const effectiveArchiveView = canBrowseFullArchive ? archiveView : 'recent'
  const visibleArchiveMissions = effectiveArchiveView === 'recent'
    ? missionHistory.slice(0, RECENT_ARCHIVE_MISSION_COUNT)
    : missionHistory
  const liveLabel = activeSnapshot
    ? STAR_FOCUS_PHASES.find(phase => phase.id === activeSnapshot.phase)?.label ?? ui("Orbit")
    : ui("Idle")
  const phaseTheme = activeSnapshot
    ? `phase-${activeSnapshot.phase}`
    : latestCompletedMission
      ? 'phase-orbit'
      : selectedTaskText
        ? 'phase-ignition'
        : 'phase-idle'
  const nextLeg = getNextJourneyLeg(missionHistory)
  const completedLeg = latestCompletedMission
    ? getJourneyLeg(latestCompletedMission.orbitIndex)
    : null
  const displayLeg = completedLeg ?? nextLeg
  const routeProgress = activeSnapshot?.progress ?? (completedLeg ? 1 : 0)
  const stateLabel = activeSession
    ? activeSnapshot?.isPaused ? ui("Paused") : liveLabel
    : completedLeg
      ? ui("Arrived")
      : selectedTaskText
        ? ui("Ready")
        : ui("Choose task")

  const clock = <div className="session-dial" role={activeSnapshot ? 'progressbar' : undefined}
    aria-label={activeSnapshot ? ui("Focus session progress") : undefined}
    aria-valuemin={activeSnapshot ? 0 : undefined} aria-valuemax={activeSnapshot ? 100 : undefined}
    aria-valuenow={activeSnapshot ? Math.round(activeSnapshot.progress * 100) : undefined}
    aria-valuetext={activeSnapshot ? ui("{0} remaining", [formatClock(activeSnapshot.remainingMs)]) : undefined}>
    <svg viewBox="0 0 160 160" aria-hidden="true">
      <circle cx="80" cy="80" r="75" className="dial-track" />
      <circle cx="80" cy="80" r="66" className="dial-ticks" pathLength="120" strokeDasharray=".25 1.75" />
      <circle cx="80" cy="80" r="75" className="dial-remaining" pathLength="1"
        strokeDasharray="1" strokeDashoffset={activeSnapshot?.progress ?? 0}/>
    </svg>
    <strong>{formatClock(activeSnapshot?.remainingMs ?? sessionDurationMinutes * 60000)}</strong>
    {activeSnapshot && <small>{activeSnapshot.isPaused ? ui("Paused") : phaseCopy[activeSnapshot.phase]}</small>}
  </div>

  const projectedMap = (
    <StarFocusOrbitalMap
      variant="overlay"
      className={`tracking-starmap-viewport ${phaseTheme}`}
      liveLabel={liveLabel}
      destinationLabel={journeyStopLabel(displayLeg.destination)}
      missionHistory={missionHistory}
      activeSession={activeSession}
      activeSnapshot={activeSnapshot}
    />
  )
  const graphicsFallback = (
    <div className="focus-map-fallback">
      <div className="focus-map-notice" role="status">
        <p>{ui("Showing the simplified map. Focus controls remain available.")}</p>
        <button type="button" onClick={() => { setMapUnavailable(false); setMapAttempt(attempt => attempt + 1) }}>{ui("Try 3D again")}</button>
      </div>
      {projectedMap}
    </div>
  )

  return (
    <section className={`tracking-station focus-refined focus-page ${phaseTheme}`} aria-label={ui("Star Focus Mode")}>
        <header className="tracking-header" data-tauri-drag-region>
          <div className="tracking-heading" data-tauri-drag-region>
            <strong>{ui("Focus Mode")}</strong>
            <span className="tracking-route-summary">{ui("{0} → {1} · Tour {2}, leg {3} of {4}", [journeyStopLabel(displayLeg.origin), journeyStopLabel(displayLeg.destination), displayLeg.tour, displayLeg.legNumber, displayLeg.legCount])}</span>
          </div>
          <div className="tracking-header-actions">
            <span className={`tracking-live-chip ${activeSession ? activeSnapshot?.isPaused ? 'paused' : 'live' : completedLeg ? 'complete' : selectedTaskText ? 'armed' : 'idle'}`}>
              {stateLabel}
            </span>
            <button ref={closeButtonRef} className="tracking-close-btn" onClick={onClose} aria-label={ui("Close Focus Mode")} title={ui("Back to tasks")}>‹</button>
          </div>
        </header>

        <div className="tracking-scroll-area" ref={scroller}>
          <main className="tracking-main">
            <section className="tracking-focus-console" aria-label={ui("Focus session controls")}>
              <div className="tracking-section-head">
                <span className="mission-section-label">{ui("Focus session")}</span>
                {restoredSession && activeSession && <span className="focus-recovered-chip">{ui("Recovered")}</span>}
              </div>

              {activeSession && activeSnapshot ? (
                <div className="focus-session active" data-paused={activeSnapshot.isPaused}>
                  <div className="focus-task-block">
                    <span>{currentProject || ui("Current task")}</span>
                    <h2>{activeSession.taskText}</h2>
                  </div>
                  {clock}
                  <PhaseRoute activeSnapshot={activeSnapshot} />
                  <div className="focus-primary-actions">
                    <button className="focus-btn secondary" onClick={activeSnapshot.isPaused ? onResume : onPause}>
                      {activeSnapshot.isPaused ? ui("Resume") : ui("Pause")}
                    </button>
                    <button className="focus-btn primary" onClick={onComplete}>{ui("Finish session")}</button>
                  </div>
                  <button className="focus-cancel-btn" onClick={onCancel}>{ui("Cancel session")}</button>
                </div>
              ) : latestCompletedMission && completedLeg ? (
                <div className="focus-session complete">
                  <div className="focus-arrival-mark" aria-hidden="true">✓</div>
                  <span className="focus-eyebrow">{ui("Session saved · Arrived")}</span>
                  <h2>{journeyStopLabel(completedLeg.destination)}</h2>
                  <p className="focus-complete-task">{latestCompletedMission.taskText}</p>
                  <div className="focus-complete-meta">
                    <span>{latestCompletedMission.focusedMs == null ? ui("{0} planned", [formatDuration(latestCompletedMission.durationMinutes)]) : formatClock(latestCompletedMission.focusedMs)}</span>
                    <span>{formatCompletedAt(latestCompletedMission.completedAt)}</span>
                  </div>
                  {onReviewTask && <button className="focus-btn primary wide" onClick={onReviewTask}>{ui("Review task")}</button>}
                  <button className="focus-cancel-btn" onClick={onClose}>{ui("Back to tasks")}</button>
                  <button className="focus-cancel-btn" onClick={onDismissCompletion}>{ui("Another session")}</button>
                </div>
              ) : selectedTaskText ? (
                <div className="focus-session armed">
                  <div className="focus-task-block">
                    <span>{currentProject || ui("Task for this session")}</span>
                    <h2>{selectedTaskText}</h2>
                  </div>
                  {clock}
                  <div className="focus-duration-field">
                    <span className="sr-only">{ui("Duration")}</span>
                    <div className="focus-duration-options" role="group" aria-label={ui("Focus duration")}>
                      {durationOptions.map(option => (
                        <button
                          key={option}
                          className={sessionDurationMinutes === option ? 'active' : ''}
                          onClick={() => onSelectDuration(option)}
                          aria-pressed={sessionDurationMinutes === option}
                        >
                          {formatDuration(option)}
                        </button>
                      ))}
                    </div>
                  </div>
                  <button className="focus-btn primary wide" onClick={onLaunch}>{ui("Start focus")}</button>
                  <button className="focus-cancel-btn" onClick={onClearSelection}>{ui("Choose another task")}</button>
                </div>
              ) : (
                <div className="focus-session idle">
                  {available.length ? <>
                    <h2>{ui("Choose a task")}</h2>
                    <div className="focus-choices">
                      {choices.map(task => <button type="button" key={task.id} title={task.text}
                        onClick={() => onSelectTask(task.id, task.text)}>
                        <svg aria-hidden="true" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="m10 8 6 4-6 4Z"/></svg>
                        <span>{task.text}<small>{projectName(effectiveProject(task, projects))}</small></span><span aria-hidden="true">›</span>
                      </button>)}
                    </div>
                    {available.length > 4 && <button type="button" className="focus-cancel-btn"
                      aria-expanded={showAllTasks} onClick={() => setShowAllTasks(!showAllTasks)}>
                      {showAllTasks ? ui("Show less") : ui("Show more ({0})", [available.length - 4])}
                    </button>}
                  </> : <>
                    <p>{ui("Add a task to start a focus session.")}</p>
                    <button className="focus-btn primary wide" onClick={onClose}>{ui("Back to tasks")}</button>
                  </>}
                </div>
              )}
            </section>

            <section className="tracking-map-surface" aria-label={ui("Interactive solar route map")}>
              <div className="tracking-section-head">
                <span className="mission-section-label">{ui("Tracking Station")}</span>
                <span className="tracking-map-note">{ui("Drag to orbit · Scroll to zoom")}</span>
              </div>

              <FocusMapBoundary key={mapAttempt} fallback={graphicsFallback}>
                {mapUnavailable ? graphicsFallback : (
                  <Suspense fallback={projectedMap}>
                    <TrackingStationOrbitalMap3D
                      className={`tracking-starmap-viewport ${phaseTheme}`}
                      liveLabel={liveLabel}
                      destinationLabel={journeyStopLabel(displayLeg.destination)}
                      missionHistory={missionHistory}
                      activeSession={activeSession}
                      activeSnapshot={activeSnapshot}
                      onUnavailable={() => setMapUnavailable(true)}
                    />
                  </Suspense>
                )}
              </FocusMapBoundary>

              <div className="tracking-route-bar">
                <RouteReadout leg={displayLeg} progress={routeProgress} arrived={Boolean(completedLeg)} />
                <div className="tracking-route-meta">
                  <span>{displayLeg.destination.code}</span>
                  <strong>{activeSnapshot ? `${Math.round(activeSnapshot.progress * 100)}%` : completedLeg ? ui("Arrived") : ui("Next leg")}</strong>
                </div>
              </div>
            </section>
          </main>

          <div className="tracking-secondary">
            <section className="tracking-archive-section">
              <div className="tracking-section-head archive">
                <div>
                  <span className="mission-section-label">{ui("Travel Log")}</span>
                  <strong>{orbitCount === 1 ? ui("{0} saved session", [orbitCount]) : ui("{0} saved sessions", [orbitCount])}</strong>
                </div>
                {canBrowseFullArchive && (
                  <div className="tracking-history-toggle">
                    <button className={effectiveArchiveView === 'recent' ? 'active' : ''} onClick={() => setArchiveView('recent')} aria-pressed={effectiveArchiveView === 'recent'}>{ui("Recent")}</button>
                    <button className={effectiveArchiveView === 'full' ? 'active' : ''} onClick={() => setArchiveView('full')} aria-pressed={effectiveArchiveView === 'full'}>{ui("Full")}</button>
                  </div>
                )}
              </div>

              {visibleArchiveMissions.length ? (
                <div className="tracking-history-list">
                  {visibleArchiveMissions.map(mission => {
                    const leg = getJourneyLeg(mission.orbitIndex)
                    return (
                      <article key={mission.id} className="tracking-history-card">
                        <div className="tracking-history-top">
                          <div className="tracking-history-code">
                            <strong>{journeyStopLabel(leg.destination)}</strong>
                            <span>{mission.vehicleCode}</span>
                          </div>
                          <span className="tracking-history-burn">{mission.focusedMs == null ? ui("{0} planned", [formatDuration(mission.durationMinutes)]) : formatClock(mission.focusedMs)}</span>
                        </div>
                        <div className="tracking-history-task">{mission.taskText}</div>
                        <div className="tracking-history-meta">
                          <span>{leg.origin.code} → {leg.destination.code}</span>
                          <span>{formatCompletedAt(mission.completedAt)}</span>
                        </div>
                      </article>
                    )
                  })}
                </div>
              ) : (
                <div className="tracking-archive-empty">{ui("Saved focus sessions will appear here.")}</div>
              )}
            </section>

            <section className="tracking-settings-section">
              <div className="tracking-section-head">
                <span className="mission-section-label">{ui("Log Settings")}</span>
                <span className="tracking-map-note">{ui("On-device")}</span>
              </div>
              <div className="tracking-retention-row">
                <span>{ui("Keep latest")}</span>
                <div className="tracking-retention-controls">
                  {STAR_FOCUS_ARCHIVE_LIMIT_OPTIONS.map(limit => (
                    <button
                      key={limit}
                      className={archiveRetentionLimit === limit ? 'active' : ''}
                      onClick={() => onSelectArchiveRetentionLimit(limit)}
                      aria-pressed={archiveRetentionLimit === limit}
                    >
                      {limit}
                    </button>
                  ))}
                </div>
              </div>
              <div className="tracking-maintenance-row">
                <button onClick={onClearHistory} disabled={Boolean(activeSession) || !missionHistory.length}>{ui("Clear log")}</button>
                <button
                  onClick={onResetOrbitMap}
                  disabled={Boolean(activeSession) || (!missionHistory.length && !selectedTaskText && !latestCompletedMission)}
                  title={activeSession ? ui("Route reset is disabled during an active focus session") : ui("Reset local Star Focus route data")}
                >{ui("Reset route")}</button>
              </div>
            </section>
          </div>
        </div>
    </section>
  )
}
