export function isApiPath(path, prefix = '/api/v1') {return path === prefix || path.startsWith(prefix + '/');}
export function isNextPath(path) {
 const clean=path.replace(/\/$/,'')||'/';
 return ['/','/login','/teacher','/teacher/dashboard','/teacher/exams','/teacher/attempts','/session-unavailable','/_next'].includes(clean)||path.startsWith('/_next/')||/^\/join\/[^/]+$/.test(clean)||/^\/session\/[^/]+(?:\/results)?$/.test(clean)||/^\/teacher\/attempts\/[^/]+$/.test(clean)||/^\/teacher\/exams\/[^/]+\/preview$/.test(clean);
}
export function isLegacyPage(path){return !isNextPath(path)&&/^\/teacher(?:\/.*)?$/.test(path);}
export function teacherReturnPath(requested,origin){const fallback='/teacher/dashboard';if(typeof requested!=='string'||!requested.startsWith('/teacher/'))return fallback;try{const target=new URL(requested,origin);if(target.origin!==origin||!target.pathname.startsWith('/teacher/'))return fallback;return target.pathname+target.search+target.hash;}catch{return fallback;}}
