// 부서운영비 사이트 자동 시험 (가짜 이름·가짜 계좌만 사용)
// 실행: npm i --prefix dept-budget/tests && node dept-budget/tests/smoke.test.js
const path = require('path'), fs = require('fs'), os = require('os');
const { chromium } = require('playwright');
const XLSX = require('xlsx');
const NM = path.join(__dirname, 'node_modules');
const PAGE = path.join(__dirname, '..', 'index.html');
const LIBS = {
  'xlsx/0.18.5/xlsx.full.min.js': path.join(NM, 'xlsx/dist/xlsx.full.min.js'),
  'jszip/3.10.1/jszip.min.js': path.join(NM, 'jszip/dist/jszip.min.js'),
  'pdf.js/3.11.174/pdf.min.js': path.join(NM, 'pdfjs-dist/build/pdf.min.js'),
  'pdf.js/3.11.174/pdf.worker.min.js': path.join(NM, 'pdfjs-dist/build/pdf.worker.min.js'),
  'html2canvas/1.4.1/html2canvas.min.js': path.join(NM, 'html2canvas/dist/html2canvas.min.js'),
  'jspdf/2.5.1/jspdf.umd.min.js': path.join(NM, 'jspdf/dist/jspdf.umd.min.js'),
};
const JSZip = require('jszip');

// ---- 가짜 명단: 실제 명단과 같은 모양 (순번·부서·입금계좌 병합, 은행과 예금주를 한 칸에, 계좌번호 없음)
// [부서, 은행, 계좌, 예금주, [[이름, 11월, 12월], ...]]
const G = 30000, S = 15000;
const ppl = (prefix, n, a = [G, G]) => Array.from({length: n}, (_, i) => [`${prefix}${i + 1}`, ...a]);
const UNITS = [
  ['총무팀\n재무팀\n시설관리팀', '우리', '1002-000-000001', '김가상', [['김가상', G, G], ...ppl('총무', 11)]],
  ['학사지원팀', '신한', '110-000-000002', '이시험', [['이시험', G, G], ...ppl('학사', 5)]],
  ['연구지원팀', '우리', '1002-000-000003', '박예시', [['박예시', G, G], ...ppl('연구', 5)]],
  ['학생상담센터', 'KB국민', '000-00-0000-004', '최더미', [['최더미', G, G], ...ppl('상담', 3), ...ppl('상담반', 2, [S, S])]],
  ['입학팀', '하나', '000-000000-00005', '정샘플', [['정샘플', G, G], ...ppl('입학', 4)]],
  ['교무팀', '신한', '110-000-000006', '한가짜', [['한가짜', G, G], ...ppl('교무', 3)]],
  ['기획팀', '우리', '1002-000-000007', '오테스', [['오테스', G, G], ...ppl('기획', 4)]],
  ['홍보팀', 'IBK기업', '000-000000-00-008', '윤모의', [['윤모의', G, G], ...ppl('홍보', 2)]],
  ['도서관', '농협', '000-0000-0000-09', '장해외', ppl('도서', 4)],            // 예금주가 명단에 없음
  ['국제교류팀', '우리', '1002-000-000010', '강신입', [['강신입', G, G], ...ppl('국제', 2)]],
  ['산학협력팀', '부산', '000-0000-0000-11', '문두명', [['문두명', G, G], ...ppl('산학', 5), ['산학전보', G, 0]]],
  ['학생지원팀', '신한', '110-000-000012', '서누락', [['서누락', G, G], ...ppl('학생', 5), ['학생반1', S, S]]],
];
function fakeRoster(file) {
  const aoa = [[], ['     2026년 11-12월 부서운영비 지급 명단'], [], ['순번', '부서', '대상자', '11월', '12월', '입금계좌', '인원', '입금액', '', '차액'], ['', '', '', '', '', '예금주', '', '', '', '']];
  const merges = [];
  let r = 5;
  UNITS.forEach(([dept, bank, acct, holder, ps], k) => {
    const r0 = r;
    ps.forEach((p, i) => { aoa.push([i ? null : k + 1, i ? null : dept, p[0], p[1] || null, p[2] || null, i ? null : `${bank}\n${holder}`, i ? null : ps.length, i ? null : ps.reduce((s, x) => s + x[1] + x[2], 0)]); r++; });
    if (r - 1 > r0) [0, 1, 5, 6, 7].forEach(c => merges.push({s: {r: r0, c}, e: {r: r - 1, c}}));
  });
  aoa.push(['합계']);
  const ws = XLSX.utils.aoa_to_sheet(aoa); ws['!merges'] = merges;
  const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, '부서운영비 지급내역');
  XLSX.writeFile(wb, file);
}

// ---- 가짜 부서 정산서 엑셀: 정산서 시트 + 지출증빙첨부 6개 + 결재방, 증빙 1·2·4에만 사진, 5·6은 빈 시트
const zlib = require('zlib');
function makePng(w, h) {   // 회색 바탕 가짜 영수증 그림
  const crc = b => { let c, t = []; for (let n = 0; n < 256; n++) { c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } let x = 0xffffffff; for (const v of b) x = t[(x ^ v) & 255] ^ (x >>> 8); return (x ^ 0xffffffff) >>> 0; };
  const chunk = (type, data) => { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(type), data]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([len, td, c]); };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 2;
  const raw = Buffer.alloc((w * 3 + 1) * h, 200); for (let y = 0; y < h; y++) raw[y * (w * 3 + 1)] = 0;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
const PNG = makePng(60, 90);
async function fakeSettleXlsx(file) {
  const items = [['2026-11-12', '다과', 42000, '○○베이커리'], ['2026-11-26', '회식', 186000, '○○식당'], ['2026-12-09', '다과', 58000, '○○마트'], ['2026-12-18', '음료', 86000, '○○카페']];
  const wb = XLSX.utils.book_new();
  const main = [['부서운영비 사용 정산서'], [], ['지급일자 :', '2026년 11월', '가 지급액', 360000, '부 서 명 : ', '학사지원팀'], ['정산일자 :', '2026-12-19', '정산금액', 372000, '작 성 자 : ', 'O O O (인)'], ['사용기간 :', '11월 ~ 12월'], [' 제      목 : 11월 ~ 12월 부서운영비 정산'], ['NO.', '일자', '내 역 ', '금 액', '사용처', '지출증빙']];
  for (let i = 0; i < 20; i++) { const it = items[i]; main.push(it ? [i + 1, it[0], it[1], it[2], it[3], '현금영수증'] : [i + 1]); }
  main.push(['합계', '', '', items.reduce((s, x) => s + x[2], 0), '차액', 12000]);
  const ws = XLSX.utils.aoa_to_sheet(main); ws['!merges'] = [{s: {r: 0, c: 0}, e: {r: 0, c: 5}}]; ws['!cols'] = [{wch: 10}, {wch: 12}, {wch: 18}, {wch: 12}, {wch: 14}, {wch: 12}];
  XLSX.utils.book_append_sheet(wb, ws, '부서운영비 사용 정산서 1page');
  for (let k = 1; k <= 6; k++) {
    const it = items[k - 1] || ['', '', 0, ''];
    const e = XLSX.utils.aoa_to_sheet([['지출증빙첨부'], [], ['사용내역', it[1]], ['사용일자', it[0], '금액', it[2], '사 용 처', it[3]], ...Array.from({length: 30}, () => []), ['소 계', it[2]], ['합 계', items.slice(0, k).reduce((s, x) => s + x[2], 0)]]);
    e['!merges'] = [{s: {r: 0, c: 0}, e: {r: 0, c: 5}}, {s: {r: 4, c: 0}, e: {r: 33, c: 5}}];
    XLSX.utils.book_append_sheet(wb, e, k === 1 ? '지출증빙첨부' : `지출증빙첨부 (${k})`);
  }
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([['결재', '담당', '대리', '부장', '처장']]), '결재방');
  const z = await JSZip.loadAsync(XLSX.write(wb, {bookType: 'xlsx', type: 'buffer'}));
  for (const k of [2, 3, 5]) {   // 시트 번호(1=정산서) → 증빙 1·2·4
    const sp = `xl/worksheets/sheet${k}.xml`;
    z.file(sp, (await z.file(sp).async('string')).replace('</worksheet>', '<drawing r:id="rIdImg"/></worksheet>').replace(/<worksheet (?![^>]*xmlns:r=)/, '<worksheet xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" '));
    z.file(`xl/worksheets/_rels/sheet${k}.xml.rels`, `<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rIdImg" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/drawing" Target="../drawings/drawing${k}.xml"/></Relationships>`);
    z.file(`xl/drawings/drawing${k}.xml`, `<?xml version="1.0" encoding="UTF-8"?><xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><xdr:twoCellAnchor><xdr:from><xdr:col>1</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>6</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:from><xdr:to><xdr:col>4</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>28</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:to><xdr:pic><xdr:nvPicPr><xdr:cNvPr id="2" name="그림 1"/><xdr:cNvPicPr/></xdr:nvPicPr><xdr:blipFill><a:blip r:embed="rId1"/></xdr:blipFill><xdr:spPr/></xdr:pic><xdr:clientData/></xdr:twoCellAnchor></xdr:wsDr>`);
    z.file(`xl/drawings/_rels/drawing${k}.xml.rels`, `<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="../media/image${k}.png"/></Relationships>`);
    z.file(`xl/media/image${k}.png`, PNG);
  }
  const ct = await z.file('[Content_Types].xml').async('string');
  z.file('[Content_Types].xml', ct.replace('<Default ', '<Default Extension="png" ContentType="image/png"/><Default '));
  fs.writeFileSync(file, await z.generateAsync({type: 'nodebuffer'}));
}

let fails = 0;
const ok = (cond, msg) => { console.log((cond ? '  통과 ' : '  실패 ') + msg); if (!cond) fails++; };

(async () => {
  const tmp = path.join(__dirname, '.tmp'); fs.mkdirSync(tmp, {recursive: true});   // 브라우저가 /tmp 파일을 못 고르는 환경이 있어 시험 폴더 안에 둠
  const rosterFile = path.join(tmp, 'fake-roster.xlsx'); fakeRoster(rosterFile);
  const b = await chromium.launch(); const p = await b.newPage({viewport: {width: 1366, height: 900}});
  const errs = []; p.on('pageerror', e => errs.push(e.message));
  await p.route('https://cdnjs.cloudflare.com/**', r => { const k = Object.keys(LIBS).find(k => r.request().url().endsWith(k)); return k ? r.fulfill({path: LIBS[k], contentType: 'application/javascript'}) : r.abort(); });
  await p.goto('file://' + PAGE);
  await p.waitForSelector('[data-act="createCycle"]');

  console.log('1. 회차 만들기·명단 읽기');
  await p.fill('#ncY', '2026'); await p.selectOption('#ncM', '11'); await p.click('[data-act="createCycle"]'); await p.waitForSelector('#rosterFile', {state: 'attached'});
  await p.setInputFiles('#rosterFile', rosterFile);
  await p.waitForFunction(() => cyc()?.people.length > 0, null, {timeout: 15000}).catch(async e => { console.log(await p.textContent('#main'), errs, await p.evaluate(() => [ST.meta.cur, Object.keys(ST.cycles)])); throw e; });
  const c = () => p.evaluate(() => JSON.parse(JSON.stringify(cyc())));
  let C = await c();
  ok(C.units.length === 12, `순번 12건 (${C.units.length})`);
  ok(C.people.length === 68, `대상자 68명 (${C.people.length})`);
  ok(C.units[0].dept === '총무팀·재무팀·시설관리팀', `묶음 부서명 (${C.units[0].dept})`);
  ok(C.units[3].bank === 'KB국민' && C.units[3].holder === '최더미', `입금계좌 칸 나누기 (${C.units[3].bank}/${C.units[3].holder})`);
  const body = await p.textContent('#c-body');
  ok(body.includes('1. 11월: 68명(65명*30,000원 + 3명*15,000원)') && body.includes('2. 12월: 67명(64명*30,000원 + 3명*15,000원)'), '지급 결의내역 달별 인원');
  ok((await p.textContent('#c-title')) === '[총무팀] 2026학년도 부서운영비 지급 건(11-12월)', '지급 결의명(학년도)');
  const total = await p.evaluate(() => totalOf(cyc().people));
  ok(total === 65 * G + 3 * S + 64 * G + 3 * S, `명단 합계 ${total}`);
  const chk = await p.evaluate(() => rosterChecks(cyc()).map(x => x[2]));
  ok(chk.some(t => t.startsWith('도서관: 예금주 장해외')), '예금주가 명단에 없는 순번 표시');

  console.log('2. 출납명세서 대조');
  await p.evaluate(() => { const c = cyc(); c.cash = c.units.map((u, i) => `${i + 1}\t출금\t교직원\t${u.holder}\t${u.bank}\t${u.holder}\t${(u.no === 4 ? 330000 : unitSum(c, u.no)).toLocaleString('ko-KR')}`).join('\n'); render(); });
  const chk2 = await p.evaluate(() => rosterChecks(cyc()).map(x => x[2]));
  ok(chk2.some(t => t.startsWith('학생상담센터: 출납명세서 금액(330,000)')), '출납명세서 금액 다름 표시');
  ok(!chk2.some(t => t.startsWith('학사지원팀: 출납')), '맞는 순번은 표시 안 함');

  console.log('3. 지급 확정 뒤 변동 → 환수·추가 지급');
  await p.evaluate(() => { const c = cyc(); c.paid = {at: '2026-11-04', units: clone(c.units), people: clone(c.people)}; saveCycle(c); });
  const apply = (form) => p.evaluate(f => { UI.form = f; applyChange(cyc()); }, form);
  const pid = name => p.evaluate(n => cyc().people.find(x => x.name === n).id, name);
  await apply({kind: '퇴사', pid: await pid('입학1'), date: '2026-11-03'});
  await apply({kind: '입사', no: 6, name: '정입사', rate: G, date: '2026-12-02'});
  await apply({kind: '퇴사', pid: await pid('국제1'), date: '2026-12-10'});
  await apply({kind: '입사', no: 7, name: '노보름', rate: G, date: '2026-11-15'});
  await apply({kind: '퇴사', pid: await pid('기획1'), date: '2026-12-15'});      // 15일 당일 퇴사 → 환수 안 함
  await apply({kind: '부서 담당자(예금주) 변경', no: 8, holder: '홍보1', bank: '신한', date: '2026-11-20'});
  const df = await p.evaluate(() => diffs(cyc()).map(d => [d.name, d.refSum, d.addSum]));
  const get = n => df.find(d => d[0] === n) || [n, 0, 0];
  ok(get('입학1')[1] === 60000, `홀수달 초 퇴사 → 60,000원 환수 (${get('입학1')[1]})`);
  ok(get('국제1')[1] === 30000, `짝수달 10일 퇴사 → 30,000원 환수 (${get('국제1')[1]})`);
  ok(get('정입사')[2] === 30000, `12월 2일 입사 → 30,000원 추가 (${get('정입사')[2]})`);
  ok(get('노보름')[2] === 60000, `11월 15일 입사 → 11·12월 추가 (${get('노보름')[2]})`);
  ok(get('기획1')[1] === 0, `15일 당일 퇴사 → 환수 없음 (${get('기획1')[1]})`);
  C = await c();
  ok(C.units[7].holder === '홍보1' && C.units[7].bank === '신한', '예금주 변경 반영');
  await p.evaluate(() => { UI.open.change = true; render(); });
  ok((await p.textContent('#main')).includes('면직자 발생에 따른 11-12월 부서운영비 6만원을 환수 요청'), '환수 메일 문구 (두 달)');
  ok((await p.textContent('#main')).includes('면직자 발생에 따른 12월 부서운영비 3만원을 환수 요청'), '환수 메일 문구 (한 달)');
  await p.evaluate(() => { const c = cyc(); const last = c.changes.filter(x => !x.undone).pop(); c.people = last.before.people; c.units = last.before.units; c.changes = c.changes.filter(x => x !== last); render(); });
  ok((await c()).units[7].holder === '윤모의', '마지막 변동 되돌리기');

  console.log('4. 정산 결의서 (최종 인원)');
  await p.click('[data-tab="settle"]');
  const sb = await p.textContent('#c-sbody');
  // 최종: 11월 65-1(입학1)+1(노보름)=65, 12월 64-1(입학1)-1(국제1)+1(정입사)+1(노보름)=64
  ok(sb.includes('1. 11월 지급 내역(1,995,000원)') && sb.includes('가. 전일제: 65명*30,000원= 1,950,000원') && sb.includes('나. 반일제 근무 직원: 3명*15,000원= 45,000원'), '정산 결의내역 11월');
  ok(sb.includes('2. 12월 지급 내역(1,965,000원)') && sb.includes('가. 전일제: 64명*30,000원= 1,920,000원'), '정산 결의내역 12월');
  ok((await p.textContent('#c-stitle')) === '[총무팀] 2026년 11-12월 부서운영비 정산', '정산 결의명(연도)');

  console.log('5. 판독 결과 점검 (가짜 판독 결과를 넣어 시험)');
  await p.evaluate(() => {
    ST.meta.biz = '0000';
    const R = (no, key, data) => { ST.reads[`${cyc().id}_${key}`] = {name: key + '.pdf', key, no, pages: 3, at: '2026-12-20', data}; };
    const rc = (page, o) => ({page, kind: '현금영수증', date: '2026-11-20', amount: 50000, biz_id: '12****0000', proof: '지출증빙', approval: 'A' + page + Math.random().toString(36).slice(2, 6), merchant: '○○식당', items: '식사', readable: 'ok', ...o});
    R(2, 'k2', {sheet: {dept: '학사지원팀', paid: 360000, settled: 372000, items: [{no: 1, date: '2026-11-20', desc: '회식', amount: 372000}]}, receipts: [rc(2, {amount: 372000, proof: '표시없음'})]});
    R(3, 'k3', {sheet: {dept: '연구지원팀', paid: 360000, settled: 363360, items: [{no: 1, date: '2026-11-20', desc: '다과', amount: 200000}, {no: 2, date: '2026-12-01', desc: '회식', amount: 180360}]}, receipts: [rc(2, {amount: 380360})]});
    R(4, 'k4', {sheet: {dept: '학생상담센터', paid: 300000, settled: 318500, items: [{no: 1, date: '2026-11-20', desc: '회식', amount: 318500}]}, receipts: [rc(2, {amount: 318500, biz_id: '01****5521'})]});
    R(5, 'k5', {sheet: {dept: '입학팀', paid: 300000, settled: 310000, items: [{no: 1, date: '2026-12-10', desc: '꽃다발', amount: 45000}, {no: 2, date: '2026-12-11', desc: '회식', amount: 265000}]}, receipts: [rc(2, {approval: 'DUP1'}), rc(3, {date: '2026-10-28'})]});
    R(7, 'k7', {sheet: {dept: '기획팀', paid: 300000, settled: 290000, items: [{no: 1, date: '2026-11-20', desc: '회식', amount: 290000}]}, receipts: [rc(2, {approval: 'DUP1'})]});
    R(1, 'k1', {sheet: {dept: '총무팀', note: '총무팀', paid: 720000, settled: 745300, items: [{no: 1, date: '2026-11-20', desc: '회식', amount: 745300}]}, receipts: [rc(2, {readable: 'partial', biz_id: null})]});
    render();
  });
  const iss = await p.evaluate(() => settleIssues(cyc()).map(i => [i.no, i.lv, i.t]));
  const has = (no, t, lv) => iss.some(i => i[0] === no && i[2].includes(t) && (!lv || i[1] === lv));
  ok(has(2, '지출증빙 표시 안 보임', 'warn'), '지출증빙 표시만 없고 번호는 맞음 → 확인');
  ok(has(3, '사용액과 총합 다름', 'warn'), '상단 정산금액 ≠ 항목 합 → 확인');
  ok(has(4, '사업자번호가 학교 번호와 다름', 'warn'), '사업자번호 다름 → 확인');
  ok(has(5, '내역 확인: 꽃', 'warn'), '용도 단어(꽃) → 확인');
  ok(has(5, '정산 기간 밖 영수증', 'bad'), '기간 밖 영수증 → 보완');
  ok(has(5, '승인번호 중복') && has(7, '승인번호 중복'), '부서 간 승인번호 중복 → 양쪽 확인');
  ok(has(7, '사용액이 지급액보다 적음', 'bad'), '사용액 미달 → 보완');
  ok(has(1, '영수증이 잘 안 보임') && has(1, '지출증빙 번호 안 보임', 'bad'), '판독 불완전·번호 안 보임');
  ok(has(1, '묶음 제출 비고란 부서명 확인'), '묶음 제출 비고란 부서명 누락');
  ok(!has(6, '사용액이 지급액보다 적음'), '미제출 부서는 미달로 안 셈');

  console.log('5-1. 영수증 인정 기준 · 이상 없음 처리 (가짜 번호 999-00-12345)');
  const bizT = await p.evaluate(() => {
    const keep = ST.meta.biz; ST.meta.biz = '999-00-12345';
    const base = {kind: '현금영수증', date: '2026-11-20', amount: 1000, proof: '지출증빙', readable: 'ok'}, t = o => receiptOk({...base, ...o});
    const r = {full: t({biz_id: '9990012345'}), tail: t({biz_id: '99****2345'}), head: t({biz_id: '999-00*****'}), mask: t({biz_id: '99*-**-*2345'}), partial: t({biz_id: '99****2345', readable: 'partial'}), slip: t({kind: '카드영수증', biz_id: '99****2345'}), note: t({biz_id: null, note: '신분확인수단 2345'}), other: t({biz_id: '10****6789'}), otherFull: t({biz_id: '1239008888'}), income: t({biz_id: '99****2345', proof: '소득공제'}), none: t({biz_id: null})};
    ST.meta.biz = keep; r.kw = [kwHit(['꽃'], '꽃게장'), kwHit(['꽃'], '꽃다발')]; return r;
  });
  ok(['full', 'tail', 'head', 'mask', 'partial', 'slip', 'note'].every(k => bizT[k]), `지출증빙 + 번호 일부 일치 → 인정 ${JSON.stringify(bizT)}`);
  ok(!bizT.other && !bizT.otherFull && !bizT.income && !bizT.none, '다른 번호·소득공제·번호 없음 → 인정 안 함');
  ok(!bizT.kw[0] && bizT.kw[1] === '꽃', '꽃게장은 용도 단어(꽃)에서 뺌');
  await p.click('[data-ifl="open"]');
  const st = () => p.evaluate(() => { const c = cyc(), i = settleIssues(c); return {n: document.querySelectorAll('.icard').length, pend: pendingFor(c, 2, i), used: usedFor(c, 2), key: i.find(x => x.no === 2).key, rows: document.body.textContent.includes('정산금액')}; });
  const s0 = await st();
  ok(s0.pend === 372000, `확인 전 금액은 확인 중 (${s0.pend})`);
  await p.click(`[data-decs="${s0.key}"][data-v="ok"]`);
  const s1 = await st();
  ok(s1.n === s0.n - 1 && s1.pend === 0, `이상 없음 → 칸 사라지고 정산금액에 포함 (${s0.n}→${s1.n}, 확인 중 ${s1.pend})`);
  await p.evaluate(() => { const r = ST.reads[`${cyc().id}_k2`]; r.data.receipts[0].merchant = '다시읽음'; render(); });
  ok((await st()).n === s1.n, '다시 읽어 상호가 달라져도 이상 없음 유지');
  await p.evaluate(() => { ST.reads[`${cyc().id}_k2`].data.receipts[0].proof = '소득공제'; render(); });
  ok((await st()).n === s0.n, '다시 읽어 새 보완 사유가 나오면 다시 보임');
  await p.evaluate(() => { ST.reads[`${cyc().id}_k2`].data.receipts[0].proof = '표시없음'; render(); });
  await p.click('[data-ifl="all"]'); await p.click(`[data-undo="${s0.key}"]`); await p.click('[data-ifl="open"]');
  ok((await st()).pend === 372000, '되돌리기');
  const k5 = await p.evaluate(() => settleIssues(cyc()).find(i => i.no === 5 && i.t.includes('기간 밖 영수증')).key);
  await p.click(`[data-dec="${k5}"][data-dk="fixed"]`);
  ok((await st()).n === s0.n - 1, '보완 받음만 체크해도 칸이 사라짐');
  const tiles = await p.textContent('.tiles');
  ok(tiles.includes('6 / 12'), `제출 6/12 (${tiles.replace(/\s+/g, ' ').slice(0, 40)})`);

  console.log('5-2. 정산서 ↔ 영수증 금액 대조');
  const mt = await p.evaluate(() => {
    const it = (no, date, amount) => ({no, date, desc: '다과', amount}), rc = (page, date, amount) => ({page, date, amount, kind: '현금영수증'});
    const t = (items, receipts, missing) => { const m = matchReceipts({data: {sheet: {items}, receipts, missing}}); return m.rows.map(x => x.ok ? 'ok' : x.rs.length ? (x.sum == null ? '못읽음' : x.sum) : '없음').join() + '/' + m.extra.length; };
    return {
      same: t([it(1, '2026-11-01', 1000), it(2, '2026-11-02', 2000)], [rc(2, '2026-11-01', 1000), rc(3, '2026-11-02', 2000)]),
      swap: t([it(1, '2026-11-01', 1000), it(2, '2026-11-02', 2000)], [rc(2, '2026-11-02', 2000), rc(3, '2026-11-01', 1000)]),
      diff: t([it(1, '2026-11-01', 1000), it(2, '2026-11-02', 2000)], [rc(2, '2026-11-01', 1000), rc(3, '2026-11-02', 1800)]),
      offset: t([it(1, '2026-11-01', 1100), it(2, '2026-11-02', 1900)], [rc(2, '2026-11-01', 1000), rc(3, '2026-11-02', 2000)]),
      split: t([it(1, '2026-11-01', 3000)], [rc(2, '2026-11-01', 1000), rc(2, '2026-11-01', 2000)]),
      none: t([it(1, '2026-11-01', 1000), it(2, '2026-11-02', 2000)], [rc(2, '2026-11-01', 1000)]),
      extra: t([it(1, '2026-11-01', 1000)], [rc(2, '2026-11-01', 1000), rc(3, '2026-11-05', 500)]),
      blur: t([it(1, '2026-11-01', 1000)], [rc(2, '2026-11-01', null)]),
    };
  });
  ok(JSON.stringify(mt) === JSON.stringify({same: 'ok,ok/0', swap: 'ok,ok/0', diff: 'ok,1800/0', offset: '1000,2000/0', split: 'ok/0', none: 'ok,없음/0', extra: 'ok/1', blur: '못읽음/0'}), `짝 맞추기 ${JSON.stringify(mt)}`);
  const iss3 = await p.evaluate(() => settleIssues(cyc()).map(i => [i.no, i.t]));
  ok(iss3.some(i => i[0] === 1 && i[1] === '정산서와 영수증 금액 다름') && !iss3.some(i => i[0] === 2 && i[1].includes('금액 다름')), '금액 다른 부서만 목록에 표시');
  ok(await p.evaluate(() => pendingFor(cyc(), 1, settleIssues(cyc()))) === 745300, '같은 증빙이 두 번 걸리면 큰 금액으로 한 번만 뺌');
  ok((await p.textContent('#main')).includes('정산서 ↔ 영수증 금액 대조'), '대조표 표시');

  console.log('5-3. 부서별로 물어볼 것');
  await p.evaluate(() => {
    const rc = (page, o) => ({page, kind: '현금영수증', date: '2026-12-22', amount: 180000, biz_id: '12****0000', proof: '지출증빙', approval: 'Q' + page, merchant: '○○마트', readable: 'ok', ...o});
    ST.reads[`${cyc().id}_k9`] = {name: 'k9.pdf', key: 'k9', no: 9, pages: 3, at: '2026-12-20', data: {sheet: {dept: '도서관', paid: 240000, settled: 260000, items: [{no: 1, date: '2026-12-23', desc: '다과', amount: 180000}, {no: 2, date: '2026-12-22', desc: '식사', amount: 80000}]}, receipts: [rc(2, {readable: 'partial'}), rc(3, {amount: 80000, readable: 'partial', note: '영수증 승인금액은 50,000(공급가액)'})]}};
    render();
  });
  const a9 = await p.textContent('#ask-9');
  ok(a9.includes('정산서 2026-12-23 ↔ 영수증 2026-12-22') && a9.includes('결제 80,000원 ↔ 현금영수증 승인 50,000원'), '날짜 다름·승인금액 다름이 부서 목록에 나옴');
  ok(a9.includes('영수증 2장 중 2장이 흐리거나'), '흐린 영수증 많은 부서 → 선명도 요청 문구');
  await p.uncheck('[data-clear="9"]'); ok(!(await p.textContent('#ask-9')).includes('흐리거나'), '선명도 요청 빼기');
  await p.selectOption('#askUnit', '9'); await p.fill('#askNew', '원본 확인 요청'); await p.click('[data-act="addAsk"]');
  ok((await p.textContent('#ask-9')).includes('3. 원본 확인 요청'), '직접 적은 것 추가');
  await p.check('[data-asked="9"]'); ok(await p.evaluate(() => !!cyc().asked[9]), '연락함 기록');
  const k9 = await p.evaluate(() => settleIssues(cyc()).find(i => i.no === 9 && i.t.includes('날짜 다름')).key);
  await p.click(`[data-decs="${k9}"][data-v="ok"]`); ok(!(await p.textContent('#ask-9')).includes('↔ 영수증 2026-12-22'), '이상 없음 → 부서 목록에서도 빠짐');
  await p.evaluate(() => { delete ST.reads[`${cyc().id}_k9`]; render(); });

  console.log('6. 명단 엑셀 내보내기 → 다시 읽기');
  const back = await p.evaluate(() => { const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, rosterSheet(cyc(), cyc().people, true), 'x'); const out = XLSX.write(wb, {bookType: 'xlsx', type: 'array'}); const r = readRoster(new Uint8Array(out)); return {u: r.units.length, p: r.people.length, sum: totalOf(r.people), cur: totalOf(cyc().people.filter(x => amt(x) > 0)), holder: r.units[3].holder, bank: r.units[3].bank}; });
  ok(back.sum === back.cur, `내보낸 명단 합계 = 현재 명단 (${back.sum} / ${back.cur})`);
  ok(back.holder === '최더미' && back.bank === 'KB국민', '내보낸 명단의 은행·예금주 다시 읽힘');

  console.log('7. 엑셀 정산서 읽기·PDF 만들기');
  const xlsxFile = path.join(tmp, 'fake-settle.xlsx'); await fakeSettleXlsx(xlsxFile);
  await p.evaluate(() => { UI.open.files = true; render(); });
  await p.setInputFiles('#settleFile', xlsxFile);
  await p.waitForFunction(() => F.some(x => x.type === 'xlsx' && x.pages != null), null, {timeout: 15000});
  const xi = await p.evaluate(() => { const x = F.find(f => f.type === 'xlsx'); return {pages: x.pages, sheets: x.sheetCount, no: x.no, sheet: x.xl.sheet, evid: x.xl.evid.map(e => [e.n, e.images.length, e.amount, e.keep])}; });
  ok(xi.sheets === 8 && xi.pages === 5, `시트 8개 중 빈 시트 빼고 5쪽 (${xi.pages}/${xi.sheets})`);
  ok(xi.sheet.dept === '학사지원팀' && xi.sheet.paid === 360000 && xi.sheet.settled === 372000, `정산서 머리 칸 (${xi.sheet.dept}/${xi.sheet.paid}/${xi.sheet.settled})`);
  ok(xi.sheet.items.length === 4 && xi.sheet.items[2].date === '2026-12-09' && xi.sheet.items[2].amount === 58000 && xi.sheet.total === 372000, `정산서 표 4줄·합계 (${xi.sheet.items.length}/${xi.sheet.total})`);
  ok(xi.no === 2, `부서 자동 맞춤 → 학사지원팀 (${xi.no})`);
  ok(JSON.stringify(xi.evid.map(e => e[1])) === '[1,1,0,1,0,0]', `증빙 시트 사진 찾기 ${JSON.stringify(xi.evid.map(e => e[1]))}`);
  await p.evaluate(() => { sample = {json: async (prompt, o) => ({receipts: o.images.map((_, i) => ({page: +(prompt.match(/→ page (\d+)/g)[i].match(/\d+/)[0]), kind: '현금영수증', date: '2026-11-26', amount: 1000, biz_id: '12****0000', proof: '지출증빙', approval: 'X' + i, merchant: '○○', items: '다과', readable: 'ok'}))})}; limits = {images: {maxCount: 20}}; render(); });
  await p.click(`[data-read1="${await p.evaluate(() => F.find(f => f.type === 'xlsx').key)}"]`);
  await p.waitForFunction(() => Object.values(ST.reads).some(r => r.data.src === 'xlsx'), null, {timeout: 15000}).catch(async e => { console.log(await p.evaluate(() => F.map(x => [x.name, x.status, x.err]))); throw e; });
  const xr = await p.evaluate(() => { const r = Object.values(ST.reads).find(r => r.data.src === 'xlsx'); return {missing: r.data.missing, pages: r.data.receipts.map(x => x.page)}; });
  ok(JSON.stringify(xr.missing) === '[3]', `사진 없는 증빙 찾기 (${JSON.stringify(xr.missing)})`);
  ok(JSON.stringify(xr.pages) === '[2,3,5]', `사진별 증빙 번호 (${JSON.stringify(xr.pages)})`);
  const iss2 = await p.evaluate(() => settleIssues(cyc()).filter(i => i.no === 2).map(i => i.t));
  ok(iss2.includes('증빙 사진 없음'), '증빙 사진 없음 → 보완');
  const pdf = await p.evaluate(async () => { const x = F.find(f => f.type === 'xlsx'); const b = await xlsxPdf(x); const d = await pdfjsLib.getDocument({data: b.slice()}).promise; let bin = ''; b.forEach(v => { bin += String.fromCharCode(v); }); return {head: String.fromCharCode(...b.slice(0, 5)), n: d.numPages, size: b.length, b64: btoa(bin)}; });
  fs.writeFileSync(path.join(tmp, 'fake-settle.pdf'), Buffer.from(pdf.b64, 'base64'));
  ok(pdf.head === '%PDF-' && pdf.n === 5, `PDF 만들기: ${pdf.n}쪽 (${Math.round(pdf.size / 1024)}KB)`);

  console.log('8. 화면');
  await p.click('[data-tab="pay"]'); await p.screenshot({path: path.join(tmp, 'pay.png'), fullPage: true});
  await p.click('[data-tab="settle"]'); await p.screenshot({path: path.join(tmp, 'settle.png'), fullPage: true});
  ok(!errs.length, '페이지 오류 없음' + (errs.length ? ': ' + errs.join(' | ') : ''));
  console.log(`\n화면 저장: ${tmp}`);
  await b.close();
  console.log(fails ? `\n실패 ${fails}건` : '\n모두 통과');
  process.exit(fails ? 1 : 0);
})();
