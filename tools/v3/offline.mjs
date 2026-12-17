import {readFile,readdir,writeFile,mkdir,realpath,stat} from 'node:fs/promises';
import {resolve,relative,join,sep} from 'node:path';
import {createHash} from 'node:crypto';
import {moduleInfo,resolveExport,targetOf} from './symbols.mjs';
import {analyzeCSS,analyzeMap} from '../v2/analyze.mjs';
const readJson=p=>readFile(p,'utf8').then(JSON.parse);
const hash=b=>createHash('sha256').update(b).digest('hex');
const snap=await readJson('evidence/v3/entry-snapshot.json'),v1=await readJson('evidence/v1/inventory.json'),v2=await readJson('evidence/v2/summary.json'),lock=await readJson('package-lock.json');
const inventory=new Map(v1.records.map(r=>[r.url,r]));
const targets=snap.imports.map(i=>{const r=inventory.get(i.target);return {...i,observedV1:r?.status===200,bytes:r?.bytes??null,sha256:r?.sha256??null,bodyAvailable:false,semanticResolution:'HOLD'}});
const result={mode:'offline',historical:{js:v1.records.filter(r=>r.status===200&&!r.error&&/\.m?js$/.test(r.url)).length,css:v1.records.filter(r=>r.status===200&&!r.error&&/\.css$/.test(r.url)).length,lockEntries:Object.keys(lock.packages).length,entryHashMatches:snap.entrySha256===inventory.get(snap.entry)?.sha256,edgeCounts:{v1:v1.candidate_edges.length,v2:v2.uniqueTypedEdges}},entry:{exports:snap.exports.length,uniqueExports:new Set(snap.exports.map(x=>x.exported)).size,dynamicSites:targets.length,uniqueTargets:new Set(targets.map(x=>x.target)).size,sitesCorroboratedV1:targets.filter(x=>x.observedV1).length,semanticNamesResolved:0,...snap.metrics},targets,local:{supplied:false,files:[],modules:{},styles:{},maps:{},bindings:[],errors:[]},productionStatus:'BLOCKED: previous HTTP 403; no network requests'};
const input=process.argv[2];
if(input){
 const root=await realpath(input);if(!(await stat(root)).isDirectory())throw Error('input must be a directory');
 result.local.supplied=true;const todo=[root];let visited=0,total=0;
 while(todo.length){const dir=todo.pop();for(const e of await readdir(dir,{withFileTypes:true})){
   if(++visited>10000)throw Error('directory traversal limit');
   const p=join(dir,e.name);if(e.isSymbolicLink())continue;if(e.isDirectory()){todo.push(p);continue}
   if(!e.isFile()||!/\.(?:m?js|css|map)$/.test(e.name))continue;
   const id=relative(root,p).split(sep).join('/');const info=await stat(p);if(info.size>12*1024*1024||total+info.size>128*1024*1024){result.local.errors.push({id,error:'size limit'});continue}
   const b=await readFile(p);total+=b.length;const sha256=hash(b);const observed=v1.records.find(r=>r.url===('https://snew.ai/'+id)&&r.sha256===sha256);result.local.files.push({id,bytes:b.length,sha256,verifiedHistoricalBytes:!!observed});
   try{if(id.endsWith('.map'))result.local.maps[id]=analyzeMap(b.toString('utf8'));else if(id.endsWith('.css'))result.local.styles[id]=analyzeCSS(b.toString('utf8'));else result.local.modules[id]=moduleInfo(id,b.toString('utf8'))}catch(e){result.local.errors.push({id,error:e.name,line:e.loc?.line,column:e.loc?.column})}
 }}
 for(const [id,m] of Object.entries(result.local.modules))for(const [local,b] of Object.entries(m.imports)){const target=targetOf(id,b.source);result.local.bindings.push({id,local,imported:b.imported,resolution:target?resolveExport(result.local.modules,target,b.imported):{status:'EXTERNAL_OR_UNSUPPORTED'}})}
}
await mkdir('evidence/v3/generated',{recursive:true});await writeFile('evidence/v3/generated/offline-report.json',JSON.stringify(result,null,2)+'\n');
console.log('V3_SUMMARY '+JSON.stringify({historical:result.historical,entry:result.entry,localFiles:result.local.files.length,localModules:Object.keys(result.local.modules).length,localErrors:result.local.errors.length,productionStatus:result.productionStatus}));
