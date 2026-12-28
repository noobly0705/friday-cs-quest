import {skills,key} from './course.ts'
export type Attempt={first:boolean;correct:boolean;selected:number;due?:string}
export type Progress={passed:Record<string,boolean>;ever:Record<string,boolean>;skipped:Record<string,boolean>;results:Record<string,Attempt[]>;xp:number;dates:string[];wrong:Record<string,{due:string;step:number;updatedAt?:number}>;reviewed?:Record<string,number>}
export const empty=():Progress=>({passed:{},ever:{},skipped:{},results:{},xp:0,dates:[],wrong:{},reviewed:{}})
export const day=(d=new Date())=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Shanghai',year:'numeric',month:'2-digit',day:'2-digit'}).format(d)
export const later=(days:number)=>day(new Date(Date.now()+days*86400000))
export function available(p:Progress,s:string,l:number){const a=skills.find(x=>x.id===s);if(!a)return false;return a.pre.every(x=>p.passed[key(x,2)]||p.skipped[x])&&(l===0||p.passed[key(s,l-1)]||p.skipped[s])}
export function nextLesson(p:Progress){for(const s of skills){for(let l=0;l<s.lessons.length;l++){if(!p.passed[key(s.id,l)]&&!p.skipped[s.id]&&available(p,s.id,l))return {s:s.id,l}}}return null}
export function finish(p:Progress,s:string,l:number,answers:Attempt[]){const k=key(s,l);if(!available(p,s,l))throw Error('locked');const q=skills.find(x=>x.id===s)!.lessons[l];if(answers.length!==q.length)throw Error('incomplete');p.results[k]=answers.map(x=>({...x}));const first=answers.filter(x=>x.first).length;answers.forEach((a,i)=>{const id=k+':'+i;if(a.correct&&!p.ever[id]){p.ever[id]=true;p.xp+=10}if(!a.first)p.wrong[id]={due:later(1),step:0,updatedAt:Math.max(Date.now(),(p.reviewed?.[id]??0)+1,(p.wrong[id]?.updatedAt??0)+1)}});if(first/q.length>=.8)p.passed[k]=true;if(!p.dates.includes(day()))p.dates.push(day());return first}
export function streak(p:Progress){let n=0;let d=new Date();if(!p.dates.includes(day(d)))d=new Date(d.getTime()-86400000);while(p.dates.includes(day(d))){n++;d=new Date(d.getTime()-86400000)}return n}
export function read(storage:Storage):Progress{try{const p=JSON.parse(storage.getItem('friday.quest.v1')||'null');return p&&p.passed&&p.results&&p.wrong&&Array.isArray(p.dates)?p:empty()}catch{return empty()}}
export function write(storage:Storage,p:Progress){storage.setItem('friday.quest.v1',JSON.stringify(p))}

export function reviewResult(p:Progress,id:string,correct:boolean){const w=p.wrong[id];if(!w)return;const stamp=Math.max(Date.now(),(w.updatedAt??0)+1,(p.reviewed?.[id]??0)+1);if(correct){if(w.step>=2){delete p.wrong[id];(p.reviewed??={})[id]=stamp}else{w.due=later([3,7][w.step]!);w.step++;w.updatedAt=stamp}}else{w.due=later(1);w.updatedAt=stamp}}
