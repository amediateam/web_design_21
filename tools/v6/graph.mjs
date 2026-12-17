import {scopeGraph,children} from '../v4/scope.mjs';
const isFn=n=>['FunctionDeclaration','FunctionExpression','ArrowFunctionExpression'].includes(n?.type);
const own=(g,n)=>{for(let p=n;p;p=g.parents.get(p))if(isFn(p))return p;return g.ast};
const target=(g,n)=>{
 if(n?.type!=='Identifier')return null;
 const b=g.bindingAt(n);if(!b||b.redeclared||b.writes.length)return null;
 if(b.kind==='function'&&b.init?.type==='FunctionDeclaration')return b.init;
 if(b.kind==='const'&&isFn(b.init)&&Array.isArray(b.destructure)&&b.destructure.length===0)return b.init;
 return null
};
export function graphOracle(id,source){
 const g=scopeGraph(id,source),owners=[g.ast,...g.nodes.filter(isFn)],regions=[],calls=[],captures=[],crossEdges=[];
 const regionId=n=>id+':'+n.start+':'+n.type;
 for(const f of owners){
  const r={id:regionId(f),offset:f.start,kind:f.type,nodes:[],edges:[],unsupported:[]};
  const add=(type,n)=>{const i=r.nodes.length;r.nodes.push({id:i,type,offset:n?.start??null});return i};
  const edge=(from,to,kind='next')=>r.edges.push({from,to,kind});
  const entry=add('entry'),exit=add('exit');
  function seq(list,prev){for(const n of list)prev=stmt(n,prev);return prev}
  function stmt(n,prev){
   if(!prev.length)return [];
   if(n.type==='BlockStatement')return seq(n.body,prev);
   if(n.type==='FunctionDeclaration'||n.type==='ImportDeclaration'||n.type==='EmptyStatement')return prev;
   if(n.type==='ExportNamedDeclaration'&&n.declaration)return stmt(n.declaration,prev);
   if(n.type==='ExportNamedDeclaration'&&!n.declaration)return prev;
   if(n.type==='IfStatement'||n.type==='WhileStatement'){
    const t=add('test',n.test),a=add('branch-true',n),b=add('branch-false',n);
    for(const p of prev)edge(p,t);edge(t,a,'true');edge(t,b,'false');
    const yes=stmt(n.type==='IfStatement'?n.consequent:n.body,[a]);
    if(n.type==='WhileStatement'){for(const p of yes)edge(p,t,'back');return [b]}
    return [...yes,...(n.alternate?stmt(n.alternate,[b]):[b])]
   }
   const supported=['VariableDeclaration','ExpressionStatement','ReturnStatement'].includes(n.type);
   const v=add(supported?n.type:'unsupported',n);for(const p of prev)edge(p,v);
   if(!supported)r.unsupported.push({offset:n.start,type:n.type});
   if(n.type==='ReturnStatement'){edge(v,exit,'return');return []}
   return [v]
  }
  const list=f===g.ast?f.body:f.body.type==='BlockStatement'?f.body.body:null;
  if(list){for(const p of seq(list,[entry]))edge(p,exit)}
  else{const x=add('expression-return',f.body);edge(entry,x);edge(x,exit,'return')}
  r.status=r.unsupported.length?'PARTIAL':'STATEMENT_GRAPH_ONLY';regions.push(r)
 }
 for(const n of g.nodes){
  if(n.type==='CallExpression'){
   const owner=own(g,n),t=target(g,n.callee),call={offset:n.start,caller:regionId(owner),callee:t?regionId(t):null,status:t?'LEXICAL_TARGET_CANDIDATE':'UNRESOLVED'};
   calls.push(call);
   if(t){crossEdges.push({from:call.caller,to:call.callee,site:n.start,kind:'call'},{from:call.callee,to:call.caller,site:n.start,kind:'return-summary'})}
  }
  if(n.type!=='Identifier')continue;
  const b=g.bindingAt(n),p=g.parents.get(n);
  if(!b||!p||g.declBinding.has(n)||p.type==='MemberExpression'&&p.property===n&&!p.computed||p.type==='Property'&&p.key===n&&!p.computed&&!p.shorthand||/^Import/.test(p.type)||/^Export/.test(p.type))continue;
  const f=own(g,n);if(f===g.ast)continue;
  let s=g.scopes[b.scope],bindingOwner=g.ast;
  for(;s;s=s.parent){if(s.type==='parameters'||s.type==='function-name'){bindingOwner=s.node;break}if(s.type==='function-body'){bindingOwner=own(g,s.node);break}}
  if(bindingOwner!==f)captures.push({function:regionId(f),binding:b.id,offset:n.start,origin:regionId(bindingOwner),kind:b.writes.length?'capture-mutable-candidate':'capture-candidate'})
 }
 return {regions,calls,crossEdges,captures,scope:'statement CFG plus lexical call/return summary edges, not full expression-level ICFG'}
}
export function ssaOracle(id,source){
 const g=scopeGraph(id,source),out=[];
 for(const f of g.nodes.filter(n=>isFn(n)&&n.body.type==='BlockStatement')){
  const defs=[],uses=[],phis=[],unsupported=[];let serial=0;
  const version=(binding,offset,kind,inputs)=>{const v={version:++serial,binding,offset,kind};if(inputs)v.inputs=inputs;defs.push(v);if(kind==='phi')phis.push(v);return v.version};
  const bind=n=>g.bindingAt(n)?.id;
  const read=(n,env)=>{if(!n)return;if(isFn(n)){unsupported.push({offset:n.start,type:'nested expression function'});return}
   if(n.type==='Identifier'){const b=bind(n);if(b)uses.push({offset:n.start,binding:b,version:env.get(b)??null});return}
   if(n.type==='Literal')return;
   if(n.type==='BinaryExpression'||n.type==='LogicalExpression'||n.type==='UnaryExpression'){for(const c of children(n))read(c,env);return}
   unsupported.push({offset:n.start,type:n.type})
  };
  function seq(list,env){let live=true;for(const n of list){if(!live)break;({env,live}=stmt(n,env))}return {env,live}}
  function stmt(n,env){
   if(n.type==='BlockStatement')return seq(n.body,env);
   if(n.type==='EmptyStatement')return {env,live:true};
   if(n.type==='VariableDeclaration'){for(const d of n.declarations){if(n.kind==='var'||d.id.type!=='Identifier'||!d.init){unsupported.push({offset:d.start,type:'declaration'});continue}read(d.init,env);const b=g.declBinding.get(d.id)?.id;if(b)env.set(b,version(b,d.start,'definition'))}return {env,live:true}}
   if(n.type==='ExpressionStatement'&&n.expression.type==='AssignmentExpression'&&n.expression.operator==='='&&n.expression.left.type==='Identifier'){
    const a=n.expression,b=bind(a.left);read(a.right,env);if(b&&env.has(b))env.set(b,version(b,a.start,'definition'));else unsupported.push({offset:n.start,type:'nonlocal assignment'});return {env,live:true}}
   if(n.type==='ReturnStatement'){read(n.argument,env);return {env,live:false}}
   if(n.type==='IfStatement'){
    read(n.test,env);const a=stmt(n.consequent,new Map(env)),b=n.alternate?stmt(n.alternate,new Map(env)):{env:new Map(env),live:true};
    if(!a.live)return b;if(!b.live)return a;
    const m=new Map(env);for(const k of env.keys()){const x=a.env.get(k),y=b.env.get(k);m.set(k,x===y?x:version(k,n.start,'phi',[{branch:'true',version:x},{branch:'false',version:y}]))}return {env:m,live:true}
   }
   unsupported.push({offset:n.start,type:n.type});return {env,live:true}
  }
  const env=new Map();for(const p of f.params){if(p.type!=='Identifier'){unsupported.push({offset:p.start,type:'parameter'});continue}const b=g.declBinding.get(p)?.id;if(b)env.set(b,version(b,p.start,'parameter'))}
  seq(f.body.body,env);
  out.push({offset:f.start,status:unsupported.length?'HOLD_UNSUPPORTED':'STRUCTURED_ACYCLIC_SUBSET',defs,uses,phis,unsupported})
 }
 return out
}
