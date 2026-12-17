import {scopeGraph,member} from '../v4/scope.mjs';
class Hold extends Error{}
const fail=reason=>{throw new Hold(reason)};
const scalar=v=>v===null||typeof v==='boolean'||typeof v==='string'||typeof v==='number'&&Number.isFinite(v);
const ref=v=>v&&typeof v==='object'&&Object.hasOwn(v,'allocation');
const safeKey=k=>typeof k==='string'&&k!=='__proto__'&&k!=='constructor'&&k!=='prototype';
export function interpret(id,source,entry,args,{maxSteps=4000,maxDepth=16}={}){
 const g=scopeGraph(id,source),heap=new Map(),points=[],mutations=[],paths=[],calls=[];let steps=0,nextAlloc=0;
 const tick=()=>{if(++steps>maxSteps)fail('step budget')};
 // Only top-level function declarations are callable; module initializers are never executed.
 if(g.ast.body.some(n=>n.type!=='FunctionDeclaration'&&n.type!=='EmptyStatement'))return {status:'HOLD',reason:'unsupported module initialization'};
 const funcs=new Map();
 for(const n of g.ast.body)if(n.type==='FunctionDeclaration'&&n.id){const b=g.root.bindings.get(n.id.name);if(b&&!b.redeclared&&!b.writes.length)funcs.set(b.id,n)}
 const bind=n=>g.bindingAt(n)?.id;
 const get=(n,env)=>{const b=bind(n);if(!b||!env.has(b))fail('uninitialized or captured binding');return env.get(b)};
 const set=(b,v,env,offset)=>{if(!b)fail('unknown binding');env.set(b,v);if(ref(v))points.push({binding:b,allocation:v.allocation,offset})};
 const prop=(n,env,depth)=>{const o=expression(n.object,env,depth),k=n.computed?expression(n.property,env,depth):member(n);if(!ref(o)||!safeKey(k))fail('unsupported member');const record=heap.get(o.allocation);if(!record)fail('missing allocation');return {o,k,record}};
 function binary(op,a,b){
  if(!scalar(a)||!scalar(b))fail('non-scalar binary');
  let v;switch(op){case '+':v=a+b;break;case '-':v=a-b;break;case '*':v=a*b;break;case '/':v=a/b;break;case '%':v=a%b;break;case '===':v=a===b;break;case '!==':v=a!==b;break;case '<':v=a<b;break;case '<=':v=a<=b;break;case '>':v=a>b;break;case '>=':v=a>=b;break;default:fail('operator')}
  if(!scalar(v))fail('nonfinite result');return v
 }
 function expression(n,env,depth){
  tick();if(!n)fail('missing expression');
  switch(n.type){
   case 'Literal':if(scalar(n.value))return n.value;fail('literal');break;
   case 'Identifier':return get(n,env);
   case 'BinaryExpression':return binary(n.operator,expression(n.left,env,depth),expression(n.right,env,depth));
   case 'UnaryExpression':{const a=expression(n.argument,env,depth);if(!scalar(a))fail('unary object');const v=n.operator==='!'?!a:n.operator==='-'?-a:n.operator==='+'?+a:undefined;if(!scalar(v))fail('unary operator');return v}
   case 'LogicalExpression':{const a=expression(n.left,env,depth);if(n.operator==='&&')return a?expression(n.right,env,depth):a;if(n.operator==='||')return a?a:expression(n.right,env,depth);if(n.operator==='??')return a===null?expression(n.right,env,depth):a;fail('logical')}
   case 'ConditionalExpression':{const b=!!expression(n.test,env,depth);paths.push({offset:n.start,branch:b});return expression(b?n.consequent:n.alternate,env,depth)}
   case 'ObjectExpression':{const allocation=id+':'+n.start+'@'+(++nextAlloc),record=new Map();for(const p of n.properties){if(p.type!=='Property'||p.kind!=='init'||p.method||p.computed)fail('object shape');const k=p.key.type==='Identifier'?p.key.name:p.key.value;if(!safeKey(k))fail('unsafe key');record.set(k,expression(p.value,env,depth))}heap.set(allocation,record);return {allocation}}
   case 'MemberExpression':{const {record,k}=prop(n,env,depth);if(!record.has(k))fail('missing own property');return record.get(k)}
   case 'AssignmentExpression':{if(n.operator!=='=')fail('assignment operator');if(n.left.type==='Identifier'){const b=bind(n.left),info=g.bindingAt(n.left);if(!env.has(b)||!['let','parameter'].includes(info?.kind))fail('nonlocal or immutable assignment');const v=expression(n.right,env,depth);set(b,v,env,n.start);return v}
    if(n.left.type==='MemberExpression'){const {o,k,record}=prop(n.left,env,depth),v=expression(n.right,env,depth);record.set(k,v);mutations.push({allocation:o.allocation,key:k,offset:n.start});return v}fail('assignment target')}
   case 'CallExpression':{if(n.optional||n.callee.type!=='Identifier')fail('dynamic call');const f=funcs.get(bind(n.callee));if(!f)fail('unresolved call');const values=n.arguments.map(a=>expression(a,env,depth));calls.push({site:n.start,target:f.start,depth});return invoke(f,values,depth+1)}
   default:fail('expression '+n.type)
  }
 }
 function sequence(list,env,depth){for(const n of list){const r=statement(n,env,depth);if(r)return r}return null}
 function statement(n,env,depth){
  tick();
  switch(n.type){
   case 'BlockStatement':return sequence(n.body,env,depth);
   case 'EmptyStatement':return null;
   case 'VariableDeclaration':if(!['let','const'].includes(n.kind))fail('declaration kind');for(const d of n.declarations){if(d.id.type!=='Identifier'||!d.init)fail('declaration shape');set(g.declBinding.get(d.id)?.id,expression(d.init,env,depth),env,d.start)}return null;
   case 'ExpressionStatement':expression(n.expression,env,depth);return null;
   case 'IfStatement':{const b=!!expression(n.test,env,depth);paths.push({offset:n.start,branch:b});return b?statement(n.consequent,env,depth):n.alternate?statement(n.alternate,env,depth):null}
   case 'WhileStatement':while(true){tick();const b=!!expression(n.test,env,depth);paths.push({offset:n.start,branch:b});if(!b)return null;const r=statement(n.body,env,depth);if(r)return r}
   case 'ReturnStatement':return {value:expression(n.argument,env,depth)};
   default:fail('statement '+n.type)
  }
 }
 function invoke(f,values,depth){if(depth>maxDepth)fail('call depth');if(f.async||f.generator||f.params.some(p=>p.type!=='Identifier')||f.params.length!==values.length)fail('function signature');const env=new Map();f.params.forEach((p,i)=>set(g.declBinding.get(p)?.id,values[i],env,p.start));const r=sequence(f.body.body,env,depth);if(!r)fail('implicit return');return r.value}
 try{
  if(!args.every(scalar))fail('input domain');const f=funcs.get(g.root.bindings.get(entry)?.id);if(!f)fail('entry unresolved');const value=invoke(f,args,0);if(!scalar(value))fail('non-scalar output');
  return {status:'FINITE_PATH_RESULT',value,steps,paths,calls,pointsTo:points,mutations}
 }catch(e){if(!(e instanceof Hold))throw e;return {status:'HOLD',reason:e.message,steps,paths,calls,pointsTo:points,mutations}}
}
export function finiteDomain(id,source,entry,domains,{maxCases=128,...limits}={}){
 if(!Array.isArray(domains)||domains.some(d=>!Array.isArray(d)||!d.length||!d.every(scalar)))return {status:'HOLD',reason:'invalid domain',cases:[]};
 let inputs=[[]];for(const d of domains){if(inputs.length*d.length>maxCases)return {status:'HOLD',reason:'case budget',cases:[]};inputs=inputs.flatMap(a=>d.map(v=>[...a,v]))}
 const cases=inputs.map(args=>({args,...interpret(id,source,entry,args,limits)})),complete=cases.every(c=>c.status==='FINITE_PATH_RESULT');
 const values=[];for(const c of cases)if(c.status==='FINITE_PATH_RESULT'&&!values.some(v=>Object.is(v,c.value)))values.push(c.value);
 return {status:complete?'FINITE_DOMAIN_COMPLETE':'HOLD_PARTIAL_DOMAIN',cases,values,scope:'enumerated finite scalar input domain only'}
}
