import {scopeGraph,children} from '../v4/scope.mjs';
import {graphOracle} from '../v6/graph.mjs';
import {interpret} from '../v6/interpreter.mjs';
const isFn=n=>['FunctionDeclaration','FunctionExpression','ArrowFunctionExpression'].includes(n?.type);
const owner=(g,n)=>{for(let p=n;p;p=g.parents.get(p))if(isFn(p))return p;return g.ast};
export function exceptionInventory(id,source){
 const g=scopeGraph(id,source),sites=[];
 for(const n of g.nodes){
  const types={ThrowStatement:'explicit-throw',TryStatement:'try-handler',CallExpression:'potential-call-throw',NewExpression:'potential-constructor-throw',MemberExpression:'potential-property-throw',AwaitExpression:'potential-rejection',ReturnStatement:'return',BreakStatement:'break',ContinueStatement:'continue'};
  if(!types[n.type])continue;let handler=null;
  for(let p=n,up=g.parents.get(p);up&&!isFn(up);p=up,up=g.parents.get(up))if(up.type==='TryStatement'&&up.block===p){handler=up.start;break}
  sites.push({offset:n.start,kind:types[n.type],owner:owner(g,n).start,nearestTryBody:handler,finally:n.type==='TryStatement'&&!!n.finalizer})
 }
 return {sites,status:'SYNTACTIC_ABRUPT_INVENTORY',scope:'not an exceptional CFG; implicit throws, finally override and propagation not resolved'}
}
export function summaries(id,source){
 const g=graphOracle(id,source),out=g.regions.map(r=>({region:r.id,calleeCandidates:g.calls.filter(c=>c.caller===r.id&&c.callee).map(c=>c.callee),unknownCalls:g.calls.filter(c=>c.caller===r.id&&!c.callee).length,captures:g.captures.filter(c=>c.function===r.id).map(c=>c.binding),status:'MAY_EFFECTS_NOT_PROVED'}));
 // Fixed point union of lexical candidate callees and unknown-call markers.
 const m=new Map(out.map(x=>[x.region,x]));let change=true;for(const x of out){x.transitive=new Set(x.calleeCandidates);x.transitiveUnknown=x.unknownCalls>0}
 while(change){change=false;for(const x of out)for(const k of [...x.transitive]){const y=m.get(k);if(!y)continue;if(y.transitiveUnknown&&!x.transitiveUnknown){x.transitiveUnknown=true;change=true}for(const z of y.transitive)if(!x.transitive.has(z)){x.transitive.add(z);change=true}}}
 return out.map(x=>({...x,transitive:[...x.transitive].sort(),closureEnvironment:x.captures.map(binding=>({binding,status:'LEXICAL_CAPTURE_CELL_CANDIDATE'}))}))
}
export function guardedInterpret(id,source,entry,args,limits){
 const g=scopeGraph(id,source),reasons=[];
 // V6 has a flat environment per invocation. Reject repeated lexical scope entries
 // with local declarations, rather than pretending to model TDZ/fresh block cells.
 for(const n of g.nodes){
  if(n.type==='WhileStatement'){
   const descendants=[n.body];while(descendants.length){const p=descendants.pop();if(isFn(p))continue;if(p.type==='VariableDeclaration')reasons.push({offset:p.start,reason:'loop-local lexical lifetime'});descendants.push(...children(p))}
  }
  if(['TryStatement','ThrowStatement','BreakStatement','ContinueStatement','ForStatement','ForInStatement','ForOfStatement','DoWhileStatement','SwitchStatement'].includes(n.type))reasons.push({offset:n.start,reason:'unsupported abrupt or control flow'});
  if(n.type==='CallExpression'&&n.optional)reasons.push({offset:n.start,reason:'optional call'});
 }
 // Unsupported source is never executed; V6 is a simulated interpreter.
 if(reasons.length)return {status:'HOLD',reasons};
 return interpret(id,source,entry,args,limits)
}
