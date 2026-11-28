#!/usr/bin/env python3
"""브랜드 캐릭터를 웹용 WebP로 만든다.

원본 PNG(흰 배경)를 받아 배경을 투명하게 지우고, 헤더·안내 영역에서 쓰는
480px·240px WebP 두 벌을 `assets/img/character/`에 저장한다.

사용법:
    python3 tools/build_characters.py [원본폴더]
    (기본값: /workspace/downloads, 파일명 granshef-character.png / grandcook-character.png)
"""
import os
import sys

import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
SHOP = os.path.dirname(HERE)
SRC = sys.argv[1] if len(sys.argv) > 1 else '/workspace/downloads'

JOBS = [
    ('granshef-character.png', 'grandchef'),
    ('grandcook-character.png', 'grandcook'),
]


def cut_white(im):
    """흰 배경을 투명하게. 가장자리는 235~250 사이에서 부드럽게 처리한다."""
    a = np.asarray(im.convert('RGB')).astype(np.float32)
    lum = a.mean(axis=2)
    alpha = np.clip((250 - lum) / 15 * 255, 0, 255)
    alpha[lum >= 250] = 0
    out = Image.fromarray(np.dstack([a, np.round(alpha)]).astype(np.uint8), 'RGBA')
    return out.crop(out.getbbox())


def main():
    dst = os.path.join(SHOP, 'assets', 'img', 'character')
    os.makedirs(dst, exist_ok=True)
    for name, key in JOBS:
        path = os.path.join(SRC, name)
        if not os.path.exists(path):
            print('건너뜀(원본 없음):', path)
            continue
        im = cut_white(Image.open(path))
        for w in (240, 480):
            h = round(im.size[1] * w / im.size[0])
            out = f'{dst}/{key}-{w}.webp'
            im.resize((w, h), Image.LANCZOS).save(out, 'WEBP', quality=88, method=6)
            print(out, (w, h))


if __name__ == '__main__':
    main()
