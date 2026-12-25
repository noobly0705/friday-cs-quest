import type {Plugin} from 'vite'
import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import {progressAPI,type DB} from '../worker/api.ts'
/** Development-only test identity and in-memory database. Never included in the deployed Worker. */
export function localSyncDev():Plugin{
 return {name:'local-sync-dev',apply:'serve',configureServer(server){
  const sqlite=new DatabaseSync(':memory:');sqlite.exec(readFileSync(new URL('../drizzle/0000_learning_progress.sql',import.meta.url),'utf8'))
  const db:DB={prepare(sql){const stmt=sqlite.prepare(sql);const make=(args:unknown[]=[]):ReturnType<DB['prepare']>=>({bind(...a){return make(a)},async first<T>(){return (stmt.get(...args as never[])??null) as T|null},async run(){return {meta:{changes:Number(stmt.run(...args as never[]).changes)}}}});return make()}}
  server.middlewares.use('/api/progress',async(req,res)=>{
   try{let body='';for await(const chunk of req)body+=chunk.toString();const headers=new Headers({'oai-authenticated-user-id':'dev-only-synthetic','content-type':'application/json'});const method=req.method??'GET';const result=await progressAPI(new Request('http://local.test/api/progress',{method,headers,body:method==='POST'?body:undefined}),db);res.statusCode=result.status;res.setHeader('content-type','application/json');res.setHeader('cache-control','no-store');res.end(await result.text())}catch{res.statusCode=500;res.end('development mock failed')}
  })
 }}
}
