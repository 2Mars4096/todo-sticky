const assert = require('node:assert/strict')
const load = require('../helpers/load-typescript.cjs')
const values = new Map()
const storage = {getItem:key=>values.get(key)||null,setItem:(k,v)=>values.set(k,v),removeItem:k=>values.delete(k)}
const suite = load('web/src/suiteWorkspace.ts', {'./interfaceLocale':{ui:s=>s}}, {localStorage:storage, crypto: globalThis.crypto, TextEncoder, window:{dispatchEvent(){}}, Event})
assert.equal(suite.assignmentTaskSelection([]), '')
assert.equal(suite.assignmentTaskSelection(['day:a']), 'day:a')
assert.equal(suite.assignmentTaskSelection(['day:a','day:b']), '')
assert.equal(suite.assignmentTaskSelection(['day:a','day:b'],'day:b'), 'day:b')
assert.equal(suite.assignmentTaskSelection(['day:a'],'missing'), '')
suite.chooseWorkspace('alice','shared')
assert.equal(suite.selectedWorkspace('alice'),'shared')
assert.equal(suite.selectedWorkspace('bob'),'')
;(async()=>{
 for (const rows of [[],[{id:'one',name:'Shared',role:'editor'}],[{id:'one',name:'Shared',role:'editor'},{id:'two',name:'Another',role:'editor'}]]) {
   await suite.editorWorkspaces(async()=>({workspaces:rows}))
   assert.equal(suite.selectedWorkspace('bob'),'','Membership discovery never changes personal scope')
   assert.equal(suite.selectedWorkspace('alice'),'shared','Existing selection is never silently rewritten')
 }
 values.set('dockit-workspace-v1:dear-diane-202610:alice','!invalid!')
 assert.throws(()=>suite.selectedWorkspace('alice'))
 suite.chooseWorkspace('alice','')
 assert.equal(suite.selectedWorkspace('alice'),'')
 // Moving an assigned task to another day keeps its Shiprite assignment.
 const task={id:'t1',text:'Proposal',status:'todo',subtasks:[]}
 const send=async(day,to='')=>(await suite.taskAssignment('alice','shared',suite.assignedDate('alice','shared','t1',to,day),task,to))
 const first=await send('2026-12-10')
 suite.saveAssignment('alice','t1',{workspace:'shared',assigneeUid:'',date:'2026-12-10',id:first.id,state:'working',revision:2,at:'2026-12-10T00:00:00Z'})
 assert.equal((await send('2026-12-12')).id,first.id)
 assert.equal((await send('2026-12-12')).body.source.date,'2026-12-10')
 assert.notEqual((await send('2026-12-12','bob')).id,first.id,'Another recipient is another assignment')
 assert.equal('brief' in first.body,false,'No brief, no added field')
 const briefed=await suite.taskAssignment('alice','shared','2026-12-10',{...task,finish:{doneWhen:'Sent',brief:{deliverable:'Deck',inputs:[{id:'i',text:'Data',done:false}],future:1}}},'')
 assert.equal(briefed.id,first.id,'The brief never changes the assignment identity')
 assert.equal(JSON.stringify(briefed.body.brief),JSON.stringify({deliverable:'Deck',doneWhen:'Sent',inputs:[{text:'Data',done:false}]}))
 assert.equal(suite.savedAssignments('alice').t1.state,'working')
 assert.equal(Object.keys(suite.savedAssignments('bob')).length,0,'Receipts stay with their account')
 const execution=load('web/src/execution.ts', {'./suiteWorkspace':suite})
 const targets=execution.executionTargets([{...task,id:'2026-12-10:t1',originalId:'t1',sourceDate:'2026-12-10',todaySubtasks:[
   {...task,id:'child'}, {...task,id:'done',status:'done'}]}])
 assert.equal(targets.map(t=>t.id).join(','),'t1,child')
 const local={connected:true,keyFor:(id,date)=>date+'|'+id,entries:{'2026-12-10|child':{result:{status:'attention'}}}}
 const saved=suite.savedAssignments('alice')
 const rows=execution.executionRows(targets,local,saved)
 assert.equal(rows[0].local,'2026-12-10|child','Blockers precede routine activity')
 assert.equal(rows[1].url,'https://shiprite.pipedreams.work/?workspace=shared&assignment='+first.id)
 assert.equal(execution.executionRows(targets,{...local,connected:false},{t1:{...saved.t1,id:'../bad'}}).length,0)
 const reply={id:first.id,workspaceId:'shared',state:'review',revision:3}
 await execution.refreshReceipt('alice','t1',saved.t1,async()=>({...reply,state:'working',revision:2}))
 assert.notEqual(suite.savedAssignments('alice').t1.at,saved.t1.at,'Unchanged checks update the timestamp')
 await execution.refreshReceipt('alice','t1',saved.t1,async path=>{
   assert.equal(path,first.path+'/'+first.id+'/receipt')
   return reply
 })
 assert.equal(suite.savedAssignments('alice').t1.state,'review')
 await execution.refreshReceipt('alice','t1',saved.t1,async()=>({...reply,state:'working',revision:2}))
 assert.equal(suite.savedAssignments('alice').t1.state,'review','Stale receipt cannot roll progress back')
 await execution.refreshReceipt('alice','t1',saved.t1,async()=>{
   suite.saveAssignment('alice','t1',{...saved.t1,id:'replacement'})
   return {...reply,revision:4}
 })
 assert.equal(suite.savedAssignments('alice').t1.id,'replacement','Do not override reassignment')
 values.set('dockit-assignments-v1:dear-diane-202610:alice','{"t1":{"state":"nonsense"}}')
 assert.equal(Object.keys(suite.savedAssignments('alice')).length,0)
 console.log('Personal task selection, explicit shared scope and account isolation passed')
})().catch(e=>{console.error(e);process.exitCode=1})
