"""최종 지원내역 엑셀을 결재 붙임용 PDF로 만든다. 원본 엑셀은 고치지 않는다.

사용: python final_pdf.py 지원내역.xlsx 출력폴더
- A4 가로, 표 전체가 쪽 너비에 들어가고 쪽이 넘어가면 머리글을 되풀이한다.
- 비고에 내부 확인용 메모("확인 필요")가 남아 있으면 알린다. 필요: openpyxl, LibreOffice
"""
import math, os, subprocess, sys, tempfile
from openpyxl import load_workbook
from openpyxl.styles import Alignment


def main(src, out):
    wb = load_workbook(src); ws = wb.active
    head = next(r for r in range(1, 20) if ws.cell(r, 1).value == 'no.')
    names = {str(c.value or '').split('\n')[0]: c.column for c in ws[head]}
    memo = names['비고']; L = lambda c: ws.cell(head, c).column_letter
    ws.column_dimensions[L(memo)].width = 30
    if '학교명' in names: ws.column_dimensions[L(names['학교명'])].width = 25
    ws.column_dimensions[L(names['보직구분'])].width = 9
    left = []
    for r in range(head + 1, ws.max_row + 1):
        for k in ('임용일자', '기준일'): ws.cell(r, names[k]).number_format = 'yyyy-mm-dd'
        if not ws.cell(r, names['성명']).value or not ws.cell(r, 1).value: continue
        h = 1
        for k in ('비고', '부서', '학교명'):
            c = ws.cell(r, names[k]); t = str(c.value or '')
            c.alignment = Alignment(horizontal='center', vertical='center', wrap_text=True)
            w = sum(2 if ord(x) > 0x2000 else 1.1 for x in t); h = max(h, math.ceil(w / (ws.column_dimensions[L(c.column)].width * .92)))
        ws.row_dimensions[r].height = max(20, 14 * h + 4)
        if '확인 필요' in str(ws.cell(r, memo).value or ''): left.append(r - head)
    ps = ws.page_setup; ps.orientation = 'landscape'; ps.paperSize = 9; ps.fitToWidth = 1; ps.fitToHeight = 0
    ws.sheet_properties.pageSetUpPr.fitToPage = True; ws.print_title_rows = f'{head}:{head}'
    for m in ('left', 'right'): setattr(ws.page_margins, m, .25)
    ws.page_margins.top = ws.page_margins.bottom = .4
    os.makedirs(out, exist_ok=True)
    with tempfile.TemporaryDirectory() as d:
        f = os.path.join(d, os.path.basename(src)); wb.save(f)
        subprocess.run(['soffice', '--headless', '--convert-to', 'pdf', '--outdir', out, f], check=True, capture_output=True)
    if left: print('내부 확인 메모가 남은 줄:', left)


if __name__ == '__main__':
    main(*sys.argv[1:3])
