#!/usr/bin/env python3
"""판매가 입력 양식(엑셀) 만들기

`assets/catalog.js`의 카드·규격(옵션)을 그대로 읽어, 정가·할인가를 직접 적어 넣을 수 있는
엑셀을 만든다. 채워서 돌려받으면 `assets/prices.js`로 옮겨 넣는다.

    python3 tools/make_price_sheet.py
    python3 tools/make_price_sheet.py --out /path/to/파일.xlsx

- 행 하나 = 규격(옵션) 하나. 상품코드가 비어 있는 규격은 `옵션키`(예: gc-0001-2) 열로 넣는다.
- 정가(원)만 적고 할인가를 비우면 할인 없는 판매가로 처리한다.
- 배송비구분은 목록에서 고른다(부울경 직배송 · 전국 택배 · 대형 화물).
"""
import argparse
import json
import os
import re

from openpyxl import Workbook
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter
from openpyxl.worksheet.datavalidation import DataValidation

HERE = os.path.dirname(os.path.abspath(__file__))
SHOP = os.path.dirname(HERE)
DEFAULT_OUT = os.path.abspath(os.path.join(SHOP, '..', '..', 'downloads',
                                           '그랑쉐프-판매가-입력양식.xlsx'))

CAT_LABEL = {
    'pot': '냄비·솥', 'pan': '팬', 'kettle': '주전자·보온병', 'mug': '컵·머그',
    'plate': '식기·그릇', 'cutlery': '수저·커트러리', 'tool': '조리도구',
    'storage': '보관용기', 'living': '생활용품', 'pro': '업소용', 'appliance': '가전·가스'
}

HEAD = ['상품코드', '브랜드', '상품명', '규격', '정가(원)', '할인가(원)', '배송비구분', '비고',
        '옵션키', '카드ID', '분류']
WIDTH = [16, 14, 34, 20, 12, 12, 15, 22, 14, 10, 12]
FILL_IN = ['E', 'F', 'G', 'H']          # 직접 적는 칸
SHIP_CHOICES = '"부울경 직배송,전국 택배,대형 화물"'


def read_catalog():
    src = open(os.path.join(SHOP, 'assets', 'catalog.js'), encoding='utf-8').read()
    return json.loads(src[src.index('{'):src.rindex('}') + 1])


def rows_from(catalog):
    rows = []
    for it in catalog['items']:
        for o in it['options']:
            label = o['label'] if o['label'] != '규격 미표기' else '단일 규격'
            note = ''
            if o.get('inquiry_only'):
                note = '취급문의(재고 확인 후 발주)'
            rows.append([
                o.get('code') or '',
                it.get('brand') or '',
                o.get('name') or it['name'],
                label,
                None, None,
                '부울경 직배송',
                note,
                o['key'],
                it['id'],
                CAT_LABEL.get(it['cat'], it['cat']),
            ])
    return rows


def build(out_path, catalog, rows):
    wb = Workbook()
    ws = wb.active
    ws.title = '판매가 입력'

    head_font = Font(name='맑은 고딕', size=10, bold=True, color='FFFFFF')
    head_fill = PatternFill('solid', fgColor='2F3A33')
    thin = Side(style='thin', color='D8D2C8')
    border = Border(left=thin, right=thin, top=thin, bottom=thin)
    body_font = Font(name='맑은 고딕', size=10)
    in_fill = PatternFill('solid', fgColor='FFF8E3')
    auto_fill = PatternFill('solid', fgColor='F4F1EA')

    for c, name in enumerate(HEAD, 1):
        cell = ws.cell(row=1, column=c, value=name)
        cell.font = head_font
        cell.fill = head_fill
        cell.alignment = Alignment(horizontal='center', vertical='center', wrap_text=True)
        cell.border = border
        ws.column_dimensions[get_column_letter(c)].width = WIDTH[c - 1]
    ws.row_dimensions[1].height = 28

    for r, row in enumerate(rows, 2):
        for c, value in enumerate(row, 1):
            cell = ws.cell(row=r, column=c, value=value)
            cell.font = body_font
            cell.border = border
            cell.alignment = Alignment(vertical='center',
                                       horizontal='right' if c in (5, 6) else 'left')
            if c in (5, 6):
                cell.number_format = '#,##0'
            col = get_column_letter(c)
            if col in FILL_IN:
                cell.fill = in_fill
            elif col in ('I', 'J', 'K'):
                cell.fill = auto_fill

    last = len(rows) + 1
    ws.freeze_panes = 'A2'
    ws.auto_filter.ref = f'A1:K{last}'
    dv = DataValidation(type='list', formula1=SHIP_CHOICES, allow_blank=True,
                        showDropDown=False, error='목록에서 골라 주세요.',
                        errorTitle='배송비구분', prompt='부울경 직배송 · 전국 택배 · 대형 화물',
                        promptTitle='배송비구분')
    ws.add_data_validation(dv)
    dv.add(f'G2:G{last}')
    ws.sheet_view.showGridLines = True

    # 입력 안내
    info = wb.create_sheet('입력안내')
    info.column_dimensions['A'].width = 100
    lines = [
        ('그랑쉐프몰 · 그랜드쿡 — 판매가 입력 양식', 'title'),
        ('', ''),
        (f'상품 {catalog["sourceItems"]:,}품목 · 카드 {len(catalog["items"]):,}개 · 규격(행) {len(rows):,}개', 'sub'),
        ('', ''),
        ('1. 노란 칸(정가·할인가·배송비구분·비고)만 채우시면 됩니다. 나머지 칸은 상품 데이터와 맞추는 값이라 그대로 두세요.', ''),
        ('2. 할인가(원)에 실제 판매할 금액을, 정가(원)에 그 앞의 원래 가격(소비자가)을 적습니다.', ''),
        ('   · 정가와 할인가를 모두 적으면 사이트에 정가 취소선 + 할인가 + 할인율(%)이 자동 표시됩니다.', ''),
        ('   · 할인 없이 팔 상품은 할인가 칸만 적어도 됩니다(정가는 비워 두세요).', ''),
        ('   · 가격을 정하지 않은 행은 비워 두면 지금처럼 "판매가 별도 안내"로 남습니다.', ''),
        ('3. 배송비구분은 칸을 누르면 나오는 목록에서 고릅니다(부울경 직배송 · 전국 택배 · 대형 화물).', ''),
        ('4. 상품코드가 비어 있는 규격은 옵션키(예: gc-0001-2)로 구분합니다. 그 행은 옵션키를 지우지 마세요.', ''),
        ('5. 비고는 자유롭게 적으시면 됩니다(예: 행사가 12월까지, 단종 예정).', ''),
        ('6. 작성한 파일을 그대로 보내 주시면 사이트 가격표에 한 번에 반영합니다.', ''),
        ('', ''),
        ('※ 원가는 이 양식에 넣지 않습니다. 정가는 소비자가(정찰가) 기준입니다.', 'muted'),
    ]
    for i, (text, style) in enumerate(lines, 1):
        cell = info.cell(row=i, column=1, value=text)
        if style == 'title':
            cell.font = Font(name='맑은 고딕', size=14, bold=True)
        elif style == 'sub':
            cell.font = Font(name='맑은 고딕', size=10, bold=True, color='6B6357')
        elif style == 'muted':
            cell.font = Font(name='맑은 고딕', size=10, color='8A8175')
        else:
            cell.font = Font(name='맑은 고딕', size=10)
        cell.alignment = Alignment(vertical='center', wrap_text=False)

    wb.save(out_path)
    return out_path


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--out', default=DEFAULT_OUT)
    args = ap.parse_args()
    catalog = read_catalog()
    rows = rows_from(catalog)
    os.makedirs(os.path.dirname(args.out), exist_ok=True)
    path = build(args.out, catalog, rows)
    print('저장:', path)
    print('행:', len(rows), '· 카드:', len(catalog['items']), '· 품목:', catalog['sourceItems'])


if __name__ == '__main__':
    main()
