import React, { useEffect, useState } from 'react'
import { AddTask } from '../../web/src/components/AddTask'
import type { Task } from '../../web/src/types'
import { createRoot } from 'react-dom/client'
import { DianeProvider } from '../../web/src/components/DianeAction'
import { ExecutionSummary } from '../../web/src/components/ExecutionSummary'
import { AssignmentEntry } from '../../web/src/assignmentEntry'
import { assignmentLink } from '../../web/src/execution'
import { TaskItem } from '../../web/src/components/TaskItem'
import '../../web/src/styles/sticky.css'
const failure = new URLSearchParams(location.search).get('failure')
const attention = new URLSearchParams(location.search).get('attention')
const statuses = ['queued', 'running', 'attention', 'ready', 'stopped', 'failed']
const entries = Object.fromEntries(statuses.map(status => {
 const task_key = `test|2026-10-10|${status}`, request_id = crypto.randomUUID()
 const request = { request_id, task_key, text: status, parent: '', steps: [], project_id: 'project-a' }
 return [task_key, { request, result: { request_id, task_key, session_id: 'session', workflow_id: 'project-a', project_name: 'Test project', status, ...(attention && status === 'attention' ? {attention_kind: attention} : {}), summary: 'Evidence: verified the requested output.', artifacts: [], updated_at: new Date().toISOString() } }]
}))
if (!localStorage.getItem('sticky-todo-diane-v1')) localStorage.setItem('sticky-todo-diane-v1', JSON.stringify(entries))
if (failure === 'corrupt') localStorage.setItem('sticky-todo-diane-v1', '{broken')
;(window as any).calls = []
;(window as any).__TAURI_INTERNALS__ = { invoke: async (_: string, args: any) => {
 (window as any).calls.push(args)
 if (_ === 'plugin:dialog|open') return '/tmp/chosen-workspace'
 if (args.action === 'connection') return {scope:'test-account'}
 if (args.action === 'preparation-records') return {items:[{schema_version:1,record_type:'task',record_id:'new',revision:1,title:'Inspect this project',text:'Inspect this project',status:'todo',tags:[],relationships:[],attachments:[],extensions:{date:'2026-10-10'}}]}
 if (args.action === 'prepare') { await new Promise(r=>setTimeout(r,new URLSearchParams(location.search).has('slow')?1000:100)); return {suggestion:{project_id:'project-a',context:'Inspect the project and verify the change.',reason:''}} }
 if (args.action === 'preparation-status') return {status:'completed',result:{suggestion:{project_id:'project-a',context:'Inspect the project and verify the change.',reason:''}}}
 if (args.action === 'choose-project') return {version:1,projects:[{id:'project-a',name:'Test project',root:'/tmp'},{id:'chosen',name:'Chosen workspace',root:'/private/tmp/chosen-workspace'}],active_project_id:'project-a',selected_project_id:'chosen'}
 if ((window as any).offline) throw Error('Connection unavailable')
 if (failure === 'offline') throw Error('Shiprite is not installed or connected')
 if (failure === 'pending') return new Promise(() => {})
 if (failure === 'malformed') return {}
 if (args.action === 'projects') return {version:1, projects:[{id:'project-a',name:'Test project',root:'/tmp'}],active_project_id:'project-a'}
 const saved = JSON.parse(localStorage.getItem('sticky-todo-diane-v1') || '{}')
 if (args.action === 'dispatch') { await new Promise(r => setTimeout(r, 100)); return {...args.body, session_id:'new-session',workflow_id:'project-a',project_name:'Test project',status:'running',summary:'Working',artifacts:[],updated_at:new Date().toISOString()} }
 const entry: any = Object.values(saved).find((e: any) => e.request.request_id === args.requestId)
 if ((window as any).offline) throw Error('Connection unavailable')
 if (args.action === 'stop') return {...entry.result, stopping:true}
 if (args.action === 'open') return {ok:true}
 return entry?.result
}}
function Fixture() {
 const [tasks, setTasks] = useState<Task[]>(() => JSON.parse(localStorage.getItem('fixture-tasks') || 'null') || ['new', ...statuses].map(id => ({ id, text:id === 'new' ? 'Inspect this project' : id, status:'todo', subtasks:[] })))
 useEffect(() => { localStorage.setItem('fixture-tasks', JSON.stringify(tasks)) }, [tasks])
 const edit = (id: string, patch: Partial<Task>) => setTasks(rows => rows.map(row => row.id === id ? { ...row, ...patch } : row))
 if (new URLSearchParams(location.search).has('hosted')) {
  const saved = {id:'018df454-f746-42db-9ed6-09c76f1ac345',workspace:'studio',assigneeUid:'test',date:'2026-10-10',state:'approved' as const,revision:4,at:new Date().toISOString()}
  return <AssignmentEntry.Provider value={{
   open:()=>{throw Error('Unexpected assignment setup')},
   state:id=>id==='new'?saved.state:undefined,
   link:id=>id==='new'?assignmentLink(saved):undefined,
  }}>
    <TaskItem id="2026-10-10:new" originalId="new" text="Moved task" sourceDate="2026-10-10" status="todo" viewMode="today" moveTargetLabel="tomorrow"
       onToggle={()=>{}} onDelete={()=>{}} onPush={()=>{}} onTextChange={()=>{}}/>
  </AssignmentEntry.Provider>
 }
 return <div style={{width:440,padding:12}}><DianeProvider enabled={failure !== 'disabled'} date="2026-10-10" kbPath="test">
  <ExecutionSummary tasks={tasks.map(task => ({...task, todaySubtasks:task.subtasks, otherSubtasks:[]}))}/>
  <AddTask inline onAdd={text => setTasks(rows => [...rows, { id:crypto.randomUUID(), text, status:'todo', subtasks:[] }])}/>
  {tasks.map(task => <TaskItem key={task.id} id={new URLSearchParams(location.search).has('carried') ? '2026-10-10:'+task.id : task.id} sourceDate={new URLSearchParams(location.search).has('carried') ? '2026-10-10' : undefined} text={task.text} status={task.status} viewMode="today" moveTargetLabel="tomorrow"
   onToggle={() => edit(task.id, {status:task.status === 'done' ? 'todo' : 'done'})}
   onDelete={() => setTasks(rows => rows.filter(row => row.id !== task.id))} onPush={()=>{}} onTextChange={text => edit(task.id, {text})}/>)}</DianeProvider></div>
}
createRoot(document.getElementById('root')!).render(<Fixture/>)
