const assert=require('node:assert/strict')
const load=require('../helpers/load-typescript.cjs')
const crypto=require('node:crypto').webcrypto
const p=load('web/src/projectPlanning.ts',{}, {crypto})
const matching = require('../../phone/test/project_match_cases.json')
for (const [label, id] of matching.labels) {
  assert.equal(p.projectForLabel(label, matching.goals), id ?? undefined, label)
}
for (const [text, id] of matching.captures) {
  assert.equal(p.captureProject(text, matching.goals), id ?? undefined, text)
  assert.equal(p.captureProject(text, [...matching.goals].reverse()), id ?? undefined, text)
}
const {archiveRows,archiveSummary}=load('web/src/taskArchive.ts')
const plain=value=>JSON.parse(JSON.stringify(value))
const task=(id,extra={})=>({id,text:id,status:'todo',subtasks:[],...extra})
const goal={id:'g',text:'Research\nFull description from phone',done:false,plan:[{id:'a',text:'Read inputs'},{id:'b',text:'Write result'}]}
assert.equal(p.captureProject(' research ： Check inputs', [goal]), 'g')
assert.equal(p.captureProject('Research: Check', [goal, {...goal,id:'g2'}]), undefined)
assert.equal(p.captureProject('Research: Check', [{...goal,done:true}]), undefined)
for (const text of ['Research:', 'Research notes: Check', 'Check Research', 'Note\nResearch: Check']) {
  assert.equal(p.captureProject(text, [goal]), undefined)
}
const day=(date,tasks)=>({date,tasks,filePath:'fixture',weekStart:date,revision:'1'})
const days=[day('2026-11-02',[task('a',{goalId:'g',goalStepId:'a',status:'done'})]),day('2026-11-03',[task('a',{goalId:'g',goalStepId:'a',status:'todo'})])]
const rows=archiveRows(days,[goal])
assert.equal(p.projectProgress(goal,rows).completed,0,'All dated fragments must finish')
days[1].tasks[0].status='done'
assert.equal(p.projectProgress(goal,archiveRows(days,[goal])).completed,1)
const assigned=p.assignTaskProject(task('root',{goalId:'old',goalStepId:'s',subtasks:[task('child'),task('other',{goalId:'different'})]}),'g','old')
assert.equal(assigned.goalId,'g');assert.equal(assigned.goalStepId,undefined);assert.equal(assigned.subtasks[0].goalId,'g');assert.equal(assigned.subtasks[1].goalId,'different')
const nested=archiveRows([day('2026-11-02',[assigned])],[goal])
const {projectSummary,projectMinutes}=load('web/src/projectSummary.ts')
const {projectActivity}=load('web/src/projectSummary.ts')
const completedAt=new Date(2026,10,5,16).getTime()
const measured={goalId:'g',taskText:'Focus work',focusedMs:81234,completedAt}
const activityRows=archiveRows([
  day('2026-11-03',[task('move',{goalId:'g'})]),
  day('2026-11-04',[task('move',{goalId:'g'}),task('done',{goalId:'g',status:'done'}),task('waiting',{goalId:'g'}),task('working',{goalId:'g'})]),
], [goal])
const recent=projectActivity(activityRows,[measured,{...measured,goalId:'other'},{goalId:'g',durationMinutes:25,completedAt}], 'g',
  id=>({move:'approved',waiting:'review',working:'working'})[id])
assert.deepEqual(plain(recent),[
  {day:'2026-11-05',text:'Focus work',focusedMs:81234,completedAt},
  {day:'2026-11-04',text:'move',done:false,result:'approved'},
  {day:'2026-11-04',text:'done',done:true},
  {day:'2026-11-04',text:'waiting',done:false,result:'review'},
])
assert.equal(projectActivity(activityRows,[], 'g',()=>undefined).length,1,'Changing account drops receipt activity')
assert.equal(projectActivity([],Array.from({length:8},(_,i)=>({...measured,completedAt:completedAt+i})), 'g',()=>undefined).length,5)
assert.equal(projectMinutes([measured,{...measured,focusedMs:33000}], 'g'),1,'Only complete minutes in retained total')
const snapshot=projectSummary(archiveRows([
  day('2026-11-04',[task('later',{goalId:'g'}),task('complete',{goalId:'g',status:'done'})]),
  day('2026-11-02',[task('stopped',{goalId:'g',status:'stopped'}),task('running',{goalId:'g'}),assigned]),
], [goal]),'g', id=>({child:'review',other:'review',running:'working'})[id])
assert.equal(snapshot.open,3)
assert.equal(snapshot.completed,1)
assert.equal(snapshot.review.task.id,'child','Nested reviews surface without inflating task counts')
assert.equal(snapshot.working.task.id,'running')
assert.equal(snapshot.next.task.id,'root','Earliest unassigned work comes first')
assert.equal(projectMinutes([{goalId:'g',focusedMs:120000},{goalId:'other',focusedMs:180000},{durationMinutes:10}], 'g'),2)
assert.equal(p.projectUnits(nested,'g').length,1)
assert.equal(archiveSummary(nested,'2026-11-02','2026-11-02','different').roots.length,1)
const window={from:'2026-11-02',until:'2026-11-08',minutesPerDay:60,weekdaysOnly:true}
const action={id:'draft',stepId:'b',text:'Write result',date:'2026-11-03',minutes:30}
p.validateProjectActions([action],goal,rows,window)
assert.throws(()=>p.validateProjectActions([{...action,stepId:'a'}],goal,rows,window),/already/)
assert.throws(()=>p.validateProjectActions([{...action,date:'2026-11-07'}],goal,rows,window),/permitted/)
assert.throws(()=>p.validateProjectActions([{...action,minutes:61}],goal,rows,window),/budget/)
assert.throws(()=>p.validateProjectActions([action,{id:'new',text:'New action',date:action.date,minutes:40}],goal,rows,window),/budget/)
assert.throws(()=>p.validateProjectActions([{...action,stepId:undefined}],goal,rows,window),/existing/)
assert.throws(()=>p.validateProjectActions([action],{...goal,done:true},rows,window),/Reopen/)
const op=p.scheduledOperation('/fixture',goal,days,[action,{id:'c',text:'Show result',date:'2026-11-04',minutes:15}])
assert.equal(op.days.length,2);assert.equal(op.after.plan.length,3);assert.equal(op.days[0].after.at(-1).goalStepId,'b')
assert.equal(goal.plan.length,2,'Preparation does not mutate the goal')
const detached=p.removeStepOperation('/fixture',goal,days,'a')
assert.ok(detached.days.every(day=>day.after[0].goalId==='g'&&!day.after[0].goalStepId))
assert.equal(detached.after.plan.length,1)
const originalTask=task('linked',{goalId:'g',goalStepId:'a',status:'done',finish:{doneWhen:'Ready',by:'2026-11-05'},subtasks:[task('nested',{status:'done'})]})
const editableDates=[day('2026-11-02',[originalTask])]
const originalRow=archiveRows(editableDates,[goal])[0]
const revised=p.reviseProjectTask('/fixture',goal,editableDates,originalRow,'Revised task\nFull paragraph')
assert.deepEqual(plain(revised.days[0].after[0]),{...originalTask,text:'Revised task\nFull paragraph'})
assert.equal(revised.after,goal,'Daily revision does not duplicate the project plan')
const moved=p.reviseProjectTask('/fixture',goal,editableDates,originalRow,'Revised task','2026-11-04')
assert.equal(moved.days[0].date,'2026-11-04','Save destination before removing the original')
assert.deepEqual(plain(moved.days[0].after[0]),{...originalTask,text:'Revised task'})
assert.equal(moved.days[1].date,'2026-11-02');assert.equal(moved.days[1].after.length,0)
assert.throws(()=>p.reviseProjectTask('/fixture',goal,[...editableDates,day('2026-11-04',[task('other',{subtasks:[task('nested')]})])],originalRow,'Move','2026-11-04'),/already exists/)

assert.throws(()=>p.reviseProjectTask('/fixture',goal,[day('2026-11-02',[{...originalTask,text:'Newer edit'}])],originalRow,'Overwrite'),/changed/)
assert.throws(()=>p.reviseProjectTask('/fixture',goal,[],originalRow,'Moved task'),/moved/)
;(async()=>{
 const storage=new Map(),written=[],data=new Map(days.map(day=>[day.date,plain(day.tasks)]));let current=plain(goal),fail=true
 const st=load('web/src/projectStorage.ts',{'./notebookCommand':{invoke:async(cmd,args)=>{
  if(fail&&args.date==='2026-11-04')throw Error('disk unavailable')
  assert.deepEqual(data.get(args.date)??[],plain(args.expectedTasks));data.set(args.date,plain(args.tasks));written.push(args.date)
 }},'./api':{api:{extractTaskApi:async({date})=>({dates:[day(date,data.get(date)??[])]})}}},{localStorage:{getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)}})
 const save=(_before,after)=>{current=plain(after)}
 st.beginProjectOperation(op)
 await assert.rejects(st.resumeProjectOperation('/fixture',()=>current,save),/disk/)
 assert.equal(written.length,1);assert.ok(st.pendingProject('/fixture'));assert.equal(current.plan.length,3)
 fail=false;await st.resumeProjectOperation('/fixture',()=>current,save)
 assert.deepEqual(written,['2026-11-03','2026-11-04'],'Retry skips an already saved date')
 assert.equal(st.pendingProject('/fixture'),null)
 // Pending operations never overwrite unrelated edits; discard keeps saved state.
 st.beginProjectOperation(op);current={...goal,text:'Changed elsewhere'}
 await assert.rejects(st.resumeProjectOperation('/fixture',()=>current,save),/changed/)
 st.discardProjectOperation('/fixture');assert.equal(data.get('2026-11-03').at(-1).goalId,'g')
 console.log('Passed linked fragments, assignment, project constraints, removal and partial-save retry/stale protection')
})().catch(error=>{console.error(error);process.exitCode=1})
