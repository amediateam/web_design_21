import {parse} from 'acorn';
import {targetOf} from '../v3/symbols.mjs';
// Explicit module environment subset: direct named imports/reexports, local
// scalar cells. Initialization/writes are driven by an explicit test schedule.
export function linkModules(sources){
 const modules=new Map(),cells=new Map(),errors=[];
 for(const [id,source] of Object.entries(sources)){
  const m={locals:new Map(),imports:new Map(),exports:new Map()};modules.set(id,m);
  const ast=parse(source,{ecmaVersion:'latest',sourceType:'module'});
  const declare=n=>{if(n.type!=='VariableDeclaration'||!['let','const'].includes(n.kind)){errors.push({id,reason:'declaration unsupported'});return}for(const d of n.declarations){if(d.id.type!=='Identifier'){errors.push({id,reason:'pattern'});continue}const key=id+':'+d.id.name,c={key,kind:n.kind,initialized:false,value:undefined};m.locals.set(d.id.name,c);cells.set(key,c)}};
  for(const n of ast.body){
   if(n.type==='ImportDeclaration'){if(!n.specifiers.length)errors.push({id,reason:'side effect import'});for(const s of n.specifiers){if(s.type!=='ImportSpecifier'){errors.push({id,reason:'import kind'});continue}m.imports.set(s.local.name,{source:n.source.value,name:s.imported.name??s.imported.value})}}
   else if(n.type==='ExportNamedDeclaration'){if(n.declaration){declare(n.declaration);for(const d of n.declaration.declarations??[])if(d.id.type==='Identifier')m.exports.set(d.id.name,{local:d.id.name})}for(const s of n.specifiers)m.exports.set(s.exported.name??s.exported.value,n.source?{source:n.source.value,name:s.local.name??s.local.value}:{local:s.local.name??s.local.value})}
   else if(n.type==='VariableDeclaration')declare(n);
   else if(n.type!=='EmptyStatement')errors.push({id,reason:'statement unsupported'})
  }
 }
 function resolve(id,name,seen=new Set()){const key=JSON.stringify([id,name]);if(seen.has(key))throw Error('cycle without cell');const m=modules.get(id),x=m?.exports.get(name);if(!x)throw Error('missing export');const next=new Set(seen).add(key);const follow=a=>{const t=targetOf(id,a.source);if(!t)throw Error('external module');return resolve(t,a.name,next)};if(x.source)return follow(x);if(m.locals.has(x.local))return m.locals.get(x.local);if(m.imports.has(x.local))return follow(m.imports.get(x.local));throw Error('missing local')}
 for(const [id,m] of modules){for(const [name,a] of m.imports){try{const t=targetOf(id,a.source);if(!t)throw Error('external module');m.imports.set(name,{...a,cell:resolve(t,a.name)})}catch(e){errors.push({id,name,reason:e.message})}}}
 // Resolve reexports of imported bindings after imports have been linked.
 function exported(id,name,seen=new Set()){const k=JSON.stringify([id,name]);if(seen.has(k))throw Error('cycle');const m=modules.get(id),x=m?.exports.get(name);if(!x)throw Error('missing export');if(x.source){const t=targetOf(id,x.source);return exported(t,x.name,new Set(seen).add(k))}const c=m.locals.get(x.local)??m.imports.get(x.local)?.cell;if(!c)throw Error('unresolved cell');return c}
 for(const [id,m] of modules)for(const name of m.exports.keys())try{exported(id,name)}catch(e){errors.push({id,name,reason:e.message})}
 const ready=()=>{if(errors.length)throw Error('HOLD: incomplete module graph')};
 const cell=(id,name)=>{ready();const m=modules.get(id),c=m?.locals.get(name)??m?.imports.get(name)?.cell;if(!c)throw new ReferenceError(name);return c};
 const scalar=v=>v===null||v===undefined||['number','string','boolean'].includes(typeof v);
 return {status:errors.length?'HOLD':'LINKED_NAMED_CELL_SUBSET',errors,
 identity:(id,name)=>cell(id,name).key,
 init(id,name,value){ready();const c=modules.get(id)?.locals.get(name);if(!c||c.initialized||!scalar(value))throw new TypeError('init');c.value=value;c.initialized=true},
 read(id,name){const c=cell(id,name);if(!c.initialized)throw new ReferenceError(name);return c.value},
 write(id,name,value){const c=cell(id,name);if(!c.initialized)throw new ReferenceError(name);if(modules.get(id).imports.has(name)||c.kind==='const'||!scalar(value))throw new TypeError(name);c.value=value},
 readExport(id,name){ready();const c=exported(id,name);if(!c.initialized)throw new ReferenceError(name);return c.value}};
}
