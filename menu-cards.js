(function(root){'use strict';
const profiles={
'작업표':['작업 스케줄','calendar','날짜별 · 전체 조 · 조별','작업표 열기'],
'작업편 상세 정보':['작업 스케줄','flight','편명 검색 · 노선 · 운항 정보','상세 정보 열기'],
'업무공지사항':['게시판','notice','업무 변경 · 중요 안내','공지 보기'],
'자유게시판':['게시판','chat','현장 이야기 · 의견 나누기','게시판 열기'],
'질문·답변':['게시판','chat','질문 작성 · 경험 공유','질문·답변 보기'],
'인수인계':['게시판','handover','미완료 작업 · 다음 조 전달','인수인계 보기'],
'인수인계 게시판':['업무 분담','handover','작업 상황 · 주의사항','인수인계 보기'],
'작업 문서':['자료실','document','작업 기준서 · 매뉴얼','문서 보기'],
'사진 자료':['자료실','photo','기내식 · 기물 · 배치','사진 보기'],
'동영상 자료':['자료실','video','작업 시연 · 참고 영상','동영상 보기'],
'동영상 자료실':['교육 센터','video','작업 시연 · 참고 영상','동영상 보기'],
'업무 서식':['자료실','check','빈 양식 · 작성용 파일','서식 보기'],
'편명·클래스별 기준':['기내식 세팅','document','편명 · 클래스 · 밀 차수'],
'품목과 배치':['기내식 세팅','photo','기내식 · 기물 · 배치 기준'],
'작업 확인':['기내식 세팅','check','누락 방지 · 세팅 점검'],
'조별 담당 업무':['업무 분담','check','담당자 · 품목 배정'],
'역할과 작업 순서':['업무 분담','handover','역할 배정 · 상호 확인'],
'신규 작업자 시작하기':['교육 센터','document','기본 용어 · 작업 흐름'],
'세팅 실습':['교육 센터','check','클래스 · 밀 차수별 학습'],
'작업 스케줄':['업무 메뉴','calendar','배정 확인 · 작업편 조회','메뉴 열기'],
'게시판':['업무 메뉴','chat','업무 안내 · 현장 소통','메뉴 열기'],
'자료실':['업무 메뉴','document','문서 · 사진 · 동영상','메뉴 열기'],
'기내식 세팅':['업무 메뉴','photo','세팅 기준 · 품목 · 점검','메뉴 열기'],
'업무 분담':['업무 메뉴','handover','담당 업무 · 역할 · 전달','메뉴 열기'],
'교육 센터':['업무 메뉴','video','입문 · 실습 · 참고 영상','메뉴 열기']
};
const paths={calendar:'<rect x="5" y="7" width="22" height="21" rx="4"/><path d="M10 4v6m12-6v6M5 14h22M10 19h4m4 0h4m-12 5h4"/>',flight:'<path d="m4 15 10-2 4-9 3 1-1 8 7 3v3l-8-1-3 9-3-1 1-9-10 1Z"/>',notice:'<path d="M5 13v7h6l13 6V7l-13 6H5Zm6 7 2 7h4l-2-5M28 11v11"/>',chat:'<path d="M5 7h22v16H13l-7 5v-5H5V7Zm5 6h12m-12 5h8"/>',document:'<path d="M8 4h11l6 6v18H8V4Zm11 0v7h6M12 16h9m-9 5h9"/>',photo:'<rect x="4" y="5" width="24" height="23" rx="3"/><circle cx="21" cy="12" r="3"/><path d="m4 24 8-10 7 9 4-4 5 6"/>',video:'<rect x="3" y="6" width="26" height="21" rx="4"/><path d="m13 11 9 6-9 5V11Z"/>',check:'<rect x="6" y="5" width="21" height="24" rx="3"/><path d="m9 12 2 2 4-5m2 4h6M9 20h3m5 0h6m-14 5h3m5 0h6"/>',handover:'<circle cx="9" cy="10" r="4"/><circle cx="24" cy="22" r="4"/><path d="M3 25v-3a6 6 0 0 1 12 0v3m3-15h8m-4-4 4 4-4 4"/>'
};
function artFor(kind){
 if(kind==='calendar')return '<div class="sheet-art-head"><i></i><i></i><i></i></div><div class="sheet-art-grid"><span>날짜</span><span>담당 조</span><span>작업편</span><i></i><i></i><i></i><i></i><i></i><i></i></div>';
 if(kind==='flight')return '<div class="flight-route"><span>편명</span><i></i><b>✈</b><i></i><span>노선</span></div><div class="flight-facts"><span>출발 시각</span><span>운항 요일</span><span>작업 기준</span></div>';
 if(kind==='photo')return '<div class="preview-photo"><svg viewBox="0 0 180 85"><circle cx="139" cy="22" r="9"/><path d="m0 85 50-57 42 44 28-29 60 42Z"/></svg><div><i></i><i></i><i></i></div></div>';
 if(kind==='video')return '<div class="preview-video"><span>▶</span><div><i></i></div></div>';
 if(kind==='chat')return '<div class="preview-chat"><i></i><i></i><i></i></div>';
 if(kind==='handover')return '<div class="preview-handover"><span>담당 업무</span><i></i><span>확인 · 전달</span></div>';
 if(kind==='notice')return '<div class="preview-notice"><span>업무 안내</span><i></i><i></i></div>';
 if(kind==='check')return '<div class="preview-check"><div><b>✓</b><i></i></div><div><b>✓</b><i></i></div><div><b>□</b><i></i></div></div>';
 return '<div class="preview-document"><span></span><div><i></i><i></i><i></i><i></i></div></div>';
}
function createCard(title,description,href,options={},doc){
 doc=doc||document;const text=(tag,value)=>{const el=doc.createElement(tag);el.textContent=value;return el},p=profiles[title]||[options.group||'업무 메뉴','document','관련 내용 확인','열기'],dark=(options.index||0)%2===0;
 const card=doc.createElement(href?'a':'article');if(href)card.href=href;
 card.className='menu-entry '+(dark?'entry-sheet':'entry-flight')+(!href?' entry-planned':'');
 const top=doc.createElement('div');top.className='entry-top';const icon=doc.createElement('span');icon.className='entry-icon';icon.setAttribute('aria-hidden','true');icon.innerHTML='<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round">'+paths[p[1]]+'</svg>';top.append(icon,text('span',p[0]));
 const art=doc.createElement('div');art.className='entry-art';art.setAttribute('aria-hidden','true');art.innerHTML=artFor(p[1]);
 const bottom=doc.createElement('div');bottom.className='entry-bottom';bottom.append(text('span',p[2]),text('strong',href?(p[3]||'열기'):'준비 중'));
 card.append(top,text('h2',title),text('p',description),art,bottom);return card;
}
const api={createCard};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.WorkMenuCards=api;
})(globalThis);
