import {empty} from '../src/engine.ts'
import {mergeProgress,fingerprint,normalize} from '../src/merge.ts'
type Row={version:number;progress_json:string;updated_at:string}
type Statement={bind(...args:unknown[]):Statement;first<T>():Promise<T|null>;run():Promise<{meta:{changes?:number}}> }
export type DB={prepare(sql:string):Statement}
const json=(data:unknown,status=200)=>new Response(JSON.stringify(data),{status,headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff'}})
async function getRow(db:DB,id:string){return db.prepare('SELECT version, progress_json, updated_at FROM learning_progress WHERE user_id = ?').bind(id).first<Row>()}
export async function progressAPI(request:Request,db:DB):Promise<Response>{
 const id=request.headers.get('oai-authenticated-user-id');if(!id)return json({error:'需要登录'},401)
 try{
 if(request.method==='GET'){const row=await getRow(db,id);return json({progress:row?normalize(JSON.parse(row.progress_json)):empty(),version:row?.version??0,updatedAt:row?.updated_at??null})}
 if(request.method!=='POST')return json({error:'method not allowed'},405)
 const origin=request.headers.get('origin');if(origin&&origin!==new URL(request.url).origin)return json({error:'origin not allowed'},403)
 if(!request.headers.get('content-type')?.includes('application/json'))return json({error:'JSON required'},415)
 const body=await request.text();if(body.length>150000)return json({error:'request too large'},413)
 let content:unknown;try{content=JSON.parse(body)}catch{return json({error:'invalid JSON'},400)}
 if(!content||typeof content!=='object'||!('progress' in content))return json({error:'progress required'},400)
 const local=normalize(content.progress)
 for(let i=0;i<8;i++){
  const row=await getRow(db,id),server=row?normalize(JSON.parse(row.progress_json)):empty(),merged=mergeProgress(server,local)
  const value=JSON.stringify(merged),now=new Date().toISOString()
  if(row&&fingerprint(merged)===fingerprint(server))return json({progress:server,version:row.version,updatedAt:row.updated_at})
  const write=row?await db.prepare('UPDATE learning_progress SET progress_json = ?, version = version + 1, updated_at = ? WHERE user_id = ? AND version = ?').bind(value,now,id,row.version).run():await db.prepare('INSERT OR IGNORE INTO learning_progress (user_id, version, progress_json, updated_at) VALUES (?,1,?,?)').bind(id,value,now).run()
  if(write.meta.changes===1)return json({progress:merged,version:(row?.version??0)+1,updatedAt:now})
 }
 return json({error:'concurrent update, retry'},409)
 }catch(e){console.error('progress API failure',e instanceof Error?e.message:'unknown');return json({error:'同步暂时不可用'},503)}
}
