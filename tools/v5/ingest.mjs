import {readFile,readdir,stat,realpath} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {join,relative,sep} from 'node:path';
export async function ingest(directory,inventory,{allowFixtures=false}={}){
 const sources=Object.create(null),files=[],errors=[];if(!directory)return {sources,files,errors};
 const root=await realpath(directory),todo=[root],known=new Map(inventory.records.map(r=>[r.url,r]));let visited=0,total=0;
 while(todo.length){const dir=todo.pop();for(const e of await readdir(dir,{withFileTypes:true})){
  if(++visited>10000)throw Error('traversal limit');const p=join(dir,e.name);if(e.isSymbolicLink())continue;if(e.isDirectory()){todo.push(p);continue}
  if(!e.isFile()||!/\.(?:m?js|css|map)$/.test(e.name))continue;
  const id=relative(root,p).split(sep).join('/'),s=await stat(p);if(s.size>12*1024*1024||total+s.size>128*1024*1024){errors.push({id,error:'size limit'});continue}
  const b=await readFile(p);total+=b.length;const sha256=createHash('sha256').update(b).digest('hex'),r=known.get('https://snew.ai/'+id),verified=r?.status===200&&r.sha256===sha256;
  files.push({id,bytes:b.length,sha256,verified,status:verified?'VERIFIED_HISTORICAL':allowFixtures?'SYNTHETIC_INPUT':'QUARANTINED_UNVERIFIED'});
  if((verified||allowFixtures)&&/\.m?js$/.test(id))sources[id]=b.toString('utf8')
 }}
 return {sources,files,errors}
}
