import test from 'node:test';
import assert from 'node:assert/strict';
import { dispatch, Router } from '../src/api/native-router.js';
import { mediaFileName, parseRange } from '../src/api/media-read.js';
test('Web request router preserves params, JSON and middleware',async()=>{
 const router=Router();
 router.use('/attempts',(_req,res,next)=>{res.setHeader('X-Test','true');next();});
 router.put('/attempts/:id',(req,res,next)=>{res.locals.owner='teacher';next();},async(req,res)=>{res.status(201).json({id:req.params.id,owner:res.locals.owner,body:req.body});});
 const response=await dispatch([router],new Request('http://localhost/attempts/abc',{method:'PUT',headers:{'Content-Type':'application/json'},body:'{"value":1}'}),'/attempts/abc');
 assert.equal(response.status,201);assert.equal(response.headers.get('X-Test'),'true');
 assert.deepEqual(await response.json(),{id:'abc',owner:'teacher',body:{value:1}});
});
test('malformed and oversized JSON are rejected',async()=>{
 const router=Router();router.post('/x',(_req,res)=>{res.json({ok:true});});
 const make=(body:string)=>new Request('http://localhost/x',{method:'POST',headers:{'Content-Type':'application/json'},body});
 assert.equal((await dispatch([router],make('{'),'/x')).status,400);
 assert.equal((await dispatch([router],make('x'.repeat(2*1024*1024+1)),'/x')).status,413);
 assert.equal((await dispatch([router],make('{}'),'/unknown')).status,404);
});
test('media ranges and filenames reject traversal and malformed ranges',()=>{
 assert.deepEqual(parseRange('bytes=0-9',100),[0,9]);assert.deepEqual(parseRange('bytes=-10',100),[90,99]);assert.deepEqual(parseRange('bytes=90-',100),[90,99]);assert.equal(parseRange('bytes=100-',100),null);
 assert.equal(mediaFileName('/media/../.env'),null);assert.equal(mediaFileName('/media/00000000-0000-0000-0000-000000000000.exe'),null);
 assert.equal(mediaFileName('/media/00000000-0000-0000-0000-000000000000.video.webm')?.type,'video/webm');
});
