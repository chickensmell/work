"""신청자 확인 파일(인사담당자 확인용)을 만들고 비밀번호를 건다.

사용: CONFIRM_PW=비밀번호 python confirm_list.py 입력.json 출력폴더
입력: {"year":2027,"q":1,"base":"2027-03-01","rows":[{"to":"의전원","kind":"대학생","org":"","dept":"","rank":"","no":"","name":"","type":"교원","bojik":"","hire":"YYYY-MM-DD","note":""}]}
- 인사담당자가 볼 칸만 넣는다. 자녀 이름, 학교, 금액, 계좌는 넣지 않는다.
- 총무팀은 카톡·구두로 묻기 때문에 파일을 만들지 않는다.
- 비밀번호는 코드와 저장소에 적지 않는다. 필요: pip install openpyxl msoffcrypto-tool
"""
import datetime as dt, io, json, os, sys
from collections import Counter
from openpyxl import Workbook
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from msoffcrypto.format.ooxml import OOXMLFile

HEAD = ['no.', '구분', '소속', '부서', '직급', '교번/사번', '성명', '교원\n/직원', '보직구분', '임용일자', '기준일', '근속년수', '비고', '전임최초임용일', '확인 비고']
WIDTH = [6, 9.5, 14, 24, 8.5, 11, 9, 7, 11, 12.5, 12.5, 11, 32, 15, 24]
thin, red = Side(style='thin'), Side(style='thick', color='FF0000')
fill = lambda c: PatternFill('solid', fgColor=c)
FONT = '맑은 고딕'


def d(s):
    return dt.datetime.strptime(s, '%Y-%m-%d') if s else None


def build(meta, rows, to):
    wb = Workbook(); ws = wb.active; ws.title = f"{meta['year']}-{meta['q']}분기"
    cnt = Counter(r['kind'] for r in rows)
    ws['A1'] = f"{meta['year']}학년도 자녀학비 보조금 신청({meta['year']}년 {meta['q']}분기) {to} 인사담당자 확인용"
    ws['A1'].font = Font(name=FONT, size=18, bold=True)
    ws['A2'] = f"*확인 대상 : {len(rows)}건 (" + ', '.join(f'{k} {v}건' for k, v in cnt.items()) + ')'
    ws['A2'].font = Font(name=FONT, size=12, bold=True, color='FF0000')
    ws['A3'] = '붉은 선 안쪽을 확인해 주시고, 다른 내용은 오른쪽 회신 칸에 적어 주세요. 임용일자는 전임교원 임용일자 기준입니다.'
    ws['A3'].font = Font(name=FONT, size=11)
    ws['N4'] = '회신 칸'; ws['N4'].font = Font(name=FONT, size=10, bold=True, color='1F5FBF')
    for i, (h, w) in enumerate(zip(HEAD, WIDTH), 1):
        c = ws.cell(5, i, h); ws.column_dimensions[c.column_letter].width = w
        c.font = Font(name=FONT, size=10, bold=True); c.fill = fill('DDEBF7' if i > 13 else 'F8CBAD')
        c.alignment = Alignment(horizontal='center', vertical='center', wrap_text=True); c.border = Border(thin, thin, thin, thin)
    ws.row_dimensions[1].height = 32; ws.row_dimensions[5].height = 30
    names = Counter(r['name'] for r in rows); first, last = 6, 5 + len(rows)
    for n, r in enumerate(rows):
        y = first + n; ws.row_dimensions[y].height = 30 if len(r['dept']) > 13 or len(r.get('note', '')) > 20 else 19
        vals = [n + 1, r['kind'], r['org'], r['dept'], r['rank'], r['no'], r['name'], r['type'], r.get('bojik', ''), d(r['hire']), d(meta['base']),
                f'=IF(J{y}="","",DATEDIF(J{y},K{y},"Y")&"년"&DATEDIF(J{y},K{y},"YM")&"개월")', r.get('note', ''), None, None]
        for i, v in enumerate(vals, 1):
            c = ws.cell(y, i, v if v != '' else None); c.font = Font(name=FONT, size=10)
            c.alignment = Alignment(horizontal='center', vertical='center', wrap_text=i in (4, 13, 15))
            box = 3 <= i <= 7 or i == 10
            c.border = Border(left=red if i in (3, 10) else thin, right=red if i in (7, 10) else thin,
                              top=red if box and y == first else thin, bottom=red if box and y == last else thin)
            if i in (10, 11, 14): c.number_format = 'yyyy-mm-dd'
            if box and v in ('', None): c.fill = fill('FFFF00')
            if i == 7 and names[r['name']] > 1: c.fill = fill('FFC7CE'); c.font = Font(name=FONT, size=10, color='9C0006')
    notes = []
    if any(not r[k] for r in rows for k in ('org', 'dept', 'rank', 'no', 'hire')): notes.append('*노란 칸은 신청서와 지난 기록에서 찾지 못해 확인이 필요한 칸입니다.')
    if max(names.values()) > 1: notes.append('*빨간 음영 이름은 같은 사람이 자녀별로 두 번 신청했거나 이름이 같은 경우입니다.')
    for i, t in enumerate(notes):
        ws.cell(last + 2 + i, 1, t).font = Font(name=FONT, size=10, color='FF0000')
    ws.freeze_panes = 'A6'; ws.page_setup.orientation = 'landscape'; ws.page_setup.paperSize = 9
    ws.sheet_properties.pageSetUpPr.fitToPage = True; ws.page_setup.fitToHeight = 0
    ws.print_title_rows = '5:5'
    return wb


def main(src, out):
    pw = os.environ['CONFIRM_PW']; meta = json.load(open(src, encoding='utf-8')); os.makedirs(out, exist_ok=True)
    for to in dict.fromkeys(r['to'] for r in meta['rows']):
        if to == '총무팀': continue
        raw = io.BytesIO(); build(meta, [r for r in meta['rows'] if r['to'] == to], to).save(raw); raw.seek(0)
        path = os.path.join(out, f"{meta['year']}년도 {meta['q']}분기 자녀학비 보조_{to} 인사담당자 확인용.xlsx")
        with open(path, 'wb') as f: OOXMLFile(raw).encrypt(pw, f)
        print(path)


if __name__ == '__main__':
    main(*sys.argv[1:3])
