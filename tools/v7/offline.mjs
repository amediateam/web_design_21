import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {ingest} from '../v5/ingest.mjs';
import {graphOracle} from '../v6/graph.mjs';
import {dominance,postDominance} from './dominance.mjs';
import {buildSSA,memorySSA} from './ssa.mjs';
import {loopFixpoint,interval,add} from './abstract.mjs';
import {exceptionInventory,summaries,guardedInterpret} from './soundness.mjs';
import {loop,diamond,tdz,abrupt} from '../../tests/fixtures/v7/graphs.mjs';
const read=p=>readFile(p,'utf8').then(JSON.parse);
const prior=await read('evidence/v6/local-acceptance.json'),inventory=await read('evidence/v1/inventory.json'),snap=await read('evidence/v3/entry-snapshot.json'),lock=await read('package-lock.json');
const input=await ingest(process.argv[2],inventory),modules={},errors=[...input.errors];
for(const [id,s] of Object.entries(input.sources)){try{const graph=graphOracle(id,s);modules[id]={regions:graph.regions.map(r=>({region:r.id,status:r.status,dominance:dominance(r.nodes.map(n=>n.id),r.edges,0),postDominance:postDominance(r.nodes.map(n=>n.id),r.edges,0,r.edges.some(e=>e.to===1)?[1]:[])})),summaries:summaries(id,s),exceptions:exceptionInventory(id,s),status:'statement graph candidates only; no SSA lowering for arbitrary JS'}}catch(e){errors.push({id,error:e.name})}}
const lab=[loop,diamond].map(g=>({ssa:buildSSA(g.blocks,g.edges,g.entry),memory:memorySSA(g.blocks,g.edges,g.entry)}));
const counters=[tdz,abrupt].map(s=>({gate:guardedInterpret('fixture.js',s,'main',[]),exceptions:exceptionInventory('fixture.js',s)}));
const widening=loopFixpoint(interval(0,0),x=>add(x,interval(1,1)));
const summary={production:{files:input.files.length,verified:input.files.filter(f=>f.verified).length,jsModules:Object.keys(modules).length,regions:Object.values(modules).reduce((n,m)=>n+m.regions.length,0),errors:errors.length,requests:0},synthetic:{irGraphs:lab.length,scalarPhis:lab.reduce((n,l)=>n+l.ssa.phis.length,0),loopPhis:lab.reduce((n,l)=>n+l.ssa.loopPhis.length,0),memoryPhis:lab.reduce((n,l)=>n+l.memory.phis.length,0),counterexamplesHeld:counters.filter(x=>x.gate.status==='HOLD').length,wideningStatus:widening.status,wideningIterations:widening.iterations},historical:{exports:snap.exports.length,dynamicSites:snap.imports.length,lockEntries:Object.keys(lock.packages).length,priorDifferential:prior.offline.synthetic.cases}};
const report={summary,provenance:{artifact:17084286335,zipSha256:'f38c5486c8b1eaddbc4978ceaf30ab6ca125aae86e399ee93735fba1229f7c6f',memberSha256:'226be7b79b30074ba2935918866217573ecd2af4a16a59b72a5caa4c309573a7',memberBytes:70820},production:{files:input.files,modules,errors,status:'HOLD; previous 403 BLOCKED'},synthetic:{lab,counters,widening}};
await mkdir('evidence/v7/generated',{recursive:true});await writeFile('evidence/v7/generated/report.json',JSON.stringify(report,(_,v)=>v===Infinity?'+Infinity':v===-Infinity?'-Infinity':v,2)+'\n');console.log('V7_SUMMARY '+JSON.stringify(summary));
