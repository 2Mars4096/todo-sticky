import { ui, taskStatusLabel } from './interfaceLocale'
import { useEffect, useRef, useState, type ReactNode, type ComponentType } from 'react';
import { pluginScope } from '@diane/plugin-sdk/client';
import { storageForAccount } from './storage';
import { TaskDianeAction } from './TaskDianeAction';

export interface TodoDocumentEditorProps {
  documentId: string; content: string; readOnly: boolean; onChange(content: string): void; renderBlockActions?(markdown:string): ReactNode;
}
export interface TodoDocumentReviewProps { before: string; after: string; onAccept(content?: string): void; onReject(): void; }
export type Projection = { token: string; links: Record<string,string>; created: string[]; removed: string[]; initial: boolean; canonicalContent?: string };
export type Span = { id: string; line: number; task: { text: string; status: string } };
export type DocumentSnapshot = { path: string; document: string; content: string; normalized: string; revision: string; projection: Projection; tasks: Span[]; pending: boolean };
export type DocumentWrite = { path: string; document: string; content: string; revision: string; expected: string };
export interface TodoDocumentHost {
  list(): Promise<{documents: string[]}>;
  read(path: string): Promise<DocumentSnapshot>;
  preview(value: DocumentWrite): Promise<{content: string; projection: Projection; tasks: Span[]}>;
  save(value: DocumentWrite): Promise<unknown>;
  reviewAgain(value: {path:string;document:string;revision:string}): Promise<unknown>;
  recover(path: string, document: string): Promise<DocumentWrite>;
}
export function TodoDocument({scope,host,editor:Editor,review:Review,onClose,onSaved}: {
  scope:string;host?:TodoDocumentHost;editor?:ComponentType<TodoDocumentEditorProps>;review?:ComponentType<TodoDocumentReviewProps>;onClose():void;onSaved():Promise<void>;
}) {
  const [files,setFiles]=useState<string[]>([]),[snapshot,setSnapshot]=useState<DocumentSnapshot>(),[draft,setDraft]=useState('');
  const [preview,setPreview]=useState<Awaited<ReturnType<TodoDocumentHost['preview']>>>(),[accepted,setAccepted]=useState(false),[choice,setChoice]=useState(false);
  const [error,setError]=useState(''),[busy,setBusy]=useState(false),[selected,setSelected]=useState<string>();
  const latest=useRef({snapshot,draft});latest.current={snapshot,draft};
  const alive=useRef(true),lock=useRef(false); const current=()=>alive.current&&pluginScope()===scope;
  useEffect(()=>{alive.current=true;return()=>{alive.current=false;};},[]);
  const perform=async(work:()=>Promise<void>)=>{if(lock.current)return;lock.current=true;setBusy(true);setError('');try{await work();}catch(e){if(current())setError(String(e));}finally{lock.current=false;if(current())setBusy(false);}};
  useEffect(()=>{if(host)void perform(async()=>{const result=await host.list();if(current())setFiles(result.documents);});},[host]);
  const draftKey=(value:DocumentSnapshot)=>`document-draft:${JSON.stringify([value.document,value.path])}`;
  useEffect(()=>{
    if(!snapshot)return;
    const changed=draft!==snapshot.content;
    try {
      const storage=storageForAccount(scope),key=draftKey(snapshot);
      if(changed)storage.setItem(key,JSON.stringify({content:draft,revision:snapshot.revision}));
      else storage.removeItem(key);
    } catch {setError(ui("Draft recovery is unavailable. Keep this document open until saved."));}
    if(!changed)return;
    const warn=(event:BeforeUnloadEvent)=>{event.preventDefault();event.returnValue='';};
    window.addEventListener('beforeunload',warn);
    return()=>window.removeEventListener('beforeunload',warn);
  },[scope,snapshot,draft]);
  if(!host||!Editor)return <section><button onClick={onClose}>{ui("Back")}</button><p role="status">{ui("This host does not support weekly task notes.")}</p></section>;
  const dirty=!!snapshot&&draft!==snapshot.content;
  const write=():DocumentWrite=>({path:snapshot!.path,document:snapshot!.document,revision:snapshot!.revision,expected:snapshot!.projection.token,content:draft});
  const open=async(path:string)=>{const value=await host.read(path);if(current()){let content=value.content;
      try {const saved=storageForAccount(scope).getItem(draftKey(value));if(saved){const recovered=JSON.parse(saved);if(typeof recovered.content!=='string'||typeof recovered.revision!=='string')throw Error(ui("Invalid draft"));content=recovered.content;if(recovered.revision!==value.revision)setError(ui("The file changed since this draft. Review the differences before saving."));}}
      catch {setError(ui("Could not read the saved draft. Recovery data has been retained."));}
      setSnapshot(value);setDraft(content);setPreview(undefined);setSelected(undefined);setAccepted(false);}};
  const changed=(value:string)=>{if(!current()||lock.current||latest.current.snapshot!==snapshot||latest.current.draft!==draft)return;setDraft(value);setPreview(undefined);setAccepted(false);};
  return <section className="todo-document" aria-label={ui("Weekly task notes")}>
    <header><button disabled={busy||dirty||snapshot?.pending} onClick={onClose}>{ui("Back")}</button>
      <select aria-label={ui("Weekly document")} disabled={busy||dirty||snapshot?.pending} value={snapshot?.path??''} onChange={e=>void perform(()=>open(e.target.value))}>
        <option value="" disabled>{ui("Choose weekly notes")}</option>{files.map(path=><option key={path}>{path}</option>)}
      </select></header>
    {error&&<p role="alert">{error}</p>}
    {snapshot&&<>
      <Editor key={snapshot.document} documentId={`${scope}:${snapshot.document}`} content={draft} readOnly={busy||snapshot.pending} onChange={changed} renderBlockActions={markdown=>!dirty&&!preview&&!snapshot.pending&&!busy?snapshot.tasks.filter(span=>markdown.includes(`sticky-todo:id=${span.id} `)&&!snapshot.projection.created.includes(span.id)).map(span=><span key={span.id}><button onClick={()=>setSelected(span.id)} aria-label={ui("Task actions: {0}", [span.task.text])}>{ui("Task · {0}", [taskStatusLabel(span.task.status)])}</button></span>):null}/>
      {snapshot.pending?<p role="alert">{ui("File saved; record reconciliation is pending.") + " "}<button disabled={busy} onClick={()=>void perform(async()=>{const pending=await host.recover(snapshot.path,snapshot.document);if(!current())return;await host.save(pending);if(current()){const storage=storageForAccount(scope),key=draftKey(snapshot),saved=storage.getItem(key);if(saved&&JSON.parse(saved).content===draft)storage.removeItem(key);await open(snapshot.path);await onSaved();}})}>{ui("Retry reconciliation")}</button> <button disabled={busy} onClick={()=>void perform(async()=>{const fresh=await host.read(snapshot.path);if(!current())return;await host.reviewAgain(fresh);if(current())await open(snapshot.path);})}>{ui("Review again")}</button></p>:<div className="todo-document-actions">
        <button disabled={busy} onClick={()=>void perform(async()=>{const value=await host.preview(write());if(current()){setPreview(value);setAccepted(!Review);setChoice(!value.projection.canonicalContent||value.projection.canonicalContent===value.content);}})}>{ui("Review changes")}</button>
        <button disabled={busy||!dirty} onClick={()=>{setDraft(snapshot.content);setPreview(undefined);}}>{ui("Discard draft")}</button>
        <button disabled={busy||dirty} onClick={()=>void perform(()=>open(snapshot.path))}>{ui("Reload")}</button>
      </div>}
      {preview&&<section className="todo-reconciliation-preview" aria-label={ui("Reconciliation preview")}>
        <p>{preview.projection.initial?ui("Initial linkage. "):''}{ui("New tasks: {0}. Removed tasks: {1}. Removed tasks retain execution history; runs continue.", [preview.projection.created.length, preview.projection.removed.length])}</p>
        {preview.projection.canonicalContent&&preview.projection.canonicalContent!==preview.content&&<section><p>{ui("Saved task text or status differs. Choose which version to keep.")}</p><details><summary>{ui("Saved task version")}</summary><pre>{preview.projection.canonicalContent}</pre></details><button disabled={busy} onClick={()=>setChoice(true)}>{ui("Keep document task edits")}</button><button disabled={busy} onClick={()=>changed(preview.projection.canonicalContent!)}>{ui("Use saved task text and status")}</button></section>}
        {Review&&<Review before={snapshot.content} after={preview.content} onAccept={content=>{if(content!==undefined&&content!==preview.content){changed(content);}else setAccepted(true);}} onReject={()=>{setPreview(undefined);setAccepted(false);}}/>}
        {!Review&&<pre aria-label={ui("Proposed Markdown")}>{preview.content}</pre>}
        <button disabled={busy||!accepted||!choice} onClick={()=>void perform(async()=>{try {await host.save({...write(),content:preview.content});} catch(error) {try {const fresh=await host.read(snapshot.path);if(current()&&fresh.pending)setSnapshot(fresh);} catch {} throw error;}if(current()){const storage=storageForAccount(scope),key=draftKey(snapshot),saved=storage.getItem(key);if(saved&&JSON.parse(saved).content===draft)storage.removeItem(key);await open(snapshot.path);await onSaved();}})}>{ui("Save changes")}</button>
      </section>}
      <nav aria-label={ui("Task lines")}>{snapshot.tasks.map(span=><button key={span.id} disabled={busy||dirty||snapshot.pending||!!preview} onClick={()=>setSelected(span.id)}>{ui("Line {0}: {1} · {2}", [span.line, span.task.text, taskStatusLabel(span.task.status)])}</button>)}</nav>
      {selected&&!dirty&&!preview&&!snapshot.pending&&!snapshot.projection.created.includes(selected)&&snapshot.projection.links[selected]&&<TaskDianeAction id={snapshot.projection.links[selected]}/>}
    </>}
  </section>;
}
