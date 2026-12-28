import {test} from 'node:test'
import assert from 'node:assert/strict'
import {skills,modules,totalLevels} from '../src/course.ts'
import {available,empty,finish,nextLesson} from '../src/engine.ts'
import {normalize,mergeProgress} from '../src/merge.ts'
const answers=(n=5)=>Array.from({length:5},(_,i)=>({first:i<n,correct:i<n,selected:0}))
test('course has ten unique skills in three modules and 150 valid questions',()=>{
 assert.equal(totalLevels,30)
 assert.equal(new Set(skills.map(s=>s.id)).size,10)
 assert.equal(modules.flatMap(m=>m.skills).length,10)
 assert.deepEqual(modules.map(m=>m.skills.length*3),[9,9,12])
 assert.deepEqual(modules.flatMap(m=>m.skills),skills.map(s=>s.id))
 let n=0;for(const s of skills){assert.equal(s.lessons.length,3);for(const l of s.lessons){assert.equal(l.length,5);for(const q of l){assert(q.answer>=0&&q.answer<q.options.length);assert.equal(new Set(q.options).size,q.options.length);assert(q.why.length>0);n++}}}
 assert.equal(n,150)
})
test('completed v1.1 learner opens module 2 without losing XP or prior history',()=>{
 const p=empty()
 for(const s of skills.slice(0,3))for(let l=0;l<3;l++)finish(p,s.id,l,answers())
 const legacy=structuredClone(p);const updated=normalize(legacy)
 assert.equal(updated.xp,450);assert.equal(Object.keys(updated.passed).length,9)
 assert.deepEqual(nextLesson(updated),{s:'http',l:0})
 assert(available(updated,'http',0));assert(!available(updated,'json-api',0));assert(!available(updated,'http',1))
 finish(updated,'http',0,answers(3));assert(!available(updated,'http',1));assert.equal(updated.xp,480)
 finish(updated,'http',0,answers(4));assert(available(updated,'http',1));assert.equal(updated.xp,490)
 const merged=mergeProgress(updated,legacy);assert(merged.passed['http:0']);assert.equal(merged.xp,490);assert.equal(Object.keys(merged.passed).length,10)
 assert.deepEqual(nextLesson(merged),{s:'http',l:1})
})
test('skipped foundational skill retains its status, not credited as a pass',()=>{
 const p=empty();for(const s of skills.slice(0,3))p.skipped[s.id]=true
 assert.deepEqual(nextLesson(p),{s:'http',l:0});assert.equal(p.xp,0);assert.equal(Object.keys(p.passed).length,0)
})
test('all 30 levels can complete in sequence; no phantom next lesson',()=>{
 const p=empty();for(const s of skills)for(let l=0;l<s.lessons.length;l++){assert.deepEqual(nextLesson(p),{s:s.id,l});finish(p,s.id,l,answers())}
 assert.equal(nextLesson(p),null);assert.equal(p.xp,1500);assert.equal(Object.keys(p.passed).length,30)
})
