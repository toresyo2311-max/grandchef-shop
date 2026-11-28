/* =========================================================
   그랑쉐프몰 · 그랜드쿡 — 판매몰 앱
   해시 라우팅 · 상품 목록/검색 · 상품 상세 · 장바구니 · 주문·견적 요청서
   ※ 상품 데이터: assets/catalog.js (회사소개 사이트 카탈로그에서 생성)
   ※ 단가: assets/prices.js / 상세 문구: assets/detail-data/*.json
   ========================================================= */
(function () {
  'use strict';

  var DATA = window.GC_CATALOG;
  var ITEMS = (DATA && DATA.items) || [];
  var CATS = (DATA && DATA.categories) || [];
  var SHOP = window.GC_SHOP || {};
  var BRAND = window.GC_BRAND || { name: '그랑쉐프몰', nameEn: 'GRANDCHEF MALL' };
  var PRICES = window.GC_PRICES || {};
  var DETAILS = {};

  var CART_KEY = 'gc_cart_v2';
  var ORDER_KEY = 'gc_orders_v2';
  var FORM_KEY = 'gc_checkout_v2';
  var SHOT_PAGE = 60;

  var CAT_LABEL = {}, CAT_ORDER = {}, CAT_DESC = {};
  CATS.forEach(function (c, i) {
    CAT_LABEL[c.k] = c.label;
    CAT_ORDER[c.k] = i;
    CAT_DESC[c.k] = c.desc || '';
  });
  var BY_ID = {};
  ITEMS.forEach(function (it) { BY_ID[it.id] = it; });

  var CAT_IMG = {
    pot: 'cat-01-pot', pan: 'cat-02-pan', kettle: 'cat-03-kettle', mug: 'cat-04-mug',
    plate: 'cat-05-plate', cutlery: 'cat-10-cutlery', tool: 'cat-06-tool',
    storage: 'cat-07-storage', living: 'cat-08-living', pro: 'pro-01-wok-griddle',
    appliance: 'cat-09-appliance'
  };

  /* ── 유틸 ─────────────────────────────────────────────── */
  function $(s, r) { return (r || document).querySelector(s); }
  function $$(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function comma(n) { return String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
  function money(n) { return '₩' + comma(n); }
  function num(n) { return comma(n); }
  function pad(n, w) { n = String(n); while (n.length < w) n = '0' + n; return n; }
  function readJSON(k, f) { try { var v = JSON.parse(localStorage.getItem(k)); return v == null ? f : v; } catch (e) { return f; } }
  function writeJSON(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function uniq(a) { var o = [], s = {}; a.forEach(function (x) { if (x && !s[x]) { s[x] = 1; o.push(x); } }); return o; }

  /* 브랜드 표기: 실제 제품 브랜드는 그대로, 순수 유통 거래처와 미표기(OWN)는 감춘다 */
  function brandLabel(name) {
    name = String(name == null ? '' : name).trim();
    if (!name || name === 'OWN' || name === '기타') return '';
    if (Object.prototype.hasOwnProperty.call(SHOP.supplierReplace || {}, name)) return '';
    return name;
  }
  var BRAND_POOL = null;
  function brandPool() {
    if (BRAND_POOL) return BRAND_POOL;
    var seen = {};
    ITEMS.forEach(function (it) { var b = brandLabel(it.brand); if (b) seen[b] = 1; });
    BRAND_POOL = Object.keys(seen).sort(function (a, b) { return b.length - a.length; });
    return BRAND_POOL;
  }
  /* 상세 문구에 브랜드가 비었거나 내부 표기면 상품명에서 실제 브랜드를 찾는다 */
  function brandOf(it, name) {
    var b = brandLabel(name);
    if (b) return b;
    var text = String((it && it.name) || '').toLowerCase();
    var list = brandPool();
    for (var i = 0; i < list.length; i++) {
      if (text.indexOf(list[i].toLowerCase()) > -1) return list[i];
    }
    return '';
  }

  /* ── 상품 사진 ─────────────────────────────────────────── */
  var IMG_BASE = SHOP.productImageBase || '';
  function imgUrl(p) {
    if (!p) return '';
    if (/^https?:/i.test(p)) return p;
    /* 로컬에 실제 파일이 있으면(Step 0 보정·상세 컷) 저장소 파일을 먼저 쓴다 */
    if (V2.product[p] || V2.detail[p] || V2.scene[p]) return p;
    if (IMG_BASE && (p.indexOf('assets/img/products/') === 0 || p.indexOf('assets/img/items/') === 0)) return IMG_BASE + p;
    return p;
  }
  function itemPhoto(it) {
    if (it.img) return it.img;
    if (it.fallback) return 'assets/img/items/' + it.fallback + '.jpg';
    return 'assets/products/' + (CAT_IMG[it.cat] || 'cat-01-pot') + '.jpg';
  }
  function photoTag(path, alt, cls, lazy, sizes) {
    var jpg = imgUrl(path);
    var webp = /^assets\/img\/products\//.test(path) && /\.jpe?g$/i.test(path)
      ? imgUrl(path.replace(/\.jpe?g$/i, '-400.webp')) : '';
    var src = webp || jpg;
    var srcset = webp ? webp + ' 400w, ' + jpg + ' 800w' : '';
    return '<img class="' + (cls || '') + '" src="' + src + '"' +
      (srcset ? ' srcset="' + srcset + '" sizes="' + (sizes || '(max-width: 620px) 45vw, 260px') + '"' : '') +
      ' width="800" height="800" alt="' + esc(alt || '') + '"' +
      (lazy === false ? ' fetchpriority="high"' : ' loading="lazy"') + ' decoding="async">';
  }

  /* ── 가격 ─────────────────────────────────────────────── */
  /* prices.js에 단가가 있으면 상품 옵션 가격을 덮어쓴다.
     상품코드(바코드) 우선, 없으면 옵션 키. 값이 없으면 카탈로그 값(현재 전부 null)을 쓴다. */
  function applyPrices() {
    ITEMS.forEach(function (it) {
      it.options.forEach(function (o) {
        var p = PRICES[o.code] || PRICES[o.key];
        if (typeof p === 'number') { o.price = p; delete o.original_price; }
        else if (p && typeof p.price === 'number') {
          o.price = p.price;
          if (typeof p.original_price === 'number') o.original_price = p.original_price;
          else delete o.original_price;
          if (p.unit) o.unit = p.unit;
        }
      });
    });
  }
  function priceOfItem(it) {
    var vals = it.options.map(function (o) { return typeof o.price === 'number' ? o.price : null; })
      .filter(function (v) { return v !== null; });
    return vals.length ? Math.min.apply(null, vals) : null;
  }
  function anyPriced(it) { return priceOfItem(it) !== null; }
  /* 정가(original_price)가 판매가보다 높을 때만 할인율을 계산한다 */
  function discountRate(o) {
    if (!o || typeof o.price !== 'number' || typeof o.original_price !== 'number') return 0;
    if (o.original_price <= o.price) return 0;
    var r = Math.round((o.original_price - o.price) / o.original_price * 100);
    return r >= 1 ? r : 0;
  }
  function wasText(o) {
    return discountRate(o) ? '<s class="price-was">' + money(o.original_price) + '</s>' : '';
  }
  function offText(o) {
    var r = discountRate(o);
    return r ? '<i class="price-off">' + r + '%</i>' : '';
  }
  function cheapestOption(it) {
    var best = null;
    it.options.forEach(function (o) {
      if (typeof o.price !== 'number') return;
      if (!best || o.price < best.price) best = o;
    });
    return best;
  }
  function priceText(it) {
    var best = cheapestOption(it);
    if (!best) return '<span class="price-quote">판매가 별도 안내</span>';
    return wasText(best) + '<b>' + money(best.price) + '</b>' +
      (it.options.length > 1 ? '<em>부터</em>' : '') + offText(best);
  }
  function optLabel(o) { return !o || o.label === '규격 미표기' ? '단일 규격' : o.label; }
  function optionPriceText(o) {
    if (typeof o.price !== 'number') return '판매가 별도 안내';
    return wasText(o) + money(o.price) + offText(o);
  }

  /* ── 상세 데이터 병합 ─────────────────────────────────── */
  /* 규격이 여럿인 카드에서 고른 규격의 상세 레코드를 찾는다.
     상품코드가 비어 있는 규격(해피콜·키친프리 일부)은 규격 이름과 상품명을 맞춰 고른다. */
  function detailTokens(s) {
    return String(s || '').toLowerCase().replace(/[()\[\],·/]/g, ' ').split(/\s+/).filter(Boolean);
  }
  function optionDetail(it, opt) {
    if (!opt) return null;
    var recs = DETAIL_BY_CARD[it.id] || [];
    if (opt.code && DETAILS[opt.code]) {
      /* 같은 상품코드를 쓰는 규격이 여럿이면(예: 브러쉬 타일/핸디) 규격 사진으로 가른다 */
      var same = recs.filter(function (r) { return r.code === opt.code; });
      if (same.length > 1) {
        var want = detailImgKey(opt.img);
        for (var k = 0; k < same.length; k++) {
          if (want && detailImgKey(same[k].img) === want) return same[k];
        }
      }
      return DETAILS[opt.code];
    }
    if (!recs.length) return null;
    var want = detailTokens([opt.label, opt.size_note].join(' '));
    var need = want.filter(function (t) { return !/^\d/.test(t); });
    var num = want.filter(function (t) { return /^\d/.test(t); });
    var best = null, bestScore = 0;
    recs.forEach(function (rec) {
      var have = detailTokens(rec.name);
      var has = function (t) { return have.indexOf(t) > -1; };
      if (need.length) {
        for (var i = 0; i < need.length; i++) { if (!has(need[i])) return; }
      } else if (num.length) {
        if (!num.some(has)) return;
      } else {
        return;
      }
      var score = num.filter(has).length * 2 + need.filter(has).length;
      if (score > bestScore) { bestScore = score; best = rec; }
    });
    return best;
  }

  function detailFor(it, oi) {
    var opts0 = (it.options && it.options.length) ? it.options : [{}];
    var index = (oi == null) ? 0 : Math.max(0, Math.min(opts0.length - 1, oi));
    var sel = opts0[index] || {};
    /* 규격이 여러 개인 카드는 고른 규격의 상세 문구를 쓴다(규격별 레코드).
       그 규격의 레코드가 없으면 카탈로그 기본 정보만 보여준다. */
    var multi = opts0.length > 1;
    var d = multi ? (optionDetail(it, sel) || {}) : (DETAILS[it.code] || DETAILS[it.id] || {});
    var specs = d.specs || {};
    var sizeText = norm(sel.size_note || sel.label || '');
    if (specs.size && sizeText && norm(specs.size) === sizeText) {
      /* 규격표의 '규격' 행과 같은 값이라 크기 행은 생략 */
      var kept = {};
      for (var sk in specs) { if (sk !== 'size') kept[sk] = specs[sk]; }
      specs = kept;
    }
    var gallery = uniq([d.img || '', it.img || ''].concat(d.gallery || [], it.gallery || []));
    var badges = (d.badges && d.badges.length) ? d.badges.slice() : defaultBadges(it);
    var hl = d.highlights && d.highlights.length ? d.highlights : defaultHighlights(it);
    var opts = it.options;
    if (d.options && d.options.length) {
      var byCode = {}, byKey = {};
      d.options.forEach(function (o) { if (o.code) byCode[o.code] = o; if (o.key) byKey[o.key] = o; });
      opts = opts.map(function (o) {
        var m = byKey[o.key] || byCode[o.code];
        if (!m) return o;
        return {
          key: o.key, code: o.code, name: o.name,
          label: m.label || o.label,
          size_note: m.size_note || o.size_note,
          price: typeof m.price === 'number' ? m.price : o.price,
          original_price: typeof m.original_price === 'number' ? m.original_price : o.original_price,
          inquiry_only: m.inquiry_only != null ? m.inquiry_only : o.inquiry_only,
          img: m.img || o.img
        };
      });
    }
    return {
      name: (multi ? '' : (d.name || '')) || it.name,
      brand: brandOf(it, d.brand) || brandLabel(it.brand),
      subtitle: d.subtitle || '',
      badges: badges,
      highlights: hl,
      specs: specs,
      caution: (d.caution && d.caution.length) ? d.caution : (SHOP.care[it.cat] || SHOP.careDefault),
      gallery: gallery.length ? gallery : [itemPhoto(it)],
      policy: SHOP.policies[d.shipping_policy_key] || SHOP.policies.direct_busan_parcel,
      options: opts,
      rec: d
    };
  }
  function defaultBadges(it) {
    var b = [];
    if (it.options.length > 1) b.push('규격 ' + it.options.length + '종');
    else if (it.options[0] && it.options[0].size_note) b.push(it.options[0].size_note);
    if (it.img) b.push('실물 사진');
    if (it.inquiry_only) b.push('재고 확인 후 발주');
    return b;
  }
  function defaultHighlights(it) {
    var out = [];
    if (it.options.length > 1) out.push('규격 ' + it.options.length + '종 가운데 골라 담을 수 있습니다.');
    out.push('부울경은 화물 직배송, 그 외 지역은 택배로 보냅니다.');
    out.push('세금계산서 발행과 업소 정기납품을 함께 처리합니다.');
    if (it.inquiry_only) out.push('재고를 확인한 뒤 발주 일정을 안내드립니다.');
    return out;
  }
  function highlightItem(h) {
    if (typeof h === 'string') return '<li><p>' + esc(h) + '</p></li>';
    return '<li><p class="hl-title">' + esc(h.title || '') + '</p>' +
      (h.desc ? '<p class="hl-desc">' + esc(h.desc) + '</p>' : '') + '</li>';
  }

  /* ── 검색 ─────────────────────────────────────────────── */
  function norm(s) {
    return String(s).toLowerCase()
      .replace(/후라이팬/g, '프라이팬')
      .replace(/중화팬|중국팬/g, '웍')
      .replace(/바트/g, '밧드')
      .replace(/곰국/g, '곰솥')
      .replace(/스텐(?!인리스)/g, '스테인리스')
      .replace(/\s+/g, ' ').trim();
  }
  function indexOf(it) {
    if (it._x) return it._x;
    var p = [it.name, brandLabel(it.brand), CAT_LABEL[it.cat] || ''];
    it.options.forEach(function (o) { p.push(o.label, o.name, o.code, o.size_note); });
    it._x = norm(p.join(' ')).replace(/\s/g, '');
    it._xn = norm(p.join(' '));
    return it._x;
  }
  function matches(it, q) {
    if (!q) return true;
    indexOf(it);
    var n = norm(q);
    if (it._xn.indexOf(n) > -1) return true;
    return it._x.indexOf(n.replace(/\s/g, '')) > -1;
  }

  /* ── 라우팅 상태 ──────────────────────────────────────── */
  var ui = { cat: 'all', q: '', brand: '', sort: 'photo', photoOnly: false, shown: SHOT_PAGE };
  var pdpState = { id: null, oi: 0, qty: 1, shot: 0 };

  function parseHash() {
    var h = location.hash || '#/';
    var raw = h.replace(/^#\/?/, '');
    var qi = raw.indexOf('?');
    var path = qi >= 0 ? raw.slice(0, qi) : raw;
    var qs = qi >= 0 ? raw.slice(qi + 1) : '';
    var params = {};
    qs.split('&').forEach(function (kv) {
      if (!kv) return;
      var i = kv.indexOf('=');
      var k = decodeURIComponent(i < 0 ? kv : kv.slice(0, i));
      params[k] = decodeURIComponent(i < 0 ? '' : kv.slice(i + 1).replace(/\+/g, ' '));
    });
    return { parts: path.split('/').filter(Boolean), params: params };
  }

  function go(hash) {
    if (location.hash === hash) { render(); return; }
    location.hash = hash;
  }

  /* ── 목록 ─────────────────────────────────────────────── */
  function filtered() {
    var q = ui.q.trim();
    var list = ITEMS.filter(function (it) {
      if (ui.cat !== 'all' && it.cat !== ui.cat) return false;
      if (ui.brand && brandLabel(it.brand) !== ui.brand) return false;
      if (ui.photoOnly && !it.img) return false;
      if (!matches(it, q)) return false;
      return true;
    });
    if (ui.sort === 'name') list.sort(function (a, b) { return a.name.localeCompare(b.name, 'ko'); });
    else if (ui.sort === 'brand') list.sort(function (a, b) {
      var x = brandLabel(a.brand), y = brandLabel(b.brand);
      if (!x !== !y) return x ? -1 : 1;   /* 브랜드 미표기 상품은 뒤로 */
      return x === y ? a.name.localeCompare(b.name, 'ko') : x.localeCompare(y, 'ko');
    });
    return list;
  }

  function productCard(it) {
    var d = detailFor(it);
    var o = d.options[0];
    var spec = d.options.length > 1
      ? esc(optLabel(o)) + ' 외 ' + (d.options.length - 1) + '규격'
      : esc(o ? optLabel(o) : '');
    return '<article class="pcard">' +
      '<a class="pcard-media" href="#/p/' + it.id + '" tabindex="-1" aria-hidden="true">' +
        photoTag(itemPhoto(it), '', '', true, '(max-width: 620px) 45vw, 260px') +
      '</a>' +
      '<div class="pcard-body">' +
        (d.brand ? '<p class="pcard-brand">' + esc(d.brand) + '</p>' : '') +
        '<h3 class="pcard-name"><a href="#/p/' + it.id + '">' + esc(d.name) + '</a></h3>' +
        '<p class="pcard-spec">' + spec + '</p>' +
        '<div class="pcard-foot">' +
          '<span class="price">' + priceText(Object.assign({}, it, { options: d.options })) + '</span>' +
          '<button class="add-btn" type="button" data-act="add" data-id="' + it.id + '" data-okey="' + o.key + '">견적 담기</button>' +
        '</div>' +
      '</div>' +
    '</article>';
  }

  function categoryChip(k, label, count) {
    return '<a class="chip' + (ui.cat === k ? ' on' : '') + '" href="#/c/' + k + (ui.q ? '?q=' + encodeURIComponent(ui.q) : '') + '">' +
      esc(label) + (typeof count === 'number' ? ' <span>' + num(count) + '</span>' : '') + '</a>';
  }

  function brandOptions() {
    var count = {};
    ITEMS.forEach(function (it) { var b = brandLabel(it.brand); if (!b) return; count[b] = (count[b] || 0) + 1; });
    return Object.keys(count).sort(function (a, b) { return count[b] - count[a] || a.localeCompare(b, 'ko'); })
      .map(function (b) { return { name: b, count: count[b] }; });
  }

  function renderListing() {
    var list = filtered();
    var shown = list.slice(0, ui.shown);
    var catName = ui.cat === 'all' ? '전체 상품' : (CAT_LABEL[ui.cat] || '상품');
    var brands = brandOptions();
    var active = [];
    if (ui.brand) active.push(ui.brand);
    if (ui.photoOnly) active.push('실물 사진만');

    return '<div class="wrap crumbs">' +
        '<a href="#/">홈</a><span>/</span>' +
        (ui.cat === 'all' ? '<span>전체 상품</span>' : '<a href="#/c/' + ui.cat + '">' + esc(catName) + '</a><span>/</span><span>' + esc(catName) + '</span>') +
      '</div>' +
      '<div class="wrap list-head">' +
        '<h1>' + esc(catName) + ' <span class="count">' + num(list.length) + '개</span></h1>' +
        '<p class="lead">' + (ui.q ? '“' + esc(ui.q) + '” 검색 결과입니다. ' : '') +
          (CAT_DESC[ui.cat] || '업소·가정용 주방용품을 한 곳에서 고르실 수 있습니다.') + '</p>' +
      '</div>' +
      '<div class="wrap">' +
        '<div class="filter-row">' +
          '<div class="filter-top">' +
            '<button class="filter-toggle" type="button" data-act="filter-toggle" aria-expanded="false" aria-controls="filterBody">분류·브랜드 필터</button>' +
            '<p class="filter-sum">' + (active.length ? esc(active.join(' · ')) : '전체 ' + num(DATA.sourceItems || ITEMS.length) + '개 품목') + '</p>' +
          '</div>' +
          '<div class="filter-body" id="filterBody">' +
            '<div class="chips" role="group" aria-label="분류">' +
              categoryChip('all', '전체', ITEMS.length) +
              CATS.map(function (c) { return categoryChip(c.k, c.label, c.count); }).join('') +
            '</div>' +
            '<div class="filter-tools">' +
              '<label class="fsel"><span>브랜드</span>' +
                '<select data-act="brand">' +
                  '<option value="">전체 브랜드</option>' +
                  brands.map(function (b) {
                    return '<option value="' + esc(b.name) + '"' + (ui.brand === b.name ? ' selected' : '') + '>' +
                      esc(b.name) + ' (' + num(b.count) + ')</option>';
                  }).join('') +
                '</select>' +
              '</label>' +
              '<label class="fsel"><span>정렬</span>' +
                '<select data-act="sort">' +
                  '<option value="photo"' + (ui.sort === 'photo' ? ' selected' : '') + '>실물 사진 우선</option>' +
                  '<option value="name"' + (ui.sort === 'name' ? ' selected' : '') + '>이름순</option>' +
                  '<option value="brand"' + (ui.sort === 'brand' ? ' selected' : '') + '>브랜드순</option>' +
                '</select>' +
              '</label>' +
              '<label class="fcheck"><input type="checkbox" data-act="photo-only"' + (ui.photoOnly ? ' checked' : '') + '><span>실물 사진 있는 상품만</span></label>' +
              '<button class="freset" type="button" data-act="filter-reset">필터 초기화</button>' +
            '</div>' +
          '</div>' +
        '</div>' +
        (list.length
          ? '<div class="pgrid">' + shown.map(productCard).join('') + '</div>' +
            (list.length > shown.length
              ? '<div class="more-row"><button class="btn btn-line" type="button" data-act="more">상품 더 보기 (' + num(shown.length) + ' / ' + num(list.length) + ')</button></div>'
              : '<p class="list-end">' + num(list.length) + '개 상품을 모두 보셨습니다.</p>')
          : '<div class="empty"><h3>찾으시는 상품이 없습니다</h3>' +
            '<p>다른 이름으로 찾아보시거나, 필요한 품목을 알려주시면 확인해 드립니다.</p>' +
            '<div class="empty-actions"><button class="btn btn-line" type="button" data-act="filter-reset">필터 초기화</button>' +
            '<a class="btn btn-dark" href="#/guide?sec=b2b">품목 문의</a></div></div>') +
      '</div>';
  }

  /* ── 홈 ───────────────────────────────────────────────── */
  function renderHome() {
    var featured = ITEMS.filter(function (it) { return it.img; }).slice(0, 12);
    var topBrands = brandOptions().slice(0, 14);
    var shots = {};
    ITEMS.forEach(function (it) { (it.gallery || []).forEach(function (g) { shots[g] = 1; }); });
    var withPhoto = Object.keys(shots).length;

    var hero = '<section class="hero">' +
      '<div class="wrap hero-grid">' +
        '<div class="hero-copy">' +
          '<p class="kicker">주방용품 도소매 · 부산 강서</p>' +
          '<h1>주방에 필요한 것,<br>한 곳에서 갖춥니다.</h1>' +
          '<p class="hero-lead">식당·급식소 조리기물부터 집에서 쓰는 냄비·식기까지 ' + num(DATA.sourceItems || ITEMS.length) + '개 품목을 취급합니다. 규격과 수량을 알려주시면 단가와 납기를 정리해 안내드립니다.</p>' +
          '<div class="hero-actions">' +
            '<a class="btn btn-dark" href="#/c/all">상품 보기</a>' +
            '<a class="btn btn-line" href="#/guide?sec=b2b">납품·견적 문의</a>' +
          '</div>' +
          '<div class="hero-trust"><span>실물 사진 ' + num(withPhoto) + '컷</span><span>부울경 화물 직배송</span><span>세금계산서 발행</span></div>' +
        '</div>' +
        '<div class="hero-visual">' +
          '<a class="hv hv-main" href="#/c/pro">' + photoTag('assets/products/pro-01-wok-griddle.jpg', '업소용 볶음솥과 전판', '', false, '(max-width: 900px) 100vw, 420px') +
            '<span class="hv-tag">업소용 조리기물</span></a>' +
          '<a class="hv hv-sub" href="#/c/pot">' + photoTag('assets/products/cat-01-pot.jpg', '스테인리스 냄비', '', true, '(max-width: 900px) 50vw, 200px') + '</a>' +
          '<a class="hv hv-sub hv-sub-2" href="#/c/plate">' + photoTag('assets/products/cat-05-plate.jpg', '식기', '', true, '(max-width: 900px) 50vw, 200px') + '</a>' +
        '</div>' +
      '</div>' +
    '</section>';

    var cats = '<section class="quick">' +
      '<div class="wrap">' +
        '<div class="quick-head"><h2 class="sec-title">분류로 찾기</h2>' +
          '<a class="link-arrow" href="#/c/all">전체 상품 <span aria-hidden="true">→</span></a></div>' +
        '<div class="cat-grid">' + CATS.map(function (c) {
          return '<a class="cat-card" href="#/c/' + c.k + '">' +
            '<span class="cat-name">' + esc(c.label) + '</span>' +
            '<span class="cat-count">' + num(c.count) + '개</span>' +
            '<span class="cat-desc">' + esc(c.desc) + '</span>' +
          '</a>';
        }).join('') + '</div>' +
      '</div>' +
    '</section>';

    var band = '<section class="band">' +
      '<div class="wrap band-in">' +
        '<div class="band-figure"><img class="band-mascot" src="' + BRAND.mascotSmall + '" alt="' + esc(BRAND.mascotAlt) + '" width="240" height="300" loading="lazy" decoding="async">' +
          '<span class="band-name">' + esc(BRAND.mascotName) + '</span></div>' +
        '<div class="band-txt">' +
          '<h2>처음 주문하시나요?</h2>' +
          '<p>' + esc(BRAND.name) + '은 업소 납품과 가정 주문을 같은 창구에서 처리합니다. 규격·수량만 알려주시면 담당자가 단가와 납기를 확인해 회신드립니다.</p>' +
        '</div>' +
        '<div class="band-links">' +
          '<a href="#/guide?sec=order">주문·견적 안내</a>' +
          '<a href="#/guide?sec=b2b">업소 정기납품</a>' +
          '<a href="#/guide?sec=tax">세금계산서</a>' +
        '</div>' +
      '</div>' +
    '</section>';

    var featuredSection = '<section class="catalog">' +
      '<div class="wrap">' +
        '<div class="catalog-head"><h2 class="sec-title">실물 사진으로 보는 상품</h2>' +
          '<p class="sec-lead">매장에서 직접 촬영한 사진이 있는 상품부터 보여드립니다.</p></div>' +
        '<div class="pgrid">' + featured.map(productCard).join('') + '</div>' +
        '<div class="more-row"><a class="btn btn-line" href="#/c/all">전체 상품 보기</a></div>' +
      '</div>' +
    '</section>';

    var brandSection = '<section class="brands">' +
      '<div class="wrap">' +
        '<div class="quick-head"><h2 class="sec-title">브랜드로 찾기</h2>' +
          '<a class="link-arrow" href="#/c/all">브랜드 전체 <span aria-hidden="true">→</span></a></div>' +
        '<div class="brand-chips">' + topBrands.map(function (b) {
          return '<a class="brand-chip" href="#/c/all?brand=' + encodeURIComponent(b.name) + '">' +
            '<strong>' + esc(b.name) + '</strong><span>' + num(b.count) + '</span></a>';
        }).join('') + '</div>' +
      '</div>' +
    '</section>';

    var b2b = '<section class="b2b">' +
      '<div class="wrap b2b-grid">' +
        '<div>' +
          '<p class="kicker">식당 · 급식 · 프랜차이즈</p>' +
          '<h2>필요한 품목과 수량을<br>한 번에 견적 받으세요.</h2>' +
          '<p>장바구니에 담아 요청서를 보내시면 담당자가 규격·수량·납기를 확인해 단가와 함께 회신드립니다. 정기 납품은 배송 주기와 품목을 정해 월 단위로 운영합니다.</p>' +
          '<dl class="b2b-list">' +
            '<div><dt>배송</dt><dd>부울경 화물 직배송<br>전국 택배</dd></div>' +
            '<div><dt>계산</dt><dd>세금계산서 발행<br>무통장입금</dd></div>' +
            '<div><dt>납품</dt><dd>정기 납품<br>대량 견적</dd></div>' +
          '</dl>' +
        '</div>' +
        '<div class="b2b-card">' +
          '<img class="b2b-mascot" src="' + BRAND.mascotSmall + '" alt="' + esc(BRAND.mascotAlt) + '" width="240" height="300" loading="lazy" decoding="async">' +
          '<h3>대량·정기납품 문의</h3>' +
          '<p>품목과 수량을 메일로 보내 주시면 영업일 기준으로 회신드립니다.</p>' +
          '<a class="mail" href="mailto:' + BRAND.email + '">' + BRAND.email + '</a>' +
          '<p class="tel">051-892-8930</p>' +
          '<p class="b2b-hours">평일 08:30 – 17:30</p>' +
          '<a class="btn btn-bronze btn-block btn-sm" href="#/cart">요청서 작성</a>' +
        '</div>' +
      '</div>' +
    '</section>';

    return hero + cats + band + featuredSection + brandSection + b2b;
  }

  /* ═══ 상품 상세 V2 (4번 시안 §17 · 6번 슬롯맵 · 7번 이미지) ═══════════════ */

  /* ── V2 자산 상태 ──────────────────────────────────────────
     asset_manifest.json   : assets/img 아래 실파일(연출·디테일·상품사진) — 404 0 보장
     preset_manifest.json  : 7번이 선언한 scene.webp 목록(추가 제작 시 교체)
     item_preset_map.json  : 1,317품목 → image_preset·slot_key·detail_asset (6번)
     visual_slots.json     : 슬롯 계약(79) · brand_slug_map.json : tier2 변환표
     visual_presets.json   : 화면 팔레트 프리셋 8종 */
  var V2 = {
    img: null, presets: null, slots: null, brandSlug: null, itemMap: null,
    scene: {}, detail: {}, product: {}, loaded: false, loading: false, failed: 0
  };
  function v2Mark(list, bucket) { (list || []).forEach(function (p) { if (p) bucket[p] = 1; }); }
  function v2Absent(path) {
    return !(V2.scene[path] || V2.detail[path] || V2.product[path]);
  }
  function v2Json(url) {
    return fetch(url, { cache: 'no-cache' }).then(function (r) { return r.ok ? r.json() : null; })
      .catch(function () { return null; });
  }
  function v2ApplyItemMap() {
    if (!V2.itemMap || !V2.itemMap.items) return 0;
    var n = 0;
    V2.itemMap.items.forEach(function (x) {
      var rec = DETAILS[x.code];
      if (!rec) return;
      rec._img = x;
      n += 1;
    });
    return n;
  }
  function v2LoadAssets() {
    if (V2.loaded || V2.loading || !window.fetch) return;
    V2.loading = true;
    Promise.all([
      v2Json('assets/detail-data/asset_manifest.json'),
      v2Json('assets/detail-data/preset_manifest.json'),
      v2Json('assets/detail-data/visual_slots.json'),
      v2Json('assets/detail-data/brand_slug_map.json'),
      v2Json('assets/detail-data/visual_presets.json')
    ]).then(function (r) {
      V2.img = r[0]; V2.slots = r[2]; V2.brandSlug = r[3]; V2.presets = r[4];
      if (!V2.img) V2.failed += 1;
      if (V2.img) {
        v2Mark(V2.img.scene_files, V2.scene);
        v2Mark(V2.img.detail_files, V2.detail);
        v2Mark(V2.img.product_files, V2.product);
      }
      /* 7번 매니페스트는 선언 목록을 그대로 신뢰한다(추가 제작분 자동 반영).
         실파일과 어긋나면 tools/build_v2_asset_manifest.py 점검에서 잡힌다. */
      if (r[1] && r[1].paths) v2Mark(r[1].paths, V2.scene);
      /* 5번 QA 보류 컷은 매니페스트에 있어도 쓰지 않는다 */
      (V2.img && V2.img.held || []).forEach(function (p) {
        delete V2.scene[p]; delete V2.detail[p]; delete V2.product[p];
      });
      V2.loaded = true;
      V2.loading = false;
      v2ApplyItemMap();
      if (/^#\/(p|product)\//.test(location.hash || '')) { v2EnsureItemMap(); render(); }
    });
  }
  /* 품목별 슬롯 매핑(678KB)은 상세페이지에 들어올 때만 받는다 */
  function v2EnsureItemMap() {
    if (V2.itemMap || V2.mapLoading || !window.fetch) return;
    V2.mapLoading = true;
    v2Json('assets/detail-data/item_preset_map.json').then(function (m) {
      V2.itemMap = m;
      V2.mapLoading = false;
      var n = v2ApplyItemMap();
      if (n && /^#\/(p|product)\//.test(location.hash || '')) render(true);
    });
  }

  /* ── 아이콘 ─────────────────────────────────────────────── */
  var PDP_SVG = function (inner, cls) {
    return '<svg class="' + (cls || '') + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" ' +
      'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + inner + '</svg>';
  };
  var PDP_ICON = {
    food: function () { return PDP_SVG('<path d="M12 3.4 5 6v6c0 4 3 7.3 7 8.6 4-1.3 7-4.6 7-8.6V6l-7-2.6Z"/><path d="m9.2 12 2 2 3.6-3.8"/>'); },
    pro: function () { return PDP_SVG('<path d="M3 20.4h18"/><path d="M5.6 20.4V9.2h12.8v11.2"/><path d="M9.4 9.2V6.4h5.2v2.8"/><path d="M9.4 14h5.2"/>'); },
    size: function () { return PDP_SVG('<path d="M3.4 8.2h17.2M3.4 15.8h17.2"/><path d="M7 8.2v7.6M17 8.2v7.6"/>'); },
    home: function () { return PDP_SVG('<path d="M4 10.4 12 3.6l8 6.8V20H4z"/><path d="M9.6 20v-5.4h4.8V20"/>'); },
    tag: function () { return PDP_SVG('<path d="M4 4h7.4l8.6 8.6-7.4 7.4L4 11.4z"/><circle cx="8" cy="8" r="1.4"/>'); },
    layers: function () { return PDP_SVG('<path d="M12 3.4 3.6 7.9 12 12.4l8.4-4.5L12 3.4Z"/><path d="M3.6 12.2 12 16.7l8.4-4.5"/><path d="M3.6 16.4 12 20.9l8.4-4.5"/>'); },
    heat: function () { return PDP_SVG('<path d="M4 8.2q2.5-2.6 5 0t5 0 5 0"/><path d="M4 12.6q2.5-2.6 5 0t5 0 5 0"/><path d="M4 17q2.5-2.6 5 0t5 0 5 0"/>'); },
    truck: function () { return PDP_SVG('<path d="M2.8 6.6h9.4v9.6H2.8z"/><path d="M12.2 9.8h3.6l3.4 3.4v3H12.2"/><circle cx="6.6" cy="18.2" r="1.7"/><circle cx="16.4" cy="18.2" r="1.7"/>'); },
    rivet: function () { return PDP_SVG('<rect x="3.4" y="9" width="3.6" height="6" rx="1.2"/><path d="M7 12h6.4"/><circle cx="16.6" cy="12" r="2.8"/>'); },
    box: function () { return PDP_SVG('<path d="M12 3.4 4 7.6v8.8l8 4.2 8-4.2V7.6l-8-4.2Z"/><path d="M4 7.6 12 11.8l8-4.2M12 11.8v8.8"/>'); },
    invoice: function () { return PDP_SVG('<path d="M6.6 3.4h7.2l4 4v13.2H6.6z"/><path d="M13.8 3.4v4h4"/><path d="M9.6 12h5M9.6 15.4h5"/>'); },
    clock: function () { return PDP_SVG('<circle cx="12" cy="12" r="8.2"/><path d="M12 7.4V12l3.2 2"/>'); },
    user: function () { return PDP_SVG('<circle cx="12" cy="8.2" r="3.2"/><path d="M5.2 20c0-3.4 3-5.4 6.8-5.4s6.8 2 6.8 5.4"/>'); },
    users: function () { return PDP_SVG('<circle cx="9.4" cy="8.6" r="2.9"/><path d="M3.4 19.4c0-3 2.7-4.8 6-4.8s6 1.8 6 4.8"/><circle cx="17.4" cy="9.6" r="2.2"/><path d="M14.6 18.8c.3-2.2 2-3.4 4.2-3.4 1.7 0 3 1 3.4 2.5"/>'); },
    building: function () { return PDP_SVG('<path d="M3.4 20.4h17.2"/><path d="M6 20.4V8.8l6-3.4 6 3.4v11.6"/><path d="M9.6 20.4v-4.8h4.8v4.8"/><path d="M9.4 11.4h1.2M13.4 11.4h1.2"/>'); },
    spark: function () { return PDP_SVG('<path d="M12 3.4l1.8 4.6 4.8 1.8-4.8 1.8L12 16l-1.8-4.4L5.4 9.8l4.8-1.8z"/><path d="M17.6 16.4l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z"/>'); },
    chev: function (cls) { return PDP_SVG('<path d="m9 5 7 7-7 7"/>', cls || ''); }
  };
  function pdpIcon(name, cls) {
    if (window.GC_V2_ICONS && window.GC_V2_ICONS.icon) {
      var set = window.GC_V2_ICONS.ICONS || {};
      if (set[name]) {
        var html = window.GC_V2_ICONS.icon(name, cls);
        if (html) return html;
      }
    }
    var fn = PDP_ICON[name] || PDP_ICON.tag;
    return fn(cls);
  }
  function badgeIcon(text) {
    var t = String(text || '');
    if (/인덕션|IH/i.test(t)) return 'ih';
    if (/가스|직화/.test(t)) return 'gas';
    if (/식기\s*세척|세척기/.test(t)) return 'dishwasher';
    if (/스텐|스테인리스/.test(t)) return 'stainless';
    if (/알루미늄|경질/.test(t)) return 'aluminum';
    if (/무쇠|주물/.test(t)) return 'cast_iron';
    if (/유리/.test(t)) return 'glass';
    if (/나무|원목|옻|죽/.test(t)) return 'wood';
    if (/실리콘/.test(t)) return 'silicone';
    if (/멜라민|플라스틱|PP|폴리/.test(t)) return 'plastic';
    if (/코팅|불소|세라믹/.test(t)) return 'coating';
    if (/숯|화로/.test(t)) return 'charcoal';
    if (/업소|급식/.test(t)) return 'pro';
    if (/식품/.test(t)) return 'food';
    if (/\d+\s*(cm|mm|호|개입|L|ml)|규격/.test(t)) return 'size';
    if (/가정|겸용/.test(t)) return 'home';
    if (/세트|구성/.test(t)) return 'box';
    return 'tag';
  }

  /* ── 프리셋(팔레트) ─────────────────────────────────────── */
  function v2Lum(hex) {
    var h = String(hex || '').replace('#', '');
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    if (h.length !== 6 || /[^0-9a-f]/i.test(h)) return null;
    var c = [0, 2, 4].map(function (i) {
      var v = parseInt(h.substr(i, 2), 16) / 255;
      return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  }
  function contrastOnWhite(hex) {
    var l = v2Lum(hex);
    if (l == null) return 0;
    return (1.05) / (l + 0.05);
  }
  function v2MaterialKey(specs) {
    if (!window.GC_V2_ICONS || !specs) return '';
    var info = window.GC_V2_ICONS.materialInfo(specs.material || '');
    return (info && info[0] && info[0].key) || '';
  }
  function v2PresetOf(rec, it, d) {
    var P = V2.presets;
    if (!P || !P.presets) return null;
    var key = (rec && rec.visual_preset) || '';
    if (!key) {
      var brand = d.brand || brandLabel(it.brand);
      if (brand && P.by_brand && P.by_brand[brand]) key = P.by_brand[brand];
      if (!key && P.by_category && P.by_category[it.cat]) key = P.by_category[it.cat];
      if (!key) {
        var mk = v2MaterialKey(d.specs);
        if (mk && P.by_material_family && P.by_material_family[mk]) key = P.by_material_family[mk];
      }
    }
    var def = P.presets[key] || P.presets[P.default];
    if (!def) return null;
    return { key: key || P.default, def: def };
  }
  function v2StyleAttr(preset) {
    if (!preset) return '';
    var pal = preset.def.palette || {};
    var map = {
      bg: '--pdp-bg', surface: '--pdp-surface', surface2: '--pdp-surface2',
      ink: '--pdp-ink', inkSoft: '--pdp-ink-soft', inkMute: '--pdp-ink-mute',
      accent: '--pdp-accent', accentSoft: '--pdp-accent-soft', line: '--pdp-line',
      ok: '--pdp-ok', warn: '--pdp-warn'
    };
    var out = [];
    Object.keys(map).forEach(function (k) {
      if (!pal[k]) return;
      /* 그랜드쿡은 브랜드 오렌지를 유지한다. 대비 4.5:1 미만이면 브랜드 색을 쓴다. */
      if (k === 'accent') {
        if (BRAND.key !== 'grandchef') return;
        if (contrastOnWhite(pal[k]) < 4.5) return;
      }
      out.push(map[k] + ':' + pal[k]);
    });
    if (!out.length) return '';
    return ' style="' + out.join(';') + '" data-preset="' + esc(preset.key) + '"';
  }

  /* ── 슬롯 이미지 해석 (6번 item_preset_map → 7번 manifest) ── */
  /* 고른 규격의 레코드에 슬롯 매핑이 없으면 같은 카드의 다른 규격 레코드 매핑을 쓴다 */
  function v2MapRecOf(it, rec) {
    if (rec && rec._img) return rec;
    var list = (it && DETAIL_BY_CARD[it.id]) || [];
    for (var i = 0; i < list.length; i++) { if (list[i]._img) return list[i]; }
    return rec || null;
  }
  function v2SceneFor(rec, it) {
    var map = (rec && rec._img) || null;
    var cat = (it && it.cat) || (map && map.category) || '';
    var cands = [];
    if (map && map.image_preset) cands.push(map.image_preset);
    if (map && map.slot_key) cands.push(map.slot_key);
    if (cat) cands.push(cat + '/default');
    for (var i = 0; i < cands.length; i++) {
      var p = 'assets/img/presets/' + cands[i] + '/scene.webp';
      if (V2.scene[p]) return p;
    }
    return '';
  }
  function v2DetailFor(rec) {
    var map = (rec && rec._img) || null;
    if (!map) return [];
    var cands = [];
    if (map.detail_asset && map.detail_asset.webp) cands.push(map.detail_asset.webp);
    var slot = V2.slots && V2.slots.slots && (V2.slots.slots[map.image_preset] || V2.slots.slots[map.slot_key]);
    if (slot && slot.detail && slot.detail.webp) cands.push(slot.detail.webp);
    var out = [];
    cands.forEach(function (w) {
      var p = 'assets/img/presets/override/' + String(w).split('/').pop();
      if (V2.detail[p] && out.indexOf(p) < 0) out.push(p);
    });
    return out;
  }

  /* ── 배지 4~5슬롯 ───────────────────────────────────────── */
  function v2Badges(d, it, op) {
    var out = [], seen = {};
    (d.badges || []).forEach(function (b) {
      var t = typeof b === 'string' ? b : (b && b.text);
      t = String(t || '').trim();
      if (!t || seen[t] || t.length > 15) return;
      seen[t] = 1;
      out.push({ text: t, icon: badgeIcon(t) });
    });
    var sp = d.specs || {};
    if (out.length < 4 && sp.heat_source && window.GC_V2_ICONS) {
      var h = window.GC_V2_ICONS.heatSourceInfo(sp.heat_source).filter(function (x) { return x.state !== 'no'; })[0];
      if (h && !seen[h.label] && h.label.length <= 15) { seen[h.label] = 1; out.push({ text: h.label, icon: h.icon || 'gas' }); }
    }
    if (out.length < 4 && sp.material && window.GC_V2_ICONS) {
      var m = window.GC_V2_ICONS.materialInfo(sp.material)[0];
      if (m && !seen[m.label] && m.label.length <= 15) { seen[m.label] = 1; out.push({ text: m.label, icon: m.key }); }
    }
    if (out.length < 4 && d.options.length > 1) {
      var t2 = '규격 ' + d.options.length + '종';
      if (!seen[t2]) { seen[t2] = 1; out.push({ text: t2, icon: 'size' }); }
    }
    if (out.length < 4 && sp.capacity && sp.capacity.length <= 15 && !seen[sp.capacity]) {
      seen[sp.capacity] = 1; out.push({ text: sp.capacity, icon: 'size' });
    }
    var optTxt = op && op.label && op.label !== '규격 미표기' ? op.label : '';
    if (out.length < 4 && optTxt && optTxt.length <= 15 && !seen[optTxt]) {
      seen[optTxt] = 1; out.push({ text: optTxt, icon: 'size' });
    }
    var stTxt = op && typeof op.price === 'number' ? '판매 상품' : '견적 상품';
    if (out.length < 4 && !seen[stTxt]) { seen[stTxt] = 1; out.push({ text: stTxt, icon: 'tag' }); }
    if (out.length < 3 && !seen['부산 직출고']) { out.push({ text: '부산 직출고', icon: 'truck' }); }
    return out.slice(0, 5);
  }

  /* ── 3 KPI ─────────────────────────────────────────────── */
  function v2Kpis(d, it) {
    var rec = d.rec || {};
    if (rec.kpis && rec.kpis.length) {
      return rec.kpis.slice(0, 3).map(function (k) { return { b: k.b || '', s: k.s || '' }; });
    }
    var out = [], sp = d.specs || {};
    if (sp.heat_source && window.GC_V2_ICONS) {
      var h = window.GC_V2_ICONS.heatSourceInfo(sp.heat_source);
      var on = h.filter(function (x) { return x.state !== 'no'; }).map(function (x) { return x.label; });
      if (on.length) out.push({ b: on.slice(0, 2).join('·'), s: '사용 가능 열원' });
    }
    if (sp.material && window.GC_V2_ICONS) {
      var m = window.GC_V2_ICONS.materialInfo(sp.material)[0];
      if (m) out.push({ b: m.label, s: '재질' });
    }
    while (out.length < 3) {
      if (out.length === 0 && d.options.length) {
        out.push({ b: d.options.length > 1 ? '규격 ' + d.options.length + '종' : '단일 규격', s: '규격·구성 선택' });
      } else if (out.length < 2) {
        out.push({ b: '평일 오후 2시 이전', s: '결제 확인 시 당일 출고' });
      } else {
        out.push({ b: '세금계산서 발행', s: '업소 정기납품' });
      }
    }
    return out.slice(0, 3);
  }

  /* ── 갤러리 ───────────────────────────────────────────── */
  function v2Gallery(d, it, op, scene, details) {
    var out = [], seen = {};
    function add(src, cap, tag) {
      if (!src || seen[src] || out.length >= 8) return;
      seen[src] = 1;
      out.push({ src: src, cap: cap, tag: tag });
    }
    add(d.gallery[0] || itemPhoto(it), '대표컷', '대표');
    (d.rec && d.rec.hero_images || []).forEach(function (h) {
      var src = typeof h === 'string' ? h : (h && h.src);
      if (src && (/^https?:/.test(src) || V2.product[src] || src === d.rec.img)) add(src, '상품 사진', '사진');
    });
    d.gallery.slice(1, 4).forEach(function (g, i) { add(g, '규격·구성 사진 ' + (i + 2), '사진'); });
    if (scene) add(scene, '실사용 연출', '실사용');
    (details || []).forEach(function (p) { add(p, '디테일 확대', '디테일'); });
    return out;
  }

  /* ── 규격 비교표 (규격별 상세 레코드에서 값을 모은다) ── */
  function v2CompareRows(d, it) {
    var cols = d.options.slice(0, 4);
    var recs = cols.map(function (o) { return optionDetail(it, o) || {}; });
    var rows = [];
    function line(label, vals) {
      if (vals.some(function (v) { return v; })) rows.push([label, vals]);
    }
    line('규격', cols.map(function (o, i) { return (recs[i].specs && recs[i].specs.size) || o.size_note || optLabel(o); }));
    line('용량', cols.map(function (o, i) { return (recs[i].specs && recs[i].specs.capacity) || '—'; }));
    line('재질', cols.map(function (o, i) { var v = (recs[i].specs && recs[i].specs.material) || ''; return v.length > 12 ? v.slice(0, 12) + '…' : (v || '—'); }));
    line('상품코드', cols.map(function (o) { return o.code || '—'; }));
    line('판매가', cols.map(function (o) {
      return typeof o.price === 'number' ? comma(o.price) : '별도 안내';
    }));
    return { cols: cols, rows: rows };
  }

  /* ── 용도별 추천 카드 (규격 라벨에서 만든다) ── */
  function v2Usage(d) {
    if (!d.options || d.options.length < 2) return [];
    return d.options.slice(0, 3).map(function (o, i) {
      var price = typeof o.price === 'number' ? money(o.price) : '견적';
      return {
        label: optLabel(o),
        sub: (o.size_note && o.size_note !== optLabel(o) ? o.size_note + ' · ' : '') + price,
        i: i,
        icon: i === 0 ? 'user' : (i === 1 ? 'users' : 'building')
      };
    });
  }

  function pdpMascot(text, title) {
    return '<div class="mascot-card">' +
      '<span class="mascot"><img src="' + BRAND.mascotSmall + '" alt="' + esc(BRAND.mascotAlt) + '" width="240" height="240" loading="lazy" decoding="async"></span>' +
      '<div class="mascot-body">' + (title ? '<span class="mascot-name">' + esc(title) + '</span>' : '') +
      '<p>' + text + '</p></div></div>';
  }
  function policyBox(title, body, open) {
    return '<details class="policy-box"' + (open ? ' open' : '') + '><summary>' + esc(title) + '</summary>' +
      '<div class="policy-body">' + body + '</div></details>';
  }
  function v2HiCards(list) {
    var icons = ['layers', 'heat', 'rivet', 'truck'];
    return list.slice(0, 4).map(function (h, i) {
      var t = typeof h === 'string' ? '' : (h.title || '');
      var p = typeof h === 'string' ? h : (h.desc || '');
      return '<li class="hl-card">' +
        '<span class="hl-num" aria-hidden="true">0' + (i + 1) + '</span>' +
        '<span class="hl-ico">' + pdpIcon((h && h.icon) || icons[i % icons.length]) + '</span>' +
        (t ? '<strong>' + esc(t) + '</strong>' : '') + '<p>' + esc(p) + '</p></li>';
    }).join('');
  }
  function v2DetailSections(list, d, it, preset) {
    if (!list || !list.length) return '';
    /* 치수 섹션은 아래 '규격·치수' 도해 카드가 이미 그리므로 중복해서 그리지 않는다 */
    list = list.filter(function (s) { return s && s.kind !== 'dimension'; });
    if (!list.length) return '';
    return list.map(function (s) {
      var body = '';
      if (s.lead) body += '<p class="ds-lead">' + esc(s.lead) + '</p>';
      if (s.body) body += '<p>' + esc(s.body) + '</p>';
      if (s.bullets && s.bullets.length) {
        body += '<ul class="ds-list">' + s.bullets.map(function (b) { return '<li>' + esc(b) + '</li>'; }).join('') + '</ul>';
      }
      if (s.chips_from_specs) {
        var chips = [];
        if (d.specs.material) chips.push(d.specs.material);
        if (d.specs.heat_source && window.GC_V2_ICONS) {
          chips = chips.concat(window.GC_V2_ICONS.heatSourceInfo(d.specs.heat_source).map(function (x) { return x.label; }));
        }
        if (chips.length) body += '<p class="ds-chips">' + chips.map(function (c) { return '<span>' + esc(c) + '</span>'; }).join('') + '</p>';
      }
      if (s.dimension_from_specs && window.GC_V2_DIM) {
        body += '<div class="ds-dim">' + window.GC_V2_DIM.renderDimensionSvg({ name: d.name, specs: d.specs, cat: it.cat, fallback: it.fallback }, {}, { theme: (preset && preset.def.diagram && preset.def.diagram.theme === 'dark') ? 'dark' : 'light' }) + '</div>';
      }
      if (s.images && s.images.length) {
        body += '<div class="ds-imgs">' + s.images.map(function (im) {
          var src = typeof im === 'string' ? im : im.src;
          var alt = typeof im === 'string' ? '' : (im.alt || '');
          if (!src) return '';
          return '<img src="' + esc(imgUrl(src)) + '" alt="' + esc(alt) + '" width="800" height="800" loading="lazy" decoding="async">';
        }).join('') + '</div>';
      }
      if (s.table && s.table.columns && s.table.rows) {
        body += '<div class="compare-wrap"><table class="compare-table"><caption class="sr">' + esc(s.title) + '</caption><thead><tr>' +
          s.table.columns.map(function (c) { return '<th scope="col">' + esc(c) + '</th>'; }).join('') + '</tr></thead><tbody>' +
          s.table.rows.map(function (row) {
            return '<tr>' + row.map(function (c, i) {
              return i === 0 ? '<th scope="row">' + esc(c) + '</th>' : '<td>' + esc(c) + '</td>';
            }).join('') + '</tr>';
          }).join('') + '</tbody></table></div>';
      }
      return '<section class="section ds" id="ds-' + esc(s.id || s.kind) + '">' +
        '<h2 class="sec-title">' + esc(s.title || '') + '</h2>' + body + '</section>';
    }).join('');
  }

  function renderPDP(id) {
    var it = BY_ID[id];
    if (!it) return notFound();
    if (V2.loaded && !V2.itemMap) v2EnsureItemMap();
    if (pdpState.id !== id) pdpState = { id: id, oi: 0, qty: 1, shot: 0 };
    var d = detailFor(it, pdpState.oi);
    if (!d.options.length) d.options = [{ key: 'default', label: '단일 규격', price: null }];
    pdpState.oi = Math.max(0, Math.min(d.options.length - 1, pdpState.oi));
    var op = d.options[pdpState.oi] || d.options[0];
    var rec = d.rec || {};
    var mapRec = v2MapRecOf(it, rec);
    var priced = typeof op.price === 'number';
    var total = priced ? op.price * pdpState.qty : null;
    var quoteMode = !priced || op.inquiry_only;
    var preset = v2PresetOf(rec, it, d);

    /* 슬롯 이미지 */
    var scene = v2SceneFor(mapRec, it);
    var details = v2DetailFor(rec);
    if (!details.length) details = v2DetailFor(mapRec);
    d.options.forEach(function (o) {
      var r = optionDetail(it, o);
      v2DetailFor(r).forEach(function (p) { if (details.indexOf(p) < 0 && details.length < 2) details.push(p); });
    });
    var gallery = v2Gallery(d, it, op, scene, details);
    pdpState.shot = Math.max(0, Math.min(gallery.length - 1, pdpState.shot));
    var shot = gallery[pdpState.shot] || gallery[0];

    /* ① 갤러리 */
    var thumbs = gallery.length > 1 ? '<div class="thumb-row">' + gallery.map(function (g, i) {
      return '<button type="button" class="thumb" data-act="shot" data-i="' + i + '"' +
        (i === pdpState.shot ? ' aria-current="true"' : '') +
        ' aria-label="' + esc(g.cap) + ' 사진 보기">' + photoTag(g.src, '', '', true, '72px') + '</button>';
    }).join('') + '</div>' : '';

    /* ② 배지 */
    var badgeList = v2Badges(d, it, op);
    var badges = badgeList.map(function (b) {
      return '<span class="badge" role="listitem">' + pdpIcon(b.icon) + '<span>' + esc(b.text) + '</span></span>';
    }).join('');

    /* ③ 규격·수량 */
    var opts = d.options.map(function (o, i) {
      var st = typeof o.price === 'number'
        ? (discountRate(o) ? '<small><s>' + money(o.original_price) + '</s> ' + money(o.price) + '</small>' : '<small>' + money(o.price) + '</small>')
        : '<small class="soldout">' + (o.inquiry_only ? '견적' : '별도 안내') + '</small>';
      return '<button type="button" class="opt-chip" data-act="optv" data-i="' + i + '" aria-pressed="' + (i === pdpState.oi) + '">' +
        '<b>' + esc(optLabel(o)) + '</b>' + st + '</button>';
    }).join('');
    var sumText = esc(optLabel(op)) + ' · ' + pdpState.qty + '개';

    /* ④ 가격 박스 */
    var priceBox = priced
      ? '<div class="price-box"><div class="price-head">' +
        (discountRate(op) ? '<span class="price-list">' + money(op.original_price) + '</span><span class="price-rate">' + discountRate(op) + '% 할인</span>' : '') +
        '</div><div class="price-head"><span class="price-sale">' + money(op.price) + '</span>' +
        '<span class="price-unit">/ ' + esc(op.unit || '개') + '</span></div>' +
        '<span class="price-sub">부가세 포함 · 5만원 이상 무료배송 · 5만원 미만 3,500원(택배)</span>' +
        '<span class="price-sub">업소 대량·정기 납품은 별도 견적으로 안내합니다.</span></div>'
      : '<div class="price-box is-quote"><div class="price-head"><span class="price-sale">판매가 별도 안내</span></div>' +
        '<span class="price-sub">규격과 수량을 알려주시면 단가와 납기를 정리해 견적 요청서로 회신드립니다.</span>' +
        '<span class="price-sub">전화 <span class="nowrap">051-892-8930</span> · 평일 <span class="nowrap">08:30–17:30</span></span></div>';

    /* ⑤ CTA (구매 박스) */
    var cta = quoteMode
      ? '<button class="btn btn-bronze" type="button" data-act="bar-quote">견적 요청서</button>'
      : '<button class="btn btn-line" type="button" data-act="bar-cart">장바구니</button>' +
        '<button class="btn btn-bronze" type="button" data-act="bar-buy">바로 구매</button>' +
        '<button class="btn btn-line btn-q" type="button" data-act="bar-quote">견적</button>';

    /* ⑥ 브랜드 배너 */
    var BB = BRAND.key === 'grandcook'
      ? { kicker: 'GRAND COOK · OFFICIAL STORE', head: '매일 쓰는 주방기물의 표준', sub: '규격과 마감을 다시 정리한 그랜드쿡 — 매일의 조리가 편해지도록.' }
      : { kicker: 'GRANDCHEF · SINCE 2001', head: '부산 본사에서 직접 출고합니다', sub: '업소 주방 24년 — 그 현장에서 다듬은 주방기물을 가정까지 보냅니다.' };
    var kpi = v2Kpis(d, it).map(function (k) {
      return '<li><b>' + esc(k.b) + '</b><small>' + esc(k.s) + '</small></li>';
    }).join('');

    /* ⑦ 특장점 + 슬롯 A */
    var hl = v2HiCards(d.highlights);
    var slotA = scene
      ? '<figure class="slot-a"><img src="' + esc(scene) + '" alt="' + esc(d.name + ' 실사용 연출') + '" width="900" height="600" loading="lazy" decoding="async">' +
        '<figcaption class="slot-a-cap"><span class="chip">실사용</span><p>' + esc(optLabel(op)) + ' 기준 연출 컷</p></figcaption></figure>'
      : '';

    /* ⑧ 슬롯 B (디테일) */
    var slotB = details.length
      ? '<section class="section" id="pdp-detail"><div class="sec-head"><h2 class="sec-title">디테일</h2>' +
        '<span class="sec-hint">마감·구조 확대</span></div><div class="slot-b' + (details.length === 1 ? ' is-one' : '') + '">' +
        details.map(function (p, i) {
          return '<figure><img src="' + esc(p) + '" alt="' + esc(d.name + ' 디테일 확대 ' + (i + 1)) + '" width="800" height="800" loading="lazy" decoding="async">' +
            '<figcaption>' + esc(d.name) + ' 디테일 · ' + (rec._img && rec._img.detail_asset && rec._img.detail_asset.detail_point ? rec._img.detail_asset.detail_point : '표면·손잡이 마감') + '</figcaption></figure>';
        }).join('') + '</div></section>'
      : '';

    /* ⑨ 치수 도식 (슬롯 C) */
    var dimProduct = { name: d.name, specs: d.specs, cat: it.cat, fallback: it.fallback };
    var dimModel = window.GC_V2_DIM ? window.GC_V2_DIM.dimensionModel(dimProduct, op) : null;
    var dimInner;
    if (window.GC_V2_DIM && dimModel && dimModel.kind !== 'fallback') {
      dimInner = window.GC_V2_DIM.renderDimensionDiagram(dimProduct, op,
        { theme: preset && preset.def.diagram && preset.def.diagram.theme === 'dark' ? 'dark' : 'light' });
    } else {
      var fbChips = (dimModel && (dimModel.chips || []).concat(dimModel.labels || [])) || [];
      fbChips = fbChips.filter(function (x, i) { return x && fbChips.indexOf(x) === i; }).slice(0, 4);
      dimInner = '<div class="dim-fb"><b>치수 도면 없이 안내합니다</b>' +
        '<p>이 상품은 치수 표기가 없어 규격 표와 상품 정보로 확인해 주세요.</p>' +
        (fbChips.length ? '<p class="dim-fb-chips">' + fbChips.map(function (c) { return '<span>' + esc(c) + '</span>'; }).join('') + '</p>' : '') +
        '</div>';
    }
    var dimBlock = '<div class="sub-title">규격 · 치수</div><div class="dim-card">' + dimInner + '</div>';

    /* ⑩ 사용 열원·재질 (V2 컴포넌트) */
    var heatChips = (window.GC_V2_ICONS && d.specs.heat_source) ? window.GC_V2_ICONS.renderHeatSourceBadges(d.specs.heat_source, { max: 6, size: 'sm' }) : '';
    var matChips = (window.GC_V2_ICONS && d.specs.material) ? window.GC_V2_ICONS.renderMaterialChips(d.specs.material, { max: 3, size: 'sm' }) : '';
    var heatMat = (heatChips || matChips)
      ? '<div class="sub-title">사용 조건</div><div class="hm-grid">' +
        (heatChips ? '<div class="hm-box"><h4>사용 가능 열원</h4><div class="gc-heat is-sm">' + heatChips + '</div></div>' : '') +
        (matChips ? '<div class="hm-box"><h4>재질</h4><div class="gc-mat is-sm">' + matChips + '</div></div>' : '') +
        '</div>' : '';

    /* ⑪ 용도 추천 */
    var uses = v2Usage(d);
    var useBlock = uses.length
      ? '<div class="sub-title">용도별 추천</div><div class="use-grid" role="group" aria-label="용도별 추천 규격">' +
        uses.map(function (u) {
          return '<button type="button" class="use-card" data-act="optv" data-i="' + u.i + '" aria-pressed="' + (u.i === pdpState.oi) + '">' +
            '<span class="use-ico">' + pdpIcon(u.icon) + '</span><b>' + esc(u.label) + '</b><small>' + esc(u.sub) + '</small></button>';
        }).join('') + '</div>'
      : '';

    /* ⑫ 비교표 + 스펙표 */
    var cmp = v2CompareRows(d, it);
    var compare = cmp.cols.length > 1
      ? '<div class="sub-title">규격별 비교</div><div class="compare-wrap"><table class="compare-table"><caption class="sr">규격별 비교</caption>' +
        '<thead><tr><th scope="col"><span class="sr">항목</span></th>' + cmp.cols.map(function (o, i) {
          return '<th scope="col" class="' + (i === pdpState.oi ? 'is-pick' : '') + '">' + esc(optLabel(o)) + '</th>';
        }).join('') + '</tr></thead><tbody>' +
        cmp.rows.map(function (r) {
          return '<tr><th scope="row">' + esc(r[0]) + '</th>' + r[1].map(function (v, i) {
            return '<td class="' + (i === pdpState.oi ? 'is-pick' : '') + '">' + esc(v) + '</td>';
          }).join('') + '</tr>';
        }).join('') + '</tbody></table></div>' +
        (d.options.length > 4 ? '<p class="pnote">규격 ' + d.options.length + '종 가운데 4종만 표시했습니다. 전체는 위 선택 목록에서 고르실 수 있습니다.</p>' : '')
      : '';

    var specRows = [];
    if (d.brand) specRows.push(['브랜드', d.brand]);
    specRows.push(['분류', CAT_LABEL[it.cat] || '']);
    specRows.push(['규격', op.size_note || (op.label === '규격 미표기' ? '단일 규격' : op.label)]);
    specRows.push(['상품코드', op.code || '—']);
    specRows.push(['판매 단위', '1' + (op.unit || '개')]);
    specRows.push(['취급', op.inquiry_only ? '재고 확인 후 발주' : '판매 상품']);
    var sp = d.specs || {};
    if (sp.size) specRows.push(['크기', sp.size]);
    if (sp.capacity) specRows.push(['용량', sp.capacity]);
    if (sp.material) specRows.push(['재질', sp.material]);
    if (sp.heat_source) specRows.push(['사용 열원', sp.heat_source]);
    if (sp.origin) specRows.push(['제조국', sp.origin]);
    var specTable = '<div class="sub-title">제품 정보</div><table class="spec-table"><caption class="sr">상품 정보</caption><tbody>' +
      specRows.map(function (r) {
        return '<tr><th scope="row">' + esc(r[0]) + '</th><td>' + esc(r[1]) + '</td></tr>';
      }).join('') + '</tbody></table>' +
      '<p class="table-note">표시되지 않은 재질·원산지 정보는 확인되지 않아 비워 두었습니다. 정확한 수치는 담당자에게 확인해 주세요.</p>';

    /* ⑬ 주의사항 + 관리 */
    var careBlock = '<h2 class="sec-title">사용 시 주의사항</h2>' +
      '<ul class="caution-list">' + d.caution.map(function (c) { return '<li>' + esc(c) + '</li>'; }).join('') + '</ul>' +
      policyBox('세척 · 보관 요령', rec.care || ('<p>사용 후 중성세제로 씻고 물기를 완전히 말린 뒤 보관해 주세요. 겹쳐 보관할 때는 젖은 상태로 두지 마세요.</p><p>제품에 동봉된 설명서가 우선합니다.</p>'), true) +
      pdpMascot('주방 도구는 씻고 말리는 것만으로도 수명이 크게 달라집니다.', BRAND.mascotName + '의 관리 팁');

    /* ⑭ 배송 3단계 + 정책 */
    var shipRows = d.policy.rows.map(function (r) { return '<p><b>' + esc(r[0]) + '</b> ' + esc(r[1]) + '</p>'; }).join('');
    var returnBody = '<p>수령 후 7일 이내에 신청하실 수 있으며, 미사용·포장 훼손이 없어야 합니다.</p>' +
      '<p>상품 불량·오배송은 왕복 배송비를 저희가 부담합니다. 업소용 대형 품목은 설치·사용 흔적이 있으면 반품이 제한될 수 있습니다.</p>' +
      '<p>문의 051-892-8930 · ' + BRAND.email + '</p>';
    var b2bBody = '<p>' + esc(SHOP.orderNote) + '</p><p>품목과 수량을 메일로 보내 주시면 영업일 기준으로 회신드립니다.</p>';
    var STEPS = [
      { icon: 'clock', b: '평일 오후 2시 이전 주문·견적', s: '전화·온라인 접수 모두 해당' },
      { icon: 'box', b: '부산 본사 물류 출고', s: '출고 전 규격·수량 검수' },
      { icon: 'truck', b: '익일 도착 · B2B 세금계산서', s: '부울경 화물 직배송' }
    ];
    var shipBlock = '<div class="sec-head"><h2 class="sec-title">배송 · 교환 안내</h2><span class="sec-hint">평일 오후 2시 기준</span></div>' +
      '<ol class="ship-steps">' + STEPS.map(function (s, i) {
        return '<li class="ship-step"><span class="ship-ico" aria-hidden="true">' + pdpIcon(s.icon) + '</span>' +
          '<span class="ship-txt"><em>STEP ' + (i + 1) + '</em><b>' + esc(s.b) + '</b><small>' + esc(s.s) + '</small></span>' +
          (i < STEPS.length - 1 ? pdpIcon('chev', 'ship-arrow') : '') + '</li>';
      }).join('') + '</ol>' +
      policyBox(d.policy.title || '배송 안내', shipRows, true) +
      policyBox('교환 · 환불 안내', returnBody, false) +
      policyBox('B2B 대량 · 정기 납품', b2bBody, false) +
      pdpMascot('전화 051-892-8930 · 평일 08:30–17:30<br>' + esc(BRAND.email), BRAND.mascotName + '에게 문의');

    /* ⑮ 스토리·FAQ·상세 섹션 */
    var story = (rec.story_blocks && rec.story_blocks.length)
      ? '<section class="section" id="pdp-story"><h2 class="sec-title">이 제품 이야기</h2>' + rec.story_blocks.slice(0, 6).map(function (s) {
        var img = s.image && (/^https?:/.test(s.image) || V2.product[s.image] || s.image === rec.img)
          ? '<img class="story-img" src="' + esc(imgUrl(s.image)) + '" alt="' + esc(s.title || '') + '" width="800" height="800" loading="lazy" decoding="async">' : '';
        return '<div class="story' + (img ? ' has-img align-' + (s.align || 'right') : '') + '">' + img +
          '<div><h3>' + esc(s.title || '') + '</h3><p>' + esc(s.body || '') + '</p></div></div>';
      }).join('') + '</section>' : '';
    var faq = (rec.faq && rec.faq.length)
      ? '<section class="section" id="pdp-faq"><h2 class="sec-title">자주 묻는 질문</h2>' + rec.faq.slice(0, 10).map(function (f) {
        return '<details class="policy-box faq"><summary>' + esc(f.q) + '</summary><div class="policy-body"><p>' + esc(f.a) + '</p></div></details>';
      }).join('') + '</section>' : '';
    var usageTags = (rec.usage_tags && rec.usage_tags.length)
      ? '<p class="usage-tags">' + rec.usage_tags.slice(0, 8).map(function (t) { return '<span>' + esc(t) + '</span>'; }).join('') + '</p>' : '';

    /* ⑯ 관련 상품 */
    var related = ITEMS.filter(function (x) {
      return x.id !== it.id && x.cat === it.cat && (x.brand === it.brand || x.series);
    }).slice(0, 4);
    if (related.length < 4) {
      ITEMS.filter(function (x) { return x.id !== it.id && x.cat === it.cat; })
        .slice(0, 4 - related.length)
        .forEach(function (x) { if (related.indexOf(x) < 0) related.push(x); });
    }
    var relatedBlock = related.length
      ? '<section class="section section--last" id="pdp-related"><h2 class="sec-title">함께 보는 상품</h2>' +
        '<div class="pgrid pgrid-4">' + related.map(productCard).join('') + '</div></section>' : '';

    /* ⑰ 섹션 순서 (프리셋 section_order 반영, 없는 키는 기본 순서) */
    var blocks = {
      highlights: '<section class="section" id="pdp-highlights"><div class="sec-head"><h2 class="sec-title">제품 특장점</h2>' +
        '<span class="sec-hint">' + Math.min(4, d.highlights.length) + '가지</span></div>' +
        '<ul class="hl-list">' + hl + '</ul>' + slotA + '</section>',
      dimension: '<section class="section" id="pdp-dim">' + dimBlock + '</section>',
      usage: useBlock ? '<section class="section" id="pdp-usage">' + useBlock + '</section>' : '',
      specs: '<section class="section" id="pdp-specs">' +
        '<h2 class="sec-title">상세 스펙 · 재질</h2>' + compare + heatMat + specTable + '</section>',
      detail_extra: v2DetailSections(rec.detail_sections, d, it, preset),
      story: story,
      care: '<section class="section" id="pdp-care">' + careBlock + '</section>',
      faq: faq,
      shipping: '<section class="section" id="pdp-shipping">' + shipBlock + '</section>',
      related: relatedBlock
    };
    /* 탭(상품정보·특장점·규격·치수·배송·교환)의 순서와 본문이 어긋나지 않도록
       프리셋의 section_order 는 팔레트·도해 테마에만 쓰고, 본문은 정본 순서로 둔다. */
    var canonical = ['highlights', 'detail_extra', 'dimension', 'usage', 'specs', 'story', 'care', 'faq', 'shipping', 'related'];
    var seq = [];
    canonical.forEach(function (k) { if (blocks[k] && seq.indexOf(k) < 0) seq.push(k); });
    var body = seq.map(function (k) { return blocks[k]; }).join('');

    var specAnchor = blocks.dimension ? 'pdp-dim' : 'pdp-specs';
    var tabBtn = function (target, label) {
      return '<button type="button" class="pdp-tab" data-act="tab" data-target="' + target + '">' + label + '</button>';
    };

    return '<div class="wrap crumbs"><a href="#/">홈</a><span>/</span>' +
        '<a href="#/c/' + it.cat + '">' + esc(CAT_LABEL[it.cat] || '상품') + '</a><span>/</span><span>' + esc(d.name) + '</span></div>' +

      '<div class="page-wrap pdp-page"' + v2StyleAttr(preset) + '>' +
        '<nav class="pdp-tabs" aria-label="상품 정보 목차">' +
          tabBtn('pdp-info', '상품정보') + tabBtn('pdp-highlights', '특장점') +
          tabBtn(specAnchor, '규격·치수') + tabBtn('pdp-shipping', '배송·교환') +
        '</nav>' +

        '<section class="pdp-hero" id="pdp-info" aria-labelledby="pdpTitle">' +
          '<div class="hero-media">' +
            '<div class="gallery">' +
              '<button type="button" class="main-photo" data-act="zoom" aria-label="사진 크게 보기">' +
                photoTag(shot.src, d.name + ' — ' + shot.cap, '', false, '(max-width: 760px) 100vw, 520px') +
                '<span class="photo-count">' + (pdpState.shot + 1) + ' / ' + gallery.length + '</span>' +
              '</button>' +
              '<div class="gallery-cap"><b>' + esc(shot.cap) + '</b><span>' + esc(shot.tag) + '</span></div>' +
              thumbs +
            '</div>' +
          '</div>' +

          '<div class="hero-buy">' +
            (d.brand ? '<p class="brand-label"><a href="#/c/' + it.cat + '?brand=' + encodeURIComponent(d.brand) + '">' + esc(d.brand) + '</a></p>' : '') +
            '<h1 class="prod-title" id="pdpTitle">' + esc(d.name) + '</h1>' +
            (d.subtitle ? '<p class="tagline">' + esc(d.subtitle) + '</p>' : '') +
            usageTags +
            '<div class="badge-row" style="--bc:' + Math.max(3, Math.min(5, badgeList.length)) + '" role="list">' + badges + '</div>' +
            priceBox +
            '<div class="trust-strip">' + pdpIcon('building') +
              '<span>' + (BRAND.key === 'grandcook' ? '그랜드쿡 공식몰 · 매일 쓰는 주방기물의 표준' : '2001년부터 부산 본사 직접 출고') + '</span></div>' +

            '<div class="opt-block">' +
              '<div class="sec-head"><h2 class="sec-title">규격 · 구성 선택</h2>' +
                '<span class="sec-hint">' + d.options.length + '종</span></div>' +
              '<div class="option-grid" role="group" aria-label="규격 선택">' + opts + '</div>' +
              '<div class="opt-row"><span class="qty-label">수량</span>' +
                '<div class="qty">' +
                  '<button type="button" data-act="qty" data-d="-1" aria-label="수량 줄이기">−</button>' +
                  '<input type="number" id="pdpQty" name="qty" value="' + pdpState.qty + '" min="1" max="99" inputmode="numeric" aria-label="수량">' +
                  '<button type="button" data-act="qty" data-d="1" aria-label="수량 늘리기">+</button>' +
                '</div>' +
              '</div>' +
              '<p class="opt-note" id="pdpNote">' + esc(optLabel(op)) + (op.size_note && op.size_note !== optLabel(op) ? ' · ' + esc(op.size_note) : '') + '</p>' +
              '<p class="sel-summary" aria-live="polite"><span>' + sumText + '</span><b id="pdpTotal">' + (priced ? money(total) : '견적 안내') + '</b></p>' +
              '<div class="buy-cta" role="group" aria-label="구매·견적">' + cta + '</div>' +
            '</div>' +
            pdpMascot('규격과 수량을 알려주시면 단가와 납기를 확인해 안내드립니다.', BRAND.mascotName + ' 고른 상품') +
          '</div>' +
        '</section>' +

        '<section class="brand-banner" aria-label="브랜드 안내">' +
          '<div class="bb-inner">' +
            '<div class="bb-top"><span class="bb-badge"><img src="' + BRAND.mascotSmall + '" alt="" width="24" height="24" loading="lazy" decoding="async"><b>' + esc(BRAND.mascotName) + '</b></span>' +
              '<span class="bb-kicker">' + esc(BB.kicker) + '</span></div>' +
            '<h2 class="bb-head">' + esc(BB.head) + '</h2>' +
            '<p class="bb-sub">' + esc(BB.sub) + '</p>' +
            '<ul class="kpi-row">' + kpi + '</ul>' +
          '</div>' +
        '</section>' +

        slotB + body +

        '<div class="bottom-bar" role="group" aria-label="구매 동작">' +
          '<div class="bar-sum"><span>' + sumText + '</span><b>' + (priced ? money(total) : '견적 안내') + '</b></div>' +
          '<div class="bar-btns">' + cta + '</div>' +
        '</div>' +
      '</div>';
  }

  /* 스티키 탭·하단 바 상태 (PDP 렌더 뒤 1회 호출) */
  function pdpBind() {
    try {
      var head = $('#shopHeader');
      var tabs = $('.pdp-tabs');
      var style = document.documentElement.style;
      if (style && style.setProperty) {
        style.setProperty('--head-h', ((head && head.offsetHeight) || 0) + 'px');
        style.setProperty('--pdp-tab-h', ((tabs && tabs.offsetHeight) || 0) + 'px');
      }
      pdpScroll();
    } catch (e) { /* 브라우저 밖(점검 스크립트)에서는 무시 */ }
  }
  function pdpScroll() {
    if (!document.body || !document.body.classList || !document.body.classList.contains('on-pdp')) return;
    if (typeof getComputedStyle !== 'function') return;
    var y = window.scrollY || 0;
    document.body.classList.toggle('bar-on', y > 240);
    var tabs = $$('.pdp-tab');
    if (!tabs.length) return;
    var probe = (parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--head-h')) || 0) +
      (parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--pdp-tab-h')) || 0) + 24;
    var ids = tabs.map(function (t) { return t.dataset.target; });
    var cur = ids[0], best = -1e9;
    ids.forEach(function (id) {
      var el = document.getElementById(id);
      if (!el) return;
      var top = el.getBoundingClientRect().top;
      if (top - probe <= 0 && top > best) { best = top; cur = id; }
    });
    tabs.forEach(function (t) { t.setAttribute('aria-current', t.dataset.target === cur ? 'true' : 'false'); });
  }

  function notFound() {
    return '<div class="page"><div class="wrap"><div class="empty"><h3>페이지를 찾을 수 없습니다</h3>' +
      '<p>주소가 바뀌었거나 없는 상품입니다. 상품 목록에서 다시 찾아보세요.</p>' +
      '<div class="empty-actions"><a class="btn btn-dark" href="#/">홈으로</a>' +
      '<a class="btn btn-line" href="#/c/all">전체 상품</a></div></div></div></div>';
  }

  /* ── 장바구니 ─────────────────────────────────────────── */
  var cart = readJSON(CART_KEY, []).filter(function (l) {
    var it = BY_ID[l.id];
    return it && it.options.some(function (o) { return o.key === l.okey; }) && l.qty > 0;
  });
  var orders = readJSON(ORDER_KEY, []);
  var savedForm = readJSON(FORM_KEY, {});
  var shipMethod = savedForm.ship === 'parcel' ? 'parcel' : 'direct';

  function optOf(it, key) {
    for (var i = 0; i < it.options.length; i++) if (it.options[i].key === key) return it.options[i];
    return it.options[0];
  }
  function cartLines() {
    return cart.map(function (l) {
      var it = BY_ID[l.id];
      var o = optOf(it, l.okey);
      return {
        key: l.id + '::' + l.okey, id: l.id, okey: l.okey, qty: l.qty,
        item: it, option: o, price: typeof o.price === 'number' ? o.price : null,
        original: (typeof o.price === 'number' && typeof o.original_price === 'number' && o.original_price > o.price) ? o.original_price : null
      };
    });
  }
  function cartCount() { return cart.reduce(function (s, l) { return s + l.qty; }, 0); }
  function cartSubtotal() {
    return cartLines().reduce(function (s, l) { return s + (l.price ? l.price * l.qty : 0); }, 0);
  }
  /* 정가 기준 합계 — 할인 금액을 보여 줄 때 쓴다 */
  function cartListSubtotal() {
    return cartLines().reduce(function (s, l) {
      return s + ((l.original || l.price || 0) * l.qty);
    }, 0);
  }
  function cartDiscount() {
    var diff = cartListSubtotal() - cartSubtotal();
    return diff > 0 ? diff : 0;
  }
  function cartHasPrice() { return cartLines().some(function (l) { return l.price !== null; }); }
  function shipFee(sub, m) {
    if (!cartHasPrice()) return 0;
    var cfg = SHOP.shipping[m] || SHOP.shipping.direct;
    return sub >= SHOP.shipping.freeOver ? 0 : cfg.fee;
  }
  function saveCart() { writeJSON(CART_KEY, cart); syncCartUI(); }

  function syncCartUI() {
    var n = cartCount();
    var el = $('#cartCount');
    if (el) { el.textContent = n; el.dataset.empty = n === 0 ? 'true' : 'false'; }
    var bar = $('#cartBar');
    if (bar) {
      var show = n > 0 && !/^#\/(cart|checkout|complete)/.test(location.hash) && !/^#\/(p|product)\//.test(location.hash);
      bar.hidden = !show;
      var bc = $('#barCount'), bt = $('#barTotal');
      if (bc) bc.textContent = n;
      if (bt) {
        var sub = cartSubtotal();
        bt.textContent = cartHasPrice() ? money(sub) : '판매가 별도 안내';
      }
    }
  }

  function renderCart() {
    var lines = cartLines();
    if (!lines.length) {
      return '<div class="page"><div class="wrap">' +
        '<div class="page-head"><div><h1>장바구니</h1><p>담은 상품이 없습니다.</p></div></div>' +
        '<div class="empty">' +
          '<img class="empty-mascot" src="' + BRAND.mascotSmall + '" alt="' + esc(BRAND.mascotAlt) + '" width="240" height="300" loading="lazy" decoding="async">' +
          '<h3>장바구니가 비어 있습니다</h3>' +
          '<p>필요한 품목을 담아 두시면 한 번에 견적을 요청하실 수 있습니다.</p>' +
          '<div class="empty-actions"><a class="btn btn-dark" href="#/c/all">상품 둘러보기</a>' +
          '<a class="btn btn-line" href="#/guide?sec=b2b">납품 문의</a></div>' +
        '</div></div></div>';
    }
    var hasPrice = cartHasPrice();
    var sub = cartSubtotal();
    var fee = shipFee(sub, shipMethod);
    var listSub = cartListSubtotal();
    var discount = cartDiscount();
    var items = lines.map(function (l) {
      return '<div class="cart-item">' +
        '<a class="ci-img" href="#/p/' + l.id + '">' + photoTag(itemPhoto(l.item), l.item.name, '', true, '86px') + '</a>' +
        '<div class="ci-main">' +
          '<p class="ci-sub">' + (brandLabel(l.item.brand) ? esc(brandLabel(l.item.brand)) + ' · ' : '') + esc(CAT_LABEL[l.item.cat] || '') + '</p>' +
          '<p class="ci-name"><a href="#/p/' + l.id + '">' + esc(l.item.name) + '</a></p>' +
          '<p class="ci-opt">' + esc(optLabel(l.option)) + (l.option.code ? ' · ' + esc(l.option.code) : '') +
            (l.option.inquiry_only ? ' · 재고 확인 후 발주' : '') + '</p>' +
          '<div class="ci-tools">' +
            '<div class="qty">' +
              '<button type="button" data-act="cqty" data-key="' + l.key + '" data-d="-1" aria-label="수량 줄이기">−</button>' +
              '<input type="number" value="' + l.qty + '" min="1" max="99" data-act="cqtyin" data-key="' + l.key + '" aria-label="수량">' +
              '<button type="button" data-act="cqty" data-key="' + l.key + '" data-d="1" aria-label="수량 늘리기">+</button>' +
            '</div>' +
            '<button class="ci-remove" type="button" data-act="remove" data-key="' + l.key + '">삭제</button>' +
          '</div>' +
        '</div>' +
        '<div class="ci-price">' + (l.price !== null
          ? money(l.price * l.qty) + '<small>' + (l.original ? '<s>' + money(l.original * l.qty) + '</s> ' : '') + money(l.price) + ' × ' + l.qty + '</small>'
          : '별도 안내') + '</div>' +
      '</div>';
    }).join('');

    return '<div class="page"><div class="wrap">' +
      '<div class="page-head"><div><h1>장바구니</h1><p>담은 상품 ' + lines.length + '종 · 총 ' + cartCount() + '개</p></div>' +
        '<div class="steps"><b>01 장바구니</b><i>›</i><span>02 요청서</span><i>›</i><span>03 접수</span></div></div>' +
      '<div class="cart-layout">' +
        '<div class="panel">' +
          '<div class="panel-head"><h2>담은 상품</h2><span>수량을 바꾸면 합계가 바로 반영됩니다</span></div>' +
          items +
          '<div class="cart-foot"><span>배송비는 요청서에서 배송 방법을 고르면 확정됩니다.</span>' +
            '<button type="button" data-act="clear">장바구니 비우기</button></div>' +
        '</div>' +
        '<aside class="summary"><div class="panel">' +
          '<div class="panel-head"><h2>' + (hasPrice ? '결제 예정 금액' : '금액 안내') + '</h2></div>' +
          '<div class="panel-body">' +
            (hasPrice
              ? (discount
                  ? '<div class="sum-line"><span>정가 합계</span><b><s>' + money(listSub) + '</s></b></div>' +
                    '<div class="sum-line"><span>할인 금액</span><b class="off">-' + money(discount) + '</b></div>'
                  : '') +
                '<div class="sum-line"><span>상품 합계</span><b>' + money(sub) + '</b></div>' +
                '<div class="sum-line"><span>배송비</span><b>' + (fee === 0 ? '<span class="free">무료</span>' : money(fee)) + '</b></div>' +
                '<div class="sum-total"><span>합계</span><strong>' + money(sub + fee) + '</strong></div>' +
                '<p class="sum-note">' + money(SHOP.shipping.freeOver) + ' 이상 주문 시 배송비가 무료입니다.</p>'
              : '<div class="sum-line"><span>담은 상품</span><b>' + cartCount() + '개</b></div>' +
                '<div class="sum-line"><span>판매가</span><b>규격·수량 확인 후 안내</b></div>' +
                '<p class="sum-note">요청서를 보내 주시면 담당자가 단가와 납기를 확인해 회신드립니다. 세금계산서 발행도 함께 처리합니다.</p>') +
            '<a class="btn btn-dark btn-block" href="#/checkout">' + (hasPrice ? '주문서 작성' : '견적 요청서 작성') + '</a>' +
            '<a class="btn btn-line btn-block" href="#/c/all" style="margin-top:8px">계속 쇼핑</a>' +
          '</div>' +
        '</div></aside>' +
      '</div></div></div>';
  }

  /* ── 요청서(주문서) ───────────────────────────────────── */
  function renderCheckout() {
    var lines = cartLines();
    if (!lines.length) {
      return '<div class="page"><div class="wrap"><div class="empty"><h3>요청할 상품이 없습니다</h3>' +
        '<p>장바구니에 상품을 담은 뒤 요청서를 작성해 주세요.</p>' +
        '<div class="empty-actions"><a class="btn btn-dark" href="#/c/all">상품 보기</a></div></div></div></div>';
    }
    var f = savedForm;
    var hasPrice = cartHasPrice();
    var sub = cartSubtotal();
    var fee = shipFee(sub, shipMethod);
    var method = f.pay || 'card';
    var items = lines.map(function (l) {
      return '<div class="sum-item"><span>' + esc(l.item.name) + '<br><span class="muted">' + esc(l.option.label) + ' × ' + l.qty + '</span></span>' +
        '<b>' + (l.price !== null ? (l.original ? '<s class="price-was">' + money(l.original * l.qty) + '</s> ' : '') + money(l.price * l.qty) : '별도') + '</b></div>';
    }).join('');
    var listSub = cartListSubtotal();
    var discount = cartDiscount();

    return '<div class="page"><div class="wrap">' +
      '<div class="page-head"><div><h1>' + (hasPrice ? '주문서 작성' : '주문·견적 요청서') + '</h1>' +
        '<p>' + (hasPrice ? '배송지와 결제 수단을 확인해 주세요.' : '담당자가 규격·수량을 확인한 뒤 단가와 납기를 안내드립니다.') + '</p></div>' +
        '<div class="steps"><span>01 장바구니</span><i>›</i><b>02 요청서</b><i>›</i><span>03 접수</span></div></div>' +
      '<div class="co-layout">' +
        '<form class="panel" id="checkoutForm" novalidate>' +
          '<div class="form-sec"><h2><span class="num">01</span>주문자 정보</h2>' +
            '<div class="fgrid">' +
              fld('name', '담당자 이름', 'text', f.name, true, '홍길동') +
              fld('phone', '연락처', 'tel', f.phone, true, '010-0000-0000') +
              fld('email', '이메일', 'email', f.email, false, 'order@example.com', true) +
              fld('company', '업체명 (업소·사업자)', 'text', f.company, false, '예: (주)그랑푸드', true) +
            '</div>' +
          '</div>' +
          '<div class="form-sec"><h2><span class="num">02</span>받으실 곳 <span class="must">필수</span></h2>' +
            '<label class="agree" style="margin-bottom:12px"><input type="checkbox" id="sameAs"' + (f.sameAs ? ' checked' : '') + '><span>주문자와 동일 (이름·연락처를 그대로 사용)</span></label>' +
            '<div class="fgrid">' +
              fld('rname', '받는 분', 'text', f.rname, true, '홍길동') +
              fld('rphone', '받는 분 연락처', 'tel', f.rphone, true, '010-0000-0000') +
              '<div class="field full"><label for="zip">우편번호</label><input type="text" id="zip" name="zip" value="' + esc(f.zip || '') + '" inputmode="numeric" placeholder="46700" autocomplete="postal-code"></div>' +
              fld('addr', '주소', 'text', f.addr, true, '부산광역시 강서구 평강로345번길 45', false, 'full') +
              fld('addr2', '상세주소', 'text', f.addr2, false, '동·호수', true, 'full') +
              '<div class="field full"><label for="memo">배송 요청사항</label><textarea id="memo" name="memo" rows="2" placeholder="예: 오전 중 배송, 경비실에 맡겨 주세요">' + esc(f.memo || '') + '</textarea></div>' +
            '</div>' +
          '</div>' +
          '<div class="form-sec"><h2><span class="num">03</span>배송 방법</h2>' +
            '<div class="choices" role="radiogroup" aria-label="배송 방법">' +
              pick('ship', 'direct', '부울경 화물 직배송', '부산·울산·경남 · 화물 배송', shipMethod === 'direct') +
              pick('ship', 'parcel', '전국 택배', '그 외 지역 · 5만원 이상 무료', shipMethod === 'parcel') +
            '</div>' +
          '</div>' +
          '<div class="form-sec"><h2><span class="num">04</span>납기·요청 사항</h2>' +
            '<div class="fgrid">' +
              '<div class="field"><label for="due">희망 납기</label><input type="date" id="due" name="due" value="' + esc(f.due || '') + '"></div>' +
              '<div class="field"><label for="bizNo">사업자등록번호 (세금계산서)</label><input type="text" id="bizNo" name="bizNo" value="' + esc(f.bizNo || '') + '" placeholder="605-81-47231" inputmode="numeric"></div>' +
              '<div class="field full"><label for="reqMemo">요청 사항</label><textarea id="reqMemo" name="reqMemo" rows="3" placeholder="규격 확인, 정기납품 주기, 현장 납품 시간 등">' + esc(f.reqMemo || '') + '</textarea></div>' +
            '</div>' +
          '</div>' +
          (hasPrice
            ? '<div class="form-sec"><h2><span class="num">05</span>결제 수단</h2>' +
              '<div class="choices" role="radiogroup" aria-label="결제 수단">' +
                pick('pay', 'card', '신용카드', '국내 모든 카드 · PG 연동 준비 중', method === 'card') +
                pick('pay', 'easy', '간편결제', '카카오페이 · 네이버페이 · 토스페이', method === 'easy') +
                pick('pay', 'bank', '무통장입금', '입금 확인 후 발송 · 세금계산서 발행', method === 'bank') +
              '</div>' +
              '<p class="pay-note"><b>결제 안내</b> — 카드·간편결제는 PG 연동 준비 중입니다. 지금은 주문서가 접수되고 담당자가 입금·결제 방법을 안내드립니다.</p></div>'
            : '') +
          '<div class="form-sec"><label class="agree"><input type="checkbox" id="agree"' + (f.agree ? ' checked' : '') + '>' +
            '<span>' + (hasPrice ? '주문 내용과 결제 조건을 확인했습니다.' : '요청 내용을 확인했으며, 담당자가 단가·납기를 회신하면 다시 확정하겠습니다.') +
            ' <em>(필수)</em></span></label></div>' +
        '</form>' +
        '<aside class="summary"><div class="panel">' +
          '<div class="panel-head"><h2>요청 요약</h2><a href="#/cart" class="edit-link">수정</a></div>' +
          '<div class="panel-body">' +
            '<div class="sum-items">' + items + '</div>' +
            (hasPrice
              ? (discount
                  ? '<div class="sum-line"><span>정가 합계</span><b><s>' + money(listSub) + '</s></b></div>' +
                    '<div class="sum-line"><span>할인 금액</span><b class="off">-' + money(discount) + '</b></div>'
                  : '') +
                '<div class="sum-line"><span>상품 합계</span><b>' + money(sub) + '</b></div>' +
                '<div class="sum-line"><span>배송비 <span class="muted" id="feeMode">(' + (shipMethod === 'direct' ? '직배송' : '택배') + ')</span></span><b id="coFee">' + (fee === 0 ? '<span class="free">무료</span>' : money(fee)) + '</b></div>' + +
                '<div class="sum-total"><span>결제 예정 금액</span><strong id="coTotal">' + money(sub + fee) + '</strong></div>'
              : '<div class="sum-line"><span>담은 상품</span><b>' + cartCount() + '개</b></div>' +
                '<div class="sum-total"><span>금액</span><strong class="quote-total">규격·수량 확인 후 안내</strong></div>') +
            '<button type="button" class="btn btn-bronze btn-block" id="payBtn" style="margin-top:16px" data-act="pay">' +
              (hasPrice ? '주문하기' : '요청서 보내기') + '</button>' +
            '<p class="co-aside-note">' + SHOP.orderNote + '</p>' +
          '</div>' +
        '</div></aside>' +
      '</div></div></div>';
  }

  function fld(name, label, type, value, required, ph, full, cls) {
    return '<div class="field ' + (cls || '') + (full ? ' full' : '') + '" data-field="' + name + '">' +
      '<label for="' + name + '">' + label + (required ? ' <em>*</em>' : '') + '</label>' +
      '<input type="' + type + '" id="' + name + '" name="' + name + '" value="' + esc(value || '') + '" placeholder="' + esc(ph || '') + '"' + (required ? ' required' : '') + '>' +
      '<span class="err"></span></div>';
  }
  function pick(group, value, title, desc, checked) {
    return '<label class="choice"><input type="radio" name="' + group + '" value="' + value + '"' + (checked ? ' checked' : '') + '>' +
      '<span class="choice-txt"><strong>' + title + '</strong><span>' + desc + '</span></span></label>';
  }

  /* ── 접수 완료 · 주문내역 ─────────────────────────────── */
  function brandOrderNo() {
    var d = new Date();
    var pre = (BRAND.key === 'grandcook') ? 'GK' : 'GC';
    return pre + pad(d.getFullYear() % 100, 2) + pad(d.getMonth() + 1, 2) + pad(d.getDate(), 2) + '-' + pad(Math.floor(Math.random() * 9000) + 1000, 4);
  }
  function dateStr(iso) {
    var d = new Date(iso);
    return d.getFullYear() + '.' + pad(d.getMonth() + 1, 2) + '.' + pad(d.getDate(), 2) + ' ' + pad(d.getHours(), 2) + ':' + pad(d.getMinutes(), 2);
  }

  function renderComplete(no) {
    var o = null;
    orders.forEach(function (x) { if (x.no === no) o = x; });
    if (!o) return notFound();
    var items = o.items.map(function (l) {
      return '<div class="done-item">' + photoTag(l.img || 'assets/products/cat-01-pot.jpg', '', '', true, '52px') +
        '<div class="n"><b>' + esc(l.name) + '</b><span>' + esc(l.option) + ' × ' + l.qty + '</span></div>' +
        '<span class="p">' + (l.price !== null ? money(l.price * l.qty) : '별도 안내') + '</span></div>';
    }).join('');

    return '<div class="page"><div class="wrap">' +
      '<div class="done-sheet">' +
        '<div class="sheet-head">' +
          '<p class="sheet-brand">' + esc(BRAND.name) + ' <span>' + esc(BRAND.nameEn) + '</span></p>' +
          '<h1>' + (o.priced ? '주문서가 접수되었습니다' : '요청서가 접수되었습니다') + '</h1>' +
          '<p class="sheet-lead">' + (o.priced
            ? '결제 수단 확인 후 담당자가 연락드립니다.'
            : '담당자가 규격·수량을 확인한 뒤 단가와 납기를 회신드립니다.') + '</p>' +
        '</div>' +
        '<div class="sheet-no"><span>접수번호</span><b>' + esc(o.no) + '</b><i>' + dateStr(o.at) + '</i></div>' +
        '<dl class="sheet-grid">' +
          '<div><dt>담당자</dt><dd>' + esc(o.customer.name) + ' · ' + esc(o.customer.phone) + '</dd></div>' +
          '<div><dt>업체명</dt><dd>' + esc(o.customer.company || '—') + '</dd></div>' +
          '<div><dt>받는 분</dt><dd>' + esc(o.customer.rname) + ' · ' + esc(o.customer.rphone) + '</dd></div>' +
          '<div><dt>배송 방법</dt><dd>' + esc(o.shipLabel) + '</dd></div>' +
          '<div class="wide"><dt>주소</dt><dd>' + esc((o.customer.zip ? '(' + o.customer.zip + ') ' : '') + o.customer.addr + ' ' + (o.customer.addr2 || '')) + '</dd></div>' +
          (o.customer.due ? '<div><dt>희망 납기</dt><dd>' + esc(o.customer.due) + '</dd></div>' : '') +
          '<div class="wide"><dt>계산</dt><dd>' + esc(o.priced ? o.payLabel : '견적 후 확정') + '</dd></div>' +
        '</dl>' +
        '<div class="done-items">' + items + '</div>' +
        (o.priced
          ? '<div class="sum-line"><span>상품 합계</span><b>' + money(o.subtotal) + '</b></div>' +
            '<div class="sum-line"><span>배송비</span><b>' + (o.fee === 0 ? '무료' : money(o.fee)) + '</b></div>' +
            '<div class="sum-total"><span>결제 예정 금액</span><strong>' + money(o.total) + '</strong></div>'
          : '<div class="sum-total"><span>금액</span><strong class="quote-total">규격·수량 확인 후 안내</strong></div>') +
        '<p class="sheet-note">' + (o.priced
          ? '표시 금액은 접수 시점 기준입니다. 실제 결제는 담당자 확인 후 진행됩니다.'
          : SHOP.orderNote) + '</p>' +
        '<div class="sheet-foot"><p>' + esc(SHOP.company.name) + ' · ' + esc(SHOP.company.tel) + ' · ' + BRAND.email + '</p></div>' +
      '</div>' +
      '<div class="done-actions no-print">' +
        '<button class="btn btn-dark" type="button" data-act="print">요청서 인쇄 (A4)</button>' +
        '<a class="btn btn-line" href="#/orders">접수 내역</a>' +
        '<a class="btn btn-line" href="#/c/all">계속 쇼핑</a>' +
      '</div></div></div>';
  }

  function renderOrders() {
    if (!orders.length) {
      return '<div class="page"><div class="wrap"><div class="page-head"><div><h1>주문·요청 내역</h1><p>이 브라우저에 저장된 내역입니다.</p></div></div>' +
        '<div class="empty"><h3>아직 내역이 없습니다</h3><p>상품을 담고 요청서를 보내면 여기에 저장됩니다.</p>' +
        '<div class="empty-actions"><a class="btn btn-dark" href="#/c/all">상품 보기</a></div></div></div></div>';
    }
    var list = orders.slice().reverse().map(function (o) {
      var lines = o.items.map(function (l) {
        return '<div class="order-line"><span>' + esc(l.name) + ' · ' + esc(l.option) + ' × ' + l.qty + '</span><b>' +
          (l.price !== null ? money(l.price * l.qty) : '별도') + '</b></div>';
      }).join('');
      return '<div class="order-card">' +
        '<div class="order-top"><span class="no">' + esc(o.no) + '</span><span class="date">' + dateStr(o.at) + '</span>' +
          '<span class="status">' + (o.priced ? '주문 접수' : '견적 요청 접수') + '</span></div>' +
        '<div class="order-body">' + lines +
          '<div class="order-line total"><span>' + esc(o.customer.rname) + ' · ' + esc(o.shipLabel) + '</span><b>' +
            (o.priced ? money(o.total) : '견적 안내') + '</b></div>' +
          '<div><a class="btn btn-line btn-sm" href="#/complete/' + encodeURIComponent(o.no) + '">요청서 보기</a></div>' +
        '</div></div>';
    }).join('');
    return '<div class="page"><div class="wrap"><div class="page-head"><div><h1>주문·요청 내역</h1>' +
      '<p>이 브라우저에 저장된 내역 · 최근 ' + orders.length + '건</p></div>' +
      '<button class="btn btn-line btn-sm" type="button" data-act="clear-orders">내역 비우기</button></div>' +
      '<div class="orders">' + list + '</div></div></div>';
  }

  /* ── 안내 ─────────────────────────────────────────────── */
  function renderGuide() {
    var P = SHOP.policies;
    var rows = function (r) { return '<div class="srow"><dt>' + esc(r[0]) + '</dt><dd>' + esc(r[1]) + '</dd></div>'; };
    return '<div class="guide">' +
      '<div class="guide-head">' +
        '<div class="guide-figure"><img class="guide-mascot" src="' + BRAND.mascot + '" alt="' + esc(BRAND.mascotAlt) + '" width="480" height="600" loading="lazy" decoding="async">' +
          '<span class="band-name">' + esc(BRAND.mascotName) + '</span></div>' +
        '<div><p class="kicker">' + esc(BRAND.nameEn) + '</p>' +
        '<h1>배송 · 교환 · 결제 안내</h1>' +
        '<p class="lead">' + esc(BRAND.name) + '에서 주문하실 때 확인하실 내용을 정리했습니다.</p></div>' +
      '</div>' +

      '<section class="gsec" id="order"><h2><span class="num">01</span>주문과 견적</h2>' +
        '<ul><li>상품을 장바구니에 담고 요청서를 보내시면 담당자가 규격·수량을 확인합니다.</li>' +
        '<li>판매가가 표시되지 않은 상품은 확인 후 단가와 납기를 회신드립니다.</li>' +
        '<li>회신을 받으신 뒤 수량·납기를 확정하시면 됩니다. 요청서 접수만으로 결제가 이루어지지는 않습니다.</li>' +
        '<li>문의: ' + SHOP.company.tel + ' · ' + BRAND.email + ' (' + SHOP.company.hours + ')</li></ul></section>' +

      '<section class="gsec" id="delivery"><h2><span class="num">02</span>배송</h2>' +
        '<dl class="stable">' + P.direct_busan_parcel.rows.map(rows).join('') + '</dl>' +
        '<p class="pnote">60cm 이상 볶음솥·전판·대형 밧드는 화물로 보내며 운임은 주문 전에 안내드립니다.</p></section>' +

      '<section class="gsec" id="return"><h2><span class="num">03</span>교환 · 반품</h2>' +
        '<ul><li>수령 후 7일 이내 신청하실 수 있으며, 미사용·포장 훼손 없음이 기준입니다.</li>' +
        '<li>상품 불량·오배송은 왕복 배송비를 저희가 부담합니다.</li>' +
        '<li>업소용 대형 품목은 설치·사용 흔적이 있으면 반품이 제한될 수 있습니다.</li>' +
        '<li>교환·반품 문의: ' + SHOP.company.tel + ' · ' + BRAND.email + '</li></ul></section>' +

      '<section class="gsec" id="tax"><h2><span class="num">04</span>결제 · 세금계산서</h2>' +
        '<ul><li>무통장입금과 세금계산서 발행을 기본으로 합니다. 사업자 정보를 요청서에 적어 주세요.</li>' +
        '<li>카드·간편결제는 결제 대행사 연동을 준비하고 있으며, 연동 전에는 담당자가 결제 방법을 안내드립니다.</li>' +
        '<li>세금계산서 발행 문의: ' + SHOP.company.emails[1] + '</li></ul></section>' +

      '<section class="gsec" id="b2b"><h2><span class="num">05</span>업소 정기납품</h2>' +
        '<p>식당·급식소·프랜차이즈에 필요한 품목을 규격·수량별로 정리해 견적을 드립니다. 정기 납품은 배송 주기와 품목을 정해 월 단위로 운영합니다.</p>' +
        '<dl class="stable">' +
          rows(['이메일', SHOP.company.emails[0] + ' / ' + SHOP.company.emails[1]]) +
          rows(['전화', SHOP.company.tel + ' · 팩스 ' + SHOP.company.fax]) +
          rows(['상담 시간', SHOP.company.hours]) +
        '</dl></section>' +

      '<section class="gsec" id="company"><h2><span class="num">06</span>사업자 정보</h2>' +
        '<dl class="stable">' +
          rows(['상호', SHOP.company.name + ' (영문 ' + SHOP.company.nameEn + ')']) +
          rows(['대표이사', SHOP.company.ceo]) +
          rows(['사업자등록번호', SHOP.company.bizNo]) +
          rows(['통신판매업 신고번호', SHOP.company.mailOrderNo || '신고 후 게시']) +
          rows(['주소', SHOP.company.addr + ' (' + SHOP.company.zip + ')']) +
          rows(['대표전화', SHOP.company.tel + ' (팩스 ' + SHOP.company.fax + ')']) +
        '</dl>' +
        '<p class="pnote">가격·재고·규격은 시점에 따라 달라질 수 있습니다. 확인되지 않은 정보는 표시하지 않습니다.</p></section>' +
    '</div>';
  }

  /* ── 모달 · 토스트 ─────────────────────────────────────── */
  var modalRoot = $('#modalRoot');
  var modalReturn = null;
  function openModal(html, opts) {
    opts = opts || {};
    modalRoot.innerHTML = '<div class="modal' + (opts.wide ? ' wide' : '') + '" role="dialog" aria-modal="true" aria-label="' + esc(opts.label || '안내') + '">' + html + '</div>';
    modalRoot.hidden = false;
    modalReturn = opts.onClose || null;
    document.body.style.overflow = 'hidden';
    var f = modalRoot.querySelector('[data-autofocus]') || modalRoot.querySelector('button, a, input');
    if (f) f.focus();
  }
  function closeModal(runReturn) {
    modalRoot.hidden = true;
    modalRoot.innerHTML = '';
    document.body.style.overflow = '';
    var fn = modalReturn;
    modalReturn = null;
    if (runReturn !== false && fn) fn();
  }
  modalRoot.addEventListener('click', function (e) { if (e.target === modalRoot) closeModal(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !modalRoot.hidden) closeModal(); });

  var toastTimer = null;
  function toast(msg) {
    var el = $('#toast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'toast';
      el.className = 'toast';
      el.setAttribute('role', 'status');
      document.body.appendChild(el);
    }
    el.innerHTML = msg;
    el.classList.add('on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('on'); }, 2600);
  }

  function openZoom(src, alt) {
    openModal('<div class="zoom-wrap"><button class="modal-x zoom-x" type="button" data-act="close-modal" aria-label="닫기">×</button>' +
      photoTag(src, alt, 'zoom-img', false, '100vw') + '</div>', { label: '사진 크게 보기' });
  }

  /* ── 장바구니 동작 ────────────────────────────────────── */
  function addToCart(id, okey, qty) {
    var it = BY_ID[id];
    if (!it) return;
    var o = optOf(it, okey);
    qty = Math.max(1, Math.min(99, parseInt(qty, 10) || 1));
    var key = id + '::' + o.key;
    var found = null;
    cart.forEach(function (l) { if (l.id + '::' + l.okey === key) found = l; });
    if (found) found.qty = Math.min(99, found.qty + qty);
    else cart.push({ id: id, okey: o.key, qty: qty });
    saveCart();
    toast('<span><b>' + esc(it.name) + '</b> ' + esc(o.label) + ' ' + qty + '개를 담았습니다</span>');
  }
  function cartQty(key, d, abs) {
    cart.forEach(function (l) {
      if (l.id + '::' + l.okey !== key) return;
      l.qty = abs != null ? abs : Math.max(1, Math.min(99, l.qty + d));
    });
    saveCart();
    if (/^#\/(cart|checkout)/.test(location.hash)) render(true);
  }
  function removeLine(key) {
    cart = cart.filter(function (l) { return l.id + '::' + l.okey !== key; });
    saveCart();
    render(true);
  }

  /* ── 요청서 처리 ──────────────────────────────────────── */
  function collectForm() {
    var form = $('#checkoutForm');
    if (!form) return null;
    var out = {};
    $$('input, textarea', form).forEach(function (el) {
      if (el.type === 'radio') { if (el.checked) out[el.name] = el.value; return; }
      if (el.type === 'checkbox') { if (el.id) out[el.id] = el.checked; return; }
      if (!el.name) return;
      out[el.name] = el.value.trim();
    });
    return out;
  }
  function persistForm() {
    var d = collectForm();
    if (!d) return;
    delete d.agree; delete d.sameAs;
    writeJSON(FORM_KEY, d);
  }
  function validate(d) {
    var errs = [];
    function mark(n, msg) {
      var w = $('[data-field="' + n + '"]');
      if (w) {
        w.classList.add('has-err');
        var e = $('.err', w), i = $('input, textarea', w);
        if (e) e.textContent = msg;
        if (i) i.setAttribute('aria-invalid', 'true');
      }
      errs.push(n);
    }
    $$('.field').forEach(function (w) { w.classList.remove('has-err'); var i = $('input, textarea', w); if (i) i.removeAttribute('aria-invalid'); });
    if (!d.name) mark('name', '담당자 이름을 입력해 주세요.');
    if (!d.phone) mark('phone', '연락처를 입력해 주세요.');
    else if (!/^0\d{1,2}-?\d{3,4}-?\d{4}$/.test(d.phone.replace(/\s/g, ''))) mark('phone', '전화번호 형식을 확인해 주세요.');
    if (d.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email)) mark('email', '이메일 형식을 확인해 주세요.');
    if (!d.rname) mark('rname', '받는 분 이름을 입력해 주세요.');
    if (!d.rphone) mark('rphone', '받는 분 연락처를 입력해 주세요.');
    else if (!/^0\d{1,2}-?\d{3,4}-?\d{4}$/.test(d.rphone.replace(/\s/g, ''))) mark('rphone', '전화번호 형식을 확인해 주세요.');
    if (!d.addr) mark('addr', '주소를 입력해 주세요.');
    if (!d.agree) { toast('<span>요청 내용 확인에 동의해 주세요.</span>'); if ($('#agree')) $('#agree').focus(); errs.push('agree'); }
    return errs;
  }

  function placeOrder() {
    var d = collectForm();
    if (!d) return;
    persistForm();
    var errs = validate(d);
    if (errs.length) {
      var first = $('[data-field="' + errs[0] + '"] input, [data-field="' + errs[0] + '"] textarea');
      if (first) { first.focus(); first.scrollIntoView({ block: 'center', behavior: 'smooth' }); }
      return;
    }
    var lines = cartLines();
    if (!lines.length) { toast('장바구니가 비어 있습니다.'); return; }
    var hasPrice = cartHasPrice();
    var sub = cartSubtotal();
    var fee = shipFee(sub, shipMethod);
    var payLabel = d.pay === 'easy' ? '간편결제' : d.pay === 'bank' ? '무통장입금' : '신용카드';
    var order = {
      no: brandOrderNo(),
      at: new Date().toISOString(),
      priced: hasPrice,
      items: lines.map(function (l) {
        return { id: l.id, name: l.item.name, option: optLabel(l.option), qty: l.qty, price: l.price, img: itemPhoto(l.item) };
      }),
      subtotal: sub, fee: fee, total: sub + fee,
      pay: d.pay || 'card', payLabel: payLabel,
      ship: shipMethod, shipLabel: SHOP.shipping[shipMethod].label,
      customer: {
        name: d.name, phone: d.phone, email: d.email || '', company: d.company || '',
        rname: d.rname, rphone: d.rphone, zip: d.zip || '', addr: d.addr, addr2: d.addr2 || '',
        memo: d.memo || '', due: d.due || '', reqMemo: d.reqMemo || '', bizNo: d.bizNo || ''
      }
    };
    orders.push(order);
    writeJSON(ORDER_KEY, orders);
    cart = [];
    saveCart();

    openModal('<div class="modal-head"><h2>' + (hasPrice ? '주문서가 접수되었습니다' : '요청서가 접수되었습니다') + '</h2>' +
        '<button class="modal-x" type="button" data-act="close-modal" aria-label="닫기">×</button></div>' +
      '<div class="modal-body">' +
        '<p style="margin-top:0">' + (hasPrice
          ? '결제·배송은 담당자 확인 후 안내드립니다.'
          : '담당자가 규격·수량을 확인한 뒤 단가와 납기를 회신드립니다.') + '</p>' +
        '<dl class="order-brief">' +
          '<div><dt>접수번호</dt><dd>' + order.no + '</dd></div>' +
          '<div><dt>담은 상품</dt><dd>' + order.items.length + '종 ' + order.items.reduce(function (s, i) { return s + i.qty; }, 0) + '개</dd></div>' +
          '<div><dt>배송 방법</dt><dd>' + order.shipLabel + '</dd></div>' +
          '<div><dt>받는 분</dt><dd>' + esc(order.customer.rname) + '</dd></div>' +
          '<div class="grand"><dt>' + (hasPrice ? '결제 예정 금액' : '금액') + '</dt><dd>' + (hasPrice ? money(order.total) : '견적 안내') + '</dd></div>' +
        '</dl>' +
        '<p style="margin:0;font-size:12px">접수 내역은 이 브라우저에 저장됩니다. 요청서는 인쇄하거나 담당자에게 메일로 보내실 수 있습니다.</p>' +
      '</div>' +
      '<div class="modal-foot"><button class="btn btn-line" type="button" data-act="close-modal">닫기</button>' +
        '<button class="btn btn-dark" type="button" data-act="go-complete" data-no="' + order.no + '">요청서 보기</button></div>',
      { label: '접수 안내', onClose: function () { go('#/complete/' + order.no); } });
  }

  /* ── 이벤트 ───────────────────────────────────────────── */
  document.addEventListener('click', function (e) {
    var t = e.target.closest('[data-act]');
    if (!t) return;
    var act = t.dataset.act;

    if (act === 'add') { e.preventDefault(); addToCart(t.dataset.id, t.dataset.okey, 1); }
    else if (act === 'more') { ui.shown += SHOT_PAGE; render(true); keepScroll(); }
    else if (act === 'filter-toggle') {
      var body = $('#filterBody');
      var open = t.getAttribute('aria-expanded') !== 'true';
      t.setAttribute('aria-expanded', String(open));
      if (body) body.classList.toggle('open', open);
    } else if (act === 'filter-reset') {
      ui = { cat: ui.cat, q: '', brand: '', sort: 'photo', photoOnly: false, shown: SHOT_PAGE };
      go('#/c/' + ui.cat);
    } else if (act === 'optv') {
      var yv = window.scrollY;
      pdpState.oi = Number(t.dataset.i);
      pdpState.qty = 1;
      render(true);
      window.scrollTo(0, yv);
    } else if (act === 'tab') {
      var tid = t.dataset.target;
      var tel = document.getElementById(tid);
      if (tel) {
        var hh = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--head-h')) || 0;
        var th = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--pdp-tab-h')) || 0;
        var top = tel.getBoundingClientRect().top + window.scrollY - hh - th + 1;
        window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' });
        $$('.pdp-tab').forEach(function (x) { x.setAttribute('aria-current', x.dataset.target === tid ? 'true' : 'false'); });
      }
    } else if (act === 'opt') {
      var y = window.scrollY;
      pdpState.oi = Number(t.value);
      pdpState.qty = 1;
      render(true);
      window.scrollTo(0, y);
    } else if (act === 'qty') {
      var y2 = window.scrollY;
      pdpState.qty = Math.max(1, Math.min(99, pdpState.qty + Number(t.dataset.d)));
      render(true);
      window.scrollTo(0, y2);
    } else if (act === 'shot') {
      pdpState.shot = Number(t.dataset.i);
      render(true);
    } else if (act === 'zoom') {
      var it = BY_ID[pdpState.id];
      var d = it ? detailFor(it, pdpState.oi) : null;
      var src = t.dataset.i != null ? d.gallery[Number(t.dataset.i)] : d.gallery[pdpState.shot];
      openZoom(src, d ? d.name : '');
    } else if (act === 'cqty') { cartQty(t.dataset.key, Number(t.dataset.d)); }
    else if (act === 'remove') { removeLine(t.dataset.key); }
    else if (act === 'clear') {
      if (confirm('장바구니를 비울까요?')) { cart = []; saveCart(); render(true); }
    } else if (act === 'clear-orders') {
      if (confirm('이 브라우저에 저장된 내역을 모두 지울까요?')) { orders = []; writeJSON(ORDER_KEY, orders); render(); }
    } else if (act === 'bar-cart' || act === 'bar-buy' || act === 'bar-quote') {
      var cur = BY_ID[pdpState.id];
      if (!cur) return;
      var cd = detailFor(cur, pdpState.oi);
      var co = cd.options[pdpState.oi] || cd.options[0];
      addToCart(cur.id, co.key, pdpState.qty);
      if (act === 'bar-buy') go('#/checkout');
      if (act === 'bar-quote') go('#/checkout');
    } else if (act === 'pay') { placeOrder(); }
    else if (act === 'close-modal') { closeModal(); }
    else if (act === 'go-complete') { closeModal(false); go('#/complete/' + t.dataset.no); }
    else if (act === 'print') { window.print(); }
  });

  document.addEventListener('change', function (e) {
    var t = e.target;
    if (t.dataset && t.dataset.act === 'brand') { ui.brand = t.value; ui.shown = SHOT_PAGE; go(listHash()); }
    if (t.dataset && t.dataset.act === 'sort') { ui.sort = t.value; ui.shown = SHOT_PAGE; go(listHash()); }
    if (t.dataset && t.dataset.act === 'photo-only') { ui.photoOnly = t.checked; ui.shown = SHOT_PAGE; go(listHash()); }
    if (t.dataset && t.dataset.act === 'cqtyin') { cartQty(t.dataset.key, 0, Math.max(1, Math.min(99, parseInt(t.value, 10) || 1))); }
    if (t.name === 'pdpopt') {
      var y0 = window.scrollY;
      pdpState.oi = Number(t.value);
      pdpState.qty = 1;
      render(true);
      window.scrollTo(0, y0);
    }
    if (t.id === 'pdpQty') {
      var it = BY_ID[pdpState.id];
      if (!it) return;
      var d = detailFor(it, pdpState.oi), o = d.options[pdpState.oi];
      pdpState.qty = Math.max(1, Math.min(99, parseInt(t.value, 10) || 1));
      var el = $('#pdpTotal');
      if (el) el.textContent = typeof o.price === 'number' ? money(o.price * pdpState.qty) : '견적 안내';
    }
  });

  /* 상품 상세 폼 */
  document.addEventListener('submit', function (e) {
    var form = e.target;
    if (form.id === 'pdpForm') {
      e.preventDefault();
      var action = (e.submitter && e.submitter.value) || 'cart';
      var item = BY_ID[form.dataset.id];
      var checked = form.querySelector('input[name="pdpopt"]:checked');
      var oi = checked ? Number(checked.value) : 0;
      pdpState.oi = oi;
      addToCart(item.id, item.options[oi].key, pdpState.qty);
      if (action === 'now') go('#/checkout');
      return;
    }
    if (form.id === 'checkoutForm') {
      e.preventDefault();
      return;
    }
    if (form.id === 'searchForm' || form.id === 'searchFormMobile') {
      e.preventDefault();
      var input = form.querySelector('input[type="search"]');
      ui.q = (input ? input.value : '').trim();
      ui.cat = 'all';
      ui.shown = SHOT_PAGE;
      go('#/c/all' + (ui.q ? '?q=' + encodeURIComponent(ui.q) : ''));
      closePanels();
    }
  });

  function listHash() {
    var p = [];
    if (ui.q) p.push('q=' + encodeURIComponent(ui.q));
    if (ui.brand) p.push('brand=' + encodeURIComponent(ui.brand));
    if (ui.sort !== 'photo') p.push('sort=' + ui.sort);
    if (ui.photoOnly) p.push('photo=1');
    return '#/c/' + ui.cat + (p.length ? '?' + p.join('&') : '');
  }

  function keepScroll() {
    var y = window.scrollY;
    window.requestAnimationFrame(function () { window.scrollTo(0, y); });
  }

  /* 헤더 검색·메뉴 */
  function closePanels() {
    ['searchPanel', 'mobileNav'].forEach(function (id) { var el = $('#' + id); if (el) el.hidden = true; });
    var st = $('#searchToggle'), bg = $('#burger');
    if (st) st.setAttribute('aria-expanded', 'false');
    if (bg) { bg.setAttribute('aria-expanded', 'false'); bg.classList.remove('open'); }
  }
  var searchToggle = $('#searchToggle');
  if (searchToggle) searchToggle.addEventListener('click', function () {
    var p = $('#searchPanel');
    var open = p.hidden;
    closePanels();
    p.hidden = !open;
    searchToggle.setAttribute('aria-expanded', String(open));
    if (open) setTimeout(function () { var i = $('#searchInputMobile'); if (i) i.focus(); }, 30);
  });
  var burger = $('#burger');
  if (burger) burger.addEventListener('click', function () {
    var m = $('#mobileNav');
    var open = m.hidden;
    closePanels();
    m.hidden = !open;
    burger.setAttribute('aria-expanded', String(open));
    burger.classList.toggle('open', open);
  });
  var mobileNav = $('#mobileNav');
  if (mobileNav) mobileNav.addEventListener('click', function (e) { if (e.target.closest('a')) closePanels(); });

  window.addEventListener('scroll', function () {
    var h = $('#shopHeader');
    if (h) h.classList.toggle('scrolled', window.scrollY > 8);
    pdpScroll();
  }, { passive: true });
  window.addEventListener('resize', function () { if (document.body.classList.contains('on-pdp')) pdpBind(); });

  /* ── 브랜드 반영 ──────────────────────────────────────── */
  function applyBrand() {
    document.documentElement.setAttribute('data-site', BRAND.key);
    document.documentElement.setAttribute('data-brand', BRAND.key);
    var logo = $('#brandLogo'), mark = $('#brandMark');
    if (BRAND.logo.type === 'image') {
      logo.hidden = false;
      logo.src = BRAND.logo.src;
      logo.alt = BRAND.logo.alt;
      if (mark) mark.hidden = true;
    } else {
      logo.hidden = true;
      if (mark) mark.hidden = false;
    }
    $('#brandName').textContent = BRAND.name;
    $('#brandNameEn').textContent = BRAND.nameEn;
    document.title = BRAND.title;
    var md = document.querySelector('meta[name="description"]');
    if (md) md.setAttribute('content', BRAND.description);
    var ogt = document.querySelector('meta[property="og:title"]');
    if (ogt) ogt.setAttribute('content', BRAND.name + ' | ' + BRAND.nameEn);
    var ogs = document.querySelector('meta[property="og:site_name"]');
    if (ogs) ogs.setAttribute('content', BRAND.name);

    $('#brandHome').setAttribute('aria-label', BRAND.name + ' 홈');
    $('#noticeText').textContent = SHOP.notice;
    $('#footerTagline').innerHTML = BRAND.footerLine + '<br>업소용·가정용 주방용품을 직접 골라 보냅니다.';
    $('#footerNote').textContent = BRAND.name + '은 ' + SHOP.company.name + '가 운영합니다.';

    var footerLogo = $('#footerLogo'), footerMark = $('#footerMark');
    if (BRAND.logo.type === 'image') {
      footerLogo.hidden = false; footerLogo.src = BRAND.logo.src; footerLogo.alt = BRAND.logo.alt;
      if (footerMark) footerMark.hidden = true;
    } else {
      footerLogo.hidden = true; if (footerMark) footerMark.hidden = false;
    }

    $('#mobileNavCats').innerHTML = CATS.map(function (c) {
      return '<a href="#/c/' + c.k + '">' + esc(c.label) + ' <span>' + num(c.count) + '</span></a>';
    }).join('') + '<a href="#/c/all">전체 상품 <span>' + num(ITEMS.length) + '</span></a>';
  }

  /* ── 렌더 ─────────────────────────────────────────────── */
  function titleFor(parts) {
    if (!parts.length) return BRAND.title;
    if (parts[0] === 'p') { var it = BY_ID[parts[1]]; return (it ? it.name : '상품') + ' | ' + BRAND.name; }
    if (parts[0] === 'c') return (ui.cat === 'all' ? '전체 상품' : (CAT_LABEL[ui.cat] || '상품')) + ' | ' + BRAND.name;
    if (parts[0] === 'cart') return '장바구니 | ' + BRAND.name;
    if (parts[0] === 'checkout') return '주문·견적 요청서 | ' + BRAND.name;
    if (parts[0] === 'complete') return '접수 완료 | ' + BRAND.name;
    if (parts[0] === 'orders') return '주문·요청 내역 | ' + BRAND.name;
    if (parts[0] === 'guide') return '배송·교환·결제 안내 | ' + BRAND.name;
    return BRAND.name;
  }

  function setSchema(it) {
    var old = document.getElementById('pdpSchema');
    if (old) old.remove();
    if (!it) return;
    var d = detailFor(it, pdpState.oi);
    var priced = d.options.filter(function (o) { return typeof o.price === 'number'; });
    var data = {
      '@context': 'https://schema.org',
      '@type': 'Product',
      name: d.name,
      brand: d.brand ? { '@type': 'Brand', name: d.brand } : undefined,
      sku: it.code || it.id,
      image: [imgUrl(itemPhoto(it))],
      description: d.subtitle,
      offers: {
        '@type': 'Offer',
        priceCurrency: 'KRW',
        availability: 'https://schema.org/InStock',
        seller: { '@type': 'Organization', name: SHOP.company.name }
      }
    };
    if (priced.length) data.offers.price = Math.min.apply(null, priced.map(function (o) { return o.price; }));
    else delete data.offers.price;
    var s = document.createElement('script');
    s.type = 'application/ld+json';
    s.id = 'pdpSchema';
    s.textContent = JSON.stringify(data);
    document.head.appendChild(s);
  }

  function render(isRerender) {
    applyPrices();
    var r = parseHash();
    var parts = r.parts;
    var view = $('#view');
    var scrollTarget = null;

    if (!parts.length) {
      ui = { cat: 'all', q: r.params.q || '', brand: '', sort: 'photo', photoOnly: false, shown: SHOT_PAGE };
      view.innerHTML = renderHome();
      syncSearchInputs();
      setSchema(null);
    } else if (parts[0] === 'c') {
      var cat = parts[1] || 'all';
      ui.cat = CAT_LABEL[cat] ? cat : 'all';
      ui.q = r.params.q || '';
      ui.brand = r.params.brand || '';
      ui.sort = r.params.sort || 'photo';
      ui.photoOnly = r.params.photo === '1';
      if (!isRerender) ui.shown = SHOT_PAGE;
      view.innerHTML = renderListing();
      syncSearchInputs();
      scrollTarget = '.list-head';
      setSchema(null);
    } else if (parts[0] === 'p' || parts[0] === 'product') {
      view.innerHTML = renderPDP(parts[1]);
      setSchema(BY_ID[parts[1]] || null);
    } else if (parts[0] === 'cart') {
      view.innerHTML = renderCart();
      setSchema(null);
    } else if (parts[0] === 'checkout') {
      view.innerHTML = renderCheckout();
      bindCheckout();
      setSchema(null);
    } else if (parts[0] === 'complete') {
      view.innerHTML = renderComplete(decodeURIComponent(parts[1] || ''));
      setSchema(null);
    } else if (parts[0] === 'orders') {
      view.innerHTML = renderOrders();
      setSchema(null);
    } else if (parts[0] === 'guide') {
      view.innerHTML = renderGuide();
      if (r.params.sec) scrollTarget = '#' + r.params.sec;
      setSchema(null);
    } else {
      view.innerHTML = notFound();
      setSchema(null);
    }

    document.body.classList.toggle('on-pdp', parts[0] === 'p' || parts[0] === 'product');
    if (parts[0] === 'p' || parts[0] === 'product') pdpBind();
    else document.body.classList.remove('bar-on');
    syncCartUI();
    var fb = $('#filterBody');
    if (fb && window.matchMedia('(max-width: 900px)').matches) fb.classList.remove('open');

    if (!isRerender) {
      if (scrollTarget) {
        var el = $(scrollTarget);
        if (el) setTimeout(function () { el.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 40);
        else window.scrollTo(0, 0);
      } else {
        window.scrollTo(0, 0);
      }
    }
    if (!parts[0] || parts[0] !== 'p') document.title = titleFor(parts);
    else {
      var it = BY_ID[parts[1]];
      document.title = (it ? detailFor(it, pdpState.oi).name : '상품') + ' | ' + BRAND.name;
    }
  }

  function bindCheckout() {
    var form = $('#checkoutForm');
    if (!form) return;
    form.addEventListener('input', function () {
      persistForm();
      var d = collectForm();
      if (d && d.sameAs) {
        if ($('#rname') && document.activeElement !== $('#rname')) $('#rname').value = d.name || '';
        if ($('#rphone') && document.activeElement !== $('#rphone')) $('#rphone').value = d.phone || '';
      }
    });
    form.addEventListener('change', function (e) {
      var t = e.target;
      if (t.name === 'ship') { shipMethod = t.value; refreshTotals(); }
      if (t.id === 'sameAs' && t.checked) {
        if ($('#rname')) $('#rname').value = $('#name').value;
        if ($('#rphone')) $('#rphone').value = $('#phone').value;
      }
      persistForm();
    });
  }
  function refreshTotals() {
    var sub = cartSubtotal();
    var fee = shipFee(sub, shipMethod);
    var f = $('#coFee'), t = $('#coTotal'), m = $('#feeMode');
    if (f) f.innerHTML = fee === 0 ? '<span class="free">무료</span>' : money(fee);
    if (t) t.textContent = money(sub + fee);
    if (m) m.textContent = '(' + (shipMethod === 'direct' ? '직배송' : '택배') + ')';
  }

  function syncSearchInputs() {
    var a = $('#searchInput'), b = $('#searchInputMobile');
    if (a) a.value = ui.q;
    if (b) b.value = ui.q;
  }

  /* ── 상세 데이터 불러오기 (3번 스키마 파일) ────────────── */
  /* 레코드에 카드 ID가 없어도 상품코드·사진·이름으로 카드를 찾는다(다음 배치 대비). */
  var DETAIL_BY_CODE = {}, DETAIL_BY_IMG = {}, DETAIL_BY_NAME = {}, DETAIL_BY_CARD = {};
  function detailImgKey(p) {
    p = String(p || '');
    var i = p.indexOf('assets/img/');
    return i > -1 ? p.slice(i) : '';
  }
  function detailNameKey(s) { return norm(s).replace(/[\s()\[\]\-_·\/,]/g, ''); }
  ITEMS.forEach(function (it) {
    if (it.code) DETAIL_BY_CODE[it.code] = it;
    var ik = detailImgKey(it.img);
    if (ik && !DETAIL_BY_IMG[ik]) DETAIL_BY_IMG[ik] = it;
    var nk = detailNameKey(it.name);
    if (nk && !DETAIL_BY_NAME[nk]) DETAIL_BY_NAME[nk] = it;
    (it.options || []).forEach(function (o) {
      if (o.code) DETAIL_BY_CODE[o.code] = it;
      var ok = detailImgKey(o.img);
      if (ok && !DETAIL_BY_IMG[ok]) DETAIL_BY_IMG[ok] = it;
    });
  });
  function detailCardFor(rec) {
    if (rec.id && BY_ID[rec.id]) return BY_ID[rec.id];
    if (rec.code && DETAIL_BY_CODE[rec.code]) return DETAIL_BY_CODE[rec.code];
    var ik = detailImgKey(rec.img);
    if (ik && DETAIL_BY_IMG[ik]) return DETAIL_BY_IMG[ik];
    var nk = detailNameKey(rec.name);
    if (nk && DETAIL_BY_NAME[nk]) return DETAIL_BY_NAME[nk];
    return null;
  }
  function mergeDetailSets(sets) {
    var n = 0;
    sets.forEach(function (arr) {
      (Array.isArray(arr) ? arr : []).forEach(function (rec) {
        if (!rec || (!rec.code && !rec.id)) return;
        var card = detailCardFor(rec);
        DETAILS[rec.code || rec.id] = rec;
        if (card) {
          (DETAIL_BY_CARD[card.id] = DETAIL_BY_CARD[card.id] || []).push(rec);
          /* 한 카드에 규격별 레코드가 여럿이면 대표 상품코드와 맞는 레코드를 우선한다 */
          if (!DETAILS[card.id] || (card.code && rec.code === card.code)) DETAILS[card.id] = rec;
        }
        n += 1;
      });
    });
    return n;
  }
  function loadDetailData() {
    if (!window.fetch) return;
    fetch('assets/detail-data/index.json', { cache: 'no-cache' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (m) {
        var files = (m && m.files) || [];
        return Promise.all(files.map(function (f) {
          return fetch('assets/detail-data/' + f, { cache: 'no-cache' })
            .then(function (r) { return r.ok ? r.json() : []; })
            .catch(function () { return []; });
        }));
      })
      .then(function (sets) {
        var n = mergeDetailSets(sets);
        if (n) { ITEMS.forEach(function (it) { it._x = null; }); render(); }
        v2LoadAssets();
      })
      .catch(function () { /* 상세 파일이 없으면 카탈로그 기본 정보로 표시 */ v2LoadAssets(); });
  }

  /* ── 시작 ─────────────────────────────────────────────── */
  applyBrand();

  /* ?id=gc-0001 로 들어오면 상세 라우트로 넘긴다 */
  (function () {
    var qid = /[?&]id=(gc-\d{4}|[0-9]{8,14})/.exec(location.search);
    if (qid && !location.hash) {
      location.replace(location.pathname + location.search + '#/p/' + qid[1]);
      return;
    }
    var hp = /^#\/?product\/(gc-\d{4})/.exec(location.hash || '');
    if (hp) { location.replace(location.pathname + location.search + '#/p/' + hp[1]); }
  })();

  window.addEventListener('hashchange', function () { render(); closePanels(); });
  render();
  syncCartUI();
  loadDetailData();
})();
