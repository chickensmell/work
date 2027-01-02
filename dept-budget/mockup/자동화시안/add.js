// ================= 자동화 시안에서 더한 것 (가짜 자료, 저장·발송·ERP 입력 없음)
const KR = iso => { if (!iso) return ''; const [, m, d] = iso.split('-').map(Number); return `${m}. ${d}.(${wd(iso)})`; };
const D = {k: 'D', t: '2027-04-26', annual: 2, avg: 7800000, bud: [600000000, 0], budOk: false, memos: [], off: false, log: []};
let cur = 'read', pvw = true;
const W = {job: ['예약 작업', 'info'], site: ['사이트', 'ok'], me: ['담당자', 'warn']};
const DOC = '그룹웨어에 임시저장까지. 결재 요청은 내가', MAIL = '그룹웨어 임시보관함에 저장까지. 발송은 내가', ERP = 'ERP에 입력·첨부하고 임시저장까지. 결재 요청은 내가';
const MAILTPL = `안녕하십니까, 총무처 총무팀 {담당자}입니다.

금일 부서운영비({기간})가 각 부서 담당자에게 입금되었음을 안내드립니다.
전보발령, 휴직 등에 따라 지급대상자가 일부 변경된 부서가 있을 수 있으니 반드시 명단과 금액을 확인하여 주시기 바랍니다.

포털(업무시스템) 내 부서운영비 메뉴를 활용하여 정산서 제출을 요청드리오니
첨부파일 매뉴얼과 정산 양식을 이용하여 {마감일}까지 부서운영비를 정산을 완료하여 주시기 바랍니다.

기한 내 정산서 미제출 시 다음 부서운영비 지급이 불가하므로 원활한 지급을 위해 반드시 기한을 지켜 제출해 주시면 감사하겠습니다.

${NOTICE_RULES}

부서운영(단합)비 관련하여 궁금한 점이 있으시다면 언제든지 연락주시기 바랍니다.

감사합니다.
{담당자} 올림`;
const T = [
{id:'annual',g:'1년에 한 번',n:'1년치 예산사용 기안',w:'job',s:'2월 중순, 복리후생비-일반으로 1년치를 한 번에',m:DOC,when:'2월 중순쯤, 내가 그날 예산을 확인하면 바로',next:'내가 결재를 요청하면 다음 날부터 결재 상태 확인',ap:'팀장 → 총무처장 → 예산팀장(합의) → 부총장 → 총장',stop:['같은 학년도 기안이 이미 있을 때','그날 예산을 확인하지 않았을 때','예산 잔액이 모자랄 때','예산팀장 합의가 빠졌을 때'],title:'{학년도}학년도 부서운영비 지급 건',tpl:`직원의 복리후생 증진 일환으로 {학년도}학년도 부서운영(단합)비를 아래와 같이 지급하고자 하오니 재가하여 주시기 바랍니다.

1. 내용: {학년도}학년도({학년도시작}~{학년도끝}) 부서운영비 지급
2. 목적: 직원들의 복리후생 증진 및 각 부서원들간의 원활한 운영, 소통, 협력을 위함
3. 지급기준: 행정부서 및 부속기관 등에 근무하는 직원에게 1인당 월별 3만원(반일제 1만 5천원) 책정하며 두 달에 한 번씩 지급
4. 사용기준: 지급액에 대한 지출은 부서원들이 함께 사용하는 목적으로 인정되는 내용만 가능하며, 개인 소장 목적으로 구입하는 내용은 인정 불가(예: 주유비, 화장품, 장난감 등)
5. 소요예산액: {회당금액}원(약 {예상인원}명) x 6회= {연간금액}원
6. 기타: 부서 인원 변동(입·퇴사)에 따른 월별 예상 소요금액 변동 가능. 끝.`,vars:['학년도','학년도시작','학년도끝','회당금액','예상인원','연간금액']},
{id:'annualChk',g:'1년에 한 번',n:'결재 상태 확인',w:'job',s:'결재를 요청한 다음 날부터 매일 보고',when:'결재 요청 다음 날부터 매일 09:00, 결재가 끝나면 멈춤',next:'결재 완료본을 PDF로 저장해 두고, 회차마다 지급 결의에 증빙으로 붙임',stop:['반려되면 사유를 알리고 멈춤','로그인이 안 되면 한 번 더 해 보고 알림']},
{id:'hr',g:'지급',n:'인사 변동 확인',w:'me',s:'총무팀 인사담당자에게 카톡이나 구두로',when:'짝수달 20일쯤 현황판에 알림(정확한 날은 매번 다름)',next:'확정된 것만 명단에 반영, 미확정은 적어 둔 채로 다음에 다시 물음',stop:['인사담당자에게는 메일을 보내지 않음','발령 전 이야기는 명단이나 안내 메일에 넣지 않음']},
{id:'roster',g:'지급',n:'지급명단 만들기',w:'site',s:'지난 회차 최종 명단에 확정된 변동만 더하기',when:'인사 변동 확인을 누르면 바로',next:'내가 명단을 보고 지급 확정을 누르면 ERP 결의로',stop:['예금주가 그 부서 명단에 없을 때','지난 회차와 예금주가 바뀌었을 때(새 담당자는 통장 사본으로 계좌 등록 필요)','단가가 3만원, 1만 5천원과 다른 사람이 있을 때']},
{id:'payErp',g:'지급',n:'ERP 비예산수입/지출결의',w:'job',s:'부서 담당자들을 입금자로 넣기, 로그인은 내가 2차 인증',m:ERP,when:'지급 확정 뒤, 내가 ERP에 로그인하면 시작(짝수달 말)',next:'결재가 끝나고 입금되면 지급 안내 메일',stop:['앞 회차 정산 지출결의가 끝나지 않았을 때','2차 인증이 끝나지 않았을 때(인증번호는 대신 입력하지 않음)','명단 합계와 입금자별 금액의 합이 다를 때','ERP에 등록되지 않은 계좌가 있을 때']},
{id:'notice',g:'지급',n:'지급·정산 안내 메일',w:'job',s:'전 부서원에게 지급명단과 정산서 제출일',m:MAIL,when:'홀수달 초쯤, 입금된 것을 내가 확인하면 바로',to:'전 부서원(지난 안내 메일의 받는 사람 그대로)',next:'내가 발송하면 정산서 제출 확인',att:'지급명단, 부서운영비 제출 매뉴얼, 정산 양식',stop:['정산서 제출일이 비어 있을 때','지급명단 파일의 합계가 결의 금액과 다를 때','같은 회차 안내를 이미 만들었을 때'],title:'[총무팀] {기간} 부서운영(단합)비 지급 안내',tpl:MAILTPL,vars:['담당자','기간','마감일']},
{id:'recv',g:'정산',n:'정산서 제출 확인',w:'job',s:'ERP 부서운영비 접수 화면에서 낸 부서, 안 낸 부서 보기',when:'제출일 3일 전부터 내가 ERP에 로그인할 때마다',next:'새로 낸 정산서는 바로 판독',stop:['접수, 반려, 저장은 누르지 않음','제출일이 지나면 안 낸 부서를 현황판에 올림']},
{id:'read',g:'정산',n:'정산서·증빙 판독',w:'job',s:'ERP 화면에서 바로 열어 읽기, 내려받지 않음',when:'새로 낸 정산서가 있으면 바로',next:'맞는 부서는 정리, 안 맞는 곳은 보완 요청',chk:['정산서: 지급액, 항목 합계, 상단 정산금액이 서로 맞는지','증빙: 지출증빙 현금영수증인지, 일반 영수증은 아닌지, 학교 사업자번호','대조: 정산서와 영수증의 금액과 날짜','사용액이 지급액보다 적지 않은지(같거나 많으면 정상)','주류, 상품권, 개인 물품으로 보이는 품목'],stop:['흐려서 못 읽은 영수증은 맞다고 하지 않고 확인할 것으로 남김','인정할지는 내가 판단']},
{id:'fix',g:'정산',n:'보완 요청',w:'me',s:'부서별 문구는 사이트가 만들고 연락은 내가',when:'판독 뒤 안 맞는 부서가 있을 때',next:'다시 낸 정산서를 그 부서만 다시 판독',stop:['보완이 한 건이라도 남으면 정산 결의로 넘어가지 않음']},
{id:'setErp',g:'정산',n:'ERP 정산 지출결의',w:'job',s:'가지급금을 복리후생비로 정리. 끝나야 다음 두 달 지급 가능',m:ERP,when:'모든 부서 정산이 끝나고 내가 ERP에 로그인하면',next:'다음 회차 지급 결의를 올릴 수 있게 됨',stop:['안 낸 부서나 보완이 남아 있을 때','환수, 추가 지급을 반영한 최종 명단과 금액이 다를 때','정산서와 증빙 파일이 빠진 부서가 있을 때']},
{id:'refund',g:'있을 때만',n:'입·퇴사 환수, 추가 지급',w:'job',s:'15일 기준으로 계산해 부서 담당자에게 보낼 메일 만들기',m:MAIL,when:'지급 뒤 입·퇴사를 적으면 바로',to:'해당 부서 담당자',next:'송금확인증이 오면 환수 완료로 기록',stop:['13~17일 입·퇴사는 내가 정한 뒤에 만듦','환수 입금 계좌가 설정에 없을 때'],title:'[총무팀] 직원 인사발령에 따른 부서운영비 환수 요청',tpl:`안녕하십니까, 총무처 총무팀입니다.

{기간} 부서운영비와 관련하여
{환수사유}에 따른 {환수달} 부서운영비 {환수금액}원을 환수 요청하고자 안내 드립니다.

  -대상자: {대상자}
  -환수 금액: {환수금액}원
  -입금 계좌: {입금계좌}

위 계좌로 입금 후 송금확인증을 본 메일로 회신해주시기 바랍니다.
문의사항이 있으신 경우, 내선번호로 연락 부탁 드립니다.

업무 협조에 감사합니다.`,vars:['기간','환수사유','환수달','환수금액','대상자','입금계좌']},
{id:'move',g:'있을 때만',n:'부서 이동 정산금액 안내',w:'job',s:'돈은 담당자끼리 주고받고, 정산 금액만 더하고 빼기',m:MAIL,when:'지급 뒤 부서 이동을 적으면 바로',to:'보내는 부서와 받는 부서 담당자',next:'바뀐 금액을 정산 기준으로 삼아 판독',stop:['15일 앞뒤 이동은 어느 부서 몫인지 내가 정한 뒤에 만듦'],title:'[총무팀] 부서 이동에 따른 {기간} 부서운영비 정산금액 안내',tpl:`안녕하십니까, 총무처 총무팀입니다.

{이동자} 선생님의 부서 이동에 따라 {기간} 부서운영비 정산금액이 아래와 같이 변경되어 안내드립니다.

  -{보내는부서}: {보내는금액}원
  -{받는부서}: {받는금액}원

이미 지급된 {이동금액}원은 두 부서 담당자께서 직접 주고받아 주시고,
정산서는 위 금액을 기준으로 작성하여 주시기 바랍니다.

업무 협조에 감사합니다.`,vars:['기간','이동자','보내는부서','보내는금액','받는부서','받는금액','이동금액']},
{id:'delay',g:'있을 때만',n:'지급 지연 안내 메일',w:'job',s:'정산서가 늦어 다음 지급이 밀릴 때',m:MAIL,when:'제출일이 지나도 안 낸 부서가 있고, 내가 새 입금 예정일을 정하면',to:'각 부서 입금자(정산서 제출자)',next:'입금되면 지급 안내 메일을 따로 보냄',stop:['새 입금 예정일을 정하지 않았을 때'],title:'[총무팀] {다음기간} 부서운영(단합)비 지급 일정 안내',tpl:`안녕하십니까, 총무처 총무팀 {담당자}입니다.
본 메일은 각 부서별 부서운영비 입금자(제출자)를 대상으로 안내드립니다.

{다음기간} 부서운영비는 지난 부서운영비 정산서 제출 마감 기한 미준수로 인해 지급이 다소 지연되는 점 양해 부탁 드리겠습니다.
이번 부서운영비는 {입금예정일} 입금 예정이며, 지급이 완료되는대로 다시 안내 드리겠습니다.

부서운영비와 관련하여 문의가 있으시다면 언제든지 연락주시기 바랍니다.

감사합니다.
{담당자} 올림`,vars:['담당자','다음기간','입금예정일']}];
T.forEach(t => { t.on = 1; t.o = {title: t.title, tpl: t.tpl}; });
const TT = id => T.find(t => t.id === id), NO = id => T.findIndex(t => t.id === id) + 1;
const au = c => c.au ||= {hr: '', pay: 0, set: 0};
const prevOf = c => c.fromPrev && ST.cycles[c.fromPrev];
const gateOk = c => !prevOf(c) || !!prevOf(c).settleDate;
const moves = c => c.changes.filter(x => x.kind === '전보' && x.to && c.paid);
const missOf = c => { const s = submitted(c); return c.units.filter(u => unitSum(c, u.no) > 0 && !s.has(u.no)); };
const refOpen = c => diffs(c).filter(d => d.refSum && !(c.refunds[d.id] || {}).sent && !(c.refunds[d.id] || {}).skip);
const addOpen = c => diffs(c).filter(d => d.addSum && !(c.refunds['a' + d.id] || {}).sent);
const uName = (c, no) => c.units.find(u => u.no === no)?.dept || '';

// ---- 연간 일정
// 날짜는 회차마다 다르므로 대략의 시기만 두고, 실제 날짜는 그때 정한 것을 씀
const SCH = [[2027,3],[2027,5],[2027,7],[2027,9],[2027,11],[2028,1]].map(([y, m]) => { const b = m > 1 ? m - 1 : 12; return {y, m, ask: `${b}월 20일쯤`, erp: `${b}월 말쯤`, pay: `${m}월 초쯤`, due: `${m + 1}월 20~25일`}; });

// ---- 바뀌는 값
function vals(c) {
  const ay = acadYear(c) + (c.id === '2027-01' ? 1 : 0), [ny, nm] = c.m1 > 10 ? [c.y + 1, 1] : [c.y, c.m1 + 2];
  const r = diffs(c).find(d => d.refSum), mv = moves(c)[0];
  const V = {담당자: ST.meta.name, 기간: cycleLabel(c), 마감일: c.dueDate ? krDate(c.dueDate) : '{마감일}', 학년도: ay, 학년도시작: ay + '.03.', 학년도끝: ay + 1 + '.02.', 회당금액: won(D.avg), 예상인원: Math.round(D.avg / 60000), 연간금액: won(D.avg * 6), 다음기간: `${ny}년 ${nm}-${nm + 1}월`, 입금예정일: au(c).nextPay ? krDate(au(c).nextPay) : '{입금예정일}'};
  if (r) Object.assign(V, {대상자: r.name, 환수금액: won(r.refSum), 환수달: r.ref.map(x => [c.m1, c.m2][x[0]]).join('-') + '월', 환수사유: '퇴사자 발생', 입금계좌: ST.meta.acct});
  if (mv) Object.assign(V, {이동자: mv.name, 보내는부서: uName(c, mv.from), 받는부서: uName(c, mv.to), 보내는금액: won(unitSum(c, mv.from)), 받는금액: won(unitSum(c, mv.to)), 이동금액: won(mv.amt)});
  return V;
}
const fillT = (s, c) => { const V = vals(c); return s.replace(/\{(.+?)\}/g, (m, k) => V[k] ?? m); };
const tplText = (id, c) => fillT(TT(id).tpl, c);
const payTxt = c => { const bp = basePeople(c).filter(p => amt(p) > 0), L = (m, s) => `${m}월: ${s.g + s.s}명(${s.g}명*30,000원 + ${s.s}명*15,000원)`; return {title: `[총무팀] ${acadYear(c)}학년도 부서운영비 지급 건(${c.m1}-${c.m2}월)`, body: `1. ${L(c.m1, monthStat(bp, 0))}\n2. ${L(c.m2, monthStat(bp, 1))}`, sum: totalOf(bp), to: baseUnits(c).filter(u => unitSum(c, u.no, bp) > 0).map(u => [u.dept, u.holder, unitSum(c, u.no, bp)])}; };
const askHr = c => { const m = D.memos.filter(x => !x.done); return `안녕하세요! ${c.m1}~${c.m2}월 부서운영비 명단 정리하려고 하는데요,\n최근 두 달 사이에 입사, 퇴사, 휴직, 복직, 부서 이동하신 분이나 ${c.m2}월까지 날짜가 확정된 분이 있으면 알려주세요.${m.length ? `\n\n지난번에 들은 내용도 그대로인지 봐 주시면 감사하겠습니다.\n${m.map(x => `- ${uName(c, x.no)} ${x.name}: ${x.kind}${x.date ? `(${KR(x.date)})` : ''}`).join('\n')}` : ''}`; };

const addTxt = c => { const d = diffs(c).find(d => d.addSum); return `안녕하십니까, 총무처 총무팀 ${ST.meta.name}입니다.\n\n인사발령에 따라 ${d ? `${uName(c, d.newNo ?? d.no)} ${d.name}` : '{부서} {이름}'} 선생님의 부서운영비 ${d ? d.add.map(x => [c.m1, c.m2][x[0]]).join('-') : '{월}'}월분 ${d ? won(d.addSum) : '{금액}'}원이 추가로 지급될 예정이어서 안내드립니다.\n\n입금 전이라도 부서운영비를 먼저 사용하셔도 되며,\n${c.dueDate ? krDate(c.dueDate) : '{마감일}'}까지 제출하시는 정산서에는 추가분을 포함한 금액으로 작성해 주시기 바랍니다.\n\n감사합니다.\n${ST.meta.name} 올림`; };

// ---- 단계 상태
function stat(id, c = cyc()) {
  const a = au(c), t = TT(id), miss = missOf(c), rs = readsOf(c), iss = rs.length ? settleIssues(c).filter(i => !isDoneIss(c, i)) : [], bad = [...new Set(iss.filter(i => isBadIss(c, i)).map(i => i.no))], sent = !!c.mailSent;
  const mm = s => KR(s);
  const r = {
    annual: () => D.annual ? ['done', '결재 요청함'] : D.budOk ? ['stop', '확인·결재 요청'] : ['stop', '예산 확인'],
    annualChk: () => D.annual === 2 ? ['done', '결재 완료'] : D.annual ? ['run', '내일 09:00'] : ['', '기안 후'],
    hr: () => a.hr ? ['done', mm(a.hr)] : ['stop', '물어볼 차례'],
    roster: () => c.paid ? ['done', '지급 확정'] : a.hr ? ['stop', '확인하고 확정'] : ['', '변동 확인 후'],
    payErp: () => a.pay === 2 ? ['done', '결재 요청함'] : !c.paid ? ['', '명단 확정 후'] : !gateOk(c) ? ['stop', '앞 회차 정산 먼저'] : a.pay ? ['stop', '확인·결재 요청'] : ['stop', '로그인 필요'],
    notice: () => sent ? ['done', mm(c.mailSent)] : a.mail ? ['stop', '확인·발송'] : a.pay === 2 ? ['stop', '입금 확인 필요'] : ['', '입금되면'],
    recv: () => !sent ? ['', '안내 후'] : !miss.length ? ['done', '모두 제출'] : today() > c.dueDate ? ['stop', `${miss.length}곳 안 냄`] : ['run', `${miss.length}곳 남음`],
    read: () => !rs.length ? ['', '제출되면'] : iss.length ? ['stop', `확인 ${iss.length}건`] : miss.length ? ['run', '제출 기다림'] : ['done', '모두 확인'],
    fix: () => !rs.length ? ['', '판독 후'] : bad.length ? (bad.every(n => (c.asked || {})[n]) ? ['run', '답 기다림'] : ['stop', `${bad.length}곳 연락`]) : miss.length ? ['', '있으면 알림'] : ['done', '남은 것 없음'],
    setErp: () => c.settleDate ? ['done', mm(c.settleDate)] : !rs.length || miss.length || iss.length ? ['', '정산이 끝나면'] : a.set ? ['stop', '확인·결재 요청'] : ['stop', '로그인 필요'],
    refund: () => { const n = refOpen(c).length + addOpen(c).length; return n ? ['stop', `발송할 것 ${n}건`] : diffs(c).length ? ['done', '보냄'] : ['', '없음']; },
    move: () => { const n = moves(c).filter(x => !x.told).length; return n ? ['stop', `발송할 것 ${n}건`] : moves(c).length ? ['done', '보냄'] : ['', '없음']; },
    delay: () => c.delay ? ['done', '보냄'] : sent && miss.length && today() > c.dueDate ? ['stop', a.delay ? '확인·발송' : '보낼지 정하기'] : ['', '없음'],
  }[id]();
  if (r[0] === 'done' || t.w === 'me') return r;
  if (D.off && t.w === 'job') return ['', '멈춤'];
  return t.on ? r : ['', '직접 처리'];
}
const btn = (act, t, p = 1) => `<button class="b${p ? ' p' : ''}" type="button" data-x="${act}">${t}</button>`;

// ---- 현황판
function todos(c) {
  const a = au(c), L = [], add = (tab, step, h, s, b) => L.push([tab, step, h, s, b]), miss = missOf(c), iss = readsOf(c).length ? settleIssues(c).filter(i => !isDoneIss(c, i)) : [];
  const S = id => stat(id, c), P = payTxt(c);
  if (S('annual')[0] === 'stop') D.budOk ? add('auto', 'annual', '1년치 기안을 확인하고 결재를 요청해 주세요', `${vals(c).학년도}학년도 ${won(D.avg * 6)}원, 그룹웨어에 임시저장해 두었습니다`, '열기') : add('auto', 'annual', '복리후생비-일반 예산을 확인해 주세요', `확인하면 ${vals(c).학년도}학년도 1년치 ${won(D.avg * 6)}원 기안을 임시저장합니다`, '확인하기');
  if (S('hr')[0] === 'stop') add('auto', 'hr', '인사담당자에게 변동자를 물어볼 차례입니다', `적어 둔 변동 ${D.memos.filter(x => !x.done).length}건도 함께 확인`, '문구 보기');
  if (S('roster')[0] === 'stop') add('pay', '', '지급명단을 보고 확정해 주세요', `${P.to.length}곳, ${won(P.sum)}원`, '명단 보기');
  if (S('payErp')[0] === 'stop') add('auto', 'payErp', a.pay ? '지급 결의를 확인하고 결재를 요청해 주세요' : gateOk(c) ? 'ERP에 로그인해 주세요' : '앞 회차 정산 지출결의가 먼저입니다', a.pay ? `입금자 ${P.to.length}명, ${won(P.sum)}원을 넣어 두었습니다` : '2차 인증만 해 주시면 지급 결의를 작성합니다', '열기');
  if (S('notice')[0] === 'stop') a.mail ? add('auto', 'notice', '지급·정산 안내 메일을 확인하고 보내 주세요', '그룹웨어 임시보관함에 저장해 두었습니다', '열기') : add('auto', 'notice', '부서운영비가 입금됐는지 확인해 주세요', c.dueDate ? `확인하면 제출일 ${KR(c.dueDate)}로 안내 메일을 임시저장합니다` : '이번 정산서 제출일을 정하면 안내 메일을 임시저장합니다', '확인하기');
  const rf = [...refOpen(c).map(d => `${uName(c, d.no)} ${d.name} 환수 ${won(d.refSum)}원`), ...addOpen(c).map(d => `${uName(c, d.newNo ?? d.no)} ${d.name} 추가 ${won(d.addSum)}원`)].join(', '), mv = moves(c).filter(x => !x.told).map(x => `${x.name}: ${uName(c, x.from)}에서 ${uName(c, x.to)}로`).join(', ');
  if (S('refund')[0] === 'stop') add('auto', 'refund', '환수·추가 지급 메일을 확인하고 보내 주세요', rf, '열기');
  if (S('move')[0] === 'stop') add('auto', 'move', '부서 이동 안내 메일을 확인하고 보내 주세요', mv, '열기');
  if (S('recv')[0] === 'stop') add('settle', '', `정산서를 안 낸 부서 ${miss.length}곳`, miss.map(u => u.dept).join(', ') + '. 모두 내야 정산 결의를 올릴 수 있습니다', '보기');
  const bad = iss.filter(i => isBadIss(c, i)), un = [...new Set(bad.map(i => i.no))].filter(n => !(c.asked || {})[n]);
  if (un.length) add('settle', '', `보완을 요청할 부서 ${un.length}곳`, un.map(n => `${uName(c, n)}(${bad.find(i => i.no === n).t})`).join(', '), '문구 보기');
  const w = iss.filter(i => !isBadIss(c, i)); if (w.length) add('settle', '', `맞는지 확인할 것 ${w.length}건`, w.map(i => `${uName(c, i.no)}(${i.t})`).join(', '), '확인하기');
  if (S('setErp')[0] === 'stop') add('auto', 'setErp', a.set ? '정산 지출결의를 확인하고 결재를 요청해 주세요' : 'ERP에 로그인해 주세요', a.set ? '정산서와 증빙까지 붙여 두었습니다' : '모든 부서 정산이 끝났습니다. 2차 인증만 해 주시면 정산 지출결의를 작성합니다', '열기');
  if (S('delay')[0] === 'stop') add('auto', 'delay', a.delay ? '지급 지연 안내 메일을 확인하고 보내 주세요' : '지급 지연 안내를 보낼지 정해 주세요', `${miss.length}곳이 늦어 ${vals(c).다음기간} 지급이 밀릴 수 있습니다`, '문구 보기');
  if (c.settleDate) add('settle', '', '다음 회차를 열 수 있습니다', '정산 지출결의가 끝나 다음 두 달분을 지급할 수 있습니다', '열기');
  T.filter(t => !t.on && t.w !== 'me' && ['run', 'stop'].includes((t.on = 1, r => (t.on = 0, r))(stat(t.id, c))[0])).forEach(t => add('auto', t.id, `직접 처리할 일: ${t.n}`, '자동화가 꺼져 있습니다', '보기'));
  return L;
}
const tBtn = x => `<button type="button" data-tab="${x[0]}"${x[1] ? ` data-step="${x[1]}"` : ''}><span><b>${esc(x[2])}</b><span class="muted">${esc(x[3])}</span></span><span class="b">${x[4]}</span></button>`;
function viewHome(c) {
  const short = {annual: '1년치 기안', annualChk: '결재 확인', hr: '인사 변동', roster: '지급명단', payErp: '지급 결의', notice: '안내 메일', recv: '제출 확인', read: '판독', fix: '보완 요청', setErp: '정산 결의', refund: '환수·추가', move: '부서 이동', delay: '지연 안내'};
  const trk = (gs, cls = '') => { const L = T.filter(t => gs.includes(t.g)); return `<div class="trk ${cls}" style="--n:${L.length}">${L.map(t => { const s = stat(t.id, c), tab = {roster: 'pay', read: 'settle', fix: 'settle'}[t.id] || 'auto'; return `<button type="button" class="${s[0]}" data-tab="${tab}" data-step="${t.id}"><i>${NO(t.id)}</i><b>${short[t.id]}</b><span>${s[1]}</span></button>`; }).join('')}</div>`; };
  const td = todos(c), fin = c.people.filter(p => amt(p) > 0), subs = submitted(c), us = c.units.filter(u => unitSum(c, u.no) > 0), au2 = ['annualChk', 'recv'].map(id => [TT(id), stat(id, c)]).filter(x => x[1][0] === 'run' && x[0].on);
  const spent = SCH.map(s => { const x = ST.cycles[`${s.y}-${pad(s.m)}`]; return x?.paid ? totalOf(x.people) : 0; }), tot = spent.reduce((a, b) => a + b, 0), mem = D.memos.filter(x => !x.done);
  return `${UI.msg ? `<div class="notice ${UI.msg.cls}">${esc(UI.msg.t)}</div>` : ''}
<div class="trks"><div class="card"><h3>1년에 한 번</h3>${trk(['1년에 한 번'])}</div><div class="card"><h3>두 달마다, ${cycleLabel(c)}</h3>${trk(['지급', '정산'])}</div><div class="card"><h3>있을 때만</h3>${trk(['있을 때만'], 'no')}</div></div>
<div class="two"><div class="col">
 <div class="card"><h2>오늘 할 일 <span class="sub">${KR(today())}</span></h2><div class="todo">${td.map(tBtn).join('') || '<span class="muted">오늘 직접 할 일이 없습니다.</span>'}</div></div>
 <div class="card"><h2>자동으로 처리되는 일</h2><div class="todo">${D.off ? '<span class="muted">전체 멈춤 상태입니다.</span>' : au2.map(([t, s]) => tBtn(['auto', t.id, t.n, {annualChk: '결재가 끝날 때까지 매일 보고', recv: '로그인하실 때마다 새로 낸 정산서를 확인'}[t.id], s[1].split(',')[0]])).join('') || '<span class="muted">오늘 예정된 자동 작업이 없습니다.</span>'}</div></div>
 <div class="card"><h2>따로 적어 둔 인사 변동 <span class="sub">발령 전에는 명단에 넣지 않음</span><span class="r"><button class="b sm" type="button" data-tab="pay" data-step="memo">적기·고치기</button></span></h2>${mem.length ? `<div class="scroll"><table><tbody>${mem.map(x => `<tr><td>${x.ok ? tag('ok', '확정') : tag('wait', '미확정')}</td><td><b>${esc(uName(c, x.no))} ${esc(x.name)}</b></td><td>${esc(x.kind)}${x.to ? ` (${esc(uName(c, x.to))}로)` : ''}</td><td>${KR(x.date) || '날짜 모름'}</td></tr>`).join('')}</tbody></table></div>` : '<span class="muted">적어 둔 것이 없습니다.</span>'}</div>
</div><div class="col">
 <div class="card"><h2>이번 회차 <span class="sub">${cycleLabel(c)}</span></h2><div class="tiles"><div class="tile">지급액<b>${won(totalOf(fin))}원</b>${us.length}곳 ${fin.filter(p => !p.from).length}명</div><div class="tile">정산서 제출<b>${subs.size} / ${us.length}곳</b>제출일 ${KR(c.dueDate) || '미정'}</div></div></div>
 <div class="card"><h2>${SCH[0].y}학년도 1년 예산 <span class="sub">${D.annual === 2 ? '결재 완료' : D.annual ? '결재 중' : '기안 전'}</span></h2><div class="row"><b style="font-size:20px">${won(tot)}원</b><span class="muted">나감, 전체 ${won(D.avg * 6)}원</span></div><div class="bars">${SCH.map((s, i) => `<span>${s.m}-${s.m + 1}월</span><div><i style="width:${Math.min(100, spent[i] / D.avg * 100)}%"></i></div><span>${spent[i] ? won(spent[i]) + '원' : '지급 전'}</span>`).join('')}</div><span class="muted">막대 한 칸은 회당 예산 ${won(D.avg)}원입니다.</span></div>
 <div class="card"><h2>1년 일정 <span class="sub">대략의 시기, 실제 날짜는 회차마다 정함</span></h2><div class="scroll"><table><thead><tr><th>회차</th><th>변동 확인</th><th>지급 결의</th><th>입금</th><th>정산서 제출일</th></tr></thead><tbody>${SCH.map(s => { const x = ST.cycles[`${s.y}-${pad(s.m)}`], d = (v, g) => `<td>${v ? KR(v) : `<span class="muted">${g}</span>`}</td>`; return `<tr${s.y === c.y && s.m === c.m1 ? ' class="sel"' : ''}><td><b>${s.m}-${s.m + 1}월</b></td>${d(x?.au?.hr, s.ask)}${d(x?.au?.payAt, s.erp)}${d(x?.paidDate, s.pay)}${d(x?.dueDate, s.due)}</tr>`; }).join('')}</tbody></table></div></div>
</div></div>`;
}

// ---- 자동화
const swc = t => t.w === 'me' ? '<span class="sw">직접</span>' : `<label class="sw"><input type="checkbox" data-on="${t.id}" aria-label="${t.n} 자동화"${t.on ? ' checked' : ''}><i></i></label>`;
function extra(t, c) {
  const a = au(c), S = stat(t.id, c), P = payTxt(c), stop = S[0] === 'stop', kv = rows => `<table><tbody>${rows.map(r => `<tr><td class="muted" style="white-space:nowrap">${r[0]}</td><td style="white-space:pre-wrap">${r[1]}</td></tr>`).join('')}</tbody></table>`;
  if (t.id === 'annual') return ['예산 확인', `<div class="row"><label class="field">회당 금액<input data-av="1" value="${won(D.avg)}" style="width:120px"></label><label class="field">배정예산<input data-bud="0" value="${won(D.bud[0])}" style="width:130px"></label><label class="field">기집행액<input data-bud="1" value="${won(D.bud[1])}" style="width:120px"></label></div>${kv([['금회 신청액', won(D.avg * 6) + '원 (6회)'], ['예산 잔액', `<b>${won(D.bud[0] - D.bud[1] - D.avg * 6)}원</b>`], ['예산', '총무팀, 등록금회계, 복리후생비-일반']])}${D.annual ? '' : D.budOk ? btn('annreq', '확인하고 결재 요청했음') : btn('budok', '예산 확인했음, 기안 임시저장')}`];
  if (t.id === 'annualChk' && D.annual === 1) return ['', btn('annok', '시안용: 총장 결재까지 끝난 상태로 보기', 0)];
  if (t.id === 'hr') return ['물어볼 문구', `<div class="copybox" id="c-hr">${esc(askHr(c))}</div><div class="row" style="margin-top:8px">${copyBtn('c-hr')}${!a.hr ? btn('hrok', '확인받았음, 명단 만들기') : ''}<button class="b" type="button" data-tab="pay" data-step="memo">들은 내용 적기</button></div>`];
  if (t.id === 'roster') return ['이번 명단', `${P.to.length}곳, ${won(P.sum)}원<div class="row" style="margin-top:8px"><button class="b${stop ? ' p' : ''}" type="button" data-tab="pay">명단 보기</button></div>`];
  if (t.id === 'payErp') return ['넣을 내용', `${kv([['메뉴', '실행계획, 비예산수입/지출결의'], ['제목', esc(P.title)], ['금액', won(P.sum) + '원'], ['결의내역', esc(P.body)], ['입금자', `부서 담당자 ${P.to.length}명`]])}<details class="more"><summary>입금자별 금액 보기</summary><table><tbody>${P.to.map(r => `<tr><td>${esc(r[0])}</td><td>${esc(r[1])}</td><td class="n">${won(r[2])}</td></tr>`).join('')}</tbody></table></details><div class="row" style="margin-top:8px">${prevOf(c) ? tag(gateOk(c) ? 'ok' : 'bad', gateOk(c) ? '앞 회차 정산 결의 완료' : '앞 회차 정산 결의 남음') : ''}</div>${stop && gateOk(c) ? `<div style="margin-top:8px">${a.pay ? btn('pay2', '확인하고 결재 요청했음') : btn('pay1', 'ERP에 로그인했음')}</div>` : ''}`];
  if (t.id === 'notice') return ['첨부', `${t.att}<div class="row" style="margin-top:8px"><label class="field">정산서 제출일<input type="date" id="dueDate" value="${c.dueDate}"></label><span class="muted">짝수달 20~25일쯤, 이번 회차 날짜로 정하기</span></div>${stop ? `<div style="margin-top:8px">${a.mail ? btn('mailsent', '확인하고 보냈음') : btn('paidin', '입금 확인했음, 메일 임시저장')}</div>` : ''}`];
  if (t.id === 'recv') { const m = missOf(c); return ['제출 현황', `${c.mailSent ? (m.length ? `안 낸 곳: <b>${m.map(u => esc(u.dept)).join(', ')}</b>` : '모두 냈습니다.') : '아직 안내 전입니다.'}${c.mailSent && m.length ? `<div style="margin-top:8px">${btn('pull', '시안용: ERP에 로그인해 새로 낸 정산서 읽기', 0)}</div>` : ''}`]; }
  if (t.id === 'read' || t.id === 'fix') return ['결과', `${readsOf(c).length}개 부서를 읽었습니다.<div style="margin-top:8px"><button class="b p" type="button" data-tab="settle">정산 화면에서 보기</button></div>`];
  if (t.id === 'setErp') { const fin = c.people.filter(p => amt(p) > 0); return ['넣을 내용', `${kv([['제목', `[총무팀] ${cycleLabel(c)} 부서운영비 정산`], ['금액', `${won(totalOf(fin))}원 (환수·추가 지급 반영)`], ['차변', '복리후생비-일반'], ['대변', '가지급금'], ['첨부', '부서별 정산서와 증빙, 정산 사용액이 들어간 명단']])}${stop ? `<div style="margin-top:8px">${a.set ? btn('set2', '확인하고 결재 요청했음') : btn('set1', 'ERP에 로그인했음')}</div>` : ''}`]; }
  if (t.id === 'refund') { const L = diffs(c); return ['대상', (L.length ? `<table><tbody>${L.map(d => `<tr><td>${esc(uName(c, d.newNo ?? d.no))} <b>${esc(d.name)}</b></td><td>${d.refSum ? '환수' : '추가 지급'}</td><td class="n">${won(d.refSum || d.addSum)}원</td></tr>`).join('')}</tbody></table>` : '이번 회차에는 없습니다.') + `<div class="row" style="margin-top:8px">${stop ? btn('refsent', '확인하고 보냈음') : ''}<button class="b" type="button" data-tab="pay" data-step="change">입·퇴사 적기</button></div><p class="muted" style="margin:8px 0 0">추가 지급은 "먼저 쓰시고 정산서에 추가분까지 넣어 달라"는 안내로 보냅니다.</p><details class="more"><summary>추가 지급 안내 문구 보기</summary><div class="copybox" style="margin-top:6px">${esc(addTxt(c))}</div></details>`]; }
  if (t.id === 'move') { const L = moves(c); return ['대상', (L.length ? L.map(x => `<b>${esc(x.name)}</b> ${KR(x.date)}<table><thead><tr><th>부서</th><th class="n">받은 금액</th><th class="n">정산할 금액</th></tr></thead><tbody>${[x.from, x.to].map(n => `<tr><td>${esc(uName(c, n))}</td><td class="n">${won(unitSum(c, n, c.paid.people))}</td><td class="n"><b>${won(unitSum(c, n))}</b></td></tr>`).join('')}</tbody></table>`).join('') : '이번 회차에는 없습니다.') + (stop ? `<div style="margin-top:8px">${btn('movesent', '확인하고 보냈음')}</div>` : '')]; }
  if (t.id === 'delay' && stop) return ['새 입금 예정일', `<div class="row"><input type="date" data-np="1" aria-label="새 입금 예정일" value="${a.nextPay || ''}">${a.delay ? btn('delaysent', '확인하고 보냈음') : btn('delaymk', '메일 임시저장')}</div>`];
  return null;
}
function viewAuto(c) {
  const t = TT(cur), gs = [...new Set(T.map(t => t.g))], jobs = T.filter(t => t.w !== 'me'), fr = (a, b) => `<div class="fr"><span>${a}</span><div>${b}</div></div>`, x = extra(t, c), S = stat(t.id, c);
  return `${UI.msg ? `<div class="notice ${UI.msg.cls}">${esc(UI.msg.t)}</div>` : ''}
<div class="row"><span>${tag('info', '예약 작업')} Claude가 그룹웨어·ERP에 임시저장까지</span><span>${tag('ok', '사이트')} 사이트 안에서 처리</span><span>${tag('warn', '담당자')} 직접 하는 일</span><span class="r"><span style="align-self:center">${D.off ? '전체 멈춤' : `자동화 ${jobs.length}개 중 ${jobs.filter(t => t.on).length}개 켜짐`}</span><button class="b" type="button" data-x="off">${D.off ? '다시 시작' : '전체 멈춤'}</button></span></div>
<div class="two" style="grid-template-columns:minmax(0,1fr) minmax(0,1.05fr)"><div class="col">${gs.map(g => `<h3 class="ag">${g}</h3><div class="alist">${T.filter(t => t.g === g).map(t => { const s = stat(t.id, c); return `<div class="al${t.id === cur ? ' on' : ''}"><button class="go" type="button" data-cur="${t.id}"><span class="no">${NO(t.id)}</span><span><b>${t.n} ${tag(W[t.w][1], W[t.w][0])}</b><small>${t.s}</small></span><span class="s ${s[0]}">${s[1]}</span></button>${swc(t)}</div>`; }).join('')}</div>`).join('')}</div>
<div class="card det"><div class="row"><h2 style="font-size:18px">${NO(t.id)}. ${t.n}</h2>${tag(W[t.w][1], W[t.w][0])}<span class="r">${swc(t)}</span></div><p class="muted" style="margin:2px 0 10px">${t.s}</p>
${t.w !== 'me' && !t.on ? '<div class="notice" style="margin-bottom:10px">꺼져 있습니다. 직접 처리하시면 됩니다.</div>' : ''}
${x ? fr(x[0], x[1]) : ''}
${t.m ? fr('자동 범위', `<b>${t.m}</b>`) : ''}
${fr('시작 조건', t.when)}${t.to ? fr('받는 사람', `<input type="text" data-to="1" aria-label="받는 사람" value="${esc(t.to)}">`) : ''}${t.ap ? fr('결재선', t.ap) : ''}
${t.chk ? fr('확인하는 것', `<ul>${t.chk.map(x => `<li>${x}</li>`).join('')}</ul>`) : ''}${fr('다음 단계', t.next)}${fr(t.w === 'me' ? '지킬 것' : '멈추거나 남기는 때', `<ul>${t.stop.map(x => `<li>${x}</li>`).join('')}</ul>`)}
${t.tpl ? `<div style="border-top:1px solid var(--line);padding-top:12px"><div class="row"><b>${t.id === 'annual' ? '기안문' : '메일'} 문구</b><span class="r"><button class="b sm" type="button" data-x="pv">${pvw ? '문구 고치기' : '미리 보기'}</button></span></div>${pvw ? `<div class="copybox" style="margin-top:8px"><b>${esc(fillT(t.title, c))}</b>\n\n${esc(fillT(t.tpl, c))}</div>` : `<div style="margin-top:8px"><input type="text" id="tplT" aria-label="제목" value="${esc(t.title)}"><textarea id="tplB" aria-label="본문">${esc(t.tpl)}</textarea></div><p class="muted" style="margin:0 0 6px">누르면 본문에 들어가고, 임시저장할 때 실제 값으로 바뀝니다.</p><div class="chips">${t.vars.map(v => `<button type="button" data-var="${v}">${v}</button>`).join('')}</div><div class="row" style="margin-top:10px">${btn('tsave', '문구 저장')}${btn('treset', '처음 문구로', 0)}</div>`}</div>` : ''}</div></div>`;
}

// ---- 따로 적어 둔 인사 변동 (지급 화면)
let MF = {kind: '퇴사', ok: 0};
function viewMemo(c) {
  const L = D.memos.filter(x => !x.done), opt = (s, v) => c.units.map(u => `<option value="${u.no}"${+s === u.no ? ' selected' : ''}>${esc(u.dept)}</option>`).join('');
  return sec('memo', '따로 적어 둔 인사 변동', L.length ? tag('warn', `${L.length}건`) : tag('wait', '없음'), `
  <p class="muted" style="margin:0">발령 전 이야기는 여기에만 적어 둡니다. 확정으로 바꾸거나 발령이 나면 명단에 반영합니다.</p>
  ${L.length ? `<div class="scroll"><table><thead><tr><th>상태</th><th>부서</th><th>이름</th><th>변동</th><th>예정일</th><th>메모</th><th></th></tr></thead><tbody>${L.map(x => `<tr><td><select data-mok="${x.id}" aria-label="상태"><option value="0"${x.ok ? '' : ' selected'}>미확정</option><option value="1"${x.ok ? ' selected' : ''}>확정</option></select></td><td>${esc(uName(c, x.no))}</td><td>${esc(x.name)}</td><td>${esc(x.kind)}${x.to ? ` (${esc(uName(c, x.to))}로)` : ''}</td><td><input type="date" data-mdt="${x.id}" aria-label="예정일" value="${x.date || ''}"></td><td class="muted">${esc(x.memo || '')}</td><td style="white-space:nowrap"><button class="b sm${x.ok ? ' p' : ''}" type="button" data-mgo="${x.id}"${x.ok ? '' : ' disabled'}>명단에 반영</button> <button class="b sm d" type="button" data-mdel="${x.id}">지우기</button></td></tr>`).join('')}</tbody></table></div>` : ''}
  <div class="row" style="align-items:flex-end"><label class="field">변동<select data-mf="kind">${['입사', '퇴사', '휴직', '복직', '전보'].map(k => `<option${k === MF.kind ? ' selected' : ''}>${k}</option>`).join('')}</select></label><label class="field">부서<select data-mf="no">${opt(MF.no)}</select></label><label class="field">이름<input data-mf="name" value="${esc(MF.name || '')}" style="width:100px"></label>${MF.kind === '전보' ? `<label class="field">옮겨 갈 부서<select data-mf="to">${opt(MF.to)}</select></label>` : ''}<label class="field">예정일<input type="date" data-mf="date" value="${MF.date || ''}"></label><label class="field">상태<select data-mf="ok"><option value="0">미확정</option><option value="1"${+MF.ok ? ' selected' : ''}>확정</option></select></label><label class="field">메모<input data-mf="memo" value="${esc(MF.memo || '')}" style="width:200px"></label><button class="b" type="button" data-x="madd">적어 두기</button></div>`);
}
function memoApply(c, x) {
  if (!x.date) { notify('예정일을 넣어 주세요.', 'bad'); return false; }
  if (monthOf(c, x.date) > 1) { notify(`${x.name}: ${KR(x.date)}은 이번 회차 뒤라 그대로 적어 둡니다.`); return false; }
  const join = ['입사', '복직'].includes(x.kind), p = c.people.find(p => p.no === x.no && p.name === x.name);
  if (!join && !p) { notify(`${uName(c, x.no)} 명단에서 ${x.name}을(를) 찾지 못했습니다.`, 'bad'); return false; }
  const n = c.changes.length; UI.form = {kind: x.kind, pid: p?.id, no: join ? x.no : x.to, name: x.name, rate: ST.meta.gen, date: x.date, memo: x.memo}; applyChange(c);
  return (x.done = c.changes.length > n);
}

// ---- 누르기
const ACT = {
  budok: () => { D.budOk = true; return '1년치 기안을 그룹웨어에 임시저장한 상태입니다. 확인하고 직접 결재를 요청하시면 됩니다.'; },
  annreq: () => { D.annual = 1; cur = 'annualChk'; return '직접 결재를 요청한 상태입니다. 내일부터 결재 상태를 보고합니다.'; },
  annok: () => { D.annual = 2; return '결재가 끝나 PDF로 저장한 상태입니다.'; },
  hrok: c => { au(c).hr = today(); const L = D.memos.filter(x => !x.done && x.ok && monthOf(c, x.date) <= 1), n = L.filter(x => memoApply(c, x)).length; UI.tab = 'pay'; return `확정된 변동 ${n}건을 반영해 명단을 만들었습니다. 미확정 ${D.memos.filter(x => !x.done && !x.ok).length}건은 그대로 적어 두었습니다.`; },
  pay1: c => { au(c).pay = 1; return '지급 결의를 ERP에 임시저장한 상태입니다.'; },
  pay2: c => { au(c).pay = 2; au(c).payAt = today(); cur = 'notice'; return '결재를 요청했습니다. 입금되면 안내 메일로 넘어갑니다.'; },
  paidin: c => { if (!c.dueDate) return '정산서 제출일을 넣어 주세요.'; c.paidDate = today(); au(c).mail = 1; return '안내 메일을 임시보관함에 저장한 상태입니다. 확인하고 직접 보내시면 됩니다.'; },
  mailsent: c => { c.mailSent = today(); return '안내 메일을 직접 보낸 상태입니다.'; },
  delaymk: c => { if (!au(c).nextPay) return '새 입금 예정일을 넣어 주세요.'; au(c).delay = 1; return '지연 안내 메일을 임시보관함에 저장한 상태입니다.'; },
  pull: c => { const u = missOf(c)[0]; fakeRead(c, u, {}); return `${u.dept} 정산서를 새로 읽었습니다. 금액이 모두 맞습니다.`; },
  set1: c => { au(c).set = 1; return '정산 지출결의를 ERP에 임시저장한 상태입니다.'; },
  set2: c => { c.settleDate = today(); UI.tab = 'home'; return '정산이 끝났습니다. 이제 다음 두 달분을 지급할 수 있습니다.'; },
  refsent: c => { refOpen(c).forEach(d => (c.refunds[d.id] ||= {}).sent = today()); addOpen(c).forEach(d => (c.refunds['a' + d.id] ||= {}).sent = today()); return '보낸 것으로 표시했습니다.'; },
  movesent: c => { moves(c).forEach(x => x.told = today()); return '두 부서 담당자에게 보낸 상태입니다.'; },
  delaysent: c => { c.delay = today(); return '지연 안내를 보낸 상태입니다.'; },
  off: () => { D.off = !D.off; }, pv: () => { pvw = !pvw; },
  tsave: () => { const t = TT(cur); t.title = $('tplT').value; t.tpl = $('tplB').value; pvw = true; return '문구를 저장했습니다. 다음 실행부터 씁니다.'; },
  treset: () => { const t = TT(cur); Object.assign(t, t.o); return '처음 문구로 되돌렸습니다.'; },
  madd: c => { if (!MF.name) return '이름을 넣어 주세요.'; D.memos.push({id: uid(), no: +(MF.no || c.units[0].no), to: MF.kind === '전보' ? +(MF.to || c.units[0].no) : 0, name: MF.name.trim(), kind: MF.kind, date: MF.date || '', ok: +MF.ok, memo: MF.memo}); MF = {kind: '퇴사', ok: 0}; return '적어 두었습니다.'; },
};
addEventListener('click', e => {
  const b = e.target.closest?.('button'); if (!b) return; const q = b.dataset, c = cyc();
  if (q.step) { if (TT(q.step)) cur = q.step; else UI.open[q.step] = true; pvw = true; if (q.step === 'refund') UI.open.change = true; }
  if (q.tab) setTimeout(() => { const s = q.step && document.querySelector(`[data-sec="${q.step}"]`); s ? s.scrollIntoView({block: 'center'}) : scrollTo(0, 0); });
  if (q.demo) { seed(q.demo); render(); scrollTo(0, 0); }
  else if (q.cur) { cur = q.cur; pvw = true; render(); document.querySelector('.det').scrollTop = 0; }
  else if (q.x) { const tab = UI.tab, m = ACT[q.x](c); m ? notify(m, 'ok') : render(); if (tab !== UI.tab) scrollTo(0, 0); }
  else if (q.var) { const a = $('tplB'); a.setRangeText(`{${q.var}}`, a.selectionStart, a.selectionEnd, 'end'); a.focus(); }
  else if (q.mgo) memoApply(c, D.memos.find(x => x.id === q.mgo)) && render();
  else if (q.mdel) { D.memos = D.memos.filter(x => x.id !== q.mdel); render(); }
}, true);
addEventListener('change', e => {
  const x = e.target, q = x.dataset, n = num(x.value) || 0;
  if (q.on) TT(q.on).on = +x.checked; else if (q.np) au(cyc()).nextPay = x.value; else if (q.to) TT(cur).to = x.value;
  else if (q.av) D.avg = n; else if (q.bud) D.bud[q.bud] = n;
  else if (q.mf) { MF[q.mf] = x.value; if (q.mf !== 'kind') return; } else if (q.mok) D.memos.find(m => m.id === q.mok).ok = +x.value; else if (q.mdt) D.memos.find(m => m.id === q.mdt).date = x.value;
  else return;
  render();
}, true);

// ---- 가짜 자료
const UN = [['총무팀·재무팀·시설관리팀', 15, 1], ['교무팀', 6, 0], ['학사지원팀', 8, 0], ['교수학습센터', 4, 0], ['기획팀', 9, 0], ['연구지원팀', 8, 0], ['입학팀', 6, 0], ['학생지원팀', 8, 1], ['학생상담센터', 5, 1], ['취업지원센터', 4, 0], ['국제교류팀', 5, 0], ['도서관', 6, 1], ['정보화실', 7, 0], ['생활관', 5, 0], ['홍보팀', 3, 0], ['대학원행정팀', 11, 0], ['의전원행정팀', 8, 0]];
const FA = '김이박최정강조윤장임한오서신권황안송전홍', GN = ['가온', '나래', '다솜', '라온', '마루', '바다', '새봄', '아름', '자람', '하늘', '한결', '보람', '슬기'];
const nameOf = i => FA[i % 20] + GN[i % 13];
function roster(c) { let i = 0; c.units = UN.map(([dept], k) => ({no: k + 1, dept, bank: ['우리', '신한', '하나', '국민'][k % 4], holder: ''})); c.people = []; UN.forEach(([, g, s], k) => { for (let j = 0; j < g + s; j++) { const v = j < g ? 30000 : 15000, name = nameOf(i++); if (!j) c.units[k].holder = name; c.people.push({id: 'p' + i, no: k + 1, name, a: [v, v]}); } }); }
const SHOP = [['회식', '보기식당'], ['다과', '가상베이커리'], ['음료', '샘플카페'], ['점심 식사', '예시분식']];
function slip(r) { const w = n => won(n) + '원', L = [['거래일시', r.date], ['가맹점', r.merchant], ['품목', r.items], ['금액', w(r.amount)], ...(r.proof === '지출증빙' ? [['발급용도', '지출증빙'], ['식별번호', r.biz_id]] : [])]; return 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="460" height="440"><rect width="460" height="440" fill="#e9e6df"/><rect x="60" y="20" width="340" height="400" fill="#fff"/><g font-family="sans-serif" fill="#222"><text x="230" y="72" font-size="22" font-weight="700" text-anchor="middle">${r.proof === '지출증빙' ? '현금영수증' : '영 수 증'}</text>${L.map(([a, b], i) => `<text x="85" y="${125 + i * 42}" font-size="16">${a}</text><text x="375" y="${125 + i * 42}" font-size="16" text-anchor="end">${b}</text>`).join('')}<text x="230" y="402" font-size="12" text-anchor="middle">시안용 가짜 영수증</text></g></svg>`); }
function fakeRead(c, u, o) {
  const sum = unitSum(c, u.no), base = c.paid ? unitSum(c, u.no, c.paid.people) : sum, n = sum > 300000 ? 3 : 2, d = [`${c.y}-${pad(c.m1)}-18`, `${c.y}-${pad(c.m2)}-07`, `${c.y}-${pad(c.m2)}-15`], items = [];
  let left = sum + 700 + u.no * 430; for (let i = 0; i < n; i++) { const v = i === n - 1 ? left : Math.round(sum / n / 1000) * 1000 - i * 2500; left -= v; items.push({no: i + 1, date: d[i], desc: SHOP[(u.no + i) % 4][0], place: SHOP[(u.no + i) % 4][1], amount: v}); }
  const tot = items.reduce((s, x) => s + x.amount, 0), key = `demo${c.m1}x${u.no}`;
  const receipts = items.map((it, i) => ({page: i + 2, kind: '현금영수증', date: it.date, amount: it.amount, biz_id: '00****2345', proof: '지출증빙', approval: `${c.m1}${u.no}0${i}`, merchant: it.place, items: it.desc, readable: 'ok', ...(o.r && i === 1 ? o.r(it) : {})}));
  receipts.forEach(r => { pageImg[`${key}:${r.page}`] = slip(r); });
  ST.reads[`${c.id}_${key}`] = {name: `${u.dept.split('·')[0]}_부서운영비 정산서.pdf`, key, no: u.no, pages: n + 1, at: today(), data: {sheet: {dept: u.dept, note: u.dept, paid: o.paid ? base + o.paid : sum, settled: tot + (o.settled || 0), items, total: tot}, receipts}};
}
function seed(k) {
  Object.assign(ST, {meta: {...clone(DEF_META), name: '○○○', biz: '0000012345', acct: '보기은행 000-000-000000'}, cycles: {}, reads: {}});
  Object.assign(D, {k, t: {A: '2027-02-15', B: '2027-02-24', C: '2027-03-05', D: '2027-04-26', E: '2027-04-27'}[k], annual: k === 'A' ? 0 : 2, budOk: k !== 'A', off: false});
  UI.tab = 'home'; UI.edit = null; UI.form = {kind: '입사'}; F.length = 0; Object.assign(UI.open, {roster: true, memo: true, change: false});
  const c1 = newCycle(2027, 1); roster(c1); c1.paid = {at: '2026-12-30', units: clone(c1.units), people: clone(c1.people)}; Object.assign(c1, {au: {hr: '2026-12-21', pay: 2, payAt: '2026-12-30', set: 0}, paidDate: '2027-01-06', mailSent: '2027-01-06', dueDate: '2027-02-23'}); ST.cycles[c1.id] = c1; ST.meta.cur = c1.id;
  const nm = (no, i) => c1.people.filter(p => p.no === no)[i].name;
  D.memos = [{id: 'm1', no: 3, name: nm(3, 4), kind: '휴직', date: '2027-04-01', ok: 1, memo: '출산휴가, 대외적으로 확정'}, {id: 'm2', no: 5, to: 2, name: nm(5, 3), kind: '전보', date: '2027-04-01', ok: 0, memo: '인사담당자에게 들음'}, {id: 'm3', no: 7, name: '문새론', kind: '입사', date: '2027-04-05', ok: 0, memo: '채용 진행 중'}];
  if (k === 'A') { c1.units.slice(0, 6).forEach(u => fakeRead(c1, u, {})); cur = 'annual'; }
  else {
    c1.units.forEach(u => fakeRead(c1, u, {})); c1.settleDate = '2027-02-24'; c1.au.set = 1;
    const c = newCycle(2027, 3, c1); ST.cycles[c.id] = c; ST.meta.cur = c.id; cur = 'hr'; au(c);
    if (k !== 'B') { au(c).hr = '2027-02-24'; memoApply(c, D.memos[0]); c.paid = {at: '2027-02-25', units: clone(c.units), people: clone(c.people)}; au(c).pay = 2; au(c).payAt = '2027-02-26'; cur = 'notice'; }
    if (k === 'D' || k === 'E') {
      c.paidDate = c.mailSent = '2027-03-05'; c.dueDate = '2027-04-23'; D.memos[1].ok = D.memos[2].ok = 1; memoApply(c, D.memos[1]); memoApply(c, D.memos[2]);
      UI.form = {kind: '퇴사', pid: c.people.find(p => p.no === 9 && p.name === nm(9, 2)).id, date: '2027-04-09', memo: '사직'}; applyChange(c); cur = 'read';
      const O = {2: {paid: 7500}, 8: {settled: -12000}, 12: {r: () => ({kind: '간이영수증', proof: '해당없음', biz_id: null, approval: null})}, 6: {r: it => ({amount: it.amount - 8000})}, 11: {r: () => ({date: '2027-04-08'})}};
      c.units.forEach(u => { if (k === 'E' || ![14, 15].includes(u.no)) fakeRead(c, u, k === 'E' ? {} : O[u.no] || {}); });
      if (k === 'E') { ACT.refsent(c); ACT.movesent(c); cur = 'setErp'; }
    }
  }
  UI.msg = null; UI.form = {kind: '퇴사'};
}
const DEMO = [['A', '2월 중순: 1년치 기안'], ['B', '2월 말: 지급 준비'], ['C', '3월 초: 입금·안내'], ['D', '4월 말: 정산 판독'], ['E', '4월 말: 정산 마무리']];
