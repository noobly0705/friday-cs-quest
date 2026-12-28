import {test} from 'node:test'
import assert from 'node:assert/strict'
import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import {empty,finish,reviewResult} from '../src/engine.ts'
import {mergeProgress,fingerprint} from '../src/merge.ts'
import {progressAPI,type DB} from '../worker/api.ts'
const answers=(n=5)=>Array.from({length:5},(_,i)=>({first:i<n,correct:i<n,selected:0}))
function mockDB():DB{const db=new DatabaseSync(':memory:');db.exec(readFileSync('drizzle/0000_learning_progress.sql','utf8'));return {prepare(sql){const stmt=db.prepare(sql);const api={bind(...args:unknown[]){return {...api,async first<T>(){return (stmt.get(...args as never[])??null) as T|null},async run(){return {meta:{changes:Number(stmt.run(...args as never[]).changes)}}}}},async first<T>(){return (stmt.get()??null) as T|null},async run(){return {meta:{changes:Number(stmt.run().changes)}}}};return api}}}
const req=(id:string|null,body?:unknown)=>new Request('https://example.test/api/progress',{method:body?'POST':'GET',headers:{...(id?{'oai-authenticated-user-id':id}:{}),...(body?{'content-type':'application/json'}:{})},body:body?JSON.stringify({progress:body}):undefined})
test('two simulated devices sync with authenticated user; no double XP or loss',async()=>{const db=mockDB(),a=empty(),b=empty();finish(a,'types',0,answers(4));let r=await progressAPI(req('test-user',a),db);assert.equal(r.status,200);const data=await r.json();assert.equal(data.progress.xp,40);const get=await(await progressAPI(req('test-user'),db)).json();assert(get.progress.passed['types:0']);assert.equal(get.progress.xp,40);const current=mergeProgress(b,get.progress);finish(current,'types',1,answers());const stale=empty();finish(stale,'types',0,answers());const replies=await Promise.all([progressAPI(req('test-user',current),db),progressAPI(req('test-user',stale),db)]);assert(replies.every(x=>x.status===200));const merged=await(await progressAPI(req('test-user'),db)).json();assert.equal(merged.progress.xp,100);assert(merged.progress.passed['types:1']);const duplicate=await(await progressAPI(req('test-user',current),db)).json();assert.equal(duplicate.progress.xp,100);assert.equal((await(await progressAPI(req('other'),db)).json()).progress.xp,0)})
test('unauthenticated requests cannot read or write; cross-origin rejected',async()=>{const db=mockDB();assert.equal((await progressAPI(req(null),db)).status,401);assert.equal((await progressAPI(req(null,empty()),db)).status,401);const evil=new Request('https://example.test/api/progress',{method:'POST',headers:{'oai-authenticated-user-id':'x','origin':'https://evil.test','content-type':'application/json'},body:JSON.stringify({progress:empty()})});assert.equal((await progressAPI(evil,db)).status,403)})
test('cleared review tombstone prevents old offline snapshot resurrection',()=>{const a=empty();finish(a,'types',0,answers(4));const stale=structuredClone(a);for(let i=0;i<3;i++)reviewResult(a,'types:0:4',true);assert(!a.wrong['types:0:4']);const result=mergeProgress(a,stale);assert(!result.wrong['types:0:4']);assert.equal(fingerprint(mergeProgress(a,stale)),fingerprint(mergeProgress(stale,a)))})
test('legacy local progress imports once and preserves progress after offline retry',()=>{const a=empty();finish(a,'types',0,answers(4));const old=JSON.parse(JSON.stringify(a));delete old.reviewed;delete old.wrong['types:0:4'].updatedAt;const b=mergeProgress(empty(),old);assert(b.passed['types:0']);assert.equal(b.xp,40);assert.equal(fingerprint(mergeProgress(b,old)),fingerprint(b));assert(b.wrong['types:0:4'])})
test('module 3 cloud progress survives refresh and concurrent stale snapshots from three devices',async()=>{
 const db=mockDB(),p=empty()
 for(const id of ['types','logic','collections','http','json-api','request-flow'])for(let l=0;l<3;l++)finish(p,id,l,answers())
 const original=structuredClone(p)
 let r=await progressAPI(req('runtime-test',p),db);assert.equal(r.status,200)
 const a=(await(await progressAPI(req('runtime-test'),db)).json()).progress
 finish(a,'compiler-jit',0,answers(4));r=await progressAPI(req('runtime-test',a),db);assert.equal(r.status,200)
 const b=(await(await progressAPI(req('runtime-test'),db)).json()).progress
 assert(b.passed['compiler-jit:0']);finish(b,'compiler-jit',1,answers())
 const replies=await Promise.all([progressAPI(req('runtime-test',b),db),progressAPI(req('runtime-test',original),db),progressAPI(req('runtime-test',a),db)])
 assert(replies.every(x=>x.status===200))
 const c=(await(await progressAPI(req('runtime-test'),db)).json()).progress
 assert.equal(c.xp,990);assert(c.passed['compiler-jit:1']);assert(c.wrong['compiler-jit:0:4'])
 assert.equal((await(await progressAPI(req('another-user'),db)).json()).progress.xp,0)
})
