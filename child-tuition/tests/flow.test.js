// 현황판·자동화 시험(가짜 자료): 단계 진행, 문구 저장, 누적 지급내역 더하기·빼기, 구미차 반납
// 사용: python child-tuition/build.py && node child-tuition/tests/flow.test.js
const {chromium} = require('playwright'); const path = require('path'); const root = path.join(__dirname, '..');
(async () => {
  const b = await chromium.launch(), pg = await b.newPage({viewport: {width: 1400, height: 900}}); let fail = 0; const errs = []; pg.on('pageerror', e => errs.push(e.message));
  const ok = (c, m) => { console.log(c ? 'OK  ' : 'FAIL', m); if (!c) fail++; }, yes = async () => { await pg.waitForSelector('#cdlg[open]'); await pg.click('#c_yes'); };
  const st = i => pg.evaluate(i => flowSt(Q(), evaluate(Q()))[i], i), E = f => pg.evaluate(f);
  const url = 'file://' + path.join(root, 'dist', '자녀학비보조 관리 프로그램.html'); await pg.goto(url);
  await pg.click('#newq'); await pg.fill('#ny', '2027'); await pg.selectOption('#nq', '1'); ok(await pg.inputValue('#nd') === '2027-03-12', '제출 기한 기본값 3. 12.(금)'); await pg.click('#nok');
  const pl = await E(() => planOf(Q())); ok(pl.draft === '2027-02-10' && pl.start === '2027-02-15', '기안일 2. 10., 신청 시작 2. 15.');
  ok(await pg.locator('.trk button').count() === 13, '현황판 13단계');
  for (const i of [0, 1]) { await pg.evaluate(i => goStep(i), i); await pg.click('[data-run=rec]'); await pg.click('#rs_ok'); } ok((await st(2))[0] === 'stop', '운영 기안·결재 기록 후 안내 메일 차례');
  // 문구 저장과 되돌리기
  await E(() => goStep(2)); await pg.fill('#ati', '시험 {분기}분기'); await pg.click('[data-as="5"]'); await yes(); ok(await E(() => aCur) === 5, '저장 안 한 문구가 있으면 묻고 넘어감');
  await E(() => goStep(2)); await pg.fill('#ati', '시험 {분기}분기'); await pg.click('#asave'); await pg.reload(); await E(() => goStep(2)); ok(await pg.inputValue('#ati') === '시험 {분기}분기', '문구가 저장됨');
  await pg.click('#apv'); ok(/시험 1분기/.test(await pg.innerText('.apv')) && !/\{/.test(await pg.innerText('.apv')), '미리 보기에 실제 값'); await pg.click('#apv'); await pg.click('#areset'); await yes(); ok(/신청 안내/.test(await pg.inputValue('#ati')), '처음 문구로');
  // 신청 3건(구미차 1건)
  await E(() => { const q = Q(), mk = (sab, org, kind, amt) => { DB.staff[sab] = {sab, name: '가짜' + sab, org, dept: '시험과', rank: '교수', kind: '교원', confDate: '2010-03-01', status: '재직', payBank: '우리은행', payAcct: '000-' + sab};
    q.apps.push({id: 'a' + sab, sab, child: '자녀' + sab, kind, school: '보기학교', grade: '1', amount: amt, received: '2027-03-02', docs: {form: 1, pledge: 1, family: 1, receipt: 1, receiptType: '납입영수증'}, judge: ''}); };
    mk('P9001', '분당차병원', '대학생', 4000000); mk('P9002', '구미차병원', '대학생', 3000000); mk('P9003', '차의과학대학교', '고등학생', 500000); q.apps[0].docs.family = 0; save(); go('board'); });
  ok((await st(5))[0] === 'stop', '빠진 서류가 있으면 보완 요청 차례'); await E(() => goStep(5)); await pg.click('#apv'); ok(/분당차병원 시험과/.test(await pg.innerText('.apv table')), '보완 요청 메일에 병원별 표');
  await E(() => { const q = Q(); q.apps[0].docs.family = 1; q.apps.forEach(a => { a.judge = '지급'; }); q.exported = 'x'; save(); goStep(8); });
  await pg.fill('[data-bud=alloc]', '10,000,000'); await pg.fill('[data-bud=used]', '5,000,000'); await pg.click('[data-run=bud]'); ok(await pg.locator('#cdlg[open],#dlg[open]').count() === 1, '예산이 모자라면 막음'); await E(() => closeDlg());
  await pg.fill('[data-bud=used]', '1,000,000'); await pg.click('[data-run=bud]'); ok((await st(8))[0] === 'run', '예산 확인 후 지급 기안 차례'); ok(/1,000만원 미만/.test(await pg.innerText('.af tr.hit')), '750만원은 부총장 결재선');
  await pg.click('#apv'); ok(/7,500,000/.test(await pg.innerText('.apv')) && /구미차병원/.test(await pg.innerText('.apv')), '지급 기안 표 합계');
  for (const i of [8, 9]) { await pg.evaluate(i => goStep(i), i); await pg.click('[data-run=rec]'); await pg.click('#rs_ok'); } ok((await st(10))[0] === 'run', '실행계획 뒤 지출결의 차례');
  await E(() => goStep(11)); ok(await pg.isDisabled('[data-run=hist]'), '지출 전에는 누적 올리기 막힘'); await E(() => goStep(10)); await pg.click('[data-run=rec]'); await pg.click('#rs_ok');
  const n0 = await E(() => staffPriorSem('P9001', '2027-3')); await E(() => goStep(11)); await pg.click('[data-run=hist]'); await yes(); await pg.waitForFunction(() => inHist(Q()));
  ok(await E(() => histRows().length) === 3 && await E(() => staffPriorSem('P9001', '2027-3')) === n0 + 1, '누적 3건 더하고 횟수 +1'); await E(() => { Q().closed = true; save(); }); ok(await E(() => staffPriorSem('P9001', '2027-3')) === n0 + 1, '마감해도 두 번 세지 않음'); await E(() => { Q().closed = false; save(); render(); });
  await pg.click('[data-run=unhist]'); await yes(); await pg.waitForFunction(() => !inHist(Q())); ok(await E(() => histRows().length) === 0, '누적에서 빼기'); await pg.click('[data-run=hist]'); await yes(); await pg.waitForFunction(() => inHist(Q()));
  ok((await st(12))[0] === 'stop' && await E(() => gumiTodos()[0].sum) === 3000000, '구미차 환급 확인 300만원'); await E(() => goStep(12)); await pg.click('[data-run=gin]'); await pg.click('[data-run=rec]'); await pg.click('#rs_ok');
  ok(await E(() => flowSt(Q(), evaluate(Q())).every(s => s[0] === 'done')), '13단계 모두 끝남');
  if (process.env.SHOT) for (const t of ['board', 'auto', 'main', 'con']) { await pg.evaluate(t => go(t), t); await pg.screenshot({path: `/tmp/sh_${t}.png`, fullPage: true}); ok(await E(() => document.documentElement.scrollWidth <= innerWidth), t + ' 가로 넘침 없음'); }
  if (errs.length) { console.log('페이지 오류', errs); fail++; } await b.close(); process.exit(fail ? 1 : 0);
})().catch(e => { console.log('FAIL', e.message); process.exit(1); });
