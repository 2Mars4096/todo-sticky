import { useSyncExternalStore } from 'react';
import { hostLanguage,subscribeLanguage } from './interfaceLocale';
import { ui } from './interfaceLocale'
import {TodoDocument, type TodoDocumentHost, type TodoDocumentEditorProps, type TodoDocumentReviewProps} from './TodoDocument';
import { ListTodo, CalendarRange, Music2, Search, ChartNoAxesCombined } from 'lucide-react';
import {useEffect,useMemo,useRef,useState} from 'react';
import {parseISO} from 'date-fns';
import {usePluginScope,subscribeToPluginChanges} from '@diane/plugin-sdk/records';
import {pluginApi,pluginScope} from '@diane/plugin-sdk/client';
import {useManagedPluginHost} from '@diane/plugin-sdk/host-context';
import type {SidePanelProps} from '@diane/plugin-sdk/panel-context';
import {TaskEditorContext, type TodoTaskEditorProps} from './TaskEditor';
import type {ComponentType} from 'react';
import {TodoPortContext} from './TodoPortContext';
import {createTodoApi,suggestionSource} from './api';
import {StepProposalContext} from './TaskStepProposal';
import {proposedSteps,type StepProposal} from './stepProposal';
import {TaskWorkflowContext} from './TaskWorkflowStatus';
import {TaskBriefContext,useBriefDrafts} from './TaskBrief';
import {useTaskWorkflowStatuses} from './hooks/useTaskWorkflowStatuses';
import {useTasks} from './hooks/useTasks';
import {useTaskPreparation} from './hooks/useTaskPreparation';
import {useCalendar} from './hooks/useCalendar';
import {useGoals} from './hooks/useGoals';
import {TaskList} from './components/TaskList';
import {DateHeader} from './components/DateHeader';
import {AddTask} from './components/AddTask';
import {GoalsSidebar} from './components/GoalsSidebar';
import {ArchivePage} from './components/ArchivePage';
import {ProjectPage} from './components/ProjectPage';
import {ScheduleView} from './components/ScheduleView';
import {AlbumRecommendations} from './components/AlbumRecommendations';
import {planningTaskKey,type PlannedBlock} from './taskPlanning';
import type {ArchiveRow} from './taskArchive';
import type {Task,FinishPromise} from './types';
import {formatAgentPrompt} from './taskTransfer';
import {TodoSettings} from './TodoSettings';
import {BackupTools} from './BackupTools';
import {PlanningSettings,type PlanningPreferences} from './PlanningSettings';
import {storageForAccount} from './storage';
import {readAlbumHistory,saveAlbumBatch,shownAlbums} from './albumCuration';
import './styles/sticky.css';
import './port.css';
import './paneLayout.css';
import './styles/task-execution.css';

const ALBUMS_KEY='todo-sticky-albums-v1';
export type Props=Pick<SidePanelProps,'active'>&Partial<Pick<SidePanelProps,'context'>>&{taskEditor?:ComponentType<TodoTaskEditorProps>;documentHost?:TodoDocumentHost;documentEditor?:ComponentType<TodoDocumentEditorProps>;documentReview?:ComponentType<TodoDocumentReviewProps>};
export default function TodoPort(props:Props){useSyncExternalStore(subscribeLanguage,hostLanguage,hostLanguage);const scope=usePluginScope();return scope?<TaskEditorContext.Provider value={props.taskEditor}><TodoBody key={scope} {...props} scope={scope}/></TaskEditorContext.Provider>:<p role="status">{ui("Connecting Dockit…")}</p>;}
function TodoBody({active,scope,documentHost,documentEditor,documentReview}:Props&{scope:string}){
 const api=useMemo(()=>createTodoApi(scope),[scope]);
 const [preferences,setPreferences]=useState<PlanningPreferences>({revision:0,machines:[],planningPreferences:{}});
 useEffect(()=>{let disposed=false;void api.preferences().then(value=>{if(!disposed){setPreferences(value);if(Object.keys(value.planningPreferences).length)storageForAccount(scope).setItem('todo-sticky-planning-preferences-v1',JSON.stringify(value.planningPreferences));}}).catch(()=>{});return()=>{disposed=true;};},[api,scope]);
 const calendar=useCalendar(),tasks=useTasks(calendar.dateStr,calendar.isCurrentDay),goals=useGoals(scope),host=useManagedPluginHost();
 const [documentOpen,setDocumentOpen]=useState(false);
 const [page,setPage]=useState<'tasks'|'search'|'progress'>('tasks'),[project,setProject]=useState<string|null>(null),[planning,setPlanning]=useState(false),[albums,setAlbums]=useState(()=>readAlbumHistory(storageForAccount(scope),ALBUMS_KEY)),[albumError,setAlbumError]=useState(''),[showAlbums,setShowAlbums]=useState(false),[busy,setBusy]=useState(''),[error,setError]=useState(''),[enabled,setEnabled]=useState(true);
 const [selection,setSelection]=useState<{recordId:string;requestId?:number|string}>();
 const [stepProposal,setStepProposal]=useState<StepProposal|null>(null),[applyingSteps,setApplyingSteps]=useState(false);
 const currentTasks=useRef(tasks.tasks);currentTasks.current=tasks.tasks;
 const workflowStatuses=useTaskWorkflowStatuses(scope,tasks.tasks,active&&enabled&&page==='tasks'&&!project);
 const leaveGuard=useRef<()=>boolean>(()=>true),writing=useRef(false),alive=useRef(true),op=useRef(false);
 const selectionToken=host?.selection;
 useEffect(()=>{alive.current=true;void pluginApi.settings('todo',undefined,scope).then(s=>{if(alive.current&&pluginScope()===scope)setEnabled(s.enabled);}).catch(e=>{if(alive.current)setError(String(e));});return()=>{alive.current=false;};},[scope]);
 const perform=async(work:()=>Promise<unknown>)=>{if(op.current)return;op.current=true;setError('');try{await work();}catch(e){if(alive.current)setError(e instanceof Error?e.message:String(e));}finally{op.current=false;}};
 const navigate=async(change:()=>void)=>{if(!leaveGuard.current()||writing.current)return;await tasks.flushPendingSave();change();};
 // Navigation never waits behind suggestions, albums or a move: a step proposal checks its own date and task.
 const go=(change:()=>void)=>{setError('');void navigate(change).catch(e=>{if(alive.current)setError(e instanceof Error?e.message:String(e));});};
 useEffect(()=>{if(!selectionToken||selectionToken.pluginId!=='todo'||!selectionToken.recordId||!leaveGuard.current()||writing.current)return;let cancelled=false;
  void tasks.flushPendingSave().then(()=>api.taskRecord(selectionToken.recordId!)).then(record=>{if(cancelled||pluginScope()!==scope||!leaveGuard.current()||writing.current)return;setProject(null);setPage('tasks');goals.setSidebarCollapsed(true);if(typeof record.extensions.date==='string')calendar.goToDate(parseISO(record.extensions.date));else calendar.goToday();setSelection({recordId:record.record_id,requestId:selectionToken.requestId});void tasks.load();}).catch(e=>{if(!cancelled)setError(String(e));});return()=>{cancelled=true;};
 },[selectionToken,scope]);
 useEffect(()=>subscribeToPluginChanges('todo',()=>void goals.reload(),scope),[goals.reload,scope]);
 // Recurrence is an already-selected schedule, not authorization to run an agent.
 useEffect(()=>{if(!active||!enabled||goals.pending||goals.busy)return;let cancelled=false;const due=goals.records.filter(r=>r.record_type==='routine'&&(r.extensions.schedule as any)?.frequency!=='manual'&&(r.extensions.schedule as any)?.frequency);
  if(!due.length)return;const tick=()=>{if(cancelled||document.hidden||pluginScope()!==scope)return;void pluginApi.todoAction({request_id:crypto.randomUUID(),action:'routines',date:calendar.todayStr,timezone:Intl.DateTimeFormat().resolvedOptions().timeZone,routine_ids:due.map(r=>r.record_id),expected_revisions:Object.fromEntries(due.map(r=>[r.record_id,r.revision]))},scope).then(()=>{if(!cancelled){void tasks.load();void goals.reload();}}).catch(e=>{if(!cancelled)setError(String(e));});};
  tick();const timer=setInterval(tick,60000);window.addEventListener('focus',tick);document.addEventListener('visibilitychange',tick);return()=>{cancelled=true;clearInterval(timer);window.removeEventListener('focus',tick);document.removeEventListener('visibilitychange',tick);};
 },[active,enabled,goals.pending,goals.busy,scope,calendar.todayStr,JSON.stringify(goals.records.map(r=>[r.record_id,r.revision]))]);
 const openArchive=async(row:ArchiveRow)=>{await navigate(()=>{setProject(null);setPage('tasks');calendar.goToDate(parseISO(row.date));setSelection({recordId:row.task.id,requestId:Date.now()});});};
 const openProject=(id:string)=>{go(()=>{setProject(id);setPage('tasks');goals.setSidebarCollapsed(true);});};
 const breakdown=async(id:string)=>{if(op.current)return;const task=currentTasks.current.find(t=>t.id===id);if(!task)return;const key=planningTaskKey([task]),day=calendar.dateStr;await perform(async()=>{setBusy(id);try{await tasks.flushPendingSave();const record=await api.taskRecord(task.originalId??task.id);if((record.text||record.title)!==task.text)throw Error(ui("The task changed. Refresh before requesting suggestions."));const result=await api.llmBreakdown({taskText:[task.text,task.finish?.doneWhen&&`Done when: ${task.finish.doneWhen}`,task.finish?.by&&`Due: ${task.finish.by}`].filter(Boolean).join('\n'),existingSubtasks:task.todaySubtasks.map(t=>t.text)},[suggestionSource(record)]);const steps=proposedSteps(result.subtasks,task.todaySubtasks.map(t=>t.text));if(alive.current){if(!steps.length)throw Error(ui("No additional steps were suggested. Your task is unchanged."));setStepProposal({taskId:id,date:day,taskKey:key,title:task.text,steps});}}finally{if(alive.current)setBusy('');}});};
 // Rows being moved to another day leave the list at once.
 const listedTasks=useMemo(()=>tasks.moving.size?tasks.tasks.filter(task=>!tasks.moving.has(task.id)).map(task=>task.todaySubtasks.some(step=>tasks.moving.has(`${task.id}/${step.id}`))?{...task,todaySubtasks:task.todaySubtasks.filter(step=>!tasks.moving.has(`${task.id}/${step.id}`))}:task):tasks.tasks,[tasks.tasks,tasks.moving]);
 const proposalTask=stepProposal&&tasks.tasks.find(task=>task.id===stepProposal.taskId);
 const proposalStale=Boolean(stepProposal&&(!proposalTask||calendar.dateStr!==stepProposal.date||planningTaskKey([proposalTask])!==stepProposal.taskKey));
 const applySteps=()=>void perform(async()=>{if(!stepProposal)return;setApplyingSteps(true);try{tasks.addAISubtasks(stepProposal.taskId,stepProposal.steps.map(text=>({text})),stepProposal.date,stepProposal.taskKey);setStepProposal(null);await tasks.flushPendingSave();}finally{if(alive.current)setApplyingSteps(false);}});
 // Every batch stays with its account on this device, so past picks can be reread and never repeat.
 const recommend=async()=>{if(op.current)return;setShowAlbums(true);setAlbumError('');const open=tasks.tasks.filter(t=>!['done','stopped'].includes(t.status)),date=calendar.dateStr;await perform(async()=>{setBusy('albums');try{const value=await api.llmRecommendAlbums({tasks:open.map(t=>({text:t.text,finish:t.finish,steps:t.todaySubtasks.map(s=>s.text)})),excludeAlbums:shownAlbums(albums)});const next=saveAlbumBatch(storageForAccount(scope),ALBUMS_KEY,albums,{...value,id:crypto.randomUUID(),at:new Date().toISOString(),date,tasks:open.map(t=>t.text)});if(alive.current)setAlbums(next);}catch(e){if(alive.current)setAlbumError(e instanceof Error?e.message:String(e));}finally{if(alive.current)setBusy('');}});};
 const canFindAlbums=!busy&&!tasks.loading&&tasks.tasks.some(t=>!['done','stopped'].includes(t.status));
 const openAlbums=()=>{if(showAlbums)setShowAlbums(false);else if(!canFindAlbums||albums.some(batch=>batch.date===calendar.dateStr))setShowAlbums(true);else void recommend();};
 useTaskPreparation({active,enabled,loading:tasks.loading,scope,taskKey:planningTaskKey(tasks.tasks),flush:tasks.flushPendingSave});
 const handoff=useMemo(()=>({scope,active,enabled,flush:tasks.flushPendingSave,selection,taskKey:planningTaskKey(tasks.tasks)}),[scope,active,enabled,tasks.flushPendingSave,selection,tasks.tasks]);
 // Brief drafts run per task beside other work; their results fill only empty fields.
 const brief=useBriefDrafts({api,tasks:tasks.tasks,date:calendar.dateStr,flush:tasks.flushPendingSave,update:tasks.updateBrief,apply:tasks.applyBriefDraft});
 return <TodoPortContext.Provider value={handoff}><StepProposalContext.Provider value={{proposal:stepProposal,stale:proposalStale,busy:applyingSteps,edit:(index,text)=>setStepProposal(value=>value?{...value,steps:value.steps.map((step,i)=>i===index?text:step)}:null),remove:index=>setStepProposal(value=>value?{...value,steps:value.steps.filter((_,i)=>i!==index)}:null),apply:applySteps,dismiss:()=>setStepProposal(null)}}><TaskWorkflowContext.Provider value={workflowStatuses}><TaskBriefContext.Provider value={tasks.briefs?brief:null}><div className="diane-todo-port" aria-label={ui("Dockit plugin")}><div className="app-shell is-compact">
  <GoalsSidebar saving={!enabled} onDiscardDraft={()=>void goals.discardPending().catch(e=>setError(String(e)))} collapsed={goals.sidebarCollapsed} targets={goals.targets} recurring={goals.recurring} routines={goals.routines} storageError={goals.storageError} onRetrySave={goals.retrySave} onToggleCollapse={goals.toggleSidebar} onAddGoal={goals.addGoal} onUpdateGoal={goals.updateGoal} onDeleteGoal={goals.deleteGoal} onToggleGoal={goals.toggleGoal} onOpenProject={openProject}/>
  {!goals.sidebarCollapsed&&<button className="sidebar-backdrop" aria-label={ui("Close goals")} onClick={()=>goals.setSidebarCollapsed(true)}/>}
  <div className="sticky-container">
   {!enabled&&<p role="status">{ui("Dockit is disabled. Saved work remains available.")}</p>}
   {error&&<p className="todo-port-error" role="alert">{error}<button onClick={()=>setError('')} aria-label={ui("Dismiss error")}>×</button></p>}
   {tasks.saveError&&<p className="todo-port-error" role="alert">{ui("Changes not saved. Your edits stay here.")}<button onClick={()=>void tasks.retrySave()}>{ui("Retry save")}</button></p>}
   {workflowStatuses.unavailable&&<p className="todo-port-status" role="status">{ui("Shiprite status unavailable. Reconnecting…")}</p>}
   {documentOpen?<TodoDocument scope={scope} host={documentHost} editor={documentEditor} review={documentReview} onClose={()=>setDocumentOpen(false)} onSaved={tasks.load}/>:project?<ProjectPage key={project} goalId={project} goals={goals.targets} folder={scope} flush={tasks.flushPendingSave} getGoal={goals.currentProject} saveGoal={goals.saveProject} reloadTasks={tasks.load} onBack={()=>setProject(null)} onOpen={openArchive} onWriting={value=>{writing.current=value;}} registerLeaveGuard={guard=>{leaveGuard.current=guard??(()=>true);}}/>:page!=='tasks'?<ArchivePage goals={goals.targets} folder={scope} mode={page} date={calendar.dateStr} flush={tasks.flushPendingSave} onBack={()=>setPage('tasks')} onOpen={openArchive}/>:<>
    <DateHeader displayDate={calendar.displayDate} selectedDate={calendar.selectedDate} calendarOpen={calendar.calendarOpen} isCurrentDay={calendar.isCurrentDay} onPrev={()=>go(calendar.goPrev)} onNext={()=>go(calendar.goNext)} onToggleCalendar={calendar.toggleCalendar} onSelectDate={date=>go(()=>calendar.goToDate(date))} onToday={()=>go(calendar.goToday)} onCloseCalendar={()=>calendar.setCalendarOpen(false)}/>
    <AddTask onAdd={text=>{if(enabled)tasks.addTask(text);}} disabled={!enabled||tasks.loading}/>
    <fieldset className="todo-task-guard" disabled={!enabled}><TaskList projects={goals.targets} onOpenProject={openProject} onAssignProject={tasks.assignProject} tasks={listedTasks} loading={tasks.loading} loadError={tasks.loadError} rolloverError={tasks.rolloverError} rolloverLoading={tasks.rolloverLoading} isCurrentDay={calendar.isCurrentDay} moveTargetLabel={tasks.carryForwardTarget.actionLabel} onToggle={tasks.toggleStatus} onDelete={tasks.deleteTask} onPush={(id,step)=>void perform(()=>tasks.carryForward(id,step))} onCopyTask={(text:string,steps:Task[],finish?:FinishPromise)=>void navigator.clipboard.writeText(formatAgentPrompt({text,subtasks:steps.map(step=>step.text),finish})).catch(e=>setError(String(e)))} onTextChange={tasks.updateTaskText} onUpdateFinish={tasks.updateFinish} onReview={tasks.reviewTask} onAddSubtask={tasks.addSubtask} onAddTask={tasks.addTask} onMoveToToday={tasks.moveToToday} onReorderTask={tasks.reorderTasks} onReorderSubtask={tasks.reorderSubtasks} onAIBreakdown={breakdown} onGoToday={()=>go(calendar.goToday)} onRetryLoad={tasks.load}/></fieldset>
   </>}
   {tasks.undo&&<div className="task-undo-notice" role="status"><span>{tasks.undo.label}</span><button disabled={tasks.loading} onClick={tasks.undoLastAction}>{ui("Undo")}</button><button onClick={tasks.dismissUndo} aria-label={ui("Dismiss undo")}>×</button></div>}
   <div className="action-bar"><button disabled={documentOpen} onClick={()=>go(()=>setDocumentOpen(true))} title={ui("Open weekly task notes from your knowledge base")}>{ui("Weekly notes")}</button><button onClick={goals.toggleSidebar} aria-expanded={!goals.sidebarCollapsed} aria-label={ui("Goals & routines")} title={ui("Goals & routines")}><ListTodo size={16} aria-hidden="true" /></button><button disabled={!!busy||!enabled||tasks.loading||!tasks.tasks.length} onClick={()=>setPlanning(true)} aria-label={ui("Plan day")} title={ui("Plan day")}><CalendarRange size={16} aria-hidden="true" /></button><button disabled={!canFindAlbums&&!albums.length&&busy!=='albums'} onClick={openAlbums} aria-expanded={showAlbums} aria-label={ui("Albums")} title={ui("Albums")}><Music2 size={16} aria-hidden="true" /></button><button onClick={()=>go(()=>{setProject(null);setPage('search');})} aria-label={ui("Search")} title={ui("Search")}><Search size={16} aria-hidden="true" /></button><button onClick={()=>go(()=>{setProject(null);setPage('progress');})} aria-label={ui("Progress")} title={ui("Progress")}><ChartNoAxesCombined size={16} aria-hidden="true" /></button></div>
   {showAlbums&&<AlbumRecommendations history={albums} date={calendar.dateStr} loading={busy==='albums'} error={albumError} onClose={()=>setShowAlbums(false)} onRegenerate={canFindAlbums?()=>void recommend():undefined}/>}
   {planning&&<ScheduleView date={calendar.dateStr} tasks={tasks.tasks} tasksLoading={tasks.loading} machines={preferences.machines} onApply={(blocks:PlannedBlock[],day,key)=>{tasks.applySchedule(blocks,day,key);setPlanning(false);}} onClose={()=>setPlanning(false)}/>}
   <div className="todo-port-data"><TodoSettings backups={<BackupTools embedded scope={scope} flush={tasks.flushPendingSave} onChanged={async()=>{await tasks.load();await goals.reload();}} onOpenProject={openProject} onPreferences={value=>{setPreferences(value);storageForAccount(scope).setItem('todo-sticky-planning-preferences-v1',JSON.stringify(value.planningPreferences));}}/>} machines={<PlanningSettings embedded scope={scope} value={preferences} onSaved={setPreferences}/>}/></div>
  </div>
 </div></div></TaskBriefContext.Provider></TaskWorkflowContext.Provider></StepProposalContext.Provider></TodoPortContext.Provider>;
}
