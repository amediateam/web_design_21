import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {ingest} from '../v5/ingest.mjs';
import {graphOracle,ssaOracle} from './graph.mjs';
import {componentOracle} from './components.mjs';
import {finiteDomain} from './interpreter.mjs';
import {programs,componentSource} from '../../tests/fixtures/v6/programs.mjs';
const read=p=>readFile(p,'utf8').then(JSON.parse);
const prior=await read('evidence/v5/local-acceptance.json'),snap=await read('evidence/v3/entry-snapshot.json'),inventory=await read('evidence/v1/inventory.json'),lock=await read('package-lock.json');
const input=await ingest(process.argv[2],inventory),valid=Object.create(null),graphs={},ssa={},errors=[...input.errors];
for(const [id,s] of Object.entries(input.sources)){try{graphs[id]=graphOracle(id,s);ssa[id]=ssaOracle(id,s);valid[id]=s}catch(e){errors.push({id,error:e.name,line:e.loc?.line,column:e.loc?.column})}}
let components={};try{components=componentOracle(valid)}catch(e){errors.push({stage:'components',error:e.name})}
const lab=programs.map(p=>({id:p.id,domain:finiteDomain('fixture.js',p.source,'main',p.domains),graph:graphOracle('fixture.js',p.source),ssa:ssaOracle('fixture.js',p.source)}));
const syntheticComponents=componentOracle({'fixture.js':componentSource});
const summary={production:{files:input.files.length,verified:input.files.filter(f=>f.verified).length,jsModules:Object.keys(valid).length,callSites:Object.values(graphs).reduce((s,g)=>s+g.calls.length,0),phiNodes:Object.values(ssa).flat().reduce((s,r)=>s+r.phis.length,0),components:Object.values(components).flat().length,errors:errors.length,requests:0},synthetic:{programs:lab.length,completeDomains:lab.filter(x=>x.domain.status==='FINITE_DOMAIN_COMPLETE').length,cases:lab.reduce((s,x)=>s+x.domain.cases.length,0),completedCases:lab.reduce((s,x)=>s+x.domain.cases.filter(c=>c.status==='FINITE_PATH_RESULT').length,0),callSites:lab.reduce((s,x)=>s+x.graph.calls.length,0),phiNodes:lab.flatMap(x=>x.ssa).reduce((s,r)=>s+r.phis.length,0),mutationEvents:lab.flatMap(x=>x.domain.cases).reduce((s,c)=>s+c.mutations.length,0),componentCandidates:Object.values(syntheticComponents).flat().length},historical:{exports:snap.exports.length,dynamicSites:snap.imports.length,lockEntries:Object.keys(lock.packages).length}};
const report={summary,prior:prior.offline,artifact:{id:17083482660,sha256:'f860df896a33ffee9a7f2d0e1bbf7ce8f2aeb027c0edb82ce4f5da6d752f1051',member:'report.json',bytes:859},production:{files:input.files,graphs,ssa,components,errors,status:'HOLD; prior 403 BLOCKED'},synthetic:{lab,components:syntheticComponents,scope:'handwritten fixtures only; native differential verification in unit tests'}};
await mkdir('evidence/v6/generated',{recursive:true});await writeFile('evidence/v6/generated/report.json',JSON.stringify(report,null,2)+'\n');console.log('V6_SUMMARY '+JSON.stringify(summary));
