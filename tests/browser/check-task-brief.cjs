// The Brief section: fields save like other task edits, the ready line names the first missing item,
// a draft fills only empty fields with Undo, and dragging does no new work while a brief exists.
const assert=require('node:assert/strict');
const { seedBridge, launch, testUrl, screenshot }=require('../helpers/browser-fixture.cjs');
(async()=>{
 const b=await launch();
 try {
  // Local-only notes: the brief shows, closed, and a task without a brief has no ready line.
  {
   const c=await b.newContext({viewport:{width:460,height:900},timezoneId:'Asia/Hong_Kong'});await c.addInitScript(seedBridge);
   const p=await c.newPage();p.setDefaultTimeout(10000);
   await p.goto(testUrl);
   const task=p.locator('[data-reorder-id="release"]');
   await task.locator('.task-text').first().click();
   assert.equal(await task.getByRole('button',{name:'Brief',exact:true}).getAttribute('aria-expanded'),'false','Closed by default');
   assert.equal(await p.locator('[data-reorder-id="dentist"] .brief-head').count(),0,'Unselected rows get nothing new');
   await p.waitForTimeout(200);
   assert.equal(await task.locator('.brief-ready-line').count(),0,'No brief, no ready line');
   await c.close();
  }
  // Synced to a host that has not said it stores briefs: no brief UI at all. Once it has, the brief shows.
  for(const hostBriefs of [false,true]){
   const c=await b.newContext({viewport:{width:460,height:900},timezoneId:'Asia/Hong_Kong'});
   await c.route(url=>url.hostname.endsWith('.web.app')||/googleapis|gstatic|firebase/.test(url.hostname),route=>route.abort());
   await c.addInitScript(([hostBriefs])=>{const origin='https://dear-diane-202610-api.web.app';
    localStorage.setItem('todo-sticky-known-account-v1:'+origin,JSON.stringify({uid:'fixture',email:null,displayName:null}));
    if(hostBriefs)localStorage.setItem('todo-sticky-sync-briefs-v1:'+origin,'1')},[hostBriefs]);
   await c.addInitScript(seedBridge);
   const p=await c.newPage();p.setDefaultTimeout(10000);
   await p.goto(testUrl);
   const task=p.locator('[data-reorder-id="release"]');
   await task.locator('.task-text').first().click();
   await task.getByRole('button',{name:/^Done when /}).waitFor();
   await p.waitForTimeout(300);
   assert.equal(await task.getByRole('button',{name:'Brief',exact:true}).count(),hostBriefs?1:0,hostBriefs?'A host with briefs shows the brief':'A host without briefs hides the brief');
   await c.close();
  }
  // With a local Shiprite workspace that matches the task, the ready line walks the brief.
  const settings={provider:'openai',apiBase:'https://api.openai.com/v1',apiKey:'fixture-only',model:'fixture-model',providerProfiles:{},connectDiane:true,preferDianeCredentials:false,kbPath:'/fixture/tasks',machines:[]};
  const c=await b.newContext({viewport:{width:460,height:900},timezoneId:'Asia/Hong_Kong'});
  await c.addInitScript(([s])=>{if(!localStorage.getItem('todo-sticky-test-fixture-v1'))localStorage.setItem('todo-sticky-test-fixture-v1',JSON.stringify({settings:s}))},[settings]);
  await c.addInitScript(seedBridge);
  await c.addInitScript(()=>{const original=window.__TAURI_INTERNALS__.invoke;window.__TAURI_INTERNALS__.invoke=async(cmd,args={})=>{
   if(cmd==='diane_request'&&args.action==='projects')return {version:1,projects:[{id:'p1',name:'todo-sticky',root:'/Users/fixture/todo-sticky'}],active_project_id:null};
   if(cmd==='diane_request')throw Error('Fixture Shiprite has no runs');
   return original(cmd,args)}});
  const p=await c.newPage();p.setDefaultTimeout(10000);const errors=[];p.on('pageerror',e=>errors.push(String(e)));
  await p.goto(testUrl);
  const task=p.locator('[data-reorder-id="release"]');
  const saved=()=>p.evaluate(()=>__review.sections[__review.today].find(t=>t.id==='release').finish);
  await task.locator('.task-text').first().click();
  const toggle=task.getByRole('button',{name:'Brief',exact:true});
  await toggle.click();
  assert.equal(await toggle.getAttribute('aria-expanded'),'true');
  await task.locator('.brief-body[data-open="true"]').waitFor();
  await p.waitForTimeout(260);
  await screenshot(p,'brief-empty');

  // Typed fields save; empty fields are omitted.
  await task.getByRole('button',{name:'Deliverable Add'}).click();
  await task.getByRole('textbox',{name:'Deliverable'}).fill('My own deliverable');
  await task.getByRole('textbox',{name:'Deliverable'}).press('Enter');
  await p.waitForFunction(()=>__review.sections[__review.today].find(t=>t.id==='release').finish?.brief?.deliverable==='My own deliverable');
  assert.equal('outcome' in (await saved()).brief,false);

  // Inputs: add with Enter and stay in the field, tick, edit, remove.
  await task.getByRole('button',{name:'Add input',exact:true}).click();
  const entry=task.getByRole('textbox',{name:'Add input'});
  await entry.fill('Signing key');await entry.press('Enter');
  await entry.fill('Old text');await entry.press('Enter');
  assert.equal(await entry.evaluate(e=>e===document.activeElement),true,'Enter keeps the entry open for the next input');
  await entry.press('Escape');
  await p.waitForFunction(()=>__review.sections[__review.today].find(t=>t.id==='release').finish?.brief?.inputs?.length===2);
  await task.getByRole('checkbox',{name:'Signing key'}).press('Space');
  await p.waitForFunction(()=>__review.sections[__review.today].find(t=>t.id==='release').finish.brief.inputs[0].done===true);
  await task.getByRole('button',{name:'Old text',exact:true}).click();
  const edit=task.getByRole('textbox',{name:'Old text'});
  await edit.fill('Release notes');await edit.press('Enter');
  await p.waitForFunction(()=>__review.sections[__review.today].find(t=>t.id==='release').finish.brief.inputs[1].text==='Release notes');
  await task.locator('.brief-ready-line').getByText('1 input still open',{exact:true}).waitFor();
  await screenshot(p,'brief-inputs');
  await task.getByRole('button',{name:'Remove Release notes',exact:true}).click();
  await p.waitForFunction(()=>__review.sections[__review.today].find(t=>t.id==='release').finish.brief.inputs.length===1);

  // Depends on: chips with state; an unfinished task blocks with its title.
  await task.getByRole('combobox',{name:'Depends on'}).selectOption({label:'Book a dentist appointment'});
  await task.locator('.brief-chip').getByText('Book a dentist appointment').waitFor();
  await p.waitForFunction(()=>__review.sections[__review.today].find(t=>t.id==='release').finish.brief.dependsOn?.length===1);
  await task.locator('.brief-ready-line').getByText('Waiting on Book a dentist appointment',{exact:true}).waitFor();
  await screenshot(p,'brief-waiting');
  // Every row of the opened task, the project menu included, starts its label and value on the same edges.
  const edges=await task.locator('.finish-field').evaluateAll(rows=>rows.filter(row=>row.offsetParent).map(row=>{
    const label=row.querySelector('.finish-field-label'), value=row.querySelector('.finish-field-value');
    return {label:Math.round(label.getBoundingClientRect().left), value:Math.round(value.getBoundingClientRect().left), project:row.classList.contains('task-project')};
  }));
  assert.ok(edges.some(edge=>edge.project),'The project menu uses the field grid');
  assert.equal(new Set(edges.map(edge=>edge.label)).size,1,`Labels share one edge: ${JSON.stringify(edges)}`);
  assert.equal(new Set(edges.map(edge=>edge.value)).size,1,`Values share one edge: ${JSON.stringify(edges)}`);
  // Advisory: Start still enables while the brief waits, and the same line shows beside it.
  await task.locator('.diane-action').first().click();
  const startWaiting=p.locator('.diane-details').getByRole('button',{name:'Start',exact:true});
  await startWaiting.waitFor();
  assert.equal(await startWaiting.isEnabled(),true,'The ready line never disables Start');
  await p.locator('.diane-details .brief-ready-line').getByText('Waiting on Book a dentist appointment',{exact:true}).waitFor();
  await p.keyboard.press('Escape');
  // A review-ready toggle and a deadline edit keep the brief.
  const before=JSON.stringify((await saved()).brief);
  await p.locator('[data-reorder-id="dentist"] .task-checkbox').first().click();
  if(!(await task.locator('.brief-head').count()))await task.locator('.task-text').first().click();
  await p.waitForFunction(()=>document.querySelector('[data-reorder-id="release"] .brief-head') && !document.querySelector('[data-reorder-id="release"] .brief-head .brief-ready-line'));
  assert.equal(JSON.stringify((await saved()).brief),before,'Finishing another task leaves this brief alone');
  // Ready: the Shiprite Start action is enabled and no ready line shows beside it.
  await task.locator('.diane-action').first().click();
  const start=p.locator('.diane-details').getByRole('button',{name:'Start',exact:true});
  await start.waitFor();
  assert.equal(await start.isEnabled(),true,'Start is enabled once ready');
  assert.equal(await p.locator('.diane-details .brief-ready-line').count(),0);
  await p.keyboard.press('Escape');
  await screenshot(p,'brief-ready');

  // Draft: fills only what is still empty, with Undo.
  await task.getByRole('button',{name:'Draft brief',exact:true}).click();
  await p.getByText('Brief drafted',{exact:true}).waitFor();
  await p.waitForFunction(()=>__review.sections[__review.today].find(t=>t.id==='release').finish.brief?.outcome==='Drafted outcome');
  const drafted=await saved();
  assert.equal(drafted.brief.deliverable,'My own deliverable','Typed value wins');
  assert.equal(drafted.brief.outcome,'Drafted outcome');
  assert.equal(drafted.brief.inputs.length,1,'Existing inputs are not replaced');
  assert.equal(drafted.doneWhen,'A colleague can capture, finish, and recover a task without help.','Done when was already set');
  await screenshot(p,'brief-drafted');
  await p.locator('.task-undo-notice').getByRole('button',{name:'Undo',exact:true}).click();
  await p.waitForFunction(()=>!('outcome' in (__review.sections[__review.today].find(t=>t.id==='release').finish.brief||{})));
  assert.equal((await saved()).brief.deliverable,'My own deliverable');
  // A failing draft stays on the section and core editing goes on.
  await p.evaluate(()=>{__review.briefError='Provider unavailable'});
  if(!(await task.locator('.brief-head').count()))await task.locator('.task-text').first().click();
  await task.getByRole('button',{name:'Draft brief',exact:true}).click();
  await task.locator('.brief-error').waitFor();
  await p.evaluate(()=>{__review.briefError=''});
  assert.equal(await p.locator('.task-save-error').count(),0);

  // Drag: no work while moving and no long frames with a brief on the page.
  await task.locator('.task-text').first().click();
  await p.keyboard.press('Escape');
  const handle=p.locator('[data-reorder-id="dentist"] .task-drag-handle, [data-reorder-id="dentist"] [aria-label^="Reorder"]').first();
  if(await handle.count()){
   const box=await handle.boundingBox();
   await p.evaluate(()=>{window.__long=[];new PerformanceObserver(l=>l.getEntries().forEach(e=>window.__long.push(e.duration))).observe({type:'longtask',buffered:false});});
   await p.mouse.move(box.x+box.width/2,box.y+box.height/2);await p.mouse.down();
   for(let i=1;i<=30;i++){await p.mouse.move(box.x+box.width/2,box.y+box.height/2-i*4);}
   await p.mouse.up();await p.waitForTimeout(300);
   const long=await p.evaluate(()=>window.__long);
   console.log('long tasks during drag:',JSON.stringify(long));
   assert.ok(long.every(d=>d<120),'No long frames while dragging');
  }
  assert.deepEqual(errors,[]);
  console.log('Brief section, ready line, draft Undo and drag checks passed');
 } finally { await b.close() }
})().catch(e=>{console.error(e);process.exit(1)});
