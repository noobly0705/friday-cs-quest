import {skills,key} from './course.ts'
import {empty,type Progress,type Attempt} from './engine.ts'
const levelKeys=skills.flatMap(s=>s.lessons.map((_,i)=>key(s.id,i)))
const questionKeys=skills.flatMap(s=>s.lessons.flatMap((qs,i)=>qs.map((_,j)=>key(s.id,i)+':'+j)))
const asObject=(x:unknown):Record<string,unknown>=>x&&typeof x==='object'&&!Array.isArray(x)?x as Record<string,unknown>:{}
const dateOK=(v:unknown):v is string=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v))&&v>='2020-01-01'&&v<='2100-01-01'
const stamp=(x:unknown)=>typeof x==='number'&&Number.isFinite(x)&&x>=0&&x<=Date.now()+86400000?Math.floor(x):0
const first=(a:Attempt[])=>a.filter(v=>v.first).length
const correct=(a:Attempt[])=>a.filter(v=>v.correct).length
function best(a:Attempt[]|undefined,b:Attempt[]|undefined){if(!a)return b;if(!b)return a;return first(a)!==first(b)?first(a)>first(b)?a:b:correct(a)!==correct(b)?correct(a)>correct(b)?a:b:JSON.stringify(a)>=JSON.stringify(b)?a:b}
export function normalize(raw:unknown):Progress{
 const v=asObject(raw),p=empty(),passed=asObject(v.passed),ever=asObject(v.ever),skipped=asObject(v.skipped),results=asObject(v.results),wrong=asObject(v.wrong),reviewed=asObject(v.reviewed)
 for(const k of levelKeys){const x=results[k];if(Array.isArray(x)&&x.length===5&&x.every(a=>a&&typeof a.first==='boolean'&&typeof a.correct==='boolean'&&Number.isInteger(a.selected)&&a.selected>=0&&a.selected<=3)){p.results[k]=x.map(a=>({first:a.first&&a.correct,correct:a.correct,selected:a.selected}));if(first(p.results[k]!)>=4)p.passed[k]=true}if(passed[k]===true)p.passed[k]=true}
 for(const s of skills)if(skipped[s.id]===true)p.skipped[s.id]=true
 for(const k of questionKeys){if(ever[k]===true)p.ever[k]=true;const parts=k.split(':'),a=p.results[parts[0]+':'+parts[1]]?.[Number(parts[2])];if(a?.correct)p.ever[k]=true;const t=stamp(reviewed[k]);if(t)p.reviewed![k]=t;const w=asObject(wrong[k]);if(dateOK(w.due)&&typeof w.step==='number'&&Number.isInteger(w.step)&&w.step>=0&&w.step<=2){const old=stamp(w.updatedAt)||Math.max(1,Date.parse(w.due)-[1,3,7][w.step]!*86400000);if(old>(p.reviewed?.[k]??0))p.wrong[k]={due:w.due,step:w.step,updatedAt:old}}}
 p.dates=Array.isArray(v.dates)?[...new Set(v.dates.filter(dateOK))].sort().slice(-5000):[];p.xp=Object.keys(p.ever).length*10;return p
}
export function mergeProgress(left:unknown,right:unknown):Progress{
 const a=normalize(left),b=normalize(right),p=empty()
 for(const k of levelKeys){if(a.passed[k]||b.passed[k])p.passed[k]=true;const v=best(a.results[k],b.results[k]);if(v)p.results[k]=v}
 for(const s of skills)if(a.skipped[s.id]||b.skipped[s.id])p.skipped[s.id]=true
 for(const k of questionKeys){if(a.ever[k]||b.ever[k])p.ever[k]=true;const t=Math.max(a.reviewed?.[k]??0,b.reviewed?.[k]??0);if(t)p.reviewed![k]=t;const wa=a.wrong[k],wb=b.wrong[k];const w=!wa?wb:!wb?wa:(wa.updatedAt??0)!==(wb.updatedAt??0)?(wa.updatedAt??0)>(wb.updatedAt??0)?wa:wb:JSON.stringify(wa)>=JSON.stringify(wb)?wa:wb;if(w&&(w.updatedAt??0)>t)p.wrong[k]={...w}}
 p.xp=Object.keys(p.ever).length*10;p.dates=[...new Set([...a.dates,...b.dates])].sort().slice(-5000);return p
}
export const fingerprint=(p:unknown)=>JSON.stringify(normalize(p))
