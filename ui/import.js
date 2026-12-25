import {roles,outline,buildProject} from "./team.js";
export function importProject(text){
    const raw = text.replace(/^\uFEFF/, '').replace(/\r\n/g,'\n');
    const meta = /^# Daybreak Studio( · Sample project)?\n\n([\s\S]+?)\n\n(Approved by founder|Pending founder approval)\n\n(?=## Project plan — Claude\n)/.exec(raw);
    if(!meta || !meta[2].trim() || meta[2].length>6000)
       throw new Error("Choose an original Daybreak Markdown export.");
    const p=buildProject(meta[2],!!meta[1]);
    let body=raw.slice(meta[0].length);
    const hdr = i=>"## "+outline[i][1]+" — "+roles[outline[i][0]]+"\n\n";
    let archived=body.indexOf("\n\n## Prior versions\n\n");
    if(archived>=0){
       const old=body.slice(archived+"\n\n## Prior versions\n\n".length);
       const matches=[...old.matchAll(/^### (Project plan|Research|Design|Build|Quality review) v(\d+)\n\n/gm)];
       matches.forEach((m,k)=>{
           const stage=outline.findIndex(o=>o[1]===m[1]);
           const answer=old.slice(m.index+m[0].length, matches[k+1]?.index??old.length).trimEnd();
           p.history.push({...p.tasks[stage],stage,answer,source:'Imported',rev:Math.max(0,Number(m[2])-1)});
           p.tasks[stage].rev=Math.max(p.tasks[stage].rev,Number(m[2]));
       });
       body=body.slice(0,archived);
    }
    const notes=body.indexOf("\n\n## Revision note\n\n");
    if(notes>=0){p.notes=body.slice(notes+"\n\n## Revision note\n\n".length);body=body.slice(0,notes);}
    for(let i=0;i<5;i++){
        if(!body.startsWith(hdr(i)))throw Error("The export is missing a Daybreak task heading.");
        body=body.slice(hdr(i).length);
        const src=body.indexOf("\n\n");
        if(src<0||src>180)throw Error("Invalid task source in this export.");
        const source=body.slice(0,src);
        body=body.slice(src+2);
        const end=i===4?body.length:body.indexOf("\n\n"+hdr(i+1));
        if(end<0||end>64000)throw Error("Check the task format and length in your export.");
        const answer=body.slice(0,end);
        p.tasks[i].source=answer?source:"";
        p.tasks[i].answer=answer;
        if(answer&&outline[i][2].some(j=>!p.tasks[j].answer))throw Error("The export is missing earlier work.");
        body=body.slice(end+2);
    }
    p.approved=!!p.tasks[4].answer && meta[3]==='Approved by founder';
    return p;
}
