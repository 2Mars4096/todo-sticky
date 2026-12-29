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
 const approved = {...saved.t1, state:'approved'}
 assert.equal(execution.assignmentLink(approved),rows[1].url,'Approved work remains reachable for follow-up')
 assert.equal(execution.executionRows(targets,null,{t1:approved}).length,0,'Approved work stays out of pending actions')
 assert.equal(execution.assignmentLink({...approved,workspace:'../other'}),undefined)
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
 suite.chooseWorkspace('alice','shared')
 const item={...reply,taskId:'t1',date:'2026-12-10',assigneeUid:null,instructions:'private'}
 const discover=(get,active=()=>true)=>suite.discoverAssignments('alice','shared',get,active)
 let pages=0
 assert.equal(await discover(async path=>{
   assert.equal(path, first.path+'/receipts?limit=100'+(pages?'&cursor=page%202':''))
   return pages++ ? {items:[item],next_cursor:null} : {items:[],next_cursor:'page 2'}
 }),true)
 const hydrated=suite.savedAssignments('alice').t1
 assert.equal(hydrated.state,'review','An empty device discovers a receipt across pages')
 assert.equal(hydrated.id,first.id)
 assert.equal('instructions' in hydrated,false)
 assert.equal((await send('2026-12-18')).id,first.id)
 await discover(async()=>({items:[{...item,state:'working',revision:2}]}))
 assert.equal(suite.savedAssignments('alice').t1.revision,3)
 await discover(async()=>({items:[{...item,state:'approved',revision:4}]}))
 assert.equal(suite.savedAssignments('alice').t1.state,'approved')
 await discover(async()=>{
   suite.saveAssignment('alice','t1',{...hydrated,id:'replacement'})
   return {items:[item]}
 })
 assert.equal(suite.savedAssignments('alice').t1.id,'replacement')
 values.delete('dockit-assignments-v1:dear-diane-202610:alice')
 const other={...item,id:(await send('2026-12-10','bob')).id,assigneeUid:'bob'}
 await discover(async path=>path.includes('&cursor=')?{items:[other]}:{items:[item],next_cursor:'two'})
 assert.equal(suite.savedAssignments('alice').t1,undefined,'Ambiguous remote links are never auto-selected')
 await discover(async()=>({items:[{...item,taskId:'other'}]}))
 assert.equal(suite.savedAssignments('alice').other,undefined,'Task identity must match the receipt')
 assert.equal(await discover(async()=>({items:[{...item,workspaceId:'other'}]})),false)
 assert.equal(await discover(async()=>({items:[item],truncated:true,next_cursor:null})),false)
 pages=0
 assert.equal(await discover(async()=>({items:[item],next_cursor:String(++pages)})),false)
 assert.equal(pages,5)
 assert.equal(suite.savedAssignments('alice').t1,undefined,'An incomplete list must not hydrate a shortcut')
 let active=true
 await discover(async()=>{active=false;return {items:[item]}},()=>active)
 await discover(async()=>{suite.chooseWorkspace('alice','other');return {items:[item]}})
 assert.equal(suite.savedAssignments('alice').t1,undefined,'Workspace and account switches discard late responses')
 assert.equal(Object.keys(suite.savedAssignments('bob')).length,0)
 console.log('Personal task selection, explicit shared scope and account isolation passed')
})().catch(e=>{console.error(e);process.exitCode=1})
