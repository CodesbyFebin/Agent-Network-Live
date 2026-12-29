import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {digest,evaluateFacts} from '../server/core.mjs';
for(const [i,v] of JSON.parse(readFileSync(new URL('./policy-vectors.json',import.meta.url),'utf8')).entries())test('shared golden policy vector '+i,()=>{assert.deepEqual(evaluateFacts(v.facts),v.expected);assert.equal(digest(v.facts),v.digest)});
