import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {ingest} from '../v5/ingest.mjs';
import {run} from './runtime.mjs';
import {cases} from '../../tests/fixtures/v9/objects.mjs';
import {cases as historical} from '../../tests/fixtures/v8/programs.mjs';
const read=p=>readFile(p,'utf8').then(JSON.parse);
const inventory=await read('evidence/v1/inventory.json'),prior=await read('evidence/v8/local-acceptance.json'),lock=await read('package-lock.json');
const input=await ingest(process.argv[2],inventory);
const lab=cases.map(([label,source,args,expected])=>({label,expected,result:run('fixture.js',source,'main',args)}));
const regression=historical.map(([label,source,args,expected])=>({label,expected,result:run('fixture.js',source,'main',args)}));
const summary={production:{files:input.files.length,verified:input.files.filter(f=>f.verified).length,executed:0,requests:0},synthetic:{newCases:lab.length,newMatched:lab.filter(x=>x.result.status==='COMPLETE'&&x.result.completion==='return'&&Object.is(x.result.value,x.expected)).length,historicalCases:regression.length,historicalMatched:regression.filter(x=>x.result.status==='COMPLETE'&&x.result.completion===x.expected.completion&&Object.is(x.result.value,x.expected.value)&&x.result.errorName===x.expected.errorName).length},historical:{lockEntries:Object.keys(lock.packages).length,prior:prior.offline.synthetic}};
const report={summary,provenance:{artifact:17084374913,zipSha256:'cedb90676571e1996ee5a2965eea6d9b0a449ecae97dcd14890544e5f3accb34',memberBytes:80135,memberSha256:'debefc188adfbc484ebda5d7168b34b379d3832b9c908726b48db7a79902c7e3'},production:{files:input.files,errors:input.errors,status:'HOLD; previous 403 BLOCKED'},synthetic:{lab,regression}};
await mkdir('evidence/v9/generated',{recursive:true});await writeFile('evidence/v9/generated/report.json',JSON.stringify(report,null,2)+'\n');console.log('V9_SUMMARY '+JSON.stringify(summary))
