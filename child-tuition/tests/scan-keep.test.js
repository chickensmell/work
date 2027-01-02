// 스캔 판독값으로 다시 올려도 기존 신청·명부 값을 덮지 않는지 본다(가짜 자료).
// 사용: python child-tuition/build.py && node child-tuition/tests/scan-keep.test.js
const {chromium} = require('playwright'); const path = require('path');
const root = path.join(__dirname, '..'); const S = f => path.join(root, 'samples', f);
(async () => {
  const b = await chromium.launch(); const pg = await b.newPage(); const errs = []; pg.on('pageerror', e => errs.push(e.message));
  await pg.goto('file://' + path.join(root, 'dist', '자녀학비보조 관리 프로그램.html'));
  await pg.click('#newq'); await pg.fill('#ny', '2026'); await pg.selectOption('#nq', '3'); await pg.fill('#nd', '2026-09-11'); await pg.click('#nok');
  await pg.click('nav button[data-t=set]'); await pg.setInputFiles('#impApps', S('sample_scan.xlsx')); await pg.click('#c_yes'); await pg.waitForSelector('#dlg[open]'); await pg.evaluate(() => closeDlg());
  const r = await pg.evaluate(() => {
    const q = Q(); const a = q.apps[0], st = DB.staff[a.sab]; const before = {school: a.school, amount: a.amount, org: st.org, dept: st.dept, applyDate: st.applyDate};
    const g = {file: 't.pdf', pages: [1, 2], form: {workplace: '다른병원', dept: '다른부서', sabun: a.sab, position: '', name: st.name, hire_date: '1999-01-01', signed: true,
      students: [{name: a.child, school: '바뀐학교', grade: '1', term: '', amount: 123, kind: a.kind}]}, receipts: [{page: 2, student: a.child, school: '바뀐학교', doc_kind: '영수증', currency: 'KRW', items: [{name: '수업료', amount: 123}], total: 123}], family: []};
    const {head, rows} = groupRows([g], q); saveScan(head, rows, [], [], ['t.pdf']);
    const b2 = q.apps.find(x => x.id === a.id), s2 = DB.staff[a.sab];
    const g2 = JSON.parse(JSON.stringify(g)); g2.form.students[0].name = '다른분기자녀'; g2.form.students[0].term = a.kind === '고등학생' ? '2/4분기' : '2026년 1학기'; g2.receipts[0].student = '다른분기자녀';
    const n0 = q.apps.length; const gr = groupRows([g2], q); saveScan(gr.head, gr.rows, [], [], ['t2.pdf']); const skipped = q.apps.length === n0 && q.lastUp.notes.some(x => /이번 분기가 아닌/.test(x));
    return {skipped, before, after: {school: b2.school, amount: b2.amount, org: s2.org, dept: s2.dept, applyDate: s2.applyDate}, note: b2.needCheck, n: q.apps.length, notes: q.lastUp.notes};
  });
  let fail = 0; for (const k of Object.keys(r.before)) { const ok = r.before[k] === r.after[k]; if (!ok) fail++; console.log(ok ? 'OK  ' : 'FAIL', k, r.before[k], '→', r.after[k]); }
  const ok2 = /판독값 다름/.test(r.note || ''); if (!ok2) fail++; console.log(ok2 ? 'OK  ' : 'FAIL', '다른 점 메모', r.note);
  if (!r.skipped) fail++; console.log(r.skipped ? 'OK  ' : 'FAIL', '다른 분기 신청서 뺌');
  console.log('명부 메모', r.notes.join(' | '));
  if (errs.length) { console.log('페이지 오류', errs); fail++; }
  await b.close(); process.exit(fail ? 1 : 0);
})();
