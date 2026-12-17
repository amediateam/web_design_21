import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {flowOracle} from './flow.mjs';
import {aliasOracle} from './aliases.mjs';
import {contracts} from './contracts.mjs';
import {ingest} from './ingest.mjs';
const read=p=>readFile(p,'utf8').then(JSON.parse);
const prior=await read('evidence/v4/local-acceptance.json'),snap=await read('evidence/v3/entry-snapshot.json'),inventory=await read('evidence/v1/inventory.json');
const input=await ingest(process.argv[2],inventory),valid=Object.create(null),flow={},aliases={},errors=[...input.errors];
for(const [id,code] of Object.entries(input.sources)){try{flow[id]=flowOracle(id,code);aliases[id]=aliasOracle(id,code);valid[id]=code}catch(e){errors.push({id,error:e.name,line:e.loc?.line,column:e.loc?.column})}}
let contract={};try{contract=contracts(valid)}catch(e){errors.push({stage:'contracts',error:e.name})}
const summary={files:input.files.length,verified:input.files.filter(f=>f.verified).length,quarantined:input.files.filter(f=>!f.verified).length,jsModules:Object.keys(valid).length,cfgRegions:Object.values(flow).flat().length,supportedRegions:Object.values(flow).flat().filter(r=>r.status==='SUPPORTED_SUBSET').length,aliasGroups:Object.values(aliases).reduce((s,a)=>s+a.groups.length,0),componentCandidates:Object.values(contract).reduce((s,m)=>s+m.componentCandidates.length,0),errors:errors.length,productionRequests:0};
const report={summary,prior:prior.offline,historical:{exports:snap.exports.length,dynamicSites:snap.imports.length,artifact:{id:17083161364,zipSha256:'f36b1501a42414ba05e492dc12184fa937b460612d335fefc1f5f65b2450ada8',memberSha256:'608451f919ddf23b77a0cf920a80e458b3879244b6f7f592c3086a410f84d0ff'}},files:input.files,errors,flow,aliases,contracts:contract,productionStatus:'Prior HTTP 403 BLOCKED; source parity HOLD'};
await mkdir('evidence/v5/generated',{recursive:true});await writeFile('evidence/v5/generated/report.json',JSON.stringify(report,null,2)+'\n');console.log('V5_SUMMARY '+JSON.stringify(summary));
