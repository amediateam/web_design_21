import test from 'node:test';
import assert from 'node:assert/strict';
import {graphOracle,ssaOracle} from '../tools/v6/graph.mjs';
import {finiteDomain,interpret} from '../tools/v6/interpreter.mjs';
import {componentOracle} from '../tools/v6/components.mjs';
import {programs,componentSource} from './fixtures/v6/programs.mjs';
for(const p of programs)test('finite domain differential '+p.id,()=>{
 const oracle=finiteDomain('fixture.js',p.source,'main',p.domains);assert.equal(oracle.status,'FINITE_DOMAIN_COMPLETE');
 const native=Function('"use strict";'+p.source+';return main')(); // fixed trusted source only
 for(const c of oracle.cases)assert.ok(Object.is(c.value,native(...c.args)),JSON.stringify(c.args))
});
test('lexical call graph and matched summary edges',()=>{const r=graphOracle('a.js',programs[0].source);assert.equal(r.calls.length,1);assert.equal(r.calls[0].status,'LEXICAL_TARGET_CANDIDATE');assert.equal(r.crossEdges.length,2);assert.equal(r.crossEdges[0].to,r.crossEdges[1].from)});
test('shadowed call unresolved',()=>{const r=graphOracle('a.js','function f(){} function main(f){f()}');assert.equal(r.calls[0].callee,null)});
test('recursive lexical edge',()=>{const r=graphOracle('a.js',programs[2].source);assert.ok(r.calls.some(c=>c.caller===c.callee))});
test('closure capture candidate',()=>{const r=graphOracle('a.js','function outer(){let x=1;function inner(){return x}return inner}');assert.ok(r.captures.some(c=>c.binding.endsWith(':x')&&c.function!==c.origin))});
test('mutable closure capture',()=>{const r=graphOracle('a.js','function outer(){let x=1;function inner(){x=2;return x}return inner}');assert.ok(r.captures.some(c=>c.kind==='capture-mutable-candidate'))});
test('structured SSA phi joins live branches',()=>{const r=ssaOracle('a.js',programs[1].source)[0];assert.equal(r.status,'STRUCTURED_ACYCLIC_SUBSET');assert.equal(r.phis.length,1);assert.equal(r.phis[0].inputs.length,2);assert.ok(r.uses.some(u=>u.version===r.phis[0].version))});
test('SSA return branch excludes phi',()=>{const r=ssaOracle('a.js',programs[8].source)[0];assert.equal(r.phis.length,0)});
test('SSA loops remain HOLD',()=>assert.equal(ssaOracle('a.js',programs[6].source)[0].status,'HOLD_UNSUPPORTED'));
test('allocation identity across aliases and calls',()=>{const r=interpret('a.js',programs[3].source,'main',[4]);assert.equal(r.value,5);assert.equal(new Set(r.pointsTo.map(p=>p.allocation)).size,1);assert.equal(r.mutations.length,1);assert.equal(r.calls.length,1)});
test('separate allocation sites distinct',()=>{const r=interpret('a.js',programs[4].source,'main',[4]);assert.equal(new Set(r.pointsTo.map(p=>p.allocation)).size,2);assert.equal(r.value,4)});
test('bounded recursion fails closed',()=>assert.equal(interpret('a.js',programs[2].source,'main',[100],{maxDepth:4}).status,'HOLD'));
test('bounded loop fails closed',()=>assert.equal(interpret('a.js','function main(){while(true){}return 0}','main',[],{maxSteps:30}).status,'HOLD'));
test('unknown call fails closed',()=>assert.equal(interpret('a.js','function main(){return Math.random()}','main',[]).status,'HOLD'));
test('prototype and missing own property fail closed',()=>{for(const s of ['function main(){const x={};return x.constructor}','function main(){const x={};return x.y}','function main(){const x={__proto__:1};return 1}'])assert.equal(interpret('a.js',s,'main',[]).status,'HOLD')});
test('module initialization rejected',()=>assert.equal(interpret('a.js','const a=1;function main(){return a}','main',[]).status,'HOLD'));
test('closure evaluation not supported',()=>assert.equal(interpret('a.js','function main(){const a=1;function f(){return a}return f()}','main',[]).status,'HOLD'));
test('finite domain budget and partial domain',()=>{assert.equal(finiteDomain('a.js',programs[1].source,'main',[[true,false],[1,2]],{maxCases:2}).status,'HOLD');assert.equal(finiteDomain('a.js','function main(a){if(a)return 1;return Math.random()}','main',[[true,false]]).status,'HOLD_PARTIAL_DOMAIN')});
test('component props and effect dependencies separated',()=>{const c=componentOracle({'a.js':componentSource})['a.js'];const card=c.find(x=>x.name==='Card'),row=c.find(x=>x.name==='Row');assert.deepEqual(card.inboundPropCandidates,['id','title']);assert.deepEqual(card.outboundJSXKeys,['title']);assert.equal(card.effects[0].dependencies[0].member,'id');assert.deepEqual(row.inboundPropCandidates,['name'])});
test('shadowed props do not leak into owner contract',()=>{const s='import{jsx as j}from "react/jsx-runtime";function C(props){{let props={};props.fake;}return j("div",{title:props.real})}';assert.deepEqual(componentOracle({'a.js':s})['a.js'][0].inboundPropCandidates,['real'])});
test('no lexical JSX provenance no component claim',()=>assert.deepEqual(componentOracle({'a.js':'function C(props){return jsx("div",{title:props.x})}'})['a.js'],[]));
