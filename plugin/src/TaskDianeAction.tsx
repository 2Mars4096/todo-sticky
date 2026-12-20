import { ui } from './interfaceLocale'
import { createPortal } from 'react-dom';
import { useEffect, useState, useMemo } from 'react';
import { createTodoApi } from './api';
import { useTodoPort } from './TodoPortContext';
import { TaskExecution } from './TaskExecution';
import { UseInDiane } from '@diane/plugin-sdk/input-context';
import { pluginScope, type PluginRecord } from '@diane/plugin-sdk/client';
import { useTaskBrief } from './TaskBrief';
import { briefBlocker, normalizeBrief } from './briefModel';
import type { FinishPromise } from './types';

export function TaskDianeAction({id,finish,compact=false,controlsTarget,onConfigure}:{id:string;finish?:FinishPromise;compact?:boolean;controlsTarget?:HTMLElement|null;onConfigure?:()=>void}){
 const port=useTodoPort();const api=useMemo(()=>createTodoApi(port?.scope||pluginScope()),[port?.scope]);const [record,setRecord]=useState<PluginRecord>();const [error,setError]=useState('');const [retry,setRetry]=useState(0);const [saved,setSaved]=useState<{taskKey?:string;flush:()=>Promise<void>}>();
 useEffect(()=>{let disposed=false;if(!port)return;const scope=port.scope;
  setSaved(undefined);
  void port.flush().then(()=>disposed?undefined:api.taskRecord(id)).then(value=>{if(value&&!disposed&&pluginScope()===scope){setRecord({...value,_scope:scope});setError('');setSaved({taskKey:port.taskKey,flush:port.flush});}}).catch(e=>{if(!disposed)setError(e instanceof Error?e.message:String(e));});
  return()=>{disposed=true;};
 },[id,port?.scope,port?.flush,port?.taskKey,retry]);
 // Readiness is computed from the local task, so Shiprite being away never hides it.
 // Advice only, and only for a task that has a brief.
 const brief=useTaskBrief();const briefed=Boolean(brief&&normalizeBrief(finish?.brief));const advice=brief&&briefed?briefBlocker(finish,brief.lookup):undefined;
 if(!port)return null;
 const saving=!saved||saved.taskKey!==port.taskKey||saved.flush!==port.flush;
 const current=record?.record_id===id&&record._scope===port.scope?record:undefined;
 return <section className="todo-diane-handoff" aria-label={ui("Shiprite task handoff")}>
  {current?<><TaskExecution compact={compact} controlsTarget={controlsTarget} onConfigure={onConfigure} key={`${current._scope}:${current.record_id}`} task={current} active={port.active} saving={saving} enabled={port.enabled && Boolean(current.text.trim())} advice={advice} briefed={briefed}/>{!saving&&(!compact||controlsTarget)&&(compact ? createPortal(<UseInDiane record={current} text={[current.text,current.extensions.outcome?`Outcome: ${current.extensions.outcome}`:''].filter(Boolean).join('\n\n')} label={ui("Discuss in Shiprite")}/>,controlsTarget!) : <UseInDiane record={current} text={[current.text,current.extensions.outcome?`Outcome: ${current.extensions.outcome}`:''].filter(Boolean).join('\n\n')} label={ui("Discuss in Shiprite")} iconOnly/>)}</>:!error&&<span role="status">{ui("Saving task…")}</span>}
  {error&&<p role="alert">{error}<button onClick={()=>setRetry(x=>x+1)}>{ui("Retry")}</button></p>}
  {error&&advice&&<span className="todo-execution-state todo-ready-line" role="status">{advice}</span>}
 </section>;
}
