import test from 'node:test';
import assert from 'node:assert/strict';
import {hasMediaReference,issueMediaTicket,verifyMediaTicket} from '../src/api/media-access.js';
import {settings} from '../src/core/config.js';
import {issueToken} from '../src/core/jwt.js';
const name='00000000-0000-0000-0000-000000000000.wav';
test('only media reference fields count',()=>{
 const url='/api/v1/media/'+name;
 assert.equal(hasMediaReference({text:url},name),false);
 assert.equal(hasMediaReference({content:{audioUrls:[url]}},name),true);
 assert.equal(hasMediaReference({answers:{speaking:{one:{audioUrl:url}}}},name),true);
});
test('teacher media ticket is scoped to a file and credential version',async()=>{
 settings.jwtSecret='test-only-long-secret-for-media-12345678';
 settings.teacherUsername='teacher';settings.teacherPassword='test-only-password';
 const ticket=issueMediaTicket(name,{role:'TEACHER',_id:'teacher'},issueToken());
 assert.equal(await verifyMediaTicket(name,ticket),true);
 assert.equal(await verifyMediaTicket('other.wav',ticket),false);
 assert.equal(await verifyMediaTicket(name,ticket+'x'),false);
 settings.teacherPassword='rotated-password';
 assert.equal(await verifyMediaTicket(name,ticket),false);
});
