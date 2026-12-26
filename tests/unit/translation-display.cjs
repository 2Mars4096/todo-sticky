const assert=require('node:assert/strict');
const load=require('../helpers/load-typescript.cjs');
const path=require('node:path');
const root=path.resolve(__dirname,'../..'), cache=new Map(), saved=new Map();
const globals={navigator:{languages:['en']},document:{documentElement:{}},window:{addEventListener(){}},localStorage:{getItem:k=>saved.get(k),setItem:(k,v)=>saved.set(k,v)}};
const moduleFor=name=>load(path.join(root,'web/src',name+'.ts'),{},globals,cache);
(async()=>{
 const locale=moduleFor('interfaceLocale'),display=moduleFor('syncDisplay'),journey=moduleFor('starFocusJourney'),names=moduleFor('starFocusLabels'),merge=moduleFor('syncMerge'),rows=moduleFor('syncConflicts');
 const issue={path:'/tasks/text/status',label:'Goals and routines · Status',local:'todo',cloud:'done'};
 const record={date:'2026-11-26',tasks:[{id:'text',text:'Goals and routines',status:'todo',subtasks:[],finish:{doneWhen:'Save {0}',by:'2026-11-27'}}]};
 const original=merge.canonical({issue,record}),leg=journey.getJourneyLeg(0),storedLeg=JSON.stringify(leg);
 const fingerprint=rows.conflictRows('day:2026-11-26',record)[0].fingerprint;
 for(const tag of Object.keys(locale.languages)) {
  await locale.chooseLanguage(tag);
  assert.equal(display.syncStageLabel('Reading cloud'),locale.ui('Reading cloud'));
  assert.equal(display.syncDetailLabel('Goals and routines'),locale.ui('Goals and routines'));
  assert.equal(display.mergeIssueDisplayLabel(issue,'day:2026-11-26'),'Goals and routines · '+locale.ui('Status'));
  assert.equal(display.mergeIssueDisplayLabel({path:'/tasks/text',label:'Status',local:{text:'Status'},cloud:null},'day:x'),'Status');
  assert.equal(display.displayMergeValue('Deleted'),'Deleted');
  assert.equal(display.displayMergeValue({text:'Save {0}',subtasks:[{text:'Goals'}]}),'Save {0}\nGoals');
  assert.equal(display.displayMergeValue('todo','status'),locale.ui('To do'));
  assert.equal(display.displayMergeValue(false,'done'),locale.ui('No'));
  assert.equal(display.syncFieldLabel('__proto__'),'__proto__');
  assert.equal(locale.taskStatusLabel('constructor'),'constructor');
  assert.equal(names.journeyStopLabel({code:'constructor',name:'User name'}),'User name');
  assert.equal(names.journeyStopLabel(leg.origin),locale.ui('Earth'));
  assert.equal(names.journeyStopLabel(leg.destination),locale.ui('Moon'));
  const catalog=tag==='en'?null:require(path.join(root,'phone/assets/interface',tag+'.json'));
  for(let index=0;index<leg.legCount;index++){
   const stop=journey.getJourneyLeg(index).destination;
   if(catalog)assert.ok(Object.prototype.hasOwnProperty.call(catalog,stop.name),`Untranslated fixed route name: ${tag}/${stop.name}`);
   assert.equal(names.journeyStopLabel(stop),locale.ui(stop.name));
  }
  assert.equal(JSON.stringify(leg),storedLeg);
  const rendered=rows.conflictRows('day:2026-11-26',record)[0];
  assert.equal(rendered.text,'Goals and routines');
  assert.equal(rendered.fingerprint,fingerprint);
  assert.ok(rendered.details.includes(locale.ui('Outcome: {0}',['Save {0}'])));
  assert.equal(merge.canonical({issue,record}),original,'Language changes cannot invalidate chosen-version fingerprints');
 }
 console.log('Passed ten-locale sync/merge/route labels with unchanged authored values, IDs and fingerprints');
})().catch(error=>{console.error(error);process.exitCode=1});
