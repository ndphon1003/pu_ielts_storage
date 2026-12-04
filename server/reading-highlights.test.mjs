import test from 'node:test';
import assert from 'node:assert/strict';
import {normalizeRanges,subtractRanges,textFingerprint,updateBlock} from '../lib/reading-highlights.mjs';
test('merge adjacent and overlapping highlights without changing original intervals',()=>{
 const source=[[8,10],[2,6],[4,8],[12,14],[0,0],[-1,2],[14,100]];
 assert.deepEqual(normalizeRanges(source,20),[[2,10],[12,14]]);
 assert.deepEqual(source[0],[8,10]);
});
test('remove only selected portion, including across several ranges',()=>{
 assert.deepEqual(subtractRanges([[0,10],[12,20]],[[3,5],[8,15]]),[[0,3],[5,8],[15,20]]);
});
test('records are scoped to stable blocks and changed text invalidates old offsets',()=>{
 const signature=textFingerprint('hello world');
 let records=updateBlock({},'passage',signature,11,[[0,5]],'highlight');
 records=updateBlock(records,'group:1',signature,11,[[6,11]],'highlight');
 records=updateBlock(records,'passage',signature,11,[[2,4]],'remove');
 assert.deepEqual(records.passage.ranges,[[0,2],[4,5]]);
 assert.deepEqual(records['group:1'].ranges,[[6,11]]);
 records=updateBlock(records,'passage',textFingerprint('changed'),7,[[0,2]],'highlight');
 assert.deepEqual(records.passage.ranges,[[0,2]]);
 assert.notEqual(records.passage.signature,signature);
});
