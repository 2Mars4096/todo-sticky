// Display-only translation. Never rewrite merge payloads, issue labels or fingerprints.
import { ui, taskStatusLabel } from './interfaceLocale'
import type { MergeIssue } from './syncMerge'

const canonicalFields:Record<string,string> = {text:'Text',status:'Status',done:'Completed',doneWhen:'Outcome',by:'Due date',originalBy:'Original due date',deadlineChanges:'Deadline history',goalId:'Project',goalStepId:'Project step',$project:'Project',$order:'Order'}
const collections=new Set(['tasks','subtasks','targets','recurring','plan'])
export function syncFieldLabel(field:string):string {
  const labels = {text:ui('Text'),status:ui('Status'),done:ui('Completion'),doneWhen:ui('Outcome'),by:ui('Due date'),originalBy:ui('Original due date'),deadlineChanges:ui('Deadline history'),goalId:ui('Project'),goalStepId:ui('Project step'),$project:ui('Project'),$order:ui('Order')} as Record<string,string>
  return Object.prototype.hasOwnProperty.call(labels,field)?labels[field]:field
}
export function syncRecordDisplayLabel(key:string):string {
  return key.startsWith('day:') ? key.slice(4) : key==='goals' ? ui('Goals and routines') : ui('Focus session')
}
export function syncDetailLabel(detail:string|null):string {
  return detail==='Goals and routines' ? ui('Goals and routines') : detail==='Focus session' ? ui('Focus session') : detail || ''
}
export function syncStageLabel(stage:string):string {
  // The source audit also owns literal report() calls in useCloudSync.
  return ui(stage)
}
export function differenceLabel(value:string):string {
  return value==='Only here' ? ui('Only here') : value==='Changed' ? ui('Changed') : value==='Moved' ? ui('Moved') : value
}
export function mergeIssueDisplayLabel(issue:MergeIssue,recordKey:string):string {
  const parts=issue.path.split('/').slice(1).map(p=>p.replace(/~1/g,'/').replace(/~0/g,'~'))
  const last=parts[parts.length-1]||'', previous=parts[parts.length-2]||''
  const recordId=collections.has(previous)&&!(last==='$order'&&Array.isArray(issue.local))
  const field=!recordId&&Object.prototype.hasOwnProperty.call(canonicalFields,last) ? canonicalFields[last] : undefined
  const suffix=field ? ' · '+field : ''
  let base=suffix && issue.label.endsWith(suffix) ? issue.label.slice(0,-suffix.length) : issue.label
  const authored=parts.some((p,i)=>collections.has(p)&&i+1<parts.length&&!(parts[i+1]==='$order'&&i+2===parts.length&&Array.isArray(issue.local)))
  if(!authored) {
    if(recordKey==='goals'&&base==='Goals and routines')base=ui('Goals and routines')
    else if(recordKey.startsWith('focus:')&&base==='Focus session')base=ui('Focus session')
  }
  return suffix&&issue.label.endsWith(suffix) ? base+' · '+syncFieldLabel(last) : base
}
export function displayMergeValue(value:unknown,field=''):string {
  if(value===null||value===undefined)return ui('Deleted')
  if(typeof value==='boolean')return value?ui('Yes'):ui('No')
  if(typeof value==='string')return field==='status'?taskStatusLabel(value):value
  if(typeof value==='number')return String(value)
  if(Array.isArray(value))return value.map(v=>displayMergeValue(v,field)).join('\n')||ui('Empty')
  const item=value as Record<string,unknown>
  if(item.goalId)return ui('Project: {0}',[item.goalId])+(item.goalStepId?'\n'+ui('Project step: {0}',[item.goalStepId]):'')
  if(typeof item.text==='string')return [item.text,...(Array.isArray(item.subtasks)?item.subtasks.map(v=>displayMergeValue(v)):[])].join('\n')
  return Object.entries(item).filter(([key])=>!['id','goalId','goalStepId'].includes(key)).map(([key,val])=>Object.prototype.hasOwnProperty.call(canonicalFields,key)?syncFieldLabel(key)+': '+displayMergeValue(val,key):displayMergeValue(val,key)).join('\n')
}
