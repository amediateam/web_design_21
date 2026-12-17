import {scopeGraph,member,name} from './scope.mjs';
import {targetOf} from '../v3/symbols.mjs';
const jsx=new Set(['jsx','jsxs','jsxDEV','createElement']);
const reactSources=new Set(['react','react/jsx-runtime','react/jsx-dev-runtime']);
const stable=b=>b&&!b.redeclared&&!b.writes.length;
const exportsOf=g=>{const map=new Map();for(const n of g.ast.body){if(n.type==='ExportNamedDeclaration'){
 for(const s of n.specifiers)map.set(name(s.exported),n.source?{source:n.source.value,symbol:name(s.local)}:{binding:g.root.bindings.get(name(s.local))});
 const d=n.declaration;if(d?.id)map.set(d.id.name,{binding:g.root.bindings.get(d.id.name)});for(const x of d?.declarations||[])if(x.id.type==='Identifier')map.set(x.id.name,{binding:g.root.bindings.get(x.id.name)})
 }else if(n.type==='ExportDefaultDeclaration'&&n.declaration.type==='Identifier')map.set('default',{binding:g.bindingAt(n.declaration)})}return map};
export function semanticGraph(sources){
 const graphs=Object.fromEntries(Object.entries(sources).map(([id,source])=>[id,scopeGraph(id,source)])),ex=Object.fromEntries(Object.entries(graphs).map(([id,g])=>[id,exportsOf(g)]));
 function imported(id,source,symbol,seen){
  if(reactSources.has(source))return {source,symbol,chain:[]};
  const target=targetOf(id,source);if(!target||!graphs[target])return null;
  const key=target+':'+symbol;if(seen.has(key))return null;const next=new Set(seen).add(key);
  const e=ex[target].get(symbol);if(!e)return null;
  return e.source?imported(target,e.source,e.symbol,next):origin(graphs[target],e.binding,next)
 }
 function origin(g,b,seen=new Set()){
  if(!stable(b)||seen.has(b.id))return null;const next=new Set(seen).add(b.id);
  let o=null;if(b.kind==='import')o=imported(g.id,b.source,b.imported,next);
  else if(b.kind==='const'&&b.init&&b.destructure!==null){
   o=expr(g,b.init,next);for(const p of b.destructure||[])o=property(o,p)
  }
  return o?{...o,chain:[b.id,...o.chain]}:null
 }
 function property(o,p){return o&&p&&(['*','default'].includes(o.symbol))?{...o,symbol:p}:null}
 function expr(g,n,seen){if(n?.type==='Identifier')return origin(g,g.bindingAt(n),seen);if(n?.type==='MemberExpression')return property(expr(g,n.object,seen),member(n));return null}
 const out={};
 for(const [id,g] of Object.entries(graphs)){
  const calls=[],unknown=[];
  for(const n of g.nodes)if(n.type==='CallExpression'){
   const c=n.callee,o=expr(g,c,new Set());
   if(!o)continue;
   const valid=o.source==='react'?(o.symbol==='createElement'||o.symbol==='lazy'||o.symbol==='createContext'||/^use[A-Z]\w*$/.test(o.symbol)):jsx.has(o.symbol)&&o.symbol!=='createElement';
   if(!valid)continue;
   const props=jsx.has(o.symbol)?(n.arguments[1]?.type==='ObjectExpression'?n.arguments[1].properties.filter(p=>p.type==='Property'&&(!p.computed||p.key.type==='Literal')).map(p=>name(p.key)).filter(Boolean):[]):[];
   calls.push({offset:n.start,source:o.source,symbol:o.symbol,bindingChain:o.chain,props,hasSpread:!!n.arguments[1]?.properties?.some(p=>p.type==='SpreadElement'),confidence:'static lexical provenance; runtime execution not established'})
  }
  out[id]={bindings:g.bindings.map(({init,destructure,...b})=>b),scopes:g.scopes.map(s=>({id:s.id,type:s.type,parent:s.parent?.id??null})),calls,unknown};
 }
 return {graphs,modules:out}
}
