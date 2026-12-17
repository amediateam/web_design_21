import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {ingest} from '../v5/ingest.mjs';
import {run} from './runtime.mjs';
import {lowerScalar,exceptionalCFG} from './lower.mjs';
import {cases,scalarLoop,scalarDiamond} from '../../tests/fixtures/v8/programs.mjs';
const read=p=>readFile(p,'utf8').then(JSON.parse);
const prior=await read('evidence/v7/local-acceptance.json'),inventory=await read('evidence/v1/inventory.json'),lock=await read('package-lock.json');
const input=await ingest(process.argv[2],inventory);
// Never execute recovered production code. Only metadata ingestion in V8.
const lab=cases.map(([label,source,args,expected])=>({label,expected,result:run('fixture.js',source,'main',args)}));
const ir=[scalarLoop,scalarDiamond].map(s=>lowerScalar(s));
const exceptional=[cases[1],cases[12],cases[21]].map(c=>exceptionalCFG(c[1]));
const summary={production:{files:input.files.length,verified:input.files.filter(f=>f.verified).length,executed:0,requests:0},synthetic:{cases:lab.length,complete:lab.filter(x=>x.result.status==='COMPLETE').length,throws:lab.filter(x=>x.result.completion==='throw').length,scalarIR:ir.filter(x=>x.status==='SCALAR_IR_SUBSET').length,loopPhis:ir.reduce((n,x)=>n+(x.ssa?.loopPhis.length??0),0),exceptionGraphs:exceptional.length,exceptionEdges:exceptional.reduce((n,x)=>n+x.edges.length,0)},historical:{lockEntries:Object.keys(lock.packages).length,prior:prior.offline.historical}};
const report={summary,provenance:{artifact:17084675765,zipSha256:'bc95b1ac6ecada24210a62f3bb4c64aae75a1b3803da6237274f7b52174d7884',memberBytes:20833,memberSha256:'81ef1c385d6b8de50bf140d9a84458f13e08e200337abe8e7d1708b267317b27'},production:{files:input.files,errors:input.errors,status:'HOLD; previous 403 BLOCKED'},synthetic:{lab,ir,exceptional}};
await mkdir('evidence/v8/generated',{recursive:true});await writeFile('evidence/v8/generated/report.json',JSON.stringify(report,null,2)+'\n');console.log('V8_SUMMARY '+JSON.stringify(summary));
