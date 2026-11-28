# 그랑쉐프몰 · 그랜드쿡 — 판매몰

(주)그랑쉐프의 자체 판매몰입니다. 같은 상품·같은 기능을 두 사이트 이름으로 운영합니다.

- 그랑쉐프몰 `mall.grandchef.co.kr` (또는 `?site=grandchef`)
- 그랜드쿡 `grandcook.kr` (또는 `?site=grandcook`)

주소의 호스트명이나 `?site=` 값으로 브랜드가 정해지고, 로고·사이트 이름·캐릭터·주문서 상호만 바뀝니다.
상품 구성, 화면, 장바구니, 요청서는 두 사이트가 같습니다.

- 미리보기: https://toresyo2311-max.github.io/grandchef-shop/?site=grandchef · https://toresyo2311-max.github.io/grandchef-shop/?site=grandcook
- 회사소개 홈페이지: https://grandchef.co.kr

## 구성

| 파일 | 내용 |
|---|---|
| `index.html` | 셸(안내바·헤더·푸터·모달) |
| `assets/branding.js` | 두 브랜드 정의와 사이트 판별(hostname · `?site=`) |
| `assets/data.js` | 회사 정보·배송 정책·분류별 관리 안내 문구 |
| `assets/catalog.js` | 상품 데이터 1,398카드(품목 2,443) — 생성 파일 |
| `assets/prices.js` | 판매 단가 입력 파일 |
| `assets/detail-data/` | 상품 상세페이지 문구 JSON (3번 스키마) |
| `assets/img/character/` | 브랜드 캐릭터 — 그랑쉐프 `쉡`(스텐 들통 요정), 그랜드쿡 `쿡이`(무쇠 냄비 요정) |
| `assets/app.js` | 라우터·목록·상세·장바구니·요청서·인쇄 |
| `tools/build_catalog.py` | 회사소개 사이트 카탈로그에서 상품 데이터 생성 |
| `tools/build_characters.py` | 캐릭터 PNG → 투명 WebP |
| `tools/check_app.py` | 배포 전 렌더 점검 |

## 상품 사진

제품 사진 1,044컷(카드 760개)은 회사소개 사이트(`https://grandchef.co.kr/assets/img/products/…`)에서
직접 불러옵니다. 저장소를 가볍게 두고 카탈로그 사진을 한 곳에서 관리하기 위해서입니다.
사진을 이 저장소에 함께 두려면 `python3 tools/build_catalog.py --copy-images` 후
`assets/data.js`의 `productImageBase`를 `''`로 바꿉니다.

## 상품 데이터

`assets/catalog.js`는 직접 고치지 않습니다. 회사소개 사이트(`../granshef-company`)의
`assets/catalog.js`·`products.js`를 원본으로 다음 명령으로 다시 만듭니다.

```
python3 tools/build_catalog.py --copy-images
```

- 카드 ID는 묶음 순서대로 `gc-0001` ~ `gc-1398` 고정입니다.
- 품목 2,443개를 같은 시리즈·규격끼리 묶어 1,398개 카드로 보여 줍니다.
- 사진이 있는 상품, 일반 취급 상품이 목록 앞에 옵니다.

## 판매가 넣기

`assets/prices.js`에 상품코드(바코드)나 옵션 키로 금액을 넣으면 그 상품은 바로
일반 쇼핑몰 가격·결제 흐름으로 바뀝니다. 금액이 없는 상품은 "판매가 별도 안내"로 두고
장바구니 → 요청서(견적) 흐름으로 처리합니다.

```js
window.GC_PRICES = {
  "8805353176066": 12900,                                        // 판매가만
  "8801234567890": { "price": 12900, "original_price": 19900 }   // 정가 + 할인가
};
```

`original_price`(정가)가 `price`(판매가)보다 높으면 목록 카드·상세·장바구니에 정가
취소선과 할인율(%)이 자동으로 붙습니다. 입력은 `downloads/그랑쉐프-판매가-입력양식.xlsx`에
받아 이 파일로 옮깁니다(`python3 tools/make_price_sheet.py`로 양식을 다시 만들 수 있습니다).

## 상세페이지 문구

`assets/detail-data/`에 상품코드별 JSON을 두고 `index.json`의 `files`에 파일 이름을 적습니다.
형식은 `assets/detail-data/README.md` 참고(3번 스키마 v1.1). 파일이 없으면 카탈로그 기본 정보로 표시합니다.

## 상품 URL

- `#/p/gc-0001`
- `?id=gc-0001` (넘어오면 상세 라우트로 이동)
- `#product/gc-0001`

## 지켜야 하는 것

- 원가·마진율·재무 수치는 넣지 않습니다. 브랜드는 실제 이름 그대로 노출합니다(키친플라워·
  대원경금속·화성연료·토스코·해피콜·테팔·동복무역·영수인터내셔널 등). 회사 내부 조달 표기
  `직영거래처`·`와우예스굳`만 브랜드에서 빼고, 상품명에 실제 브랜드가 있으면 그 이름을 쓰며
  없으면 브랜드를 표시하지 않습니다(`tools/build_catalog.py`, `assets/data.js`의 `supplierReplace`,
  `app.js`의 `brandLabel`·`brandOf`).
- 확인되지 않은 재질·원산지·열원은 표시하지 않습니다.
- 모바일 390px에서 가로 스크롤이 생기지 않아야 합니다.
- 상세페이지는 720px 단일 컬럼입니다(4번 설계서): 사진 갤러리 → 브랜드·상품명·배지·가격 →
  규격·수량 → 특장점 → 규격·재질 표 → 주의사항 → 배송·교환, 하단 고정 바 포함.

## 아직 정해지지 않은 것

- 판매 단가·배송비 확정, PG(결제대행) 연동, 통신판매업 신고번호
- 커스텀 도메인 연결(`mall.grandchef.co.kr`, `grandcook.kr`)

## 문의

- 전화 051-892-8930 · 팩스 051-892-8937 (평일 08:30–17:30)
- grandchef@naver.com · grandcook.com@gmail.com
