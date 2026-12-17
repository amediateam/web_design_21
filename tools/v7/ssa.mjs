import {dominance,topology} from './dominance.mjs';
// IR blocks: {id, ops:[{reads:string[],writes:string[],...}]}. Definitions are explicit.
export function buildSSA(blocks,edges,entry,parameters=[]){
 const ids=blocks.map(b=>b.id),d=dominance(ids,edges,entry),t=topology(ids,edges,entry),by=new Map(blocks.map(b=>[b.id,b]));
 if(t.pred.get(entry).size)throw Error('SSA requires a synthetic entry without predecessors');
 const live=new Set(d.reachable),sites=new Map(),phis=new Map(d.reachable.map(n=>[n,new Map()]));
 const put=(v,b)=>{if(!sites.has(v))sites.set(v,new Set());sites.get(v).add(b)};
 for(const v of parameters)put(v,entry);
 for(const b of blocks)if(live.has(b.id))for(const op of b.ops)for(const v of op.writes??[])put(v,b.id);
 for(const [v,defs] of sites){const work=[...defs];while(work.length){const n=work.pop();for(const y of d.frontier[n])if(!phis.get(y).has(v)){phis.get(y).set(v,{variable:v,block:y,version:null,inputs:[]});if(!defs.has(y))work.push(y)}}}
 const stacks=new Map(),versions=[],uses=[],undefinedUses=[],ops=[];let serial=0;
 const top=v=>stacks.get(v)?.at(-1)??null;
 const push=(v,block,kind,op)=>{const id=++serial;if(!stacks.has(v))stacks.set(v,[]);stacks.get(v).push(id);versions.push({id,variable:v,block,kind,op});return id};
 const visit=n=>{const pushed=[];const def=(v,k,o)=>{pushed.push(v);return push(v,n,k,o)};
 if(n===entry)for(const v of parameters)def(v,'parameter',null);
 for(const p of phis.get(n).values())p.version=def(p.variable,'phi',null);
 by.get(n).ops.forEach((op,i)=>{const readVersions=(op.reads??[]).map(v=>{const u={block:n,op:i,variable:v,version:top(v)};uses.push(u);if(u.version===null)undefinedUses.push(u);return u.version});const writeVersions=(op.writes??[]).map(v=>def(v,'definition',i));ops.push({block:n,op:i,readVersions,writeVersions})});
 for(const s of t.succ.get(n))if(live.has(s))for(const p of phis.get(s).values())p.inputs.push({predecessor:n,version:top(p.variable)});
 for(const c of d.tree[n])visit(c);
 for(const v of pushed.reverse())stacks.get(v).pop()
 };
 visit(entry);
 const phi=[...phis.values()].flatMap(m=>[...m.values()]);const undefPhi=phi.flatMap(p=>p.inputs.filter(i=>i.version===null).map(i=>({block:p.block,variable:p.variable,predecessor:i.predecessor})));
 return {status:undefinedUses.length||undefPhi.length?'HOLD_UNDEFINED_INPUT':'EXPLICIT_IR_SSA',dominance:d,versions,uses,ops,phis:phi,undefinedUses,undefPhi,loopPhis:phi.filter(p=>d.loops.some(l=>l.header===p.block))}
}
export function memorySSA(blocks,edges,entry){
 // One global memory token: deliberately conflates aliasing locations.
 const mapped=blocks.map(b=>({id:b.id,ops:b.ops.map(o=>({reads:o.memory==='read'||o.memory==='write'||o.memory==='call'?['@memory']:[],writes:o.memory==='write'||o.memory==='call'?['@memory']:[]}))}));
 const r=buildSSA(mapped,edges,entry,['@memory']);return {...r,scope:'single conservative memory partition; calls clobber memory; no alias-specific elimination'}
}
