import {readFile,writeFile,readdir,mkdir,cp,rm} from 'node:fs/promises'
import {build} from 'esbuild'
import {resolve,join} from 'node:path'
const root=resolve('dist/client'),assets={}
async function scan(dir,base=''){for(const name of await readdir(dir,{withFileTypes:true})){const path=join(dir,name.name),key=base+'/'+name.name;if(name.isDirectory())await scan(path,key);else{const type=name.name.endsWith('.html')?'text/html; charset=utf-8':name.name.endsWith('.js')?'application/javascript; charset=utf-8':name.name.endsWith('.css')?'text/css; charset=utf-8':'text/plain; charset=utf-8';assets[key]={type,body:await readFile(path,'utf8')}}}}
await scan(root)
const generated='worker/assets.generated.ts'
try{await writeFile(generated,'export const assets:Record<string,{type:string;body:string}>='+JSON.stringify(assets)+'\n');await mkdir('dist/server',{recursive:true});await build({entryPoints:['worker/index.ts'],outfile:'dist/server/index.js',bundle:true,format:'esm',platform:'neutral',target:'es2022',minify:true});await mkdir('dist/.openai',{recursive:true});try{await cp('.openai/hosting.json','dist/.openai/hosting.json')}catch(e){if(e.code!=='ENOENT')throw e}await cp('drizzle','dist/drizzle',{recursive:true})}finally{await rm(generated,{force:true})}
console.log('Worker artifact built')
