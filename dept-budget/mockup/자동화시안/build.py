# 부서운영비 자동화 시안 만들기: 실제 사이트(dept-budget/index.html)에 현황판·자동화 화면과 가짜 자료를 더한다.
# 실행: python3 dept-budget/mockup/자동화시안/build.py  →  dept-budget/mockup/자동화시안.html
import pathlib
H = pathlib.Path(__file__).resolve().parent
s = (H.parents[1] / 'index.html').read_text(encoding='utf-8')
def rep(a, b):
    global s
    assert s.count(a) == 1, (s.count(a), a[:80])
    s = s.replace(a, b)
rep('<title>부서운영비 정산</title>\n<meta name="claude:viewport-fit-sides" content="cover">', '<!DOCTYPE html>\n<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">\n<title>부서운영비 자동화 시안</title>\n<meta name="claude:search" content="부서운영비 1년 업무를 자동화한 관리 사이트의 화면 시안이다. 현황판, 지급, 정산, 자동화 화면을 눌러 보며 확인하고, 위쪽에서 2월 기안부터 4월 정산까지 시점을 바꿔 볼 수 있다. 이름과 금액은 지어낸 보기이며 실제 발송이나 입력은 하지 않는다.">')
rep('*{box-sizing:border-box}\n', '*{box-sizing:border-box}\nbody{margin:0}\n')
rep('</style>\n\n<header>', (H / 'add.css').read_text(encoding='utf-8') + '</style></head><body>\n\n<header>')
rep('<div class="flow" id="flow" hidden></div>', '<div class="demo" id="demo"></div>\n<div class="flow" id="flow" hidden></div>')
# 저장하지 않음, 날짜는 시안 시점
rep("const today = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };", "const today = () => D.t;")
rep("function persist(path, obj) {\n", "function persist(path, obj) {\n  return;   // 시안: 저장하지 않음\n")
rep("async function load() {\n", "async function load() {\n  seed('D'); return;   // 시안: 가짜 자료\n")
# 화면 더하기
rep("[['pay', '지급'], ['settle', '정산']]", "[['home', '현황판'], ['pay', '지급'], ['settle', '정산'], ['auto', '자동화']]")
rep("  fl.hidden = false;\n", "  $('demo').innerHTML = '<b>시안용 시점</b>' + DEMO.map(([k, n]) => `<button type=\"button\" data-demo=\"${k}\" aria-pressed=\"${D.k === k}\">${n}</button>`).join('') + '<span>이름과 금액은 지어낸 보기</span>';\n  fl.hidden = !['pay', 'settle'].includes(UI.tab); if (fl.hidden) return;\n")
rep("UI.tab === 'set' ? viewSet() : !c ? viewFirst() :", "UI.tab === 'set' ? viewSet() : !c ? viewFirst() : UI.tab === 'home' ? viewHome(c) : UI.tab === 'auto' ? viewAuto(c) :")
rep("${viewChange(c)}`;\n}", "${viewMemo(c)}\n${viewChange(c)}`;\n}")
i = s.index("  const mail = `안녕하십니까"); j = s.index("\n", i)
s = s[:i] + "  const mail = tplText('notice', c);" + s[j:]
# 부서 이동은 환수·추가 지급이 아니라 정산금액만 더하고 뺌
rep("const P = new Map(c.paid.people.map(p => [p.id, p])), C = new Map(c.people.map(p => [p.id, p]));", "const P = new Map(c.paid.people.map(p => [p.id, p])), C = new Map(c.people.filter(p => !p.from).map(p => [p.id, {...p, a: p.a.map((v, i) => v + c.people.filter(q => q.from === p.id).reduce((s, q) => s + q.a[i], 0))}]));")
rep("c.people.push({id: uid(), no: to, name: p.name, a: nA});", "c.people.push({id: uid(), no: to, name: p.name, a: nA, from: p.id});")
rep("'이번 회차 바뀐 칸 없음'})`, money: 0});", "'이번 회차 바뀐 칸 없음'})`, money: 0, from: p.no, to, amt: nA[0] + nA[1]});")
rep("  ${adds.length ? `<h3", "  ${moves(c).length ? `<h3 style=\"margin:4px 0 0;font-size:14px\">부서 이동</h3><ul class=\"check\">${moves(c).map(x => `<li>${mk(x.told ? 'y' : 'w')}<span>${esc(x.name)}: ${esc(uName(c, x.from))} 정산금액 <b>${won(unitSum(c, x.from))}원</b>(-${won(x.amt)}), ${esc(uName(c, x.to))} 정산금액 <b>${won(unitSum(c, x.to))}원</b>(+${won(x.amt)})</span><span class=\"muted\">돈은 두 부서 담당자끼리 주고받음</span></li>`).join('')}</ul>` : ''}\n  ${adds.length ? `<h3")
# 점검 더하기: 지급액 오기, 일반 영수증
rep("      for (const it of s.items || []) {\n", "      const pd = num(s.paid), fin = unitSum(c, no), bas = unitSum(c, no, basePeople(c));\n      if (no != null && pd != null && pd !== fin && pd !== bas) add(no, 'bad', '지급액 오기', `정산서 ${won(pd)}원 ↔ 실제 지급액 ${won(fin)}원`, r.docId, `${pd}/${fin}`);\n      for (const it of s.items || []) {\n")
rep("      if (!receiptOk(x)) {\n", "      if (x.proof === '해당없음') put('bad', '현금영수증이 아닌 일반 영수증');\n      else if (!receiptOk(x)) {\n")
rep("const ASK = [\n", "const ASK = [\n  [/지급액 오기/, '정산서의 가지급액을 실제 지급액으로 고쳐 다시 제출해 주시기 바랍니다.'],\n  [/일반 영수증/, '일반 영수증은 인정되지 않습니다. 지출증빙용 현금영수증으로 발급받아 다시 제출해 주시기 바랍니다.'],\n  [/총합 다름/, '위쪽 정산금액과 항목 합계가 다릅니다. 맞는 금액으로 고쳐 다시 제출해 주시기 바랍니다.'],\n")
rep("// ================= 시작\n", (H / 'add.js').read_text(encoding='utf-8') + "\n// ================= 시작\n")
rep('''<label class="b p" for="settleFile">ZIP·PDF·엑셀 고르기</label>''', '''<button class="b p" type="button" data-x="pull"${missOf(c).length ? '' : ' disabled'}>시안용: ERP에 로그인해 새로 낸 정산서 읽기</button><label class="b" for="settleFile">파일로 올리기</label>''')
rep("'Claude 앱에서 열어야 영수증을 읽을 수 있습니다.'", "'ERP 접수 화면에서 바로 열어 읽고, 접수·반려·저장은 누르지 않습니다.'")
rep('"영수증 보기"는 이번에 파일을 다시 고르면 보입니다(사진은 저장하지 않음).', '영수증 사진은 저장하지 않고 ERP에서 다시 열어 보여 줍니다.')
s = s.rstrip() + '\n</body></html>\n'
(H.parent / '자동화시안.html').write_text(s, encoding='utf-8')
print(len(s))
