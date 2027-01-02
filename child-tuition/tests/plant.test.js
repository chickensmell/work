// 검증 성적표: 가짜 신청 묶음 100건의 칸을 하나씩 틀리게 바꿔 groupRows가 확인 필요로 잡는 비율을 잰다.
// 사용: python child-tuition/build.py && node child-tuition/tests/plant.test.js
const {chromium} = require('playwright'); const path = require('path');
const root = path.join(__dirname, '..');
(async () => {
  const b = await chromium.launch(); const pg = await b.newPage();
  await pg.goto('file://' + path.join(root, 'dist', '자녀학비보조 관리 프로그램.html'));
  const out = await pg.evaluate(() => {
    let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647; const pick = a => a[Math.floor(rnd() * a.length)];
    const F = '김이박최정강조윤장임', G = '가나다라마바사아자차카타파하', nm = () => pick(F) + pick(G) + pick(G);
    const WP = ['분당차병원', '강남차병원', '차의과학대학교', '일산차병원'];
    const q = {base: '2026-09-11', q: 3};
    const make = i => { const kid = nm(), uni = rnd() < .3, school = uni ? '가나대학교' : '다라고등학교';
      return {file: 't.pdf', pages: [1, 2, 3], form: {workplace: pick(WP), dept: '가부서', sabun: 'P' + (1000 + i), position: '교수', name: nm(), hire_date: '2010-03-01', apply_date: '2026-09-01', signed: true, account: null,
        students: [{name: kid, school, grade: '2', amount: 500000, kind: uni ? '대학생' : '고등학생'}]},
        receipts: [{page: 2, student: kid, school, issuer_kind: '학교', doc_kind: '납부확인서', currency: 'KRW', paid_dates: ['2026-08-25'], items: [{name: '수업료', amount: 500000}], total: 500000, scholarship: 0}],
        family: [{type: '가족관계증명서', person: '', members: [kid], page: 3}]}; };
    const base = Array.from({length: 100}, (_, i) => make(i));
    base.forEach(g => { DB.staff[g.form.sabun] = {sab: g.form.sabun, name: g.form.name, org: g.form.workplace}; });
    const H = groupRows([base[0]], q).head; const C = H.indexOf('확인필요'), K = H.indexOf('구분'), SIGN = H.indexOf('신청서확인란');
    const clean = base.filter(g => !groupRows([g], q).rows[0][C]).length;
    const cp = g => JSON.parse(JSON.stringify(g));
    const M = [
      ['신청서 사번', 'P 빼기·병원 사번·빈칸', g => { g.form.sabun = pick(['', 'A' + g.form.sabun.slice(1), g.form.sabun.slice(1)]); }],
      ['신청서 사번', '다른 사람 P 사번(명부에 있는)', g => { let o; do { o = pick(base); } while (o === g || o.form.name === g.form.name); g.form.sabun = o.form.sabun; }],
      ['근무지', '소속을 알 수 없는 글', g => { g.form.workplace = pick(['본관', '', '총무팀']); g.form.dept = ''; }],
      ['자녀 이름', '신청서 이름 한 글자 바꾸기', g => { const s = g.form.students[0]; s.name = s.name.slice(0, 2) + (s.name[2] === '가' ? '나' : '가'); }],
      ['영수증 학생', '다른 학생 영수증', g => { g.form.students.push({...g.form.students[0], name: nm()}); g.receipts[0].student = nm(); }],
      ['가족 증빙', '빠짐', g => { g.family = []; }],
      ['영수증', '빠짐', g => { g.receipts = []; }],
      ['영수증 꼴', '청구서', g => { g.receipts[0].doc_kind = '청구서'; }],
      ['발행처', '학원', g => { g.receipts[0].issuer_kind = '학원'; }],
      ['통화', '외화(USD)', g => { g.receipts[0].currency = 'USD'; }],
      ['납부일', '지난 분기(4~6달 전)', g => { g.receipts[0].paid_dates = [pick(['2026-05-10', '2026-04-20', '2026-03-05'])]; }],
      ['장학금', '감면 있음', g => { g.receipts[0].scholarship = 300000; }],
      ['서명', '빠짐', g => { g.form.signed = false; }],
      ['구분', '대학생을 고등학생으로', g => { const s = g.form.students[0]; s.school = '가나대학교'; s.kind = '고등학생'; }],
      ['구분', '고교생을 대학생으로', g => { const s = g.form.students[0]; s.school = '다라고등학교'; s.kind = '대학생'; }],
      ['영수증 분기', '지난 분기 영수증', g => { g.receipts[0].term = g.form.students[0].kind === '대학생' ? '2026년 1학기' : '2/4분기'; }],
      ['영수증 꼴', '고지서', g => { g.receipts[0].doc_kind = '고지서'; }],
      ['영수증 꼴', '카드전표만', g => { g.receipts[0].doc_kind = '카드전표'; }],
      ['신청서 사번', '병원 사번(명부 이름으로 P 찾기)', g => { g.form.sabun = 'A' + (200000 + Math.floor(rnd() * 99999)); }],
      ['신청금액', '영수증보다 크게', g => { g.form.students[0].amount = 800000; }],
      ['신청서 사번', '명부에 없는 P 사번', g => { g.form.sabun = 'P' + (5000 + Math.floor(rnd() * 900)); }],
    ];
    const res = M.map(([f, how, fn]) => { let caught = 0, fixed = 0;
      for (const g0 of base) { const g = cp(g0); fn(g); const r = groupRows([g], q).rows.find(x => true); const r0 = groupRows([g0], q).rows[0];
        if (!r) { caught++; continue; }
        if (f === '구분') { const truth = /대학교/.test(g.form.students[0].school) ? '대학생' : '고등학생'; if (r[K] === truth) fixed++; else if (r[C] !== r0[C]) caught++; continue; }
        if (f === '서명') { if (r[SIGN] === 'X') caught++; continue; }
        if (r[C] !== r0[C]) caught++; }
      return {f, how, caught, fixed, miss: 100 - caught - fixed}; });
    return {clean, res};
  });
  console.log('맞는 묶음 중 확인 필요 없이 통과:', out.clean, '/ 100');
  for (const r of out.res) console.log(`${r.f}\t${r.how}\t잡음 ${r.caught}\t바로잡음 ${r.fixed}\t놓침 ${r.miss}`);
  await b.close();
})();
