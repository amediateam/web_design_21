import test from 'node:test';
import assert from 'node:assert/strict';
import {run} from '../tools/v8/runtime.mjs';
import {lowerScalar,exceptionalCFG} from '../tools/v8/lower.mjs';
import {cases,scalarLoop,scalarDiamond} from './fixtures/v8/programs.mjs';
const normalized=r=>({completion:r.completion,...(r.errorName?{errorName:r.errorName}:{value:r.value})});
for(const [label,source,args,expected] of cases)test('V8 native differential '+label,()=>{
 const f=Function('"use strict";'+source+';return main')();let native;try{native={completion:'return',value:f(...args)}}catch(e){native=e instanceof Error?{completion:'throw',errorName:e.name}:{completion:'throw',value:e}}
 assert.deepEqual(native,expected);const r=run('fixture.js',source,'main',args);assert.equal(r.status,'COMPLETE');assert.deepEqual(normalized(r),native)
});
test('HOLD budget cannot be caught as language exception',()=>{const r=run('a.js','function main(){try{while(true){}}catch(e){return 1}finally{}}','main',[],{maxSteps:50});assert.equal(r.status,'HOLD')});
test('unsupported language feature cannot be caught',()=>assert.equal(run('a.js','function main(){try{const x={};return 1}catch(e){return 2}}','main').status,'HOLD'));
test('loop creates fresh block environments',()=>{const r=run('a.js',cases[2][1],'main');assert.equal(r.value,2);const offsets=r.trace.environments.map(e=>e.offset);assert.ok(offsets.some(o=>offsets.filter(x=>x===o).length>=3));assert.equal(new Set(r.trace.environments.map(e=>e.id)).size,r.trace.environments.length)});
test('scalar loop lowered to V7 SSA',()=>{const r=lowerScalar(scalarLoop);assert.equal(r.status,'SCALAR_IR_SUBSET');assert.equal(r.ssa.status,'EXPLICIT_IR_SSA');assert.equal(r.ssa.loopPhis.length,2);assert.ok(r.edges.some(e=>e.kind==='back'))});
test('scalar diamond phi uses both incoming versions',()=>{const r=lowerScalar(scalarDiamond);assert.equal(r.ssa.phis.length,1);assert.equal(r.ssa.phis[0].inputs.length,2);assert.ok(r.ssa.uses.some(u=>u.version===r.ssa.phis[0].version))});
test('lowering fails closed for TDZ and unsupported effects',()=>{for(const s of [cases[0][1],cases[1][1],'function main(){const x=1;x=2;return x}','function main(){let x=x;return x}','function main(){return f()}'])assert.equal(lowerScalar(s).status,'HOLD')});
test('exceptional CFG catches potential throws',()=>{const g=exceptionalCFG('function main(){try{throw 1}catch(e){return e}}');const t=g.nodes.find(n=>n.kind==='ThrowStatement'),c=g.nodes.find(n=>n.kind==='catch');assert.equal(g.status,'COMPLETION_ROUTING_SUBSET');assert.ok(g.edges.some(e=>e.from===t.id&&e.to===c.id&&e.kind==='throw'))});
test('finally clones return and throw completion',()=>{const g=exceptionalCFG(cases[1][1]);const r=g.nodes.filter(n=>n.kind==='finally').map(n=>n.pending);assert.ok(r.includes('return')&&r.includes('throw'));const ret=g.nodes.find(n=>n.kind==='ReturnStatement'&&n.offset===cases[1][1].indexOf('return 1'));assert.ok(g.edges.some(e=>e.from===ret.id&&g.nodes[e.to].kind==='finally'&&g.nodes[e.to].pending==='return'))});
test('finally override routes directly to outer return',()=>{const g=exceptionalCFG(cases[1][1]);const ret=g.nodes.filter(n=>n.kind==='ReturnStatement'&&n.offset===cases[1][1].indexOf('return 2'));assert.ok(ret.length>1);assert.ok(ret.every(n=>g.edges.some(e=>e.from===n.id&&e.to===g.exits.return&&e.kind==='return')))});
test('continue and break route through finally',()=>{const g=exceptionalCFG(cases[21][1]);assert.ok(g.nodes.some(n=>n.kind==='finally'&&n.pending==='continue'));assert.ok(g.nodes.some(n=>n.kind==='finally'&&n.pending==='break'))});
test('unsupported for loop graph HOLD',()=>assert.equal(exceptionalCFG(cases[3][1]).status,'HOLD_PARTIAL'));
