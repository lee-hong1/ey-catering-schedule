const base=Deno.env.get('SUPABASE_URL');
const key=JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS')||'{}').default||Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
const origin='https://lee-hong1.github.io';
const cors={'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Methods':'GET,POST,OPTIONS','Access-Control-Allow-Headers':'content-type,x-board-token,x-admin-token','Vary':'Origin'};
const fields='id,title,body,author,category,room,attachments,pinned,created_at,updated_at,locked,resolved,views';
const rooms=['notices','general','questions','handover','documents','photos','videos','forms'];
const library=['documents','photos','videos','forms'];
const mime={jpg:'image/jpeg',jpeg:'image/jpeg',png:'image/png',webp:'image/webp',gif:'image/gif',mp4:'video/mp4',webm:'video/webm',mov:'video/quicktime',pdf:'application/pdf',txt:'text/plain',csv:'text/csv',doc:'application/octet-stream',docx:'application/octet-stream',xls:'application/octet-stream',xlsx:'application/octet-stream',ppt:'application/octet-stream',pptx:'application/octet-stream',hwp:'application/octet-stream',hwpx:'application/octet-stream',zip:'application/zip'};
class Failure extends Error{constructor(message,status=400){super(message);this.status=status;}}
const fail=(message,status=400)=>{throw new Failure(message,status)};
const response=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{...cors,'Content-Type':'application/json','Cache-Control':'no-store'}});
const hash=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))),v=>v.toString(16).padStart(2,'0')).join('');
const uuid=s=>/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s||'');
async function api(path,method='GET',body,extra={}){return fetch(base+path,{method,headers:{apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json',...extra},body:body===undefined?undefined:JSON.stringify(body)});}
async function db(path,method='GET',body,extra={}){const r=await api('/rest/v1/'+path,method,body,extra);if(!r.ok){console.error('database request failed',r.status);fail('처리하지 못했습니다. 잠시 후 다시 시도해 주세요.',503)}const bodyText=await r.text();return bodyText?JSON.parse(bodyText):null;}
async function bounded(req,max){if(Number(req.headers.get('content-length'))>max)fail('요청 용량이 너무 큽니다.',413);const reader=req.body?.getReader();if(!reader)fail('내용을 확인해 주세요.');let size=0;const chunks=[];while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>max){await reader.cancel();fail('요청 용량이 너무 큽니다.',413)}chunks.push(value)}return new Blob(chunks);}
function text(value,max,required=false){const s=String(value||'').trim();if(s.length>max||(required&&!s))fail('필수 내용과 글자 수를 확인해 주세요.');return s;}
async function cleanup(paths){if(paths.length){const r=await api('/storage/v1/object/board-files','DELETE',{prefixes:paths});if(!r.ok)console.error('attachment cleanup pending');return r.ok}return true;}
Deno.serve(async req=>{
 if(req.headers.get('origin')&&req.headers.get('origin')!==origin)return response({error:'허용되지 않은 요청입니다.'},403);
 if(req.method==='OPTIONS')return new Response(null,{headers:cors});
 let reservation;const uploaded=[];
 try{
 const u=new URL(req.url),token=req.headers.get('x-board-token')||'',adminToken=req.headers.get('x-admin-token')||'';
 const ownerHash=token.length>=32&&token.length<=128?await hash('owner|'+token):'';
 const adminHash=adminToken.length>=32&&adminToken.length<=128?await hash('admin|'+adminToken):'';
 const ip=req.headers.get('x-forwarded-for')?.split(',')[0]?.trim()||'unknown';const ipHash=await hash(key+'|'+ip);
 const admin=adminHash?!!(await db('board_admin_sessions?token_hash=eq.'+adminHash+'&approved=eq.true&expires_at=gt.'+new Date().toISOString()+'&select=code&limit=1')).length:false;
 const gate=async(type,limit=20)=>{if(!await db('rpc/board_action_gate','POST',{p_key:ipHash+'|'+type,p_limit:limit}))fail('요청이 많습니다. 잠시 후 다시 시도해 주세요.',429)};
 const getPost=async(id,deleted=false)=>{if(!uuid(id))fail('글 주소를 확인해 주세요.');const rows=await db('board_posts?id=eq.'+id+(deleted?'':'&deleted_at=is.null')+'&limit=1');if(!rows.length)fail('글을 찾을 수 없습니다.',404);return rows[0]};
 const canManage=p=>admin||!!(ownerHash&&p.owner_hash===ownerHash);
 const publicPost=p=>{const result={};for(const f of fields.split(','))result[f]=p[f];result.can_manage=canManage(p);return result};
 const audit=async(action,id)=>{await db('board_audit','POST',{action,post_id:id,actor_hash:admin?adminHash:ownerHash||ipHash})};
 if(req.method==='GET'){
  const action=u.searchParams.get('action');
  if(action==='admin_status')return response({admin});
  if(action==='reports'){if(!admin)fail('운영자 권한이 필요합니다.',403);return response({reports:await db('board_reports?order=created_at.desc&limit=200')})}
  if(action==='trash'){if(!admin)fail('운영자 권한이 필요합니다.',403);return response({posts:await db('board_posts?deleted_at=not.is.null&select='+fields+',deleted_at&order=deleted_at.desc&limit=100')})}
  const id=u.searchParams.get('id');
  if(id){const p=await getPost(id);const comments=await db('board_comments?post_id=eq.'+id+'&order=created_at.asc&limit=500');const c=comments.map(v=>({id:v.id,post_id:v.post_id,parent_id:v.parent_id,author:v.deleted_at?'':v.author,body:v.deleted_at?'삭제된 댓글입니다.':v.body,created_at:v.created_at,updated_at:v.updated_at,deleted:!!v.deleted_at,can_manage:!v.deleted_at&&(admin||!!(ownerHash&&v.owner_hash===ownerHash))}));const reactions=await db('board_reactions?post_id=eq.'+id+'&select=client_hash');return response({post:{...publicPost(p),likes:reactions.length,liked:!!(ownerHash&&reactions.some(v=>v.client_hash===ownerHash))},comments:c,admin})}
  const room=u.searchParams.get('room');if(room&&!rooms.includes(room))fail('없는 게시판입니다.');const page=Math.max(1,Math.min(5000,parseInt(u.searchParams.get('page')||'1')||1)),limit=20;
  const q=text(u.searchParams.get('q'),100),searchBy=['all','title','body','author'].includes(u.searchParams.get('searchBy'))?u.searchParams.get('searchBy'):'all',sort=u.searchParams.get('sort')==='oldest'?'created_at.asc':'pinned.desc,created_at.desc';
  const safe=q.replace(/[,*()%\\".]/g,' ').trim();let filter='deleted_at=is.null'+(room?'&room=eq.'+room:'');
  if(safe){const value=encodeURIComponent('*'+safe+'*');filter+=searchBy==='all'?'&or=(title.ilike.'+value+',body.ilike.'+value+',author.ilike.'+value+')':'&'+searchBy+'=ilike.'+value;}
  if(u.searchParams.get('mine')==='true'){if(!ownerHash)return response({posts:[],total:0,page,has_more:false,admin});filter+='&owner_hash=eq.'+ownerHash;}
  const r=await api('/rest/v1/board_posts?'+filter+'&select='+fields+',owner_hash&order='+sort+'&limit='+limit+'&offset='+((page-1)*limit),'GET',undefined,{Prefer:'count=exact'});if(!r.ok)fail('목록을 불러오지 못했습니다.',503);const total=Number(r.headers.get('content-range')?.split('/')[1])||0,ps=await r.json();
  return response({posts:ps.map(publicPost),total,page,has_more:page*limit<total,admin});
 }
 if(req.method!=='POST')fail('허용되지 않은 요청입니다.',405);
 if(req.headers.get('content-type')?.includes('application/json')){
  const b=JSON.parse(await (await bounded(req,65536)).text()),action=b.action;
  if(action==='admin_request'){if(!adminHash)fail('운영자 연결 키를 확인해 주세요.');await gate('admin-request',5);const previous=await db('board_admin_sessions?token_hash=eq.'+adminHash+'&expires_at=gt.'+new Date().toISOString()+'&select=code,approved,expires_at');if(previous.length)return response(previous[0]);const code=crypto.randomUUID().replaceAll('-','').slice(0,10).toUpperCase();const rows=await db('board_admin_sessions','POST',{token_hash:adminHash,code},{Prefer:'return=representation,resolution=merge-duplicates'});return response({code,approved:false,expires_at:rows[0].expires_at})}
  if(action==='admin_logout'){if(adminHash)await db('board_admin_sessions?token_hash=eq.'+adminHash,'PATCH',{approved:false,expires_at:new Date().toISOString()});return response({ok:true})}
  if(action==='admin_report_done'){if(!admin)fail('운영자 권한이 필요합니다.',403);if(!uuid(b.id))fail('신고를 확인해 주세요.');await db('board_reports?id=eq.'+b.id,'PATCH',{handled:true});return response({ok:true})}
  const id=b.post_id||b.id,p=await getPost(id,action==='post_restore'&&admin);
  if(['view','like'].includes(action)){if(!ownerHash)fail('이 기기의 저장 설정을 확인해 주세요.');await gate('reaction',60);return response(await db('rpc/board_track','POST',{p_id:id,p_hash:ownerHash,p_kind:action}))}
  if(action==='report'){await gate('report',5);await db('board_reports','POST',{post_id:id,reason:text(b.reason,1000,true),client_hash:ownerHash||ipHash});return response({ok:true})}
  if(action==='comment_create'){
   if(!ownerHash)fail('이 기기의 저장 설정을 확인해 주세요.');if(p.locked&&!admin)fail('댓글 작성이 잠긴 글입니다.',403);await gate('comment',20);
   let parent=null;if(b.parent_id){if(!uuid(b.parent_id))fail('답글 위치를 확인해 주세요.');const rows=await db('board_comments?id=eq.'+b.parent_id+'&post_id=eq.'+id+'&limit=1');if(!rows.length)fail('댓글을 찾을 수 없습니다.',404);parent=rows[0].parent_id||rows[0].id;}
   const rows=await db('board_comments','POST',{post_id:id,parent_id:parent,author:text(b.author,40)||'익명',body:text(b.body,3000,true),owner_hash:ownerHash},{Prefer:'return=representation'});return response({id:rows[0].id},201);
  }
  if(['comment_edit','comment_delete'].includes(action)){
   if(!uuid(b.comment_id))fail('댓글을 확인해 주세요.');const rows=await db('board_comments?id=eq.'+b.comment_id+'&post_id=eq.'+id+'&deleted_at=is.null');const c=rows[0];if(!c)fail('댓글을 찾을 수 없습니다.',404);if(!admin&&(!ownerHash||ownerHash!==c.owner_hash))fail('본인 댓글만 관리할 수 있습니다.',403);
   if(action==='comment_edit'&&p.locked&&!admin)fail('댓글 작성이 잠긴 글입니다.',403);await gate('edit',30);await db('board_comments?id=eq.'+c.id,'PATCH',action==='comment_delete'?{deleted_at:new Date().toISOString()}:{body:text(b.body,3000,true),updated_at:new Date().toISOString()});return response({ok:true});
  }
  if(['post_delete','post_restore','pin','lock','resolve','move'].includes(action)){
   if(action==='post_delete'&&library.includes(p.room)&&!admin)fail('자료실 삭제는 관리자만 가능합니다.',403);
   if(!canManage(p))fail('본인 글 또는 운영자만 관리할 수 있습니다.',403);if(['post_restore','pin','lock','move'].includes(action)&&!admin)fail('운영자 권한이 필요합니다.',403);await gate('manage',40);
   const patch={updated_at:new Date().toISOString()};if(action==='post_delete')patch.deleted_at=new Date().toISOString();if(action==='post_restore')patch.deleted_at=null;if(action==='pin')patch.pinned=!!b.value;if(action==='lock')patch.locked=!!b.value;if(action==='resolve')patch.resolved=!!b.value;if(action==='move'){if(!rooms.includes(b.room))fail('이동할 방을 확인해 주세요.');patch.room=b.room;}
   await db('board_posts?id=eq.'+id,'PATCH',patch);await audit(action,id);return response({ok:true});
  }
  fail('지원하지 않는 요청입니다.');
 }
 const blob=await bounded(req,22020096),form=await new Response(blob,{headers:{'Content-Type':req.headers.get('content-type')||''}}).formData();if(form.get('website'))fail('요청을 확인해 주세요.');
 const action=String(form.get('action')||'create'),editing=action==='update',requestId=String(form.get('request_id')||''),id=editing?String(form.get('id')):(uuid(requestId)?requestId:crypto.randomUUID());if(!['create','update'].includes(action))fail('요청을 확인해 주세요.');if(!ownerHash&&!admin)fail('이 기기의 저장 설정을 확인해 주세요.');
 if(!editing&&requestId){const existing=await db('board_posts?id=eq.'+id+'&select=owner_hash');if(existing.length){if(ownerHash&&existing[0].owner_hash===ownerHash)return response({id},201);fail('요청 번호가 겹쳤습니다. 작성 화면을 새로 열어 주세요.',409);}}
 const previous=editing?await getPost(id):null;if(previous&&!canManage(previous))fail('본인 글 또는 운영자만 수정할 수 있습니다.',403);
 const room=previous?.room||String(form.get('room')||'general');if(!rooms.includes(room))fail('없는 게시판입니다.');if(room==='notices'&&!admin)fail('업무공지사항은 운영자가 게시합니다.',403);
 const title=text(form.get('title'),120,true),body=text(form.get('body'),20000),author=text(form.get('author'),40)||'익명';
 const files=form.getAll('files').filter(v=>v instanceof File&&v.size>0);let retained=[];try{const paths=JSON.parse(String(form.get('retain')||'[]'));if(!Array.isArray(paths))fail('첨부 목록을 확인해 주세요.');retained=(previous?.attachments||[]).filter(f=>paths.includes(f.path));}catch{fail('첨부 목록을 확인해 주세요.')}
 if(retained.length+files.length>3||retained.reduce((s,f)=>s+f.size,0)+files.reduce((s,f)=>s+f.size,0)>20971520)fail('첨부는 최대 3개, 합계 20MB까지 가능합니다.');if(library.includes(room)&&!retained.length&&!files.length)fail('자료실에는 자료를 첨부해 주세요.');
 for(const f of files){const type=mime[f.name.split('.').pop().toLowerCase()];if(!type)fail('지원하는 사진·동영상·문서·압축파일을 첨부해 주세요.');if((room==='photos'&&!type.startsWith('image/'))||(room==='videos'&&!type.startsWith('video/'))||(['documents','forms'].includes(room)&&(type.startsWith('image/')||type.startsWith('video/'))))fail('자료실 종류에 맞는 파일을 첨부해 주세요.');}
 if(!editing||files.length){const r=await api('/rest/v1/rpc/board_admit','POST',{p_key:ipHash+'|publish',p_bytes:files.reduce((s,f)=>s+f.size,0)});if(!r.ok){const message=await r.text();fail(message.includes('STORAGE_LIMIT')?'저장 공간이 가득 찼습니다. 운영자에게 알려 주세요.':'10분에 게시·첨부 업로드를 다섯 번까지 할 수 있습니다. 잠시 후 다시 시도해 주세요.',429)}reservation=await r.json();}else await gate('edit',30);
 const attachments=[...retained];for(const f of files){const ext=f.name.split('.').pop().toLowerCase(),type=mime[ext],path=id+'/'+crypto.randomUUID()+'.'+ext;const r=await fetch(base+'/storage/v1/object/board-files/'+path,{method:'POST',headers:{apikey:key,Authorization:'Bearer '+key,'Content-Type':type,'x-upsert':'false'},body:f});if(!r.ok)fail('파일을 올리지 못했습니다.',503);uploaded.push(path);attachments.push({path,name:f.name.slice(0,240),size:f.size,type:type.startsWith('image/')?'image':type.startsWith('video/')?'video':'file',url:base+'/storage/v1/object/public/board-files/'+path});}
 const data={title,body,author,attachments,updated_at:new Date().toISOString()};if(editing){const version=String(form.get('version')||'');if(!version)fail('최신 글을 다시 불러온 뒤 수정해 주세요.',409);const r=await db('board_posts?id=eq.'+id+'&updated_at=eq.'+encodeURIComponent(version),'PATCH',data,{Prefer:'return=representation'});if(!r.length)fail('다른 곳에서 먼저 수정했습니다. 최신 글을 다시 확인해 주세요.',409);}else await db('board_posts','POST',{...data,id,room,owner_hash:ownerHash||adminHash,category:room==='notices'?'공지':library.includes(room)?'작업 자료':'일반'});
 uploaded.length=0;if(reservation)await db('board_requests?id=eq.'+reservation,'PATCH',{bytes:0});if(previous){await cleanup(previous.attachments.filter(f=>!retained.some(r=>r.path===f.path)).map(f=>f.path));}await audit(editing?'post_edit':'post_create',id);return response({id},editing?200:201);
 }catch(e){console.error('board operation failed',e.name,e.message);await cleanup(uploaded);if(reservation)await api('/rest/v1/board_requests?id=eq.'+reservation,'PATCH',{bytes:0});return response({error:e instanceof Failure?e.message:'처리하지 못했습니다. 입력 내용을 보관한 채 다시 시도해 주세요.'},e instanceof Failure?e.status:503)}
});
