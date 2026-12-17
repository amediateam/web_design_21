import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,writeFile,mkdir,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {flowOracle} from '../tools/v5/flow.mjs';
import {aliasOracle} from '../tools/v5/aliases.mjs';
import {contracts} from '../tools/v5/contracts.mjs';
import {ingest} from '../tools/v5/ingest.mjs';
import {cases} from './fixtures/v5/flow-cases.mjs';
const region=s=>flowOracle('fixture.js',s).find(r=>r.kind==='FunctionDeclaration');
for(const [label,source,expected] of cases)test('differential scalar '+label,()=>{
 const r=region(source);const run=Function(source+';return f')(); // fixed checked-in fixture only
 const concrete=[false,true].map(a=>run(a));
 if(expected===null){assert.ok(r.returns.every(x=>x.value.kind==='unknown'));return}
 assert.equal(r.status,'SUPPORTED_SUBSET');assert.ok(r.returns.length);for(const x of r.returns)assert.deepEqual(x.value,{kind:'constant',value:expected});assert.deepEqual(concrete,[expected,expected])
});
test('reaching definitions at merge',()=>{const r=region('function f(a){let x=1;if(a)x=2;else x=3;return x}');const u=r.uses.find(u=>r.returns.some(x=>x.node===u.node));assert.equal(u.definitions.length,2)});
test('loop has back edge and finite convergence',()=>{const r=region('function f(a){let x=0;while(a){x=x+1;a=false}return x}');assert.ok(r.edges.some(e=>e.kind==='back'));assert.ok(r.iterations<100)});
test('return terminates following statements',()=>{const r=region('function f(){return 1;let x=2;}');assert.equal(r.nodes.filter(n=>n.type==='define').length,0)});
test('unsupported effects invalidate scalar claims',()=>{const r=region('function f(){let x=1;try{x=2}catch{}return x}');assert.equal(r.status,'HOLD_UNSUPPORTED');assert.equal(r.returns[0].value.kind,'unknown')});
test('alias transitive mutation hazard',()=>{const r=aliasOracle('a.js','const a={};const b=a;const c=b;c.x=1;');assert.equal(r.groups.find(g=>g.members.length===3).status,'HAZARD_OBSERVED');assert.ok(r.hazards===undefined)});
test('unknown call and property store escape',()=>{const r=aliasOracle('a.js','const a={};const b=a;send(b);target.x=a;');const g=r.groups.find(g=>g.members.length===2);assert.ok(g.hazards.some(h=>h.kind==='unknown-call-escape'));assert.ok(g.hazards.some(h=>h.kind==='property-store-escape'))});
test('same name shadow does not merge groups',()=>{const r=aliasOracle('a.js','const a={};{const a={};a.x=1;}');assert.equal(r.groups.length,2);assert.equal(r.groups.filter(g=>g.status==='HAZARD_OBSERVED').length,1)});
test('reassignment preserves possible earlier aliases',()=>{const r=aliasOracle('a.js','let a={};let b=a;b={};b.x=1;');assert.equal(r.groups[0].members.length,2)});
test('no hazard is not safety proof',()=>assert.equal(aliasOracle('a.js','const a={};').groups[0].status,'NO_OBSERVED_HAZARD_NOT_PROOF'));
test('ESM live binding identity against native module runtime',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'snew-v5-'));try{
 const sources={'a.mjs':'export let count=0;export function inc(){count=count+1}','b.mjs':'export {count as current,inc} from "./a.mjs"'};
 for(const [id,s] of Object.entries(sources))await writeFile(join(dir,id),s);
 const a=await import(pathToFileURL(join(dir,'a.mjs')).href),b=await import(pathToFileURL(join(dir,'b.mjs')).href);
 const c=contracts(sources),x=c['a.mjs'].exports.find(e=>e.symbol==='count'),y=c['b.mjs'].exports.find(e=>e.symbol==='current');
 assert.equal(x.bindingId,y.bindingId);assert.equal(y.mutable,true);assert.equal(b.current,0);a.inc();assert.equal(b.current,1);assert.equal(y.writeSites.length,1)
 }finally{await rm(dir,{recursive:true,force:true})}
});
test('component candidate owner and outbound props',()=>{const r=contracts({'a.js':'import {jsx as j} from "react/jsx-runtime";import {useState as s} from "react";function A(){s(0);return j("div",{title:"x"})}function B(){return 0}'});const c=r['a.js'].componentCandidates;assert.equal(c.length,1);assert.equal(c[0].name,'A');assert.deepEqual(c[0].props,['title']);assert.equal(c[0].hookSites.length,1)});
test('shadowed JSX not component candidate',()=>assert.equal(contracts({'a.js':'import {jsx as j} from "react/jsx-runtime";function A(j){return j("x",{})}'} )['a.js'].componentCandidates.length,0));
test('ingestion hash gate and quarantine',async()=>{const d=await mkdtemp(join(tmpdir(),'snew-ingest-'));try{await mkdir(join(d,'assets'));await writeFile(join(d,'assets/a.js'),'export const x=1');await writeFile(join(d,'assets/b.js'),'export const y=2');const inv={records:[{url:'https://snew.ai/assets/a.js',status:200,sha256:createHash('sha256').update('export const x=1').digest('hex')}]};const r=await ingest(d,inv);assert.deepEqual(Object.keys(r.sources),['assets/a.js']);assert.equal(r.files.filter(f=>f.status==='QUARANTINED_UNVERIFIED').length,1)}finally{await rm(d,{recursive:true,force:true})}});
test('missing local input is empty, not proof of recovery',async()=>assert.deepEqual((await ingest(undefined,{records:[]})).files,[]));
