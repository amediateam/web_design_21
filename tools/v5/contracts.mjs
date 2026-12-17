import {scopeGraph} from '../v4/scope.mjs';
import {semanticGraph} from '../v4/semantic.mjs';
import {moduleInfo,resolveExport} from '../v3/symbols.mjs';
export function contracts(sources){
 const sem=semanticGraph(sources),mods=Object.fromEntries(Object.entries(sources).map(([id,s])=>[id,moduleInfo(id,s)])),out={};
 for(const [id,g] of Object.entries(sem.graphs)){
  const bindings=[],components=new Map();
  for(const symbol of Object.keys(mods[id].exports)){
   const r=resolveExport(mods,id,symbol),b=r.status==='RESOLVED_LOCAL'?sem.graphs[r.id]?.root.bindings.get(r.local):null;
   bindings.push({symbol,resolution:r,bindingId:b?.id??null,kind:b?.kind??null,mutable:b?['let','var','function','class'].includes(b.kind):null,writeSites:b?.writes??[],status:b?'STATIC_BINDING_IDENTITY':'HOLD'});
  }
  for(const call of sem.modules[id].calls){
   const node=g.nodes.find(n=>n.type==='CallExpression'&&n.start===call.offset);let owner=node;while(owner&&!/Function/.test(owner.type))owner=g.parents.get(owner);
   if(!owner)continue;let rec=components.get(owner.start);if(!rec){const p=g.parents.get(owner);rec={offset:owner.start,name:owner.id?.name??(p?.type==='VariableDeclarator'?p.id?.name:null)??null,jsxSites:[],hookSites:[],props:[],status:'FUNCTION_CANDIDATE_NOT_COMPONENT_PROOF'};components.set(owner.start,rec)}
   if(['jsx','jsxs','jsxDEV','createElement'].includes(call.symbol)){rec.jsxSites.push(call.offset);rec.props.push(...call.props)}else if(/^use[A-Z]/.test(call.symbol))rec.hookSites.push({offset:call.offset,symbol:call.symbol})
  }
  out[id]={exports:bindings,componentCandidates:[...components.values()].filter(c=>c.jsxSites.length).map(c=>({...c,props:[...new Set(c.props)]})),note:'props are outbound JSX object keys, not verified inbound component contracts; live bindings not executed'}
 }return out
}
