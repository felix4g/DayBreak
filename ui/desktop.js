const bridge=window.webkit?.messageHandlers?.daybreak
window.daybreakPost=async(action,params={})=>{
    if(!bridge)throw Error('Open the Daybreak app on your Mac.');
    return await bridge.postMessage({action,params});
};
window.daybreakStream=(event)=>{
    if(typeof window.daybreakOnStream==="function") window.daybreakOnStream(event);
};
if(!globalThis.crypto?.randomUUID){
    function newID(){let a=crypto.getRandomValues(new Uint8Array(16));a[6]=a[6]&15|64;a[8]=a[8]&63|128;
      return Array.from(a,(n,i)=>([4,6,8,10].includes(i)?'-':'')+n.toString(16).padStart(2,'0')).join('')}
    window.daybreakID=newID;
}else window.daybreakID=()=>crypto.randomUUID();
(async()=>{
  try{
    const state=await window.daybreakPost('load')
    window.daybreakState=state||{};
    await import('./app.js');
  }catch(e){
    const msg=document.createElement('div');
    msg.style.cssText='margin:8vh auto;width:min(520px,90%);font:16px/1.6 system-ui';
    msg.textContent='Daybreak could not open your workspace. '+String(e?.message||e);
    const reveal=document.createElement("button");
    reveal.textContent="Show Recovery in Finder";
    reveal.onclick=()=>window.daybreakPost("showRecovery").catch(()=>{reveal.textContent="Open ~/Library/Application Support/Daybreak/Recovery in Finder";});
    msg.appendChild(document.createElement("br"));msg.appendChild(reveal);
    document.body.replaceChildren(msg);
  }
})();
