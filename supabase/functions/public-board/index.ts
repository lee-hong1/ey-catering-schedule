const base = Deno.env.get('SUPABASE_URL')!;
const secrets = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') || '{}');
const key = secrets.default || Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const origin = 'https://lee-hong1.github.io';
const cors = {'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Methods':'GET,POST,OPTIONS','Access-Control-Allow-Headers':'content-type','Vary':'Origin'};
const json = (value: unknown,status=200)=>new Response(JSON.stringify(value),{status,headers:{...cors,'Content-Type':'application/json','Cache-Control':'no-store'}});
async function api(path: string,method='GET',body?: unknown){return fetch(base+path,{method,headers:{apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json'},body:body===undefined?undefined:JSON.stringify(body)});}
const mime: Record<string,string>={jpg:'image/jpeg',jpeg:'image/jpeg',png:'image/png',webp:'image/webp',gif:'image/gif',mp4:'video/mp4',webm:'video/webm',mov:'video/quicktime',pdf:'application/pdf',txt:'text/plain',csv:'text/csv',doc:'application/octet-stream',docx:'application/octet-stream',xls:'application/octet-stream',xlsx:'application/octet-stream',ppt:'application/octet-stream',pptx:'application/octet-stream',hwp:'application/octet-stream',hwpx:'application/octet-stream',zip:'application/zip'};
const rooms=['notices','general','questions','handover','documents','photos','videos','forms'];
Deno.serve(async req=>{
 if(req.headers.get('origin') && req.headers.get('origin')!==origin)return json({error:'허용되지 않은 요청입니다.'},403);
 if(req.method==='OPTIONS')return new Response(null,{headers:cors});
 if(req.method==='GET'){
  const url=new URL(req.url),offset=Math.max(0,Math.min(100000,Number(url.searchParams.get('offset'))||0));
  const room=url.searchParams.get('room');
  if(room&&!rooms.includes(room))return json({error:'없는 게시판입니다.'},400);
  const response=await api('/rest/v1/board_posts?deleted_at=is.null'+(room?'&room=eq.'+room:'')+'&select=id,title,body,author,category,room,attachments,pinned,created_at&order=pinned.desc,created_at.desc&limit=50&offset='+offset);
  return response.ok?json({posts:await response.json()}):json({error:'게시물을 불러오지 못했습니다.'},503);
 }
 if(req.method!=='POST')return json({error:'허용되지 않은 요청입니다.'},405);
 let reservation:string|undefined;const uploaded:string[]=[];
 try{
  const length=Number(req.headers.get('content-length'));
  if(length>22020096)return json({error:'첨부파일 합계는 20MB 이하여야 합니다.'},413);
  // Bound streamed bodies too; Content-Length may be absent or misleading.
  const reader=req.body?.getReader();if(!reader)return json({error:'작성 내용을 확인해 주세요.'},400);
  const chunks:Uint8Array[]=[];let received=0;
  while(true){const {done,value}=await reader.read();if(done)break;received+=value.byteLength;if(received>22020096){await reader.cancel();return json({error:'첨부파일 합계는 20MB 이하여야 합니다.'},413);}chunks.push(value);}
  const form=await new Response(new Blob(chunks),{headers:{'Content-Type':req.headers.get('content-type')||''}}).formData();
  if(form.get('website'))return json({error:'게시 요청을 확인해 주세요.'},400);
  const title=String(form.get('title')||'').trim(),body=String(form.get('body')||'').trim(),author=String(form.get('author')||'익명').trim()||'익명',category=String(form.get('category')||'일반');
  const room=String(form.get('room')||(category==='일반'?'general':'documents'));
  if(!rooms.includes(room))return json({error:'없는 게시판입니다.'},400);
  if(room==='notices')return json({error:'업무공지사항은 운영자가 게시합니다.'},403);
  const files=form.getAll('files').filter((v):v is File=>v instanceof File && v.size>0);
  if(!title||title.length>120||body.length>20000||author.length>40||!['일반','작업 자료','교육'].includes(category))return json({error:'제목·작성자·내용을 확인해 주세요.'},400);
  if(files.length>3||files.reduce((n,f)=>n+f.size,0)>20971520)return json({error:'첨부는 최대 3개, 합계 20MB까지 가능합니다.'},400);
  if(['documents','photos','videos','forms'].includes(room)&&!files.length)return json({error:'자료실에는 자료를 첨부해 주세요.'},400);
  for(const file of files){const ext=file.name.split('.').pop()!.toLowerCase();if(!mime[ext])return json({error:'이미지·동영상·PDF·문서·압축파일을 첨부해 주세요.'},400);}
  for(const file of files){const type=mime[file.name.split('.').pop()!.toLowerCase()];if((room==='photos'&&!type.startsWith('image/'))||(room==='videos'&&!type.startsWith('video/'))||(['documents','forms'].includes(room)&&(type.startsWith('image/')||type.startsWith('video/'))))return json({error:'사진은 사진 자료에, 동영상은 동영상 자료에, 문서·양식은 해당 자료실에 첨부해 주세요.'},400);}
  const ip=req.headers.get('x-forwarded-for')?.split(',')[0]?.trim()||'unknown';
  const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(key+'|'+ip));
  const clientKey=Array.from(new Uint8Array(digest),v=>v.toString(16).padStart(2,'0')).join('');
  const admission=await api('/rest/v1/rpc/board_admit','POST',{p_key:clientKey,p_bytes:files.reduce((n,f)=>n+f.size,0)});
  if(!admission.ok){const reason=await admission.text();return json({error:reason.includes('STORAGE_LIMIT')?'저장 공간이 가득 찼습니다. 운영자에게 알려 주세요.':'잠시 후 다시 게시해 주세요. 연속 게시는 10분에 5회까지 가능합니다.'},429);}
  reservation=await admission.json();const id=crypto.randomUUID(),attachments=[];
  for(const file of files){const ext=file.name.split('.').pop()!.toLowerCase(),type=mime[ext],path=id+'/'+crypto.randomUUID()+'.'+ext;
   const response=await fetch(base+'/storage/v1/object/board-files/'+path,{method:'POST',headers:{apikey:key,Authorization:'Bearer '+key,'Content-Type':type,'x-upsert':'false'},body:file});
   if(!response.ok)throw Error('upload');uploaded.push(path);
   attachments.push({name:file.name.slice(0,240),url:base+'/storage/v1/object/public/board-files/'+path,path,size:file.size,type:type.startsWith('image/')?'image':type.startsWith('video/')?'video':'file'});
  }
  const saved=await api('/rest/v1/board_posts','POST',{id,title,body,author,category:room==='general'||room==='questions'||room==='handover'?'일반':'작업 자료',room,attachments});if(!saved.ok)throw Error('save');
  await api('/rest/v1/board_requests?id=eq.'+reservation,'PATCH',{bytes:0});
  return json({id},201);
 }catch{
  if(uploaded.length)await api('/storage/v1/object/board-files','DELETE',{prefixes:uploaded});
  if(reservation)await api('/rest/v1/board_requests?id=eq.'+reservation,'PATCH',{bytes:0});
  return json({error:'게시하지 못했습니다. 첨부 용량과 연결 상태를 확인한 뒤 다시 시도해 주세요.'},503);
 }
});
