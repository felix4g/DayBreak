const {JSDOM,VirtualConsole}=require('jsdom')
const fs=require('fs'),assert=require('node:assert/strict')
const html=fs.readFileSync('build/Daybreak.app/Contents/Resources/Office.html','utf8')
let cache={},exported='',orders=[],saved=[],oldfile='',testReply=false
const calls=async ({action,params})=>{
  switch(action){
   case 'load':return structuredClone(cache)
   case 'store':cache=structuredClone(params);saved.push(true);return {}
   case 'download':exported=params.value;return {}
   case 'import':return {body:oldfile}
   case 'status':return ['cli','manual','manual','cli'].map((mode,i)=>({mode:testReply?'cli':mode,label:'Test '+i}))
   case 'run':orders.push(params.seat);return {answer:orders.length===5?'PASS\nTest check':'record for stage '+orders.length}
   case 'copy':return {}
   default:throw new Error('Unexpected call: '+action)
  }
}
function run(){
  const logs = new VirtualConsole()
  logs.on('jsdomError', e=>{if(!e.message.includes('canvas')&&!e.message.includes('parse CSS')) console.error('jsdom',e.message)})
  const app=new JSDOM(html,{url:'about:blank',pretendToBeVisual:true,runScripts:'dangerously',virtualConsole:logs,beforeParse(w){
    w.webkit={messageHandlers:{daybreak:{postMessage:calls}}}
    w.HTMLDialogElement.prototype.showModal=function(){this.setAttribute('open','')}
    w.HTMLDialogElement.prototype.close=function(){this.removeAttribute('open')}
    w.HTMLCanvasElement.prototype.getContext=()=>null
    w.TextDecoder=TextDecoder;w.TextEncoder=TextEncoder;
    const old=w.setTimeout.bind(w)
    w.setTimeout=(fn,t,...args)=>old(fn,t===2300?2:t,...args)
  }})
  return app
}
let app;const doc=()=>app.window.document;const qs=sel=>doc().querySelector(sel)
function click(a,sel=''){let element=qs(sel+'[data-action="'+a+'"]');assert(element,'missing '+a);element.click()}
const wait=()=>new Promise(res=>setImmediate(res))
const wake=async()=>{for(let i=0;i<5;i++)await wait()}
;(async()=>{
app=run();await wake()
assert.equal(qs('h2').textContent,'Your team')
assert.equal(qs('.roster').children.length,4)
app.window.daybreakMenu('connect')
assert(qs('#modal').textContent.includes('Claude Code'))
assert(!qs('#modal').textContent.includes('Download for Mac'))
click('close')
click('example');await new Promise(res=>setTimeout(res,150));await wake()
assert(cache.projects[0].tasks.every(t=>t.answer))
click('approve')
click('export','#modal ');await wake()
assert(exported.includes('SenseSort'))
oldfile=exported
assert(cache.projects[0].approved)
app.window.close()
app=run();await wake()
assert(qs('#sidebar').textContent.includes('Approved'))
app.window.daybreakMenu('projects');click('import');await wake()
assert.equal(cache.projects.length,2)
assert(cache.projects[0].tasks[3].answer.includes('html'))
assert(cache.projects[0].approved)
console.log('PASS: bundled Mac UI, four desks, demo, approval, export, reload and import')
app.window.close()
testReply=true;app=run();await wake()
app.window.daybreakMenu('new')
qs('#brief').value='Build a mock study app'
click('assign');click('confirmRun');await wake()
assert.deepEqual(orders,[0,1,2,3,0])
assert(cache.projects[0].tasks.every(t=>t.answer))
assert.equal(cache.projects[0].approved,false)
assert(qs('#modal').textContent.includes('Review passed'))
click('redo','#modal ');qs('#edits').value='Use an orange title';click('confirmRedo')
assert.deepEqual(cache.projects[0].tasks.map(t=>!!t.answer),[true,true,true,false,false])
assert.equal(cache.projects[0].history.length,2)
click('export','#modal ');await wake();oldfile=exported
click('close')
app.window.daybreakMenu('projects');click('import');await wake()
assert.equal(cache.projects[0].history.length,2)
assert.equal(cache.projects[0].notes,'Use an orange title')
assert.equal(cache.projects.length,4)
assert(!cache.projects[0].tasks[3].answer)
console.log('PASS: simulated CLI replies, parallel steps, build, review, revisions, prior versions and partial import')
app.window.close()
testReply=false;orders=[];app=run();await wake()
app.window.daybreakMenu('new')
qs('#brief').value='Design a local coding challenge'
click('assign');click('confirmRun');await wake()
assert.deepEqual(orders,[0])
for (let stage of [1,2]) {
  const tab=qs('[data-action="task"][data-v="'+stage+'"]')
  assert(tab,'Manual handoff missing')
  tab.click()
  assert(qs('#response'))
  qs('#response').value='Example reply '+stage
  click('accept');await wake()
}
assert.deepEqual(orders,[0,3,0])
assert(cache.projects[0].tasks.every(t=>t.answer))
assert.equal(cache.projects[0].approved,false)
console.log('PASS: two signed-in CLI stand-ins + Grok Bot and Muse manual replies through final review')
app.window.close()
})().catch(e=>{console.error(e);if(app) console.error(qs('body').textContent.trim().slice(0,850));process.exit(1)})
