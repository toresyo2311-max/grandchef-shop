# 상세페이지 데이터 (3번 스키마)

상품 상세페이지의 문구·특장점·규격·주의사항은 이 폴더의 JSON 파일로 넣습니다.
카탈로그(`assets/catalog.js`)는 상품명·브랜드·규격·사진 같은 기본 정보만 갖고 있고,
아래 항목이 있으면 상세페이지가 그 값으로 덮어씁니다.

## 넣는 방법

1. 파일을 나눠서 만듭니다(예: `part-01.json`). 한 파일에 상품 200~300개 정도가 적당합니다.
2. `index.json`의 `files` 배열에 파일 이름을 추가합니다.
3. 배포하면 상세페이지가 처음 열릴 때 파일을 읽어 상품코드로 연결합니다.

```json
{ "files": ["part-01.json"] }
```

## 상품 한 건의 형식

3번이 보낸 `grandchef_detail_schema.json`(v1.1)과 같습니다.

```json
{
  "code": "gc-0001",
  "name": "PN멀티스텐 들통",
  "brand": "PN풍년",
  "subtitle": "업소 주방에서 자주 쓰는 스테인리스 들통입니다.",
  "badges": ["규격 1종", "실물 사진"],
  "highlights": [
    "두꺼운 스테인리스 바닥으로 열이 고르게 퍼집니다.",
    { "title": "위생적인 마감", "desc": "내부 모서리를 둥글게 마감했습니다." }
  ],
  "specs": {
    "size": "24cm",
    "material": "스테인리스 304",
    "heat_source": "가스·인덕션",
    "origin": "대한민국",
    "capacity": "4.5L"
  },
  "caution": ["처음 사용 전 중성세제로 세척하세요."],
  "img": "assets/img/products/01/8805353176066.jpg",
  "gallery": [],
  "options": [],
  "shipping_policy_key": "standard_parcel"
}
```

- `code`는 카탈로그 카드 ID(`gc-0001`~`gc-1398`) 또는 대표 상품코드(바코드)입니다.
- 같은 `code`를 쓰는 규격이 둘 이상 있을 수 있습니다(예: `8809105118922` 타일/핸디 브러쉬, `8809818650078` 핑크/블루 중형 장바구니). `code`만으로 중복을 지우지 말고 `img`·`name`까지 함께 보고 나눕니다. 앱은 규격 사진(`options[].img`)으로 알맞은 레코드를 고릅니다.
- 현재 1·2·3·4차 누적 **1,317품목**이 `part-01`~`part-06`로 나뉘어 들어 있습니다.
- `specs`는 값이 빈 항목을 화면에서 자동으로 숨깁니다. 확인되지 않은 값은 넣지 마세요.
- `options`가 비어 있으면 카탈로그의 규격 묶음이 그대로 쓰입니다.
- `shipping_policy_key`: `direct_busan_parcel`(기본) · `standard_parcel` · `bulky_freight`

## 지켜야 하는 것

- 원가·마진율·거래처 실명·재무 수치는 넣지 않습니다. `brand`에는 실제 제품 브랜드를 그대로 적고,
  내부 관리용 표기(`직영거래처`)와 유통 거래처명(`와우예스굳`)은 비우며 화면에서도 표시하지 않습니다.
- 확인되지 않은 재질·원산지·열원은 비워 둡니다(추정 금지).
- 번역투·개발자 용어 대신 일반 쇼핑몰에서 쓰는 문장으로 씁니다.

## V2 확장 (2026-11-28, 3번)

V1.1의 11개 필드를 그대로 두고, 아래 필드를 더할 수 있습니다. 규격서는 `notes/grandchef_detail_schema_v2.json`,
검증은 `python3 work/validate_grandchef_detail_v2.py --all` 로 합니다. 기존 1,317품목은 확장 필드 없이 그대로 통과합니다.

| 필드 | 형 | 설명 |
|---|---|---|
| `schema_version` | `"2.0"` | 확장 필드를 쓸 때 적습니다 |
| `visual_preset` | 문자열 | `visual_presets.json`의 프리셋 키. 없으면 브랜드→카테고리→재질 순으로 자동 선택 |
| `hero_images` | 배열 | 상단 사진. 문자열 경로 또는 `{src, alt, caption}` |
| `detail_sections` | 배열 | `kind`(feature·spec_compare·dimension·usage·care·story·gallery·size_guide) + `title` + 본문 |
| `story_blocks` | 배열 | `{title, body, image?, align?}` |
| `usage_tags` | 배열 | 쓰임 태그(업소용·가정용·캠핑·선물 …) |
| `faq` | 배열 | `{q, a}` |

- `detail_sections`에서 `dimension_from_specs: true`를 주면 `specs.size`로 치수 도식을 자동으로 넣고,
  `chips_from_specs: true`는 `specs.material`·`heat_source`로 아이콘 칩을 자동으로 넣습니다.
- 화면 부품은 `assets/v2-icons.js`(열원·재질)와 `assets/v2-dimension-svg.js`(치수 도식),
  스타일은 `assets/v2-components.css`입니다. 2026-11-29 V2 상세페이지 배포부터 `index.html`에 연결되어 있습니다.

## 이미지 슬롯 매핑 (2026-11-29)

| 파일 | 만든 곳 | 역할 |
|---|---|---|
| `preset_manifest.json` | 7번(@no_7) | 배포된 `assets/img/presets/{slot}/scene.webp` 목록(53종) |
| `visual_slots.json` | 6번(@jin_6) | 슬롯 계약 79개 — `{slot: {tier, category, scene, detail}}` |
| `item_preset_map.json` | 6번(@jin_6) | 1,317품목별 `image_preset`·`slot_key`·`detail_asset` |
| `brand_slug_map.json` | 6번(@jin_6) | 브랜드명 → `brand_slug` (tier2 키) |
| `asset_manifest.json` | 3번 생성기 | 로더가 실제로 쓰는 파일 목록(`scene_files`·`detail_files`·`product_files`) |
| `image_holdlist.json` | 5번 QA | 노출 보류 이미지와 사유 |

- 로더 순서: `item_preset_map.json` → `image_preset` → `slot_key` → `{category}/default` → `preset_manifest.json`/`asset_manifest.json` 에 있는 파일만 사용.
- 파일을 추가·교체하면 `python3 tools/build_v2_asset_manifest.py` 로 `asset_manifest.json`을 다시 만듭니다.
- 보류(`image_holdlist.json`)에 올린 경로는 매니페스트에서 빠지고, 6번 매핑에 남아 있어도 화면에 나오지 않습니다.
- **2026-11-29 V5 반영 후 보류 1건**: 트랙 B `#1027`(`presets/override/happycall_hp-starry-pot-20_lid-rim.webp` — 실물 확인 전)만 남았습니다.
  Step 0 `assets/img/products/16/8809870750044.jpg`(800 상세 대표)는 7번 V5 재터치본을 5번 QA PASS로 받아 해제했고(400·320 카드는 V3에서 먼저 해제),
  V3 최종 QA에서 a04·a09·a30·a31·a35·`hs_11`·`0044` 파생본은 해제했습니다. 해제 근거는 `image_holdlist.json`의 `released`에 남깁니다.
- 보류 경로가 화면에서 빠지면 해당 품목은 `{category}/default`로, 그것도 없으면 연출 컷 없이 상품 사진만 보여 줍니다.
