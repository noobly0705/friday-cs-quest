import {progressAPI,type DB} from './api.ts'
import {assets} from './assets.generated.ts'
export default {async fetch(request:Request,env:{DB:DB}){
 const url=new URL(request.url)
 if(url.pathname==='/api/progress')return progressAPI(request,env.DB)
 if(request.method!=='GET'&&request.method!=='HEAD')return new Response('Method not allowed',{status:405})
 const path=url.pathname==='/'?'/index.html':url.pathname
 const asset=assets[path];if(!asset)return new Response('Not found',{status:404})
 return new Response(request.method==='HEAD'?null:asset.body,{headers:{'content-type':asset.type,'cache-control':path.startsWith('/assets/')?'public, max-age=31536000, immutable':'no-cache','x-content-type-options':'nosniff','referrer-policy':'no-referrer'}})
}}
