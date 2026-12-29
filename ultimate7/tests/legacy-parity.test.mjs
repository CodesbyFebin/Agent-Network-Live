import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {generate} from '../qualification/legacy-vectors.mjs';
test('actual frozen TypeScript policy oracle regenerates all legacy vectors byte-for-value',async()=>{
 const actual=await generate(),expected=JSON.parse(await readFile(new URL('./legacy-policy-vectors.json',import.meta.url),'utf8'));
 assert.deepEqual(actual,expected);assert.equal(actual.cases.length,27);assert.equal(actual.primitives.length,12);
});
