import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
const map=JSON.parse(readFileSync('evidence/v2/landing-map.json','utf8'));
const v1=JSON.parse(readFileSync('evidence/v1/inventory.json','utf8'));
test('landing hypotheses cite actually observed production filenames and existing targets',()=>{for(const entry of map.entries){assert.ok(v1.records.some(r=>r.url.endsWith('/'+entry.chunk)&&r.status===200));assert.ok(existsSync(entry.target));assert.equal(entry.confidence,'filename-role only')}});
