import { createHmac,timingSafeEqual } from 'node:crypto';
import { settings } from '../core/config.js';
import { teacherSubject,hashToken,verifyToken,sessionResultToken } from '../core/jwt.js';
import { AttemptModel } from '../models/attempt.model.js';
import { ExamModel } from '../models/exam.model.js';
import { managedMedia,mediaInfo } from './media-storage.js';

const lifetime=2*60*60;
type Claim={file:string;role:'TEACHER'|'GUEST'|'RESULT';subject:string;auth?:string;exp:number};
function sign(value:string){
 if(Buffer.byteLength(settings.jwtSecret)<32)throw new Error('JWT_SECRET too short');
 return createHmac('sha256',settings.jwtSecret).update('media-ticket:'+value).digest('base64url');
}
function sameFile(value:unknown,name:string){return managedMedia(value)?.name===name;}
/** Only actual media fields, never arbitrary text or learner identity fields. */
export function hasMediaReference(value:unknown,name:string):boolean{
 if(!value||typeof value!=='object')return false;
 if(Array.isArray(value))return value.some(item=>hasMediaReference(item,name));
 for(const [key,item] of Object.entries(value)){
  if((key==='imageUrls'||key==='audioUrls')&&Array.isArray(item)&&item.some(url=>sameFile(url,name)))return true;
  if(key==='audioUrl'&&sameFile(item,name))return true;
  if(item&&typeof item==='object'&&hasMediaReference(item,name))return true;
 }
 return false;
}
export async function canAccessMedia(name:string,user:{role:string;_id:string},attempt?:any) {
 const info=await mediaInfo(name);
 if(!info)return false;
 if(user.role==='TEACHER')return true;
 if(!attempt||!['GUEST','RESULT'].includes(user.role)||attempt.id!==user._id)return false;
 if(user.role==='RESULT'&&(attempt.status!=='GRADED'||!attempt.grading?.releasedAt||attempt.revokedAt))return false;
 if(info.owner&&info.owner!=='teacher')return info.owner===attempt.id;
 const exam=await ExamModel.findById(attempt.examId).lean();
 if(hasMediaReference(exam,name))return true;
 // Legacy files without ownership metadata can only be reused from the existing saved answer.
 return !info.owner&&hasMediaReference(attempt.toJSON().answers,name);
}
export function issueMediaTicket(file:string,user:{role:string;_id:string},bearer:string){
 const now=Math.floor(Date.now()/1000);
 const claim:Claim={file,role:user.role==='TEACHER'?'TEACHER':user.role==='RESULT'?'RESULT':'GUEST',subject:user.role==='TEACHER'?teacherSubject():user._id,exp:now+lifetime};
 if(claim.role==='TEACHER'){
  const tokenPayload=JSON.parse(Buffer.from(bearer.split('.')[1]??'','base64url').toString());
  claim.exp=Math.min(claim.exp,tokenPayload.exp);
 }else claim.auth=hashToken(bearer);
 const value=Buffer.from(JSON.stringify(claim)).toString('base64url');
 return value+'.'+sign(value);
}
export async function verifyMediaTicket(file:string,ticket:string|null) {
 if(!ticket||ticket.length>2048||!(/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/).test(ticket))return false;
 try{
 const [value,signature]=ticket.split('.') as [string,string];
 const expected=Buffer.from(sign(value)),actual=Buffer.from(signature);
 if(actual.length!==expected.length||!timingSafeEqual(actual,expected))return false;
 const claim=JSON.parse(Buffer.from(value,'base64url').toString()) as Claim;
 const now=Math.floor(Date.now()/1000);
 if(claim.file!==file||!Number.isInteger(claim.exp)||claim.exp<=now||claim.exp>now+lifetime)return false;
 if(claim.role==='TEACHER')return claim.subject===teacherSubject();
 if(!(/^[a-f0-9]{24}$/).test(claim.subject)||!claim.auth)return false;
 if(claim.role==='RESULT'){
  if(claim.auth!==hashToken(sessionResultToken(claim.subject)))return false;
  return !!await AttemptModel.exists({_id:claim.subject,revokedAt:null,status:'GRADED','grading.releasedAt':{$ne:null}});
 }
 if(claim.role!=='GUEST')return false;
 return !!await AttemptModel.exists({_id:claim.subject,accessTokenHash:claim.auth,revokedAt:null,status:{$ne:'INVITED'}});
 }catch{return false;}
}
export async function verifyNewAudioReferences(answers:Record<string,Record<string,unknown>>,attempt:any) {
 const previous=attempt.toJSON().answers;
 for(const [skill,items] of Object.entries(answers))for(const [questionId,raw] of Object.entries(items)){
  const value=(raw as {audioUrl?:string}).audioUrl;if(!value)continue;
  if(previous?.[skill]?.[questionId]?.audioUrl===value)continue;
  const file=managedMedia(value);
  if(!file||value!==settings.apiV1Prefix+'/media/'+file.name)throw new Error('Upload recordings through the application');
  const info=await mediaInfo(file.name);
  if(!info||info.owner!==attempt.id||!file.type.startsWith('audio/'))throw new Error('Recording does not belong to this learner session');
 }
}
