// @vitest-environment happy-dom
import {act,createElement as h} from 'react';
import {createRoot} from 'react-dom/client';
import {afterEach,beforeEach,expect,it,vi} from 'vitest';
import {GoalsSidebar} from '../components/GoalsSidebar';

let host:HTMLDivElement,root:ReturnType<typeof createRoot>;
const goals=[{id:'g1',text:'Write the paper',done:false},{id:'g2',text:'Run the study',done:false}];
beforeEach(()=>{Object.assign(globalThis,{IS_REACT_ACT_ENVIRONMENT:true});vi.useFakeTimers();host=document.createElement('div');document.body.append(host);root=createRoot(host);});
afterEach(()=>{act(()=>root.unmount());host.remove();vi.useRealTimers();});
const button=(name:string)=>[...host.querySelectorAll('button')].find(b=>(b.getAttribute('aria-label')||b.textContent||'').trim()===name)!;
function render(onDeleteGoal:(c:string,id:string)=>void){act(()=>root.render(h(GoalsSidebar,{collapsed:false,targets:goals,recurring:[],onToggleCollapse(){},onAddGoal(){},onUpdateGoal(){},onDeleteGoal,onToggleGoal(){},onOpenProject(){}} as any)));}

it('hides a deleted project at once and Undo keeps it without saving a delete',()=>{
 const remove=vi.fn();render(remove);
 act(()=>button('Delete Write the paper').click());
 expect(host.textContent).not.toContain('Write the paper');
 expect(host.textContent).toContain('Project removed');
 act(()=>button('Undo').click());
 expect(host.textContent).toContain('Write the paper');
 act(()=>{vi.advanceTimersByTime(7000);});
 expect(remove).not.toHaveBeenCalled();
});

it('saves the delete when the receipt closes or the page is hidden',()=>{
 const remove=vi.fn();render(remove);
 act(()=>button('Delete Write the paper').click());
 act(()=>{vi.advanceTimersByTime(6000);});
 expect(remove).toHaveBeenCalledWith('targets','g1');
 act(()=>button('Delete Run the study').click());
 act(()=>{window.dispatchEvent(new Event('pagehide'));});
 expect(remove).toHaveBeenLastCalledWith('targets','g2');
});
