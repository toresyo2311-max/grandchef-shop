/* =========================================================
   그랑쉐프몰 · 그랜드쿡 — 브랜드 분기
   같은 앱·같은 상품·같은 기능을 두 사이트 이름으로 운영한다.
   hostname 또는 ?site= 값으로 브랜드를 정하고, 화면 문구·로고·마스코트만 바꾼다.
   ========================================================= */
(function () {
  'use strict';

  var BRANDS = {
    grandchef: {
      key: 'grandchef',
      name: '그랑쉐프몰',
      nameEn: 'GRANDCHEF MALL',
      short: '그랑쉐프',
      logo: { type: 'image', src: 'assets/logo-lockup.png', alt: '그랑쉐프 GRANDCHEF' },
      mascot: 'assets/img/character/grandchef-480.webp',
      mascotSmall: 'assets/img/character/grandchef-240.webp',
      mascotName: '쉡',
      mascotSubject: '쉡이',
      mascotAlt: '쉡 (그랑쉐프 스텐 들통 요정)',
      email: 'grandchef@naver.com',
      supplierLabel: '그랑쉐프 엄선',
      title: '그랑쉐프몰 | 업소·가정용 주방용품 공식 판매몰',
      description: '주방용품 도소매 (주)그랑쉐프의 공식 판매몰. 식당·급식소 조리기물부터 가정용 냄비·식기까지 2,443개 품목을 취급합니다. 부울경 직배송, 세금계산서 발행.',
      footerLine: '좋은 주방은 좋은 도구에서 시작됩니다.',
      orderSheetLabel: '그랑쉐프몰 주문·견적 요청서'
    },
    grandcook: {
      key: 'grandcook',
      name: '그랜드쿡',
      nameEn: 'GRANDCOOK',
      short: '그랜드쿡',
      logo: { type: 'mark', emblem: 'pot', alt: '그랜드쿡 GRANDCOOK' },
      mascot: 'assets/img/character/grandcook-480.webp',
      mascotSmall: 'assets/img/character/grandcook-240.webp',
      mascotName: '쿡이',
      mascotSubject: '쿡이가',
      mascotAlt: '쿡이 (그랜드쿡 무쇠 냄비 요정)',
      email: 'grandcook.com@gmail.com',
      supplierLabel: '그랜드쿡',
      title: '그랜드쿡 | 주방용품 공식 판매몰',
      description: '그랜드쿡 공식 판매몰. 식당·급식소 조리기물부터 가정용 냄비·식기까지 2,443개 품목을 취급합니다. 부울경 직배송, 세금계산서 발행.',
      footerLine: '매일 쓰는 주방도구, 그랜드쿡이 골랐습니다.',
      orderSheetLabel: '그랜드쿡 주문·견적 요청서'
    }
  };

  function resolveSite() {
    var m = /[?&]site=([a-z]+)/i.exec(location.search + '&' + location.hash.replace(/^#/, '?'));
    var q = m ? m[1].toLowerCase() : '';
    if (q === 'grandcook' || q === 'grandchef') return q;
    var host = (location.hostname || '').toLowerCase();
    if (host.indexOf('grandcook') > -1) return 'grandcook';
    return 'grandchef';
  }

  window.GC_BRANDS = BRANDS;
  window.GC_SITE = resolveSite();
  window.GC_BRAND = BRANDS[window.GC_SITE];
})();
