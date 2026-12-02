const {test}=require('node:test');
const assert=require('node:assert/strict');
const C=require('../engine.js'), N=require('../night-timeline.js'), d=require('../data/schedule.json');
const row=flt=>d.rows.find(r=>r.flt===flt);
test('all eight reviewed Americas services operate on every December departure weekday',()=>{
 for(let day=4;day<=31;day++)for(const flt of ['033','035','037','077','081','085','091','093']){
  const date='2026-12-'+String(day).padStart(2,'0');
  for(const r of d.rows.filter(r=>r.flt===flt))assert.equal(C.operation(r,date,d).active,true,flt+' '+date);
 }
});
test('December Sunday departure retains both first and second meal assignments',()=>{
 const tasks=d.rows.map(r=>C.resolve(r,'2026-12-19',d));
 for(const flt of ['033','035','037','077','081','091','093']){
  const meals=tasks.filter(r=>r.flt===flt&&r.op.active===true);
  assert.deepEqual(meals.map(r=>r.shiftId).sort(),['n1','n2']);
  assert.ok(meals.every(r=>r.departureDate==='2026-12-20'));
  assert.equal(N.build(tasks.filter(r=>r.op.active===true)).work.filter(r=>r.flight==='KE'+flt).length,1);
 }
});
test('Vancouver daily December and Melbourne seasonal start/end respect departure dates',()=>{
 for(const day of ['2026-12-06','2026-12-20','2026-12-21','2026-12-22'])assert.equal(C.operation(row('075'),day,d).active,true);
 assert.equal(C.resolve(row('409'),'2026-12-16',d).op.active,false);
 assert.equal(C.resolve(row('409'),'2026-12-17',d).op.active,true);
 assert.equal(C.operation(row('409'),'2027-03-17',d).active,false);
 assert.equal(C.operation(row('407'),'2026-12-13',d).active,false);
 assert.equal(C.operation(row('407'),'2026-12-20',d).active,true);
});
test('replacement KE services are not removed with suspended OZ services',()=>{
 assert.equal(C.resolve(row('OZ232'),'2026-12-04',d).flight,'OZ232');
 assert.equal(C.operation(row('OZ232'),'2026-12-10',d).active,true);
 assert.equal(C.resolve(row('OZ272'),'2026-12-04',d).flight,'OZ272');
 assert.equal(C.operation(row('OZ272'),'2026-12-16',d).active,false);
 assert.equal(C.operation(row('OZ272'),'2026-12-20',d).active,true);
});
test('date-specific official exceptions and real weekday limits remain',()=>{
 assert.equal(C.operation(row('OZ222'),'2026-12-06',d).active,false);
 assert.equal(C.operation(row('OZ222'),'2026-12-20',d).active,true);
 assert.equal(C.operation(row('OZ224'),'2026-12-16',d).active,false);
 assert.equal(C.operation(row('OZ224'),'2026-12-17',d).active,true);
 assert.equal(C.operation(row('491'),'2026-12-07',d).active,false);
 assert.equal(C.operation(row('491'),'2026-12-08',d).active,true);
 assert.equal(C.operation(row('695'),'2026-12-11',d).active,true);
 assert.equal(C.operation(row('695'),'2026-12-12',d).active,false);
 for(let day=7;day<=13;day++)assert.equal(C.operation(row('2189'),'2026-12-'+String(day).padStart(2,'0'),d).active,true);
});
test('unverified aggregates cannot silently suppress work as confirmed offdays',()=>{
 const r={workRules:[{days:'3456',fromDate:d.validFrom,toDate:d.validTo,source:'aggregate-25'}]};
 assert.equal(C.operation(r,'2026-12-20',d).active,null);
 assert.equal(C.operation(r,'2026-12-20',d).status,'unverified');
});
test('every row preserves shift/meal identity and valid traceable rule intervals',()=>{
 assert.equal(new Set(d.rows.map(r=>r.id)).size,196);
 for(const r of d.rows){
  for(const rule of [...r.workRules,...r.operatingRules]){
   assert.ok(d.sources[rule.source]);assert.ok(rule.fromDate<=rule.toDate);
   assert.equal(C.addDays(rule.fromDate,0),rule.fromDate);assert.equal(C.addDays(rule.toDate,0),rule.toDate);
  }
  if(r.departureDateBasis==='paired_outbound'){
   const anchor=d.rows.find(a=>a.flt===r.workAnchor&&!a.route.ret);
   assert.ok(anchor,r.id);assert.deepEqual(r.workRules,anchor.workRules,r.id);
  }
 }
});

test("all Asiana numbers switch only on the departure-date boundary",()=>{for(const r of d.rows.filter(r=>r.airline==='OZ')){for(const date of ['2026-12-04','2026-12-15','2026-12-16','2026-12-17']){const x=C.resolve(r,date,d);assert.equal(x.flight,(x.departureDate<'2026-12-17'?r.flt:r.ke)+(r.tag||''));}}});
