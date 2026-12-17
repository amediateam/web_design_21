import {readFile,readdir,writeFile,mkdir,realpath,stat} from 'node:fs/promises';
import {join,relative,sep} from 'node:path';
import {createHash} from 'node:crypto';
import {semanticGraph} from './semantic.mjs';
import {decodeVite} from './vite.mjs';
const read=p=>readFile(p,'utf8').then(JSON.parse);
const snap=await read('evidence/v3/entry-snapshot.json'),prior=await read('evidence/v3/local-acceptance.json'),v1=await read('evidence/v1/inventory.json');
const sources=Object.create(null),files=[],errors=[];let total=0,visited=0;
if(process.argv[2]){
 const root=await realpath(process.argv[2]),todo=[root];
 while(todo.length){const dir=todo.pop();for(const e of await readdir(dir,{withFileTypes:true})){
  if(++visited>10000)throw Error('traversal limit');const p=join(dir,e.name);if(e.isSymbolicLink())continue;if(e.isDirectory()){todo.push(p);continue}if(!e.isFile()||!/\.(?:m?js)$/.test(e.name))continue;
  const id=relative(root,p).split(sep).join('/'),s=await stat(p);if(s.size>12*1024*1024||total+s.size>128*1024*1024){errors.push({id,error:'size limit'});continue}
  const buf=await readFile(p);total+=buf.length;const sha256=createHash('sha256').update(buf).digest('hex');const matched=v1.records.some(r=>r.url==='https://snew.ai/'+id&&r.sha256===sha256);files.push({id,sha256,bytes:buf.length,verifiedHistoricalBytes:matched});sources[id]=buf.toString('utf8')
 }}
}
const {graphs,modules}=semanticGraph(sources);const vite=Object.fromEntries(Object.entries(graphs).map(([id,g])=>[id,decodeVite(g)]));
const report={scope:'offline only',baseline:prior.offline,artifactProvenance:{v2:snap.provenance, v3:{id:17082309443,sha256:'35d6d46b26978ba3ed9262cc2fba0e3bce9e807b83d7ef04551d270708e7b3c1',memberSha256:'10e5ea888935a24872f68c19f939c78a2a1ab6833723843b9b43edd69c9f3a6b'}},files,errors,modules,vite,productionStatus:'HOLD: original bodies absent unless verified local input supplied; prior 403 BLOCKED',summary:{files:files.length,verifiedFiles:files.filter(f=>f.verifiedHistoricalBytes).length,bindings:Object.values(modules).reduce((s,m)=>s+m.bindings.length,0),reactCalls:Object.values(modules).reduce((s,m)=>s+m.calls.length,0),viteTables:Object.values(vite).reduce((s,m)=>s+m.tables.length,0),viteStaticCalls:Object.values(vite).reduce((s,m)=>s+m.calls.filter(c=>c.status==='STATIC_TABLE_MATCH').length,0),productionRequests:0}};
await mkdir('evidence/v4/generated',{recursive:true});await writeFile('evidence/v4/generated/report.json',JSON.stringify(report,null,2)+'\n');console.log('V4_SUMMARY '+JSON.stringify(report.summary))
