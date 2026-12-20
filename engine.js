/* All date arithmetic uses calendar dates, independently of the device timezone. */
(function(root){
'use strict';
const todayKorea=(now=new Date())=>new Date(+now+9*60*60*1000).toISOString().slice(0,10);
const WEEK='월화수목금토일';
const addDays=(s,n)=>{const d=new Date(s+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10)};
const weekday=s=>new Date(s+'T12:00:00Z').getUTCDay()||7;
const formatTime=s=>String(s).padStart(4,'0').replace(/^(..)(..)/,'$1:$2');
const weekText=d=>d===null?'확인 필요':d===''?'비운항':d==='1234567'?'매일':[...d].map(n=>WEEK[+n-1]).join('·');
const sourceRank={official:4,online:3,photo:2,aggregate:1};
function operation(r,date,data){
 const rs=r.workRules.filter(x=>date>=x.fromDate&&date<=x.toDate);
 if(!rs.length)return {days:null,active:null,status:'unverified',label:'확인 필요',sources:[],note:'해당 날짜에 적용할 운항 요일 자료가 없습니다.'};
 const best=Math.max(...rs.map(x=>sourceRank[data.sources[x.source]?.level]||0));
 const selected=rs.filter(x=>(sourceRank[data.sources[x.source]?.level]||0)===best);
 const excludes=selected.some(x=>(x.excluded||[]).includes(date));
 const ds=[...new Set(selected.flatMap(x=>[...x.days]))].sort().join('');
 let active=!excludes&&ds.includes(String(weekday(date)));
 const level=data.sources[selected[0].source]?.level||'unverified';
 // An aggregate without an effective-date schedule cannot prove non-operation.
 if(level==='aggregate'&&!active)return {days:null,active:null,status:'unverified',label:'확인 필요',level,sources:[...new Set(selected.map(x=>x.source))],note:'잠정 집계의 누락 요일은 비운항으로 확정하지 않습니다. 적용기간별 시간표 확인 필요.'};
 const status=excludes||!ds?'cancelled':active?'scheduled':'offday';
 return {days:ds,active,status,label:status==='cancelled'?'비운항':status==='offday'?'요일 미해당':level==='official'?'운항 대상':level==='aggregate'?'잠정 대상':'운항 대상',level,sources:[...new Set(selected.map(x=>x.source))],note:[...new Set(selected.map(x=>x.note).filter(Boolean))].join(' / '),excluded:excludes};
}
function resolve(r,workDate,data){
 const date=addDays(workDate,r.departureDayOffset);
 const override=(r.numberRules||[]).find(x=>date>=x.fromDate&&date<=x.toDate);
 const number=override?override.flight:r.airline==='OZ'&&date<'2026-12-17'?r.flt:r.ke;
 const op=operation(r,date,data);
 return {...r,workDate,departureDate:date,departureWeekday:weekday(date),flight:number+(r.tag||''),op,daysLabel:weekText(op.days),actualDepartureDate:r.departureDateBasis==='paired_outbound'?null:date};
}
const isGimpoJapan=r=>r.route?.org==='GMP'&&r.region==='일본';
const core={isGimpoJapan,todayKorea,addDays,weekday,formatTime,weekText,operation,resolve,WEEK};
if(typeof module!=='undefined'&&module.exports)module.exports=core;else root.ScheduleCore=core;
})(typeof window!=='undefined'?window:globalThis);
