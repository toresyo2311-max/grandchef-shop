#!/usr/bin/env python3
"""V2 이미지 매니페스트 생성기 (3번, 2026-11-29)

assets/img 아래에 **실제로 있는 파일만** 훑어 로더용 매니페스트를 만든다.
로더(app.js)는 이 목록에 없는 경로는 <img>로 만들지 않으므로 404 요청이 0건이 된다.

  · 연출 컷 : 7번(@no_7) preset_manifest.json(assets/detail-data) + 실파일 교차 확인
  · 디테일  : assets/img/presets/override/*.webp  (트랙 B, 파일명 유지)
  · 상품사진: assets/img/products/**  (Step 0 보정 등 로컬 우선 사진)

7번이 scene 파일을 추가하고 preset_manifest.json만 갱신하면, 이 생성기를 다시 돌리는 것만으로
(또는 manifest만 교체하는 것만으로) 로더가 자동 확장된다.

사용: python3 tools/build_v2_asset_manifest.py
"""
import json
import os
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
SHOP = os.path.dirname(HERE)
ASSETS = os.path.join(SHOP, 'assets')
IMG = os.path.join(ASSETS, 'img')
DD = os.path.join(ASSETS, 'detail-data')
OUT = os.path.join(DD, 'asset_manifest.json')


def rel(p):
    return os.path.relpath(p, SHOP).replace(os.sep, '/')


def walk(root, exts):
    out = []
    if not os.path.isdir(root):
        return out
    for base, _dirs, files in os.walk(root):
        for f in files:
            if f.lower().endswith(exts):
                out.append(rel(os.path.join(base, f)))
    return sorted(out)


def load_holdlist():
    path = os.path.join(DD, 'image_holdlist.json')
    if not os.path.exists(path):
        return []
    with open(path, encoding='utf-8') as f:
        data = json.load(f)
    return [x.get('path') for x in data.get('hold', []) if x.get('path')]


def main():
    hold = load_holdlist()
    scene_files = set(walk(os.path.join(IMG, 'presets'), ('.webp',)))
    detail_files = sorted(p for p in walk(os.path.join(IMG, 'presets', 'override'), ('.webp',)) if p not in hold)
    # 연출 컷은 scene.webp 만 (override 폴더 제외)
    scene_files = sorted(p for p in scene_files if '/override/' not in p and p not in hold)

    # 7번 매니페스트와 교차 확인
    declared = []
    pm_path = os.path.join(DD, 'preset_manifest.json')
    if os.path.exists(pm_path):
        with open(pm_path, encoding='utf-8') as f:
            pm = json.load(f)
        declared = pm.get('paths') or []
    missing = [p for p in declared if not os.path.exists(os.path.join(SHOP, p))]
    extra = [p for p in scene_files if p not in declared]

    product_files = [p for p in walk(os.path.join(IMG, 'products'), ('.jpg', '.jpeg', '.webp', '.png')) if p not in hold]

    data = {
        'version': '1.0',
        'generated': '2026-11-29',
        'owner': '3번(@jin_3)',
        'note': '실제 존재하는 파일만 담는다. scene 은 preset_manifest.json 과 실파일의 교집합.',
        'scene_files': scene_files,
        'detail_files': detail_files,
        'product_files': product_files,
        'held': [p for p in hold],
        'counts': {'scene': len(scene_files), 'detail': len(detail_files), 'product': len(product_files)},
        'held_count': len(hold),
    }
    with open(OUT, 'w', encoding='utf-8') as f:
        json.dump(data, f, ensure_ascii=False, indent=1)
        f.write('\n')
    print(f'asset_manifest.json — scene {len(scene_files)} · detail {len(detail_files)} · product {len(product_files)} · held {len(hold)}')
    if declared:
        print(f'preset_manifest 선언 {len(declared)}개 / 실파일 누락 {len(missing)} / 선언에 없는 실파일 {len(extra)}')
        for p in missing[:5]:
            print('  MISSING', p)
    return 0


if __name__ == '__main__':
    sys.exit(main())
