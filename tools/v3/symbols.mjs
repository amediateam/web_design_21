import {parse} from 'acorn';
import {posix} from 'node:path';
const name=n=>n?.name??(typeof n?.value==='string'?n.value:null);
const sourceOf=n=>typeof n?.value==='string'?n.value:null;
export function targetOf(id,ref){if(typeof ref!=='string'||!ref.startsWith('.')||ref.includes('?')||ref.includes('#'))return null;const p=posix.normalize(posix.join(posix.dirname(id),ref));return p.startsWith('../')?null:p}
export function walk(node,fn,parent=null){if(!node||typeof node.type!=='string')return;const stack=[[node,parent]];while(stack.length){const [n,p]=stack.pop();fn(n,p);for(const [k,v] of Object.entries(n)){if(k==='loc')continue;if(Array.isArray(v)){for(let i=v.length-1;i>=0;i--)if(v[i]?.type)stack.push([v[i],n])}else if(v?.type)stack.push([v,n])}}}
export function moduleInfo(id,code){
 const ast=parse(code,{ecmaVersion:'latest',sourceType:'module'});
 const imports=new Map(),exports=new Map(),stars=[],dynamic=[],calls=[],routes=[],preloads=[];
 const declare=(n)=>{if(n?.id?.type==='Identifier')exports.set(n.id.name,{local:n.id.name});for(const d of n?.declarations||[])if(d.id.type==='Identifier')exports.set(d.id.name,{local:d.id.name})};
 for(const n of ast.body){
  if(n.type==='ImportDeclaration'){for(const s of n.specifiers)imports.set(s.local.name,{source:sourceOf(n.source),imported:s.type==='ImportNamespaceSpecifier'?'*':s.type==='ImportDefaultSpecifier'?'default':name(s.imported)})}
  if(n.type==='ExportDefaultDeclaration')exports.set('default',{local:n.declaration.id?.name??'@default'});
  if(n.type==='ExportNamedDeclaration'){declare(n.declaration);for(const s of n.specifiers)exports.set(name(s.exported),n.source?{source:sourceOf(n.source),imported:name(s.local)}:{local:name(s.local)})}
  if(n.type==='ExportAllDeclaration'){if(n.exported)exports.set(name(n.exported),{source:sourceOf(n.source),imported:'*'});else stars.push(sourceOf(n.source))}
 }
 walk(ast,(n,p)=>{
  if(n.type==='ImportExpression')dynamic.push({source:sourceOf(n.source),offset:n.start,parent:p?.type??null});
  if(n.type==='Property'&&['path','to','href'].includes(name(n.key))&&typeof n.value?.value==='string'&&n.value.value.startsWith('/')&&!n.value.value.includes('?'))routes.push({kind:name(n.key),offset:n.start}); // do not publish arbitrary route values
  if(n.type==='CallExpression'){
   const c=n.callee,local=c.type==='Identifier'?c.name:c.type==='MemberExpression'&&c.object.type==='Identifier'?c.object.name:null;
   const binding=imports.get(local);
   const prop=c.type==='MemberExpression'?name(c.property):null;
   if(binding){const imported=binding.imported==='*'?prop:binding.imported;if(imported&&(/^(jsx|jsxs|jsxDEV|createElement|lazy|use[A-Z]\w*|createContext)$/.test(imported)))calls.push({local,source:binding.source,imported,offset:n.start,confidence:'lexical candidate; shadowing not resolved',props:(['jsx','jsxs','jsxDEV','createElement'].includes(imported)?n.arguments[1]?.properties||[]:[]).filter(p=>p.type==='Property'&&!p.computed).map(p=>name(p.key)).filter(Boolean)})}
   if(c.type==='Identifier'&&c.name==='__vite__mapDeps'&&n.arguments[0]?.type==='ArrayExpression')preloads.push({offset:n.start,indices:n.arguments[0].elements.map(e=>Number.isInteger(e?.value)?e.value:null),confidence:'literal helper-name candidate; table not resolved'});
  }
 });
 return {id,imports:Object.fromEntries(imports),exports:Object.fromEntries(exports),stars,dynamic,calls,routes,preloads};
}
export function resolveExport(modules,id,symbol,visited=new Set()){
 const k=JSON.stringify([id,symbol]);if(visited.has(k))return {status:'CYCLE',id,symbol};
 const m=modules[id];if(!m)return {status:'MISSING_MODULE',id,symbol};
 if(symbol==='*')return {status:'NAMESPACE',id,symbol};
 const next=new Set(visited).add(k),entry=Object.hasOwn(m.exports,symbol)?m.exports[symbol]:null;
 const follow=b=>{const t=targetOf(id,b.source);return t?resolveExport(modules,t,b.imported,next):{status:'EXTERNAL_OR_UNSUPPORTED',id,symbol,source:b.source}};
 if(entry){if(entry.source)return follow(entry);const binding=Object.hasOwn(m.imports,entry.local)?m.imports[entry.local]:null;return binding?follow(binding):{status:'RESOLVED_LOCAL',id,symbol,local:entry.local}}
 if(symbol==='default'||!m.stars.length)return {status:'MISSING_EXPORT',id,symbol};
 const branches=m.stars.map(source=>{const t=targetOf(id,source);return t?resolveExport(modules,t,symbol,next):{status:'EXTERNAL_OR_UNSUPPORTED',id,symbol,source}});
 const concrete=branches.filter(x=>['RESOLVED_LOCAL','NAMESPACE'].includes(x.status));const identities=new Map(concrete.map(x=>[JSON.stringify([x.id,x.local??x.symbol]),x]));
 if(identities.size>1)return {status:'AMBIGUOUS',id,symbol};
 if(branches.some(x=>!['RESOLVED_LOCAL','NAMESPACE','MISSING_EXPORT','CYCLE'].includes(x.status)))return {status:'UNRESOLVED_STAR',id,symbol};
 return identities.size===1?[...identities.values()][0]:{status:branches.some(x=>x.status==='CYCLE')?'CYCLE':'MISSING_EXPORT',id,symbol};
}
