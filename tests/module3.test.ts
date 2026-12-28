import {test} from 'node:test'
import assert from 'node:assert/strict'
import {skills,modules} from '../src/course.ts'
import {available,empty,finish,nextLesson,read,write} from '../src/engine.ts'
import {normalize,mergeProgress} from '../src/merge.ts'
const answers=(count=5)=>Array.from({length:5},(_,i)=>({first:i<count,correct:i<count,selected:i%3}))
const legacy=()=>{const p=empty();for(const s of skills.slice(0,6))for(let l=0;l<3;l++)finish(p,s.id,l,answers());return p}
test('v1.2 complete progress preserved, runtime course unlocks and gate remains 80%',()=>{
 const original=legacy(),p=normalize(original)
 assert.deepEqual(p,original);assert.equal(p.xp,900)
 assert.deepEqual(nextLesson(p),{s:'compiler-jit',l:0})
 assert(!available(empty(),'compiler-jit',0));assert(!available(p,'runtime-vm',0))
 finish(p,'compiler-jit',0,answers(3));assert(!available(p,'compiler-jit',1))
 finish(p,'compiler-jit',0,answers(4));assert(available(p,'compiler-jit',1))
 finish(p,'compiler-jit',1,answers());finish(p,'compiler-jit',2,answers())
 assert(available(p,'runtime-vm',0));assert(!available(p,'garbage-collection',0))
 const merged=mergeProgress(original,p);assert.equal(merged.xp,p.xp);assert(merged.passed['compiler-jit:2'])
 assert.deepEqual(nextLesson(merged),{s:'runtime-vm',l:0})
})
test('three device snapshots preserve distinct new lessons, skip semantics and wrong cards',()=>{
 const old=legacy(),a=normalize(old),b=normalize(old)
 finish(a,'compiler-jit',0,answers(4))
 b.skipped['compiler-jit']=true;finish(b,'runtime-vm',0,answers(3))
 let m=mergeProgress(a,b);m=mergeProgress(m,old)
 assert.equal(m.xp,970);assert(m.passed['compiler-jit:0']);assert(m.skipped['compiler-jit'])
 assert(!m.passed['runtime-vm:0']);assert(m.wrong['runtime-vm:0:3']);assert(m.wrong['compiler-jit:0:4'])
 const map=new Map<string,string>();const storage={getItem:(k:string)=>map.get(k)??null,setItem:(k:string,v:string)=>map.set(k,v)} as Storage
 write(storage,m);assert.deepEqual(normalize(read(storage)),m)
 assert.deepEqual(nextLesson(m),{s:'runtime-vm',l:0})
})
test('module 3 has 60 unique question stems, valid explanations and balanced correct option positions',()=>{
 const ids=modules[2]!.skills,qs=skills.filter(s=>ids.includes(s.id)).flatMap(s=>s.lessons.flat())
 assert.equal(qs.length,60);assert.equal(new Set(qs.map(q=>q.q)).size,60)
 for(let i=0;i<3;i++)assert(qs.filter(q=>q.answer===i).length>=15)
 for(const q of qs){assert.equal(q.options.length,3);assert(q.why.length>=8);assert(q.options[q.answer])}
})
