#!/usr/bin/env python3
"""앱을 브라우저 없이 실행해 보는 점검 스크립트 (quickjs + 최소 DOM 스텁).

라우트별 렌더링에서 예외가 나는지, 목록·상세 HTML이 정상적으로 만들어지는지 확인한다.
배포 전에 돌린다:  python3 tools/check_app.py
"""
import json
import os
import re
import sys

import quickjs

HERE = os.path.dirname(os.path.abspath(__file__))
SHOP = os.path.dirname(HERE)

STUB = r"""
var listeners = {};
function El(tag){
  this.tagName = tag||'div'; this.innerHTML=''; this.textContent=''; this.value='';
  this.dataset={}; this.hidden=false; this.checked=false; this.files=[];
  this.style={}; this.children=[];
  this.classList={add:function(){},remove:function(){},toggle:function(){},contains:function(){return false}};
}
El.prototype.setAttribute=function(){}; El.prototype.getAttribute=function(){return null};
El.prototype.removeAttribute=function(){}; El.prototype.addEventListener=function(){};
El.prototype.appendChild=function(c){this.children.push(c); return c};
El.prototype.remove=function(){}; El.prototype.focus=function(){};
El.prototype.querySelector=function(){return new El()};
El.prototype.querySelectorAll=function(){return []};
El.prototype.closest=function(){return null};
El.prototype.scrollIntoView=function(){};
El.prototype.insertBefore=function(){};
El.prototype.getBoundingClientRect=function(){return {top:0,left:0,width:0,height:0}};

var document = {
  documentElement: new El('html'),
  head: new El('head'),
  body: new El('body'),
  title: '',
  createElement: function(t){return new El(t)},
  querySelector: function(sel){ return SEL[sel] || new El(); },
  querySelectorAll: function(){ return []; },
  getElementById: function(id){ return SEL['#'+id] || null; },
  addEventListener: function(type, fn){ (listeners[type]=listeners[type]||[]).push(fn); },
  activeElement: null
};
var SEL = {
  '#view': new El('main'),
  '#cartCount': new El('span'),
  '#cartBar': new El('div'),
  '#barCount': new El('b'),
  '#barTotal': new El('strong'),
  '#brandLogo': new El('img'),
  '#brandMark': new El('span'),
  '#brandName': new El('strong'),
  '#brandNameEn': new El('em'),
  '#brandHome': new El('a'),
  '#noticeText': new El('p'),
  '#footerTagline': new El('p'),
  '#footerNote': new El('p'),
  '#footerLogo': new El('img'),
  '#footerMark': new El('span'),
  '#mobileNavCats': new El('div'),
  '#modalRoot': new El('div'),
  '#shopHeader': new El('header'),
  '#searchInput': new El('input'),
  '#searchInputMobile': new El('input'),
  '#searchToggle': new El('button'),
  '#burger': new El('button'),
  '#mobileNav': new El('div'),
  '#searchPanel': new El('div'),
  '#toast': new El('div'),
  '#filterBody': new El('div')
};
var store = {};
var localStorage = {
  getItem: function(k){ return Object.prototype.hasOwnProperty.call(store,k) ? store[k] : null; },
  setItem: function(k,v){ store[k]=String(v); },
  removeItem: function(k){ delete store[k]; }
};
var sessionStorage = localStorage;
var location = { hash:'', search:'', pathname:'/', hostname:'toresyo2311-max.github.io', origin:'https://toresyo2311-max.github.io', replace:function(u){ this._replaced=u; } };
var window = {
  addEventListener: function(type, fn){ (listeners[type]=listeners[type]||[]).push(fn); },
  scrollTo: function(){}, scrollY:0, location: location,
  matchMedia: function(){ return {matches:false, addEventListener:function(){}} },
  requestAnimationFrame: function(fn){ fn(); },
  confirm: function(){ return true; }, alert: function(){},
  print: function(){}, setTimeout: function(){ return 0; }, clearTimeout: function(){},
  document: document, localStorage: localStorage, sessionStorage: sessionStorage,
  console: {log:function(){}, warn:function(){}, error:function(){}}
};
window.window = window;
var alert = function(){};
var confirm = function(){ return true; };
var setTimeout = function(){ return 0; };
var clearTimeout = function(){};
"""


def load(search='', hash_=''):
    ctx = quickjs.Context()
    ctx.eval(STUB)
    ctx.eval(f"location.search={json.dumps(search)}; location.hash={json.dumps(hash_)};")
    for f in ['branding.js', 'data.js', 'prices.js', 'catalog.js', 'app.js']:
        src = open(os.path.join(SHOP, 'assets', f), encoding='utf-8').read()
        if f == 'app.js':
            # 점검용으로 내부 함수를 잠깐 노출한다 (원본 파일은 건드리지 않는다)
            src = src.replace('  loadDetailData();\n})();',
                              '  loadDetailData();\n  window.__T = {ITEMS:ITEMS, DETAILS:DETAILS, detailFor:detailFor, brandLabel:brandLabel,\n    brandOf:brandOf, priceText:priceText, optionPriceText:optionPriceText, discountRate:discountRate};\n})();')
        ctx.eval(src)
    return ctx


def render(ctx, hash_):
    ctx.eval(f"location.hash = {json.dumps(hash_)};")
    ctx.eval("(function(){var l=listeners['hashchange']||[]; for(var i=0;i<l.length;i++) l[i]({});})();")
    return ctx.eval("SEL['#view'].innerHTML")


def main():
    ctx = load()
    home = ctx.eval("SEL['#view'].innerHTML")
    print('홈 렌더:', len(home), 'bytes ·', ctx.eval("document.title"))
    assert 'class="hero"' in home, '홈 히어로 없음'
    assert 'class="pgrid"' in home, '홈 상품 그리드 없음'

    listing = render(ctx, '#/c/all')
    print('전체 목록:', len(listing), 'bytes')
    assert 'pcard' in listing
    assert '그랑쉐프 엄선' not in listing, '“그랑쉐프 엄선” 치환이 남았습니다'
    assert '직영거래처' not in listing, '내부 관리용 표기가 화면에 남았습니다'

    real = render(ctx, '#/c/all?brand=' + '%ED%82%A4%EC%B9%9C%ED%94%8C%EB%9D%BC%EC%9B%8C')
    n_real = real.count('class="pcard"')
    print('키친플라워 브랜드 필터:', n_real, '장')
    assert n_real > 0, '실제 브랜드(키친플라워) 상품이 필터에 없습니다'
    assert 'class="pcard-brand">키친플라워' in real, '카드에 실제 브랜드가 표시되지 않습니다'

    pot = render(ctx, '#/c/pot')
    n = pot.count('class="pcard"')
    print('냄비·솥 카드:', n)

    filtered = render(ctx, '#/c/pan?brand=' + '%ED%85%8C%ED%8C%94')
    print('테팔 필터:', filtered.count('class="pcard"'), '카드')

    search = render(ctx, '#/c/all?q=%EB%B0%A7%EB%93%9C')
    print('"밧드" 검색:', search.count('class="pcard"'), '카드')

    # 상세: 사진 있는 카드·없는 카드 섞어서
    ids = ctx.eval("JSON.stringify(window.__T.ITEMS.filter(function(x,i){return i%97===0}).slice(0,20).map(function(x){return x.id}))")
    ids = json.loads(ids)
    for pid in ids:
        html = render(ctx, '#/p/' + pid)
        assert 'class="page-wrap pdp-page"' in html, f'{pid} 상세 렌더 실패'
        assert 'bottom-bar' in html and 'spec-table' in html
    print('상세 렌더:', len(ids), '건 통과')

    render(ctx, '#/cart')
    render(ctx, '#/checkout')
    render(ctx, '#/orders')
    guide = render(ctx, '#/guide')
    print('안내 페이지:', len(guide), 'bytes')

    # 브랜드 분기
    ctx2 = load('?site=grandcook')
    ctx2.eval("(function(){var l=listeners['hashchange']||[]; for(var i=0;i<l.length;i++) l[i]({});})();")
    assert ctx2.eval("window.GC_BRAND.key") == 'grandcook', 'grandcook 분기 실패'
    print('브랜드:', ctx2.eval("window.GC_BRAND.name"), '·', ctx2.eval("document.title"))

    # 상세 데이터 병합 (3번 스키마 형태)
    ctx3 = load()
    ctx3.eval("""window.__T.DETAILS['gc-0001'] = {
      code:'gc-0001', name:'테스트 상품', brand:'직영거래처', subtitle:'한 줄 소개',
      badges:['배지'], highlights:['문자열 특장점', {title:'제목', desc:'설명'}],
      specs:{size:'24cm', material:'스테인리스'}, caution:['주의'], img:'assets/products/cat-01-pot.jpg',
      gallery:['assets/products/cat-02-pan.jpg'], shipping_policy_key:'standard_parcel'
    };""")
    html = render(ctx3, '#/p/gc-0001')
    assert '테스트 상품' in html and '문자열 특장점' in html and '제목' in html
    assert '직영거래처' not in html, '내부 관리용 표기가 화면에 남았습니다'

    # 실제 제품 브랜드는 그대로 보여야 한다 (동복무역·영수인터내셔널·화성연료 포함)
    ctx3.eval("window.__T.DETAILS['gc-0001'].brand = '영수인터내셔널';")
    html = render(ctx3, '#/p/gc-0001')
    assert '영수인터내셔널' in html, '실제 제품 브랜드가 화면에 나오지 않습니다'
    print('상세 데이터 병합·브랜드 표기 통과')

    # 단가를 넣으면 결제 흐름으로 바뀌는지
    ctx4 = load()
    ctx4.eval("window.GC_PRICES['8805353176066'] = 12900;")
    html = render(ctx4, '#/p/gc-0001')
    assert '₩12,900' in html, '단가 입력 후 금액이 표시되지 않습니다'
    assert '바로 주문' in html or '바로 구매' in html, '단가 입력 후 구매 버튼이 없습니다'
    print('단가 입력 시 판매 모드 전환 통과')

    # 정가(original_price) + 할인가 → 정가 취소선·할인율 계산
    ctx5 = load()
    ctx5.eval("window.GC_PRICES['8805353176066'] = {price: 12900, original_price: 19900};")
    rate = ctx5.eval("window.__T.discountRate({price:12900, original_price:19900})")
    print('할인율 계산(12,900/19,900):', rate, '%')
    assert rate == 35, '할인율 계산이 맞지 않습니다'
    card = ctx5.eval("(function(){var it=window.__T.ITEMS.filter(function(x){return x.id==='gc-0001'})[0];"
                     "it.options[0].price=12900; it.options[0].original_price=19900;"
                     "return window.__T.priceText(it);})()")
    assert '<s class="price-was">₩19,900</s>' in card and '₩12,900' in card and '35%' in card, card
    html = render(ctx5, '#/p/gc-0001')
    assert '₩19,900' in html and '₩12,900' in html and '35%' in html, '상세에 정가·할인율이 표시되지 않습니다'
    assert 'original_price' not in html
    print('정가·할인가·할인율 표시 통과')

    # 정가가 판매가보다 낮거나 같으면 할인 표시하지 않는다
    ctx6 = load()
    ctx6.eval("window.GC_PRICES['8805353176066'] = {price: 19900, original_price: 19900};")
    assert ctx6.eval("window.__T.discountRate({price:19900, original_price:19900})") == 0
    html = render(ctx6, '#/p/gc-0001')
    assert 'price-was' not in html, '정가와 판매가가 같으면 취소선을 표시하지 않아야 합니다'
    print('정가=판매가일 때 할인 미표시 통과')

    print('\n모든 점검 통과')


if __name__ == '__main__':
    main()
