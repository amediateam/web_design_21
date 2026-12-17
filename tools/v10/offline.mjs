import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {ingest} from '../v5/ingest.mjs';
import {run} from './runtime.mjs';
import {cases} from '../../tests/fixtures/v10/references.mjs';
import {cases as old9} from '../../tests/fixtures/v9/objects.mjs';
import {cases as old8} from '../../tests/fixtures/v8/programs.mjs';
const read=p=>readFile(p,'utf8').then(JSON.parse);
const inventory=await read('evidence/v1/inventory.json'),prior=await read('evidence/v9/local-acceptance.json'),lock=await read('package-lock.json');
const input=await ingest(process.argv[2],inventory);
const lab=cases.map(([label,s,expected])=>({label,expected,result:run('fixture.js',s,'main')}));
const reg9=old9.map(([label,s,args,expected])=>({label,expected,result:run('fixture.js',s,'main',args)}));
const reg8=old8.map(([label,s,args,expected])=>({label,expected,result:run('fixture.js',s,'main',args)}));
const matched=x=>x.result.status==='COMPLETE'&&x.result.completion==='return'&&Object.is(x.result.value,x.expected);
const summary={production:{files:input.files.length,verified:input.files.filter(f=>f.verified).length,executed:0,requests:0},synthetic:{newCases:lab.length,newMatched:lab.filter(matched).length,v9Cases:reg9.length,v9Matched:reg9.filter(matched).length,v8Cases:reg8.length,v8Matched:reg8.filter(x=>x.result.status==='COMPLETE'&&x.result.completion===x.expected.completion&&Object.is(x.result.value,x.expected.value)&&x.result.errorName===x.expected.errorName).length},historical:{lockEntries:Object.keys(lock.packages).length,prior:prior.offline.synthetic}};
await mkdir('evidence/v10/generated',{recursive:true});await writeFile('evidence/v10/generated/report.json',JSON.stringify({summary,priorArtifact:17084904056,production:{files:input.files,errors:input.errors,status:'HOLD; previous 403 BLOCKED'},synthetic:{lab,reg9,reg8}},null,2)+'\n');console.log('V10_SUMMARY '+JSON.stringify(summary))
