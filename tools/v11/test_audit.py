import hashlib, pathlib, stat, tempfile, unittest, zipfile
from archive_gate import inspect_archive
from audit import consolidate,verify_artifacts
class AuditTests(unittest.TestCase):
    def setUp(self):
        self.tmp=tempfile.TemporaryDirectory();self.addCleanup(self.tmp.cleanup);self.dir=pathlib.Path(self.tmp.name)
        self.data=b'export const x=1'
        self.inv={'records':[{'url':'https://snew.ai/assets/a.js','status':200,'bytes':len(self.data),'sha256':hashlib.sha256(self.data).hexdigest()}]}
    def archive(self,entries):
        p=self.dir/'input.zip'
        with zipfile.ZipFile(p,'w') as z:
            for n,b in entries:z.writestr(n,b)
        return p
    def test_authorization(self):
        with self.assertRaises(ValueError):inspect_archive(self.archive([]),self.inv)
    def test_verified(self):
        r=inspect_archive(self.archive([('assets/a.js',self.data)]),self.inv,True)
        self.assertEqual((r['verified'],r['quarantined'],r['executed'],r['extracted']),(1,0,0,0))
    def test_hash_mismatch(self):
        self.assertEqual(inspect_archive(self.archive([('assets/a.js',b'changed')]),self.inv,True)['quarantined'],1)
    def test_unknown_map(self):
        self.assertEqual(inspect_archive(self.archive([('assets/a.js.map',b'{}')]),self.inv,True)['quarantined'],1)
    def test_wrong_path(self):
        self.assertEqual(inspect_archive(self.archive([('other/a.js',self.data)]),self.inv,True)['quarantined'],1)
    def test_traversal(self):
        for name in ['../a.js','/a.js','a/../b.js','a\\b.js','C:/a.js','a//b.js']:
            with self.subTest(name=name),self.assertRaises(ValueError):inspect_archive(self.archive([(name,b'x')]),self.inv,True)
    def test_duplicate(self):
        with self.assertRaises(ValueError):inspect_archive(self.archive([('a.js',b'x'),('a.js',b'y')]),self.inv,True)
    def test_symlink(self):
        n=zipfile.ZipInfo('assets/a.js');n.create_system=3;n.external_attr=(stat.S_IFLNK|0o777)<<16
        with self.assertRaises(ValueError):inspect_archive(self.archive([(n,b'../secret')]),self.inv,True)
    def test_oversize(self):
        with self.assertRaises(ValueError):inspect_archive(self.archive([('a.js',b'x'*(12*1024*1024+1))]),self.inv,True)
    def test_deduplicate_and_conflicts(self):
        r={'url':'https://snew.ai/assets/index-nqOizKbO.js','status':200,'bytes':1,'sha256':'a'}
        snap={'entrySha256':'a','exports':[],'imports':[]}
        s=consolidate({'records':[r]},{'records':[r]},snap)['summary'];self.assertEqual((s['observations'],s['uniqueUrls'],s['uniqueJs200']),(2,1,1))
        s=consolidate({'records':[r]},{'records':[dict(r,sha256='b')]},snap)['summary'];self.assertEqual(s['bodyHashConflicts'],1)
    def test_artifact_tamper(self):
        p=self.dir/'github-actions-artifact-1.zip';p.write_bytes(b'tampered')
        with self.assertRaises(ValueError):verify_artifacts(self.dir,[{'id':1,'bytes':8,'sha256':'wrong','members':[]}])
    def test_repacked_archive_member_identity(self):
        p=self.dir/'github-actions-artifact-1.zip'; data=b'{}'
        with zipfile.ZipFile(p,'w') as z:z.writestr('report.json',data)
        manifest=[{'version':1,'id':1,'bytes':0,'sha256':'old','members':[{'path':'report.json','bytes':2,'sha256':hashlib.sha256(data).hexdigest()}]}]
        packaging=[]; self.assertEqual(verify_artifacts(self.dir,manifest,packaging),{(1,'report.json'):{}})
        self.assertFalse(packaging[0]['zipExact'])
        manifest[0]['members'][0]['sha256']='wrong'
        with self.assertRaises(ValueError):verify_artifacts(self.dir,manifest,[])
if __name__=='__main__':unittest.main()
