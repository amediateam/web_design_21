"""Offline evidence audit. No production network or code execution."""
import argparse, collections, hashlib, json, pathlib, subprocess, zipfile
ROOT=pathlib.Path(__file__).resolve().parents[2]
def read(path): return json.loads((ROOT/path).read_text())
def digest(data): return hashlib.sha256(data).hexdigest()
def verify_artifacts(directory, manifest, packaging=None):
    result={}
    for a in manifest:
        p=directory/f"github-actions-artifact-{a['id']}.zip"
        actual_bytes=p.stat().st_size
        if actual_bytes>64*1024*1024: raise ValueError("artifact size limit")
        actual_sha=digest(p.read_bytes())
        exact=actual_bytes==a['bytes'] and actual_sha==a['sha256']
        if not exact and packaging is None: raise ValueError(f"archive hash mismatch {a['id']}")
        if packaging is not None: packaging.append({'id':a['id'],'expectedBytes':a['bytes'],'expectedSha256':a['sha256'],'actualBytes':actual_bytes,'actualSha256':actual_sha,'zipExact':exact})
        print('V11_ZIP '+json.dumps({'id':a['id'],'bytes':actual_bytes,'sha256':actual_sha,'exact':exact}))
        with zipfile.ZipFile(p) as z:
            if sorted(z.namelist())!=sorted(m['path'] for m in a['members']):
                raise ValueError("member set mismatch")
            for m in a['members']:
                if z.getinfo(m['path']).file_size!=m['bytes']: raise ValueError("member size mismatch")
                data=z.read(m['path'])
                if digest(data)!=m['sha256']: raise ValueError("member hash mismatch")
                result[(a['version'],m['path'])]=json.loads(data)
            if z.testzip() is not None: raise ValueError("CRC mismatch")
    return result
def git_tree(sha):
    raw=subprocess.check_output(['git','ls-tree','-r','-z',sha],cwd=ROOT)
    return {p.decode():meta.split()[2].decode() for line in raw.split(b'\0') if line for meta,p in [line.split(b'\t',1)] if meta.split()[1]==b'blob'}
def verify_history(history):
    current=git_tree(history[-1]['sha']); out=[]
    for h in history:
        t=git_tree(h['sha']);identical=sum(current.get(k)==v for k,v in t.items())
        if len(t)!=h['files'] or identical!=h['identicalInV10'] or set(t)-set(current): raise ValueError("history mismatch")
        out.append({**h,'missing':0})
    head=git_tree('HEAD')
    if any(head.get(k)!=v for k,v in current.items()): raise ValueError("V10 baseline changed")
    return out
def consolidate(a,b,snapshot):
    observations=collections.defaultdict(list)
    for version,inventory in [(1,a),(2,b)]:
        for r in inventory['records']:
            observations[r['url']].append({k:r[k] for k in ('status','bytes','sha256') if k in r}|{'version':version})
    records=[]; conflicts=[]
    for url,obs in sorted(observations.items()):
        bodies={(r.get('bytes'),r.get('sha256')) for r in obs if r['status']==200}
        if len(bodies)>1: conflicts.append(url)
        records.append({'url':url,'observations':obs,'bodyAvailable':False})
    verified={u:next((r for r in obs if r['status']==200),None) for u,obs in observations.items()}
    entry=snapshot['entrySha256']
    if verified['https://snew.ai/assets/index-nqOizKbO.js']['sha256']!=entry: raise ValueError("entry hash mismatch")
    status=collections.Counter(r['status'] for obs in observations.values() for r in obs)
    return {'records':records,'summary':{'observations':sum(status.values()),'uniqueUrls':len(records),'httpObservations':dict(status),'unique200':sum(v is not None for v in verified.values()),'uniqueJs200':sum(v is not None and u.endswith('.js') for u,v in verified.items()),'uniqueCss200':sum(v is not None and u.endswith('.css') for u,v in verified.items()),'bodyHashConflicts':len(conflicts),'originalBodiesAvailable':0,'originalEntrySha256':entry,'exports':len(snapshot['exports']),'dynamicSites':len(snapshot['imports']),'uniqueDynamicTargets':len({x['target'] for x in snapshot['imports']}),'productionRequestsV11':0},'conflicts':conflicts,'status':'METADATA_ONLY; HTTP_403_BLOCKED; SOURCE_RECOVERY_HOLD'}
def main():
    p=argparse.ArgumentParser();p.add_argument('artifact_directory',type=pathlib.Path);p.add_argument('--output',type=pathlib.Path,default=ROOT/'evidence/v11/generated/report.json');args=p.parse_args()
    m=read('evidence/v11/artifact-manifest.json'); packaging=[]; data=verify_artifacts(args.artifact_directory,m,packaging)
    if not all(x['zipExact'] for x in packaging): raise ValueError('strict ZIP identity gate failed')
    v1=data[(1,'inventory.json')]; v2=data[(2,'inventory.json')]
    if v1!=read('evidence/v1/inventory.json'): raise ValueError("committed V1 inventory differs")
    snap=read('evidence/v3/entry-snapshot.json')
    report=consolidate(v1,v2,snap)
    ast=data[(2,'ast-graph.json')]['modules']['https://snew.ai/assets/index-nqOizKbO.js']
    if len(ast['imports'])!=len(snap['imports']) or len(ast['exports'])!=len(snap['exports']): raise ValueError("AST counts differ")
    if data[(10,'report.json')]['summary']!=read('evidence/v10/local-acceptance.json')['offline']: raise ValueError("V10 report differs")
    history=verify_history(read('evidence/v11/history.json'))
    report['history']=history;report['packaging']=packaging;report['summary'].update({'artifactsVerified':len(m),'zipExact':sum(x['zipExact'] for x in packaging),'zipPackagingDifferences':sum(not x['zipExact'] for x in packaging),'membersVerified':len(data),'historicalFilesIdentical':history[-1]['files'],'lockEntries':len(read('package-lock.json')['packages'])})
    args.output.parent.mkdir(parents=True,exist_ok=True);args.output.write_text(json.dumps(report,indent=2)+'\n')
    print('V11_SUMMARY '+json.dumps(report['summary'],sort_keys=True))
if __name__=='__main__':main()
