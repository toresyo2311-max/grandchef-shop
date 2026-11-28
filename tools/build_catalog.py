#!/usr/bin/env python3
"""그랑쉐프몰 상품 데이터 생성기

회사소개 사이트(`repos/granshef-company`)의 카탈로그(`assets/catalog.js`)와
카드 묶기 로직(`products.js`)을 그대로 읽어, 쇼핑몰용 상품 카드 데이터를 만든다.

- 품목 2,443개 → 대표 카드 1,398개 (회사소개 사이트와 같은 묶음)
- 카드 고유 ID는 묶음 순서대로 `gc-0001` ~ `gc-1398` 고정 (3번 상세페이지 스키마 규격)
- 판매가는 넣지 않는다(전부 null). 단가는 `assets/prices.js`에서 상품코드별로 덮어쓴다.
- 상세페이지 문구·특장점·주의사항은 `assets/detail-data/*.json`에서 상품코드로 덮어쓴다.

사용법:
    python3 tools/build_catalog.py                # 데이터만 생성
    python3 tools/build_catalog.py --copy-images  # 사진까지 이 저장소로 복사
"""
import json
import os
import shutil
import sys

# 공급 거래처 실명은 데이터에도 남기지 않는다. 앱이 사이트 이름으로 바꿔 표시한다.
SUPPLIERS = {'직영거래처', '영수인터내셔널', '동복무역', '화성연료', '키친플라워', '대원경금속', '대원알미늄'}

HERE = os.path.dirname(os.path.abspath(__file__))
SHOP = os.path.dirname(HERE)
COMPANY = os.path.abspath(os.path.join(SHOP, '..', 'granshef-company'))

import quickjs


def read_company_groups():
    """products.js의 카드 묶기 로직을 quickjs로 실행해 묶음 결과를 얻는다."""
    src = open(os.path.join(COMPANY, 'products.js'), encoding='utf-8').read()
    body = src[src.index('(function () {') + len('(function () {'):src.index('var state = {')]
    catalog = open(os.path.join(COMPANY, 'assets/catalog.js'), encoding='utf-8').read()
    js = (
        'var window={};' + catalog + '\n(function(){' + body + """
window.__OUT=JSON.stringify(GROUPS.map(function(g){return {b:g.b,base:g.base,c:g.c,ser:g.ser,
 variants:g.variants.map(function(p){return {id:p.id,n:p.n,code:p.code||'',img:p.img||'',i:p.i||'',
 s:p.s||[],vl:p.vl||'',mc:p.mc||'',inq:!!p.inq,u:p.u||'',rep:!!p.rep,bn:p.bn||'',
 label:(META[p.id]&&META[p.id].vlabel)||p.vl||'',specs:specText(p)};}),
 extra:(g.extra||[])};}));
})();var R=window.__OUT;R;"""
    )
    return json.loads(quickjs.Context().eval(js))


def clean_name(text):
    """품명에 섞인 공급 거래처 이름은 떼어 낸다. (브랜드는 따로 표시)"""
    out = text
    for name in SUPPLIERS:
        out = out.replace(name + ' ', '').replace(name, '')
    return out.strip() or text


def read_categories():
    catalog = open(os.path.join(COMPANY, 'assets/catalog.js'), encoding='utf-8').read()
    start = catalog.index('"categories"')
    s = catalog.index('[', start)
    depth = 0
    for k in range(s, len(catalog)):
        if catalog[k] == '[':
            depth += 1
        elif catalog[k] == ']':
            depth -= 1
            if depth == 0:
                end = k + 1
                break
    return json.loads(catalog[s:end])


def main():
    groups = read_company_groups()
    cats = read_categories()
    print(f'카드 {len(groups)}개 · 품목 {sum(len(g["variants"]) for g in groups)}개')

    items = []
    for idx, g in enumerate(groups, 1):
        vs = g['variants']
        lead = next((v for v in vs if v['rep'] and v['img']), None) \
            or next((v for v in vs if v['img']), None) or vs[0]
        photos, seen = [], set()
        for v in [lead] + vs:
            img = v['img'] or ''
            if img and img not in seen:
                seen.add(img)
                photos.append(img)
        options = []
        for n, v in enumerate(vs, 1):
            options.append({
                'key': f'gc-{idx:04d}-{n}',
                'code': v['code'],
                'label': v['label'],
                'name': clean_name(v['n']),
                'size_note': v['specs'],
                'price': None,
                'inquiry_only': bool(v['inq']),
                'img': v['img'] or '',
            })
        items.append({
            'id': f'gc-{idx:04d}',
            'code': lead['code'] or '',
            'name': clean_name(g['base']),
            'brand': 'OWN' if g['b'] in SUPPLIERS else g['b'],
            'cat': g['c'],
            'series': bool(g['ser']),
            'subtitle': '',
            'img': photos[0] if photos else '',
            'fallback': lead['i'],
            'gallery': photos,
            'rank': (0 if photos else 2) + (1 if all(v['inq'] for v in vs) else 0),
            'inquiry_only': all(v['inq'] for v in vs),
            'options': options,
        })

    # 화면 노출 순서: 실사진 우선 → 분류 순 → 브랜드·이름 (ID는 묶음 순서 그대로 유지)
    cat_order = {c['k']: i for i, c in enumerate(cats)}
    items.sort(key=lambda x: (x['rank'], cat_order.get(x['cat'], 99), x['brand'], x['name']))

    counts = {}
    for it in items:
        counts[it['cat']] = counts.get(it['cat'], 0) + 1
    for c in cats:
        c['count'] = counts.get(c['k'], 0)

    raw = open(os.path.join(COMPANY, 'assets/catalog.js'), encoding='utf-8').read()
    raw = raw[raw.index('window.GC_CATALOG ='):]
    raw = raw[raw.index('{'):raw.rindex('}') + 1]
    total_items = len(json.loads(raw)['products'])

    data = {
        'generated': '2026-11-28',
        'sourceItems': total_items,
        'sourceRows': sum(len(g['variants']) for g in groups),
        'categories': [{'k': c['k'], 'label': c['label'], 'desc': c['desc'],
                        'count': c['count']} for c in cats],
        'items': items,
    }
    out = os.path.join(SHOP, 'assets', 'catalog.js')
    with open(out, 'w', encoding='utf-8') as f:
        f.write('/* (주)그랑쉐프 판매 카탈로그 — tools/build_catalog.py가 회사소개 사이트 카탈로그에서 생성\n'
                '   품목 %d · 카드 %d. 카드 ID는 묶음 순서대로 gc-0001~gc-%04d 고정.\n'
                '   직접 고치지 말고 원본을 고친 뒤 다시 생성한다. */\n'
                % (data['sourceItems'], len(items), len(items)))
        f.write('window.GC_CATALOG = ')
        json.dump(data, f, ensure_ascii=False, separators=(',', ':'))
        f.write(';\n')
    print('저장:', out, os.path.getsize(out) // 1024, 'KB')

    if '--copy-images' in sys.argv:
        copy_images(items)


def copy_images(items):
    need = set()
    for it in items:
        need.update(it['gallery'])
    total = 0
    for rel in need:
        src = os.path.join(COMPANY, rel)
        dst = os.path.join(SHOP, rel)
        os.makedirs(os.path.dirname(dst), exist_ok=True)
        shutil.copy2(src, dst)
        webp = rel[:-4] + '-400.webp' if rel.lower().endswith('.jpg') else None
        if webp and os.path.exists(os.path.join(COMPANY, webp)):
            shutil.copy2(os.path.join(COMPANY, webp), os.path.join(SHOP, webp))
        total += 1
        if total % 200 == 0:
            print('  사진', total, '/', len(need))
    # 품목 예시 이미지·분류 이미지
    for sub in ('items',):
        s = os.path.join(COMPANY, 'assets', 'img', sub)
        d = os.path.join(SHOP, 'assets', 'img', sub)
        os.makedirs(d, exist_ok=True)
        for f in os.listdir(s):
            shutil.copy2(os.path.join(s, f), os.path.join(d, f))
    s = os.path.join(COMPANY, 'assets', 'products')
    d = os.path.join(SHOP, 'assets', 'products')
    os.makedirs(d, exist_ok=True)
    for f in os.listdir(s):
        if f.endswith('.jpg'):
            shutil.copy2(os.path.join(s, f), os.path.join(d, f))
    print('사진 복사 완료:', total, '컷')


if __name__ == '__main__':
    main()
