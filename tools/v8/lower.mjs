import {parse} from 'acorn';
import {buildSSA} from '../v7/ssa.mjs';
// Restricted scalar IR lowering: all expressions must be side-effect free and
// names must refer to already-declared, unique local bindings. No shadowing.
export function lowerScalar(source,entry='main'){
 const ast=parse(source,{ecmaVersion:'latest',sourceType:'module'}),f=ast.body.find(n=>n.type==='FunctionDeclaration'&&n.id.name===entry);
 if(!f)return {status:'HOLD',reason:'entry'};
 const blocks=[],edges=[],seen=new Set(),mutable=new Set();let reason=null;
 const fail=s=>{reason??=s};
 const add=(type,offset,ops=[])=>{const id='b'+blocks.length;blocks.push({id,type,offset,ops});return id};
 const edge=(from,to,kind='next')=>edges.push({from,to,kind});
 const start=add('entry',f.start),exit=add('exit',f.end);
 const params=[];if(f.async||f.generator)fail('function mode');
 for(const p of f.params){if(p.type!=='Identifier'||seen.has(p.name)){fail('parameter');continue}seen.add(p.name);mutable.add(p.name);params.push(p.name)}
 function reads(n,available){if(!n)return [];if(n.type==='Literal'&&(n.value===null||['number','string','boolean'].includes(typeof n.value)))return [];
  if(n.type==='Identifier'){if(!available.has(n.name))fail('unknown or TDZ binding');return [n.name]}
  if(n.type==='BinaryExpression'&&['+','-','*','/','%','===','!==','<','>','<=','>='].includes(n.operator))return [...reads(n.left,available),...reads(n.right,available)];
  if(n.type==='UnaryExpression'&&['!','+','-'].includes(n.operator))return reads(n.argument,available);
  fail('unsupported expression '+n.type);return []
 }
 function seq(list,prev,available,depth){for(const n of list){if(!prev.length)break;prev=stmt(n,prev,available,depth)}return prev}
 function stmt(n,prev,available,depth){
  if(n.type==='BlockStatement')return seq(n.body,prev,new Set(available),depth+1);
  if(n.type==='EmptyStatement')return prev;
  if(n.type==='VariableDeclaration'){if(depth!==0||!['let','const'].includes(n.kind))fail('non-root declaration');let p=prev;for(const d of n.declarations){if(d.id.type!=='Identifier'||seen.has(d.id.name)||!d.init){fail('declaration');continue}const r=reads(d.init,available),name=d.id.name;seen.add(name);available.add(name);if(n.kind==='let')mutable.add(name);const b=add('define',d.start,[{reads:r,writes:[name]}]);for(const x of p)edge(x,b);p=[b]}return p}
  if(n.type==='ExpressionStatement'&&n.expression.type==='AssignmentExpression'&&n.expression.operator==='='&&n.expression.left.type==='Identifier'){const a=n.expression,k=a.left.name;if(!available.has(k)||!mutable.has(k))fail('invalid write');const b=add('define',n.start,[{reads:reads(a.right,available),writes:[k]}]);for(const p of prev)edge(p,b);return [b]}
  if(n.type==='IfStatement'||n.type==='WhileStatement'){
   const t=add('test',n.test.start,[{reads:reads(n.test,available),writes:[]}]),a=add('true',n.start),b=add('false',n.start);for(const p of prev)edge(p,t);edge(t,a,'true');edge(t,b,'false');
   const yes=stmt(n.type==='IfStatement'?n.consequent:n.body,[a],new Set(available),depth+1);
   if(n.type==='WhileStatement'){for(const p of yes)edge(p,t,'back');return [b]}return [...yes,...(n.alternate?stmt(n.alternate,[b],new Set(available),depth+1):[b])]
  }
  if(n.type==='ReturnStatement'){const b=add('return',n.start,[{reads:reads(n.argument,available),writes:[]}]);for(const p of prev)edge(p,b);edge(b,exit,'return');return []}
  fail('unsupported statement '+n.type);return prev
 }
 for(const p of seq(f.body.body,[start],new Set(params),0))edge(p,exit);
 if(reason)return {status:'HOLD',reason,blocks,edges,entry:start};
 return {status:'SCALAR_IR_SUBSET',blocks,edges,entry:start,ssa:buildSSA(blocks,edges,start,params)}
}
// Completion-aware structural CFG. Every potentially throwing expression is
// conservatively given a throw edge. Finally is cloned per pending completion.
export function exceptionalCFG(source,entry='main'){
 const ast=parse(source,{ecmaVersion:'latest',sourceType:'module'}),f=ast.body.find(n=>n.type==='FunctionDeclaration'&&n.id.name===entry);if(!f)return {status:'HOLD',reason:'entry'};
 const nodes=[],edges=[],unsupported=[];let budget=2500;
 const add=(kind,n,pending=null)=>{if(--budget<0)throw Error('graph budget');const id=nodes.length;nodes.push({id,kind,offset:n?.start??null,pending});return id};
 const edge=(from,to,kind)=>edges.push({from,to,kind});
 const start=add('entry',f),normal=add('normal-exit'),returned=add('return-exit'),thrown=add('throw-exit');
 function sequence(list,c){let next=c.normal;for(let i=list.length-1;i>=0;i--)next=stmt(list[i],{...c,normal:next});return next}
 function stmt(n,c){
  if(n.type==='BlockStatement')return sequence(n.body,c);
  if(n.type==='TryStatement'){
   const wrapped={...c};
   if(n.finalizer){for(const kind of ['normal','return','throw','break','continue']){if(c[kind]==null)continue;const resume=add('resume',n.finalizer,kind);edge(resume,c[kind],'resume-'+kind);const fin=sequence(n.finalizer.body,{...c,normal:resume});const dispatch=add('finally',n.finalizer,kind);edge(dispatch,fin,'finally-'+kind);wrapped[kind]=dispatch}}
   let catchTarget=wrapped.throw;
   if(n.handler){const h=add('catch',n.handler);edge(h,stmt(n.handler.body,wrapped),'catch-body');catchTarget=h;if(n.handler.param&&n.handler.param.type!=='Identifier')unsupported.push('catch pattern')}
   return stmt(n.block,{...wrapped,throw:catchTarget})
  }
  const b=add(n.type,n);
  if(n.type==='IfStatement'||n.type==='WhileStatement'){
   const loop=n.type==='WhileStatement',a=stmt(loop?n.body:n.consequent,loop?{...c,normal:b,break:c.normal,continue:b}:c),z=!loop&&n.alternate?stmt(n.alternate,c):c.normal;edge(b,a,'true');edge(b,z,'false');edge(b,c.throw,'potential-throw');return b
  }
  if(n.type==='ReturnStatement'||n.type==='ThrowStatement'){edge(b,n.type==='ReturnStatement'?c.return:c.throw,n.type==='ReturnStatement'?'return':'throw');if(n.argument)edge(b,c.throw,'potential-throw');return b}
  if(n.type==='BreakStatement'||n.type==='ContinueStatement'){const k=n.type==='BreakStatement'?'break':'continue';if(n.label||c[k]==null){unsupported.push(n.type);edge(b,c.throw,'unsupported')}else edge(b,c[k],k);return b}
  if(!['VariableDeclaration','ExpressionStatement','EmptyStatement','FunctionDeclaration'].includes(n.type))unsupported.push(n.type);
  edge(b,c.normal,'normal');if(n.type!=='EmptyStatement'&&n.type!=='FunctionDeclaration')edge(b,c.throw,'potential-throw');return b
 }
 try{edge(start,sequence(f.body.body,{normal,return:returned,throw:thrown,break:null,continue:null}),'enter')}catch(e){return {status:'HOLD',reason:e.message,nodes,edges}}
 return {status:unsupported.length?'HOLD_PARTIAL':'COMPLETION_ROUTING_SUBSET',nodes,edges,entry:start,exits:{normal,return:returned,throw:thrown},unsupported,scope:'structural may-throw graph; not expression-level or path-feasibility proof'}
}
