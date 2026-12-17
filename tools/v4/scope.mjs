import {parse} from 'acorn';
export const name=n=>n?.type==='Identifier'?n.name:n?.type==='Literal'&&typeof n.value==='string'?n.value:null;
export const member=n=>n?.type==='MemberExpression'?(n.computed?(n.property.type==='Literal'?name(n.property):null):name(n.property)):null;
export function children(n){return Object.entries(n).flatMap(([k,v])=>k==='loc'?[]:Array.isArray(v)?v.filter(x=>x?.type):v?.type?[v]:[])}
export function pattern(n,fn,path=[]){if(!n)return;switch(n.type){case 'Identifier':fn(n,path);break;case 'AssignmentPattern':pattern(n.left,fn,null);break;case 'RestElement':pattern(n.argument,fn,null);break;case 'ArrayPattern':n.elements.forEach(x=>pattern(x,fn,null));break;case 'ObjectPattern':for(const p of n.properties){const k=p.type==='Property'&&(!p.computed||p.key.type==='Literal')?name(p.key):null;pattern(p.type==='Property'?p.value:p.argument,fn,path&&k!==null?[...path,k]:null)}break}}
const isFn=n=>['FunctionDeclaration','FunctionExpression','ArrowFunctionExpression'].includes(n.type);
export function scopeGraph(id,code){
 const ast=parse(code,{ecmaVersion:'latest',sourceType:'module'}),scopes=[],bindings=[],nodes=[],at=new WeakMap(),parents=new WeakMap(),decls=new WeakSet(),declBinding=new WeakMap();
 const create=(type,parent,node)=>{const s={id:scopes.length,type,parent,node,bindings:new Map()};scopes.push(s);return s};
 const root=create('module',null,ast);
 const declare=(s,n,kind,extra={})=>{if(!n)return;decls.add(n);let b=s.bindings.get(n.name);if(!b){b={id:id+'#'+s.id+':'+n.start+':'+n.name,name:n.name,scope:s.id,kind,offset:n.start,writes:[],...extra};s.bindings.set(n.name,b);bindings.push(b)}else{b.redeclared=true}declBinding.set(n,b);return b};
 const varScope=s=>{while(!['module','function-body','static-block'].includes(s.type))s=s.parent;return s};
 const lookup=(s,k)=>{for(;s;s=s.parent)if(s.bindings.has(k))return s.bindings.get(k);return null};
 function visit(n,s,p=null){
  if(!n)return;at.set(n,s);parents.set(n,p);nodes.push(n);
  if(n.type==='Program'){for(const c of n.body)visit(c,s,n);return}
  if(n.type==='ImportDeclaration'){for(const x of n.specifiers){declare(s,x.local,'import',{source:n.source.value,imported:x.type==='ImportNamespaceSpecifier'?'*':x.type==='ImportDefaultSpecifier'?'default':name(x.imported)});visit(x,s,n)}return}
  if(n.type==='VariableDeclaration'){for(const d of n.declarations){pattern(d.id,(x,path)=>declare(n.kind==='var'?varScope(s):s,x,n.kind,{init:d.init,destructure:path}));visit(d,s,n)}return}
  if(isFn(n)){
   if(n.type==='FunctionDeclaration'&&n.id)declare(s,n.id,'function',{init:n});
   let outer=s;
   if(n.type==='FunctionExpression'&&n.id){outer=create('function-name',s,n);declare(outer,n.id,'function-name',{init:n})}
   const params=create('parameters',outer,n);
   for(const param of n.params)pattern(param,x=>declare(params,x,'parameter'));
   for(const param of n.params)visit(param,params,n);
   const body=create('function-body',params,n.body);
   if(n.body.type==='BlockStatement'){at.set(n.body,body);parents.set(n.body,n);nodes.push(n.body);for(const c of n.body.body)visit(c,body,n.body)}else visit(n.body,body,n);
   return
  }
  if(n.type==='ClassDeclaration'||n.type==='ClassExpression'){
   if(n.type==='ClassDeclaration'&&n.id)declare(s,n.id,'class',{init:n});
   const cls=create('class',s,n);if(n.id)declare(cls,n.id,'class-name',{init:n});visit(n.superClass,cls,n);visit(n.body,cls,n);return
  }
  if(n.type==='CatchClause'){const c=create('catch',s,n);pattern(n.param,x=>declare(c,x,'catch'));visit(n.param,c,n);visit(n.body,c,n);return}
  if(n.type==='BlockStatement'||n.type==='StaticBlock'){const b=create(n.type==='StaticBlock'?'static-block':'block',s,n);for(const c of n.body)visit(c,b,n);return}
  if(n.type==='SwitchStatement'){visit(n.discriminant,s,n);const b=create('switch',s,n);for(const c of n.cases)visit(c,b,n);return}
  if(['ForStatement','ForInStatement','ForOfStatement'].includes(n.type)){const b=create('loop',s,n);for(const c of children(n))visit(c,b,n);return}
  for(const c of children(n))visit(c,s,n)
 }
 visit(ast,root);
 const bindingAt=n=>n?.type==='Identifier'?lookup(at.get(n),n.name):null;
 function write(n,offset){if(!n)return;if(n.type==='MemberExpression'){let o=n.object;while(o.type==='MemberExpression')o=o.object;const b=bindingAt(o);if(b)b.writes.push({offset,kind:'member'});return}pattern(n,x=>{const b=bindingAt(x);if(b)b.writes.push({offset,kind:'binding'})})}
 for(const n of nodes){if(n.type==='AssignmentExpression')write(n.left,n.start);if(n.type==='UpdateExpression')write(n.argument,n.start);if(n.type==='UnaryExpression'&&n.operator==='delete')write(n.argument,n.start);if(['ForInStatement','ForOfStatement'].includes(n.type)&&n.left.type!=='VariableDeclaration')write(n.left,n.start)}
 return {id,ast,root,scopes,bindings,nodes,at,parents,declBinding,bindingAt,lookup}
}
