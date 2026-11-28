/*! 그랑쉐프몰 V2 · specs.size 연동 동적 SVG 치수 도식 v1.0
 *  작성: 3번(@jin_3) · 2026-11-28 · 4번(@jin_4) V2 시안용 독립 모듈
 *  - index.html·assets/app.js(V1 화면)는 건드리지 않는다. 로드하면 window.GC_V2_DIM.
 *  - 스타일: assets/v2-components.css(.gc-dim …). 없어도 선·글자는 보인다.
 *
 *  API
 *    GC_V2_DIM.renderDimensionDiagram(product, selectedOption, opts) -> string(HTML: <figure>+SVG)
 *    GC_V2_DIM.renderDimensionSvg(product, selectedOption, opts)     -> string(<svg>만)
 *    GC_V2_DIM.dimensionModel(product, selectedOption)               -> {kind, w, d, h, capacity, …}
 *    GC_V2_DIM.parseSizeText(text)                                   -> 파싱 결과(원 단위 유지 + mm 환산)
 *    GC_V2_DIM.classifyShape(product)                                -> 'pot'|'pan'|'tray'|…
 *
 *  product 예: { name:'토스코 경질 라면냄비 16cm 편수', specs:{size:'16cm', capacity:'', …}, cat:'pot', fallback:'pot-ramen' }
 *  selectedOption 예: { label:'24cm 들통', size_note:'24cm', name:'PN멀티스텐들통24cm' }
 *  opts: {bare:true(SVG만), caption:false, className:'', theme:'light'|'dark'}
 */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module && module.exports) module.exports = api;
  if (root) root.GC_V2_DIM = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var VB_W = 360, VB_H = 220;
  var C = { ink: '#191714', soft: '#514c44', mute: '#8b8377', accent: '#a9824f', faint: '#e8e1d4', paper: '#fbf8f3' };

  /* ── 유틸 ─────────────────────────────────────────────── */
  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function r1(x) { return Math.round(x * 10) / 10; }
  function clamp(x, lo, hi) { return x < lo ? lo : (x > hi ? hi : x); }
  function txt(x, y, s, anchor, size, fill, weight) {
    return '<text x="' + r1(x) + '" y="' + r1(y) + '" text-anchor="' + (anchor || 'middle') + '" ' +
      'font-size="' + (size || 11) + '" fill="' + (fill || C.soft) + '"' +
      (weight ? ' font-weight="' + weight + '"' : '') + '>' + esc(s) + '</text>';
  }

  /* ── 1. 문구 파싱 ───────────────────────────────────────── */
  var UNIT = { cm: 10, mm: 1, m: 1000 };
  var LABEL_UNIT = { cm: 'cm', mm: 'mm', m: 'm' };

  function prep(text) {
    var t = String(text == null ? '' : text);
    t = t.replace(/[０-９]/g, function (d) { return String.fromCharCode(d.charCodeAt(0) - 0xFEE0); })
      .replace(/[．]/g, '.')
      .replace(/㎝/g, 'cm').replace(/㎜/g, 'mm').replace(/㎖/g, 'ml').replace(/[ℓ]/g, 'L')
      .replace(/리터/g, 'L')
      .replace(/(\d),(\d)/g, '$1$2').replace(/(\d),(\d)/g, '$1$2')
      .replace(/[xX×＊*]/g, '×')
      .replace(/[\u00A0]/g, ' ');
    t = t.replace(/\s+/g, ' ').trim();
    return t;
  }
  function toMm(v, unit) { return v * (UNIT[unit] || 10); }
  function num(s) { return parseFloat(s); }
  function makeDim(v, unit) {
    unit = unit || 'cm';
    return { v: v, unit: unit, mm: toMm(v, unit) };
  }

  /**
   * 치수 문구 파싱. 같은 문구 안의 여러 표기(지름·높이·용량·개수·등급)를 모두 뽑는다.
   * @returns {{raw, w, d, h, len, diameter, capacity, weight, count, grade, range, multi, flags}}
   */
  function parseSizeText(text) {
    var t = prep(text);
    var out = {
      raw: t, w: null, d: null, h: null, len: null, diameter: null,
      capacity: null, weight: null, count: null, grade: '',
      range: null, multi: [], flags: []
    };
    if (!t) return out;

    /* 3차원 W×D×H */
    var m3 = t.match(/(\d+(?:\.\d+)?)\s*×\s*(\d+(?:\.\d+)?)\s*×\s*(\d+(?:\.\d+)?)\s*(cm|mm|m)?/i);
    if (m3) {
      var u3 = m3[4] || 'mm';
      out.w = makeDim(num(m3[1]), u3);
      out.d = makeDim(num(m3[2]), u3);
      out.h = makeDim(num(m3[3]), u3);
      out.flags.push('dim3');
    } else {
      var m2 = t.match(/(\d+(?:\.\d+)?)\s*×\s*(\d+(?:\.\d+)?)\s*(cm|mm|m)?/i);
      if (m2) {
        var u2 = m2[3] || 'cm';
        out.w = makeDim(num(m2[1]), u2);
        out.d = makeDim(num(m2[2]), u2);
        out.flags.push('dim2');
      }
    }

    /* 지름 */
    var dm = t.match(/(?:지름|직경|외경|내경|상단\s*지름)\s*(?:약\s*)?(\d+(?:\.\d+)?)\s*(cm|mm|m)?/);
    if (dm) { out.diameter = makeDim(num(dm[1]), dm[2] || 'cm'); out.flags.push('diameter'); }

    /* 높이/깊이 */
    var hm = t.match(/(?:높이|깊이)\s*(?:약\s*)?(\d+(?:\.\d+)?)\s*(cm|mm|m)?/);
    if (hm) {
      var hh = makeDim(num(hm[1]), hm[2] || 'cm');
      if (out.h && Math.abs(out.h.mm - hh.mm) < 0.5) { /* 이미 3차원 값에 있음 */ }
      else if (!out.h) out.h = hh;
      else { out.h2 = hh; }
    }
    if (!out.h && out.flags.indexOf('dim3') >= 0) out.h = null;

    /* 길이·가로·세로·폭 */
    var lm = t.match(/(길이|전장|전체\s*길이|가로|세로|폭)\s*(?:약\s*)?(\d+(?:\.\d+)?)\s*(cm|mm|m)?/);
    if (lm) {
      out.len = makeDim(num(lm[2]), lm[3] || 'cm');
      out.lenAxis = lm[1].replace(/\s+/g, '').replace('전체길이', '길이').replace('전장', '길이');
      out.flags.push('length');
    }

    /* 범위 표기 41~71cm — 단위가 붙은 것만 (2~3인용 같은 수를 치수로 읽지 않는다) */
    var rg = t.match(/(\d+(?:\.\d+)?)\s*~\s*(\d+(?:\.\d+)?)\s*(cm|mm|m)(?![a-z])/i);
    if (rg) {
      var ur = rg[3] || 'cm';
      out.range = { lo: makeDim(num(rg[1]), ur), hi: makeDim(num(rg[2]), ur) };
      out.flags.push('range');
    }

    /* 용량 */
    var cm1 = t.match(/용량\s*(?:약\s*)?(\d+(?:\.\d+)?)\s*(L|ml)/i) || t.match(/(\d+(?:\.\d+)?)\s*(L|ml)\b/i);
    if (cm1) { out.capacity = { v: num(cm1[1]), unit: /ml/i.test(cm1[2]) ? 'ml' : 'L', text: r1(num(cm1[1])) + (/ml/i.test(cm1[2]) ? 'ml' : 'L') }; out.flags.push('capacity'); }
    else {
      var qt = t.match(/(\d+(?:\.\d+)?)\s*QT/i);
      if (qt) { out.capacity = { v: r1(num(qt[1]) * 0.946), unit: 'L', text: r1(num(qt[1]) * 0.946) + 'L', note: '약 ' + r1(num(qt[1])) + 'QT' }; out.flags.push('capacity'); }
    }

    /* 무게 */
    var wm = t.match(/(\d+(?:\.\d+)?)\s*(kg|g)(?![a-z])/i);
    if (wm) { out.weight = { v: num(wm[1]), unit: wm[2].toLowerCase(), text: r1(num(wm[1])) + wm[2].toLowerCase() }; out.flags.push('weight'); }

    /* 개수 */
    var nm = t.match(/(\d+)\s*(?:개입|입|pcs|P(?![a-z])|개)(?![가-힣])/);
    if (nm) { out.count = parseInt(nm[1], 10); out.flags.push('count'); }

    /* 등급(호수·대중소) */
    var gr = t.match(/(\d+)\s*~\s*(\d+)\s*호/);
    if (gr) out.grade = gr[1] + '~' + gr[2] + '호';
    var gm = gr ? null : t.match(/(특대|대형|중형|소형|왕대|미니소|미니|특소|특호|소소|\d+\s*호)/);
    if (gm) out.grade = gm[1].replace(/\s+/g, '');
    else {
      var gm2 = t.match(/(?:^|[^\uAC00-\uD7A3])(대|중|소)(?:[^\uAC00-\uD7A3]|$)/);
      if (gm2) out.grade = gm2[1];
    }

    /* 단위 없는 크기(예: '400 · 500 · 700mm', '24cm') */
    if (!out.diameter && !out.w && !out.len) {
      var bare = t.match(/(?:^|[^\d.])(\d+(?:\.\d+)?)\s*(cm|mm|m)(?![a-z])/i);
      if (bare) {
        out.bare = makeDim(num(bare[1]), bare[2].toLowerCase());
        out.flags.push('bare');
      }
    }

    /* 값이 0 이하로 읽힌 항목은 치수로 쓰지 않는다 */
    ['w', 'd', 'h', 'len', 'diameter', 'bare'].forEach(function (k) {
      if (out[k] && !(out[k].mm > 0)) out[k] = null;
    });
    if (out.range && (!(out.range.lo.mm > 0) || !(out.range.hi.mm > 0))) out.range = null;

    /* 여러 규격(겸용·호환 또는 숫자 목록만 있는 표기) */
    var whole = t.replace(/\([^)]*\)/g, ' ').replace(/\s+/g, ' ').trim();
    var multiText = '';
    if (/^(\d+(?:\.\d+)?(?:\s*[·,\/]\s*\d+(?:\.\d+)?)+(?:\s*(?:cm|mm))?)$/.test(whole)) multiText = whole;
    else if (/^(\d+(?:\.\d+)?\s*(?:cm|mm)\s*(?:[·,\/]\s*\d+(?:\.\d+)?\s*(?:cm|mm)\s*)+)$/.test(whole)) multiText = whole;
    else if (/겸용|호환|공용|택일|중 선택/.test(t)) {
      var mn = t.match(/(\d+(?:\.\d+)?\s*(?:cm|mm)?\s*(?:[·,\/]\s*\d+(?:\.\d+)?\s*(?:cm|mm)?\s*)+)/);
      if (mn) multiText = mn[1].trim();
    }
    if (multiText) {
      out.multi = (multiText.match(/\d+(?:\.\d+)?/g) || []);
      out.multiText = multiText;
      out.flags.push('multi');
    }
    return out;
  }

  /* ── 2. 제품 모양 판별 ──────────────────────────────────── */
  function classifyShape(product) {
    product = product || {};
    var name = String(product.name || '') + ' ' + String(product.series || '');
    var fb = String(product.fallback || ''), cat = String(product.cat || '');
    /* 얇은 도구를 먼저 (사각 면봉·이쑤시개도 도구로) */
    if (/수저|숟가락|젓가락|빨대|면봉|꼬지|꼬치|이쑤시개|헤라|자바라|브러쉬|솔|스틱|가위|칼|집게|국자|뒤집개|거품기|스패출러|주걱|스푼|포크|나이프|튀김저|조리기|피클|핀|톱/.test(name)
        && !/쟁반|전판|식판|트레이|밧드|바트|선반/.test(name)) return 'tool';
    if (/사각|직각|밧드|바트|트레이|쟁반|식판|도마|석쇠|채반|건지기|선반|수납|정리함|박스|케이스|거치대|수저통|소스통|다용도통|락찬통|김치통|휴지통|물통/.test(name)) return 'tray';
    if (/프라이팬|팬|웍|궁중|구이판|전판|계란말이|볶음|그릴팬|전골판/.test(name)) return 'pan';
    if (/주전자|케틀|티포트|보온병/.test(name)) return 'kettle';
    if (/머그|컵|잔|텀블러|물병|보틀/.test(name)) return 'cup';
    if (/접시|공기|면기|볼|양푼|그릇|시루|다라이|대야|알밥기|소스통/.test(name)) return 'bowl';
    if (/냄비|솥|전골|찜|들통|뚝배기|곰솥|국솥|냄비|통배|솥/.test(name)) return 'pot';
    if (/가스레인지|전기레인지|하이라이트|인덕션\s*레인지|오븐|전자레인지|밥통|밥솥|튀김기|에어프라이어|핫플레이트|점화기|토스터|전기포트|그릴\b/.test(name)) return 'appliance';
    if (/수저|젓가락|칼|가위|집게|국자|뒤집개|거품기|스패출러|채|망|솔|브러시|핀|도마|스푼|포크|나이프|주걱|피클|집게/.test(name)) return 'tool';
    if (fb) {
      if (/^pot-/.test(fb)) return 'pot';
      if (/^pan-/.test(fb)) return /square/.test(fb) ? 'tray' : 'pan';
      if (/^kettle-/.test(fb)) return 'kettle';
      if (/^mug-/.test(fb)) return 'cup';
      if (/^plate-/.test(fb)) return 'bowl';
      if (/^pro-|^storage-/.test(fb)) return 'tray';
      if (/^tool-|^cutlery-/.test(fb)) return 'tool';
      if (/^app-/.test(fb)) return 'appliance';
    }
    if (cat === 'pot') return 'pot';
    if (cat === 'pan') return 'pan';
    if (cat === 'kettle') return 'kettle';
    if (cat === 'mug') return 'cup';
    if (cat === 'plate') return 'bowl';
    if (cat === 'cutlery' || cat === 'tool') return 'tool';
    if (cat === 'pro') return 'tray';
    if (cat === 'appliance') return 'appliance';
    if (cat === 'storage') return 'tray';
    return 'generic';
  }
  function isRoundShape(shape) { return /^(pot|pan|bowl|cup|kettle)$/.test(shape); }

  /* ── 3. 모델 만들기 ─────────────────────────────────────── */
  function textOfOption(o) {
    if (o == null) return '';
    if (typeof o === 'string') return o;
    return [o.size_note, o.label, o.name].filter(function (x) { return x; }).join(' ');
  }

  /**
   * 상품·선택 규격으로 도식 모델을 만든다.
   * @returns {{kind:'round'|'rect'|'capacity'|'length'|'fallback', shape, w, d, h, diameter, capacity, source, raw, notes, chips}}
   */
  function dimensionModel(product, selectedOption) {
    product = product || {};
    var specs = product.specs || {};
    var sizeText = String(specs.size || '').trim();
    var capText = String(specs.capacity || '').trim();
    var optText = textOfOption(selectedOption).trim();
    var source = sizeText ? 'specs.size' : (optText ? 'option' : (capText ? 'specs.capacity' : 'none'));
    var base = sizeText || optText;
    var raw = [base, (capText && base.indexOf(capText) < 0) ? capText : ''].filter(Boolean).join(' · ');
    var p = parseSizeText(raw);
    var shape = classifyShape(product);
    var model = {
      kind: 'fallback', shape: shape, product: String(product.name || ''),
      w: null, d: null, h: null, diameter: null, len: null, bare: p.bare || null,
      capacity: p.capacity, weight: p.weight, count: p.count, grade: p.grade,
      source: source, raw: raw, notes: [], chips: [], scaled: false
    };

    /* 지름 정보: '지름' 표기가 없으면 둥근 제품의 맨 숫자(cm)를 지름으로 본다 */
    if (p.diameter) model.diameter = p.diameter;
    else if (p.bare && isRoundShape(shape) && !p.w) model.diameter = p.bare;
    else if (p.bare && !p.w && !p.len) {
      model.len = p.bare;
      if (!model.axis) model.axis = (shape === 'tray' || shape === 'appliance') ? '가로' : '길이';
    }

    if (p.w && p.d) { model.w = p.w; model.d = p.d; }
    if (p.h) model.h = p.h;
    if (p.len) { model.len = p.len; model.axis = p.lenAxis || (shape === 'tray' || shape === 'appliance' ? '가로' : '길이'); }
    if (p.range && !model.diameter) { model.range = p.range; if (!model.len) model.len = p.range.hi; }

    /* 도식 종류 결정 — 치수 우선, 없으면 용량, 그것도 없으면 폴백 */
    if (model.w && model.d) model.kind = 'rect';
    else if (model.diameter) model.kind = 'round';
    else if (model.len) model.kind = 'length';
    else if (model.capacity) model.kind = 'capacity';
    else model.kind = 'fallback';
    if (model.kind === 'fallback' && model.h) model.chips.push('높이 ' + fmt(model.h));

    /* '겸용·호환' 여러 규격은 한 치수로 그리지 않는다 */
    if (p.multi && p.multi.length > 1) {
      model.kind = 'fallback';
      model.notes.push('규격 여러 가지');
      model.multi = p.multi;
      model.multiText = p.multiText || '';
      model.range = null;
    }

    /* 표기 근거·부가 정보 */
    if (model.count) model.chips.push(model.count + '개입');
    var tier = raw.match(/(\d+)\s*단/);
    if (tier) model.chips.push(tier[1] + '단');
    if (model.weight) model.chips.push(model.weight.text);
    if (model.capacity) model.chips.push(model.capacity.text);
    if (model.grade) model.chips.push('등급 ' + model.grade);
    if (model.range) model.chips.push(r1(model.range.lo.v) + '~' + r1(model.range.hi.v) + (LABEL_UNIT[model.range.hi.unit] || 'cm'));
    if (p.multi && p.multi.length > 1) model.chips.push(p.multiText || p.multi.join(' · '));
    if (source === 'option') model.notes.push('고른 규격 기준');

    if (!raw) model.notes.push('치수 미표기');

    /* 표시 문자열 */
    if (model.kind === 'round' && model.diameter && !model.h) model.notes.push('높이 미표기');
    model.labels = labelsFor(model);
    return model;
  }

  function fmt(dim) {
    if (!dim) return '';
    return r1(dim.v) + (LABEL_UNIT[dim.unit] || 'cm');
  }
  function labelsFor(m) {
    var out = [];
    if (m.kind === 'rect') {
      out.push('가로 ' + fmt(m.w));
      out.push('세로 ' + fmt(m.d));
      if (m.h) out.push('높이 ' + fmt(m.h));
    } else if (m.kind === 'round') {
      if (m.diameter) out.push('지름 ' + fmt(m.diameter));
      if (m.h) out.push('높이 ' + fmt(m.h));
      if (!m.diameter && m.h) out.push('높이 ' + fmt(m.h));
      if (m.capacity) out.push('용량 ' + m.capacity.text);
    } else if (m.kind === 'capacity') {
      out.push('용량 ' + m.capacity.text);
      if (m.count) out.push(m.count + '개입');
    } else if (m.kind === 'length') {
      var ax = m.axis || '길이';
      out.push((m.range ? ax + ' ' + fmt(m.range.lo) + '~' + fmt(m.range.hi) : ax + ' ' + fmt(m.len)));
    } else {
      out.push(m.grade ? '규격 ' + m.grade : '규격 표 참조');
    }
    return out;
  }

  /* ── 4. 그리기 도구 ─────────────────────────────────────── */
  function line(x1, y1, x2, y2, cls, extra) {
    return '<line class="' + (cls || 'gc-dl') + '" x1="' + r1(x1) + '" y1="' + r1(y1) + '" x2="' + r1(x2) + '" y2="' + r1(y2) + '"' + (extra || '') + '/>';
  }
  /* 수평 치수선: 양 끝 눈금 + 가운데 라벨 */
  function dimH(x1, x2, y, label, labelY) {
    var s = line(x1, y, x2, y, 'gc-dl');
    s += line(x1, y - 4, x1, y + 4, 'gc-dl-tick');
    s += line(x2, y - 4, x2, y + 4, 'gc-dl-tick');
    s += txt((x1 + x2) / 2, labelY != null ? labelY : y + 15, label, 'middle', 11.5, C.ink, 600);
    return s;
  }
  /* 수직 치수선: 라벨은 오른쪽(또는 왼쪽)에 가로로 */
  function dimV(x, y1, y2, label, side) {
    var s = line(x, y1, x, y2, 'gc-dl');
    s += line(x - 4, y1, x + 4, y1, 'gc-dl-tick');
    s += line(x - 4, y2, x + 4, y2, 'gc-dl-tick');
    var ty = (y1 + y2) / 2 + 4;
    if (Math.abs(y2 - y1) < 40) ty = Math.max(y1, y2) + 13;      /* 짧으면 선 아래로 내린다 */
    if (side === 'left') s += txt(x - 6, ty, label, 'end', 11.5, C.ink, 600);
    else s += txt(x + 6, ty, label, 'start', 11.5, C.ink, 600);
    return s;
  }

  /* 냄비·팬·사발·컵·주전자 실루엣 */
  function silhouette(shape, cx, baseY, w, h) {
    var x0 = cx - w / 2, x1 = cx + w / 2, y0 = baseY - h;
    var s = '', taper = Math.min(10, w * 0.07), r = Math.min(8, w * 0.06);
    if (shape === 'pan') {
      s += '<path class="gc-obj" d="M' + r1(x0 + taper) + ',' + r1(y0) +
        ' L' + r1(x1 - taper) + ',' + r1(y0) +
        ' L' + r1(x1) + ',' + r1(baseY - 4) + ' Q' + r1(x1) + ',' + r1(baseY) + ' ' + r1(x1 - 5) + ',' + r1(baseY) +
        ' L' + r1(x0 + 5) + ',' + r1(baseY) + ' Q' + r1(x0) + ',' + r1(baseY) + ' ' + r1(x0) + ',' + r1(baseY - 4) + ' Z"/>';
      s += '<ellipse class="gc-obj-line" cx="' + r1(cx) + '" cy="' + r1(y0) + '" rx="' + r1(w / 2 - taper) + '" ry="3.4"/>';
      /* 손잡이 */
      var hy = y0 + Math.min(h * 0.35, 12);
      var hl = Math.max(18, Math.min(44, w * 0.34));
      s += '<path class="gc-obj" d="M' + r1(x1 - 2) + ',' + r1(hy) + ' h' + r1(hl) +
        ' a4 4 0 0 1 0 8 h-' + r1(hl) + '"/>';
      s += '<circle class="gc-obj-line" cx="' + r1(x1 - 2 + hl - 7) + '" cy="' + r1(hy + 4) + '" r="1.7"/>';
      return s;
    }
    if (shape === 'bowl') {
      s += '<path class="gc-obj" d="M' + r1(x0) + ',' + r1(y0) + ' Q' + r1(cx) + ',' + r1(baseY + h * 0.06) + ' ' + r1(x1) + ',' + r1(y0) + ' Z"/>';
      s += line(x0, y0, x1, y0, 'gc-obj-line');
      return s;
    }
    if (shape === 'cup' || shape === 'kettle') {
      var bw = w * 0.74, bx0 = cx - bw / 2, bx1 = cx + bw / 2;
      s += '<path class="gc-obj" d="M' + r1(x0) + ',' + r1(y0) + ' L' + r1(bx0) + ',' + r1(baseY) +
        ' L' + r1(bx1) + ',' + r1(baseY) + ' L' + r1(x1) + ',' + r1(y0) + ' Z"/>';
      s += '<ellipse class="gc-obj-line" cx="' + r1(cx) + '" cy="' + r1(y0) + '" rx="' + r1(w / 2) + '" ry="3.4"/>';
      if (shape === 'cup') {
        s += '<path class="gc-obj" d="M' + r1(x1 - 2) + ',' + r1(y0 + h * 0.22) + ' a' + r1(Math.min(16, h * 0.2)) + ',' + r1(Math.min(16, h * 0.2)) + ' 0 1 1 0,' + r1(Math.min(24, h * 0.4)) + '"/>';
      } else {
        /* 주전자: 주둥이(몸통 벽에 붙임) · 아치 손잡이 · 뚜껑 꼭지 */
        s += '<path class="gc-obj" d="M' + r1(x0 + 10) + ',' + r1(y0 + 1) +
          ' L' + r1(Math.max(6, x0 - 20)) + ',' + r1(y0 - 12) +
          ' L' + r1(Math.max(10, x0 - 12)) + ',' + r1(y0 + 4) +
          ' L' + r1(x0 + 10) + ',' + r1(y0 + 9) + ' Z"/>';
        var arc = Math.max(14, Math.min(34, y0 - 8));
        s += '<path class="gc-obj-line" d="M' + r1(x0 + 10) + ',' + r1(y0 - 1) + ' Q' + r1(cx) + ',' + r1(y0 - 1 - arc * 2) + ' ' + r1(x1 - 10) + ',' + r1(y0 - 1) + '"/>';
        s += '<path class="gc-obj-line" d="M' + r1(cx - 5) + ',' + r1(y0 - 2) + ' q5,-6 10,0"/>';
      }
      return s;
    }
    /* pot 기본 */
    s += '<path class="gc-obj" d="M' + r1(x0 + taper) + ',' + r1(y0) +
      ' L' + r1(x1 - taper) + ',' + r1(y0) +
      ' L' + r1(x1) + ',' + r1(baseY - r) + ' Q' + r1(x1) + ',' + r1(baseY) + ' ' + r1(x1 - r) + ',' + r1(baseY) +
      ' L' + r1(x0 + r) + ',' + r1(baseY) + ' Q' + r1(x0) + ',' + r1(baseY) + ' ' + r1(x0) + ',' + r1(baseY - r) + ' Z"/>';
    s += '<ellipse class="gc-obj-line" cx="' + r1(cx) + '" cy="' + r1(y0) + '" rx="' + r1(w / 2 - taper) + '" ry="3.4"/>';
    /* 양손 손잡이 */
    if (w > 60) {
      s += '<path class="gc-obj" d="M' + r1(x0 + taper - 1) + ',' + r1(y0 + 7) + ' h-8 a5 5 0 0 0 0,10 h8"/>';
      s += '<path class="gc-obj" d="M' + r1(x1 - taper + 1) + ',' + r1(y0 + 7) + ' h8 a5 5 0 0 1 0,10 h-8"/>';
    } else {
      s += '<path class="gc-obj" d="M' + r1(x1 - taper + 1) + ',' + r1(y0 + 7) + ' h7 a4.5 4.5 0 0 1 0,9 h-7"/>';
    }
    return s;
  }

  /* 액체 채움(용량) — 몸통 기울기를 따라 안쪽으로 그린다 */
  function fillShape(cx, baseY, w, h, yTop, taper, opacity) {
    var f = Math.max(0, Math.min(1, (yTop - (baseY - h)) / Math.max(1, h)));
    var hwTop = w / 2 - taper * f - 4;
    var hwBot = w / 2 - taper - 4;
    if (hwTop < 2 || hwBot < 2) return '';
    var yb = baseY - 5;
    return '<path class="gc-fill" d="M' + r1(cx - hwTop) + ',' + r1(yTop) +
      ' L' + r1(cx + hwTop) + ',' + r1(yTop) +
      ' L' + r1(cx + hwBot) + ',' + r1(yb) +
      ' L' + r1(cx - hwBot) + ',' + r1(yb) + ' Z"' +
      ' fill="' + C.accent + '" opacity="' + (opacity || 0.16) + '"/>';
  }

  /* ── 5. 종류별 도식 ─────────────────────────────────────── */
  function drawRound(m) {
    var shape = /^(pot|pan|bowl|cup|kettle)$/.test(m.shape) ? m.shape : 'pot';
    var dmm = m.diameter ? m.diameter.mm : (m.w ? m.w.mm : 240);
    var hmm = m.h ? m.h.mm : dmm * 0.42;
    var maxW = 160, maxH = 112;
    var s = Math.min(maxW / dmm, maxH / hmm);
    var wDisp = clamp(dmm * s, 34, maxW);
    var hDisp = clamp(hmm * s, 12, maxH);
    if (Math.abs(hmm * s - hDisp) > 2 || Math.abs(dmm * s - wDisp) > 2) m.scaled = true;
    var baseY = 156, cx = 124, top = baseY - hDisp;
    var svg = '';
    /* 받침 그림자 */
    svg += '<ellipse cx="' + cx + '" cy="' + (baseY + 5) + '" rx="' + r1(wDisp * 0.55) + '" ry="3" fill="' + C.ink + '" opacity=".07"/>';
    svg += silhouette(shape, cx, baseY, wDisp, hDisp);
    if (m.capacity && (shape === 'pot' || shape === 'kettle' || shape === 'cup')) {
      var level = baseY - hDisp * 0.55;
      svg += fillShape(cx, baseY, wDisp, hDisp, level, Math.min(10, wDisp * 0.07), 0.14);
    }
    /* 지름 */
    if (m.diameter) {
      svg += dimH(cx - wDisp / 2, cx + wDisp / 2, 190, '지름 ' + fmt(m.diameter), 205);
    } else {
      svg += dimH(cx - wDisp / 2, cx + wDisp / 2, 190, fmt(m.bare || { v: 0, unit: 'cm' }), 205);
    }
    /* 높이 */
    if (m.h) {
      var hx = cx + wDisp / 2 + 22;
      if (hx + 66 > VB_W) hx = VB_W - 66;
      svg += dimV(hx, top, baseY, '높이 ' + fmt(m.h), 'right');
    }
    if (m.capacity) {
      svg += txt(VB_W - 10, 26, '용량 ' + m.capacity.text, 'end', 12, C.accent, 700);
    }
    return svg;
  }

  function drawRect(m) {
    var wmm = m.w.mm, dmm = m.d.mm, hmm = m.h ? m.h.mm : 0;
    var maxW = 132, maxH = 88;
    var s = Math.min(maxW / wmm, hmm ? maxH / hmm : 99);
    var wDisp = clamp(wmm * s, 50, maxW);
    var hDisp = hmm ? clamp(hmm * s, 12, maxH) : 0;
    if (hmm && Math.abs(hmm * s - hDisp) > 2) m.scaled = true;
    var svg = '';
    if (hmm) {
      var dx = 30, dy = 20;
      var x0 = 96, baseY = 160, y0 = baseY - hDisp;
      /* 앞면 */
      svg += '<path class="gc-obj" d="M' + x0 + ',' + r1(y0) + ' h' + r1(wDisp) + ' v' + r1(hDisp) + ' h-' + r1(wDisp) + ' Z"/>';
      /* 윗면 */
      svg += '<path class="gc-obj-face" d="M' + x0 + ',' + r1(y0) + ' l' + dx + ',-' + dy + ' h' + r1(wDisp) + ' l-' + dx + ',' + dy + ' Z"/>';
      /* 옆면 */
      svg += '<path class="gc-obj-face" d="M' + r1(x0 + wDisp) + ',' + r1(y0) + ' l' + dx + ',-' + dy + ' v' + r1(hDisp) + ' l-' + dx + ',' + dy + ' Z"/>';
      /* 가로 */
      svg += dimH(x0, x0 + wDisp, 190, '가로 ' + fmt(m.w), 205);
      /* 높이 */
      svg += dimV(x0 - 16, y0, baseY, '높이 ' + fmt(m.h), 'left');
      /* 주방가전: 앞면 조작부 */
      if (m.shape === 'appliance' && hDisp > 26) {
        svg += line(x0 + 3, y0 + hDisp * 0.34, x0 + wDisp - 3, y0 + hDisp * 0.34, 'gc-obj-line');
        svg += '<circle class="gc-obj-line" cx="' + r1(x0 + 12) + '" cy="' + r1(y0 + hDisp * 0.17) + '" r="3.4"/>';
        svg += '<circle class="gc-obj-line" cx="' + r1(x0 + 24) + '" cy="' + r1(y0 + hDisp * 0.17) + '" r="3.4"/>';
      }
      /* 세로(깊이) */
      svg += line(x0 + wDisp - 2, baseY - 2, x0 + wDisp + dx - 2, baseY - dy - 2, 'gc-dl');
      svg += txt(x0 + wDisp + dx + 4, baseY - dy - 6, '세로 ' + fmt(m.d), 'start', 11.5, C.ink, 600);
    } else {
      /* 평면도 */
      var rx = 70, ry = 46, wi = clamp(wmm / Math.max(wmm, dmm) * 150, 50, 150);
      var di = clamp(dmm / Math.max(wmm, dmm) * 96, 34, 96);
      var top = 40;
      svg += '<rect class="gc-obj" x="' + rx + '" y="' + top + '" width="' + r1(wi) + '" height="' + r1(di) + '" rx="3"/>';
      svg += '<rect class="gc-obj-line" x="' + (rx + 5) + '" y="' + (top + 5) + '" width="' + r1(wi - 10) + '" height="' + r1(di - 10) + '" rx="2"/>';
      svg += dimH(rx, rx + wi, top + di + 34, '가로 ' + fmt(m.w), top + di + 49);
      svg += dimV(rx + wi + 18, top, top + di, '세로 ' + fmt(m.d), 'right');
    }
    return svg;
  }

  function drawCapacity(m) {
    var shape = /^(cup|kettle|pot|bowl|pan)$/.test(m.shape) ? m.shape : 'pot';
    if (shape === 'pan') shape = 'pot';
    var baseY = 158, cx = 138, wDisp = 148, hDisp = 108;
    var svg = '<ellipse cx="' + cx + '" cy="' + (baseY + 5) + '" rx="' + r1(wDisp * 0.55) + '" ry="3" fill="' + C.ink + '" opacity=".07"/>';
    svg += silhouette(shape, cx, baseY, wDisp, hDisp);
    svg += fillShape(cx, baseY, wDisp, hDisp, baseY - hDisp * 0.72, Math.min(10, wDisp * 0.07), 0.18);
    /* 눈금선 */
    for (var i = 1; i <= 3; i++) {
      var gy = baseY - (hDisp - 8) * i / 4;
      svg += line(cx - wDisp / 2 + 6, gy, cx - wDisp / 2 + 16, gy, 'gc-dl-tick');
    }
    svg += txt(14, 26, '용량 ' + m.capacity.text, 'start', 16, C.ink, 700);
    if (m.count) svg += txt(VB_W - 10, 22, m.count + '개입', 'end', 11, C.mute, 600);
    if (m.diameter) {
      svg += dimH(cx - wDisp / 2, cx + wDisp / 2, 172, '지름 ' + fmt(m.diameter), 188);
    } else {
      svg += txt(cx, 198, '들이 기준 도식 · 정확한 치수는 규격 표 참고', 'middle', 10.5, C.mute);
    }
    return svg;
  }

  function drawLength(m) {
    var lmm = m.len ? m.len.mm : 300;
    var max = 210, x0 = 70;
    var wDisp = clamp(lmm / 10 * 7, 60, max); /* 10mm ↔ 7px 기준, 아주 길면 잘라 표시 */
    if (lmm / 10 * 7 > max) m.scaled = true;
    var y = 96;
    var svg = '';
    if (m.shape === 'tray') {
      /* 사각 트레이·선반: 얕은 판 */
      svg += '<path class="gc-obj" d="M' + x0 + ',' + (y - 24) + ' h' + r1(wDisp) + ' v16 l-' + r1(Math.min(16, wDisp * 0.1)) + ',8 h-' + r1(wDisp - 2 * Math.min(16, wDisp * 0.1)) + ' l-' + r1(Math.min(16, wDisp * 0.1)) + ',-8 Z"/>';
      svg += '<path class="gc-obj-face" d="M' + x0 + ',' + (y - 24) + ' l10,-8 h' + r1(wDisp) + ' l-10,8 Z"/>';
    } else if (m.shape === 'appliance' || m.shape === 'box') {
      svg += '<path class="gc-obj" d="M' + x0 + ',' + (y - 30) + ' h' + r1(wDisp) + ' v40 h-' + r1(wDisp) + ' Z"/>';
      svg += '<path class="gc-obj-face" d="M' + x0 + ',' + (y - 30) + ' l14,-10 h' + r1(wDisp) + ' l-14,10 Z"/>';
    } else {
      svg += '<rect class="gc-obj" x="' + x0 + '" y="' + (y - 9) + '" width="' + r1(wDisp) + '" height="18" rx="9"/>';
      svg += '<rect class="gc-obj-face" x="' + (x0 + wDisp - 22) + '" y="' + (y - 6) + '" width="16" height="12" rx="4"/>';
    }
    var axis = m.axis || '길이';
    svg += dimH(x0, x0 + wDisp, y + 30, (m.range ? axis + ' ' + fmt(m.range.lo) + '~' + fmt(m.range.hi) : axis + ' ' + fmt(m.len)), y + 46);
    if (m.h) svg += txt(x0 + wDisp + 8, y - 16, '높이 ' + fmt(m.h), 'start', 11, C.soft, 600);
    if (m.weight) svg += txt(VB_W - 10, 24, m.weight.text, 'end', 12, C.accent, 700);
    return svg;
  }

  function drawFallback(m) {
    var frame = { x: 34, y: 26, w: 292, h: 134 };
    var svg = '';
    svg += '<rect class="gc-df" x="' + frame.x + '" y="' + frame.y + '" width="' + frame.w + '" height="' + frame.h + '" rx="10"/>';
    /* 가운데 실루엣 */
    var shape = m.shape === 'tool' ? 'tool' : (isRoundShape(m.shape) ? 'pot' : 'box');
    var cx = 118, cy = 96;
    if (shape === 'tool') {
      svg += '<rect class="gc-obj" x="' + (cx - 46) + '" y="' + (cy - 7) + '" width="92" height="14" rx="7"/>';
    } else if (shape === 'pot') {
      svg += '<path class="gc-obj" d="M' + (cx - 40) + ',' + (cy - 26) + ' L' + (cx + 40) + ',' + (cy - 26) +
        ' L' + (cx + 34) + ',' + (cy + 22) + ' L' + (cx - 34) + ',' + (cy + 22) + ' Z"/>';
      svg += '<ellipse class="gc-obj-line" cx="' + cx + '" cy="' + (cy - 26) + '" rx="40" ry="4"/>';
      svg += '<path class="gc-obj" d="M' + (cx - 41) + ',' + (cy - 18) + ' h-8 a4 4 0 0 0 0 9 h8"/>';
      svg += '<path class="gc-obj" d="M' + (cx + 41) + ',' + (cy - 18) + ' h8 a4 4 0 0 1 0 9 h-8"/>';
    } else {
      svg += '<path class="gc-obj" d="M' + (cx - 38) + ',' + (cy - 24) + ' h76 v46 h-76 Z"/>';
      svg += '<path class="gc-obj-face" d="M' + (cx - 38) + ',' + (cy - 24) + ' l14,-12 h76 l-14,12 Z"/>';
    }
    var main = m.grade ? '규격 ' + m.grade : '규격 표 참조';
    svg += txt(232, 92, main, 'middle', 15, C.ink, 700);
    svg += txt(232, 112, m.grade ? '정확한 치수는 규격 표 참고' : '상품 정보 표에서 확인', 'middle', 10.5, C.mute);
    /* 아래쪽 정보 칩 */
    var chips = (m.chips || []).slice(0, 3);
    if (!chips.length && m.notes.length) chips = [m.notes[0]];
    var chipY = 190;
    if (chips.length) {
      var total = 0, gap = 8, widths = [];
      for (var i = 0; i < chips.length; i++) {
        var wpx = Math.min(150, 12 + String(chips[i]).length * 8.2);
        widths.push(wpx); total += wpx + (i ? gap : 0);
      }
      var x = (VB_W - total) / 2;
      for (var j = 0; j < chips.length; j++) {
        svg += '<rect class="gc-chipbox" x="' + r1(x) + '" y="' + (chipY - 13) + '" width="' + r1(widths[j]) + '" height="20" rx="10"/>';
        svg += txt(x + widths[j] / 2, chipY + 1, chips[j], 'middle', 10.5, C.soft, 600);
        x += widths[j] + gap;
      }
    }
    return svg;
  }

  /* ── 6. 조립 ─────────────────────────────────────────────── */
  function ariaFor(m) {
    var parts = (m.labels || []).join(', ');
    var name = m.product ? m.product + ' ' : '';
    return name + '치수 도식 — ' + (parts || '규격 표 참조');
  }

  function buildSvg(m, opts) {
    var body = '';
    if (m.kind === 'round') body = drawRound(m);
    else if (m.kind === 'rect') body = drawRect(m);
    else if (m.kind === 'capacity') body = drawCapacity(m);
    else if (m.kind === 'length') body = drawLength(m);
    else body = drawFallback(m);
    var theme = (opts && opts.theme === 'dark') ? ' gc-dim-dark' : '';
    return '<svg class="gc-dim-svg' + theme + '" viewBox="0 0 ' + VB_W + ' ' + VB_H + '" role="img" aria-label="' + esc(ariaFor(m)) + '">' +
      '<title>' + esc(ariaFor(m)) + '</title>' +
      '<rect class="gc-dim-bg" x="0" y="0" width="' + VB_W + '" height="' + VB_H + '" fill="none"/>' +
      body +
      (m.scaled ? txt(VB_W - 8, VB_H - 6, '비율은 실제와 다를 수 있습니다', 'end', 9, C.mute) : '') +
      '</svg>';
  }

  function captionFor(m) {
    var parts = (m.labels || []).slice();
    if (m.notes && m.notes.length) parts = parts.concat(m.notes);
    return parts.join(' · ');
  }

  function renderDimensionSvg(product, selectedOption, opts) {
    var m = dimensionModel(product, selectedOption);
    return buildSvg(m, opts || {});
  }

  /**
   * 치수 도식 컴포넌트(HTML). SVG 문자열은 내부에 그대로 들어 있다.
   * opts.bare=true 이면 <svg>만 반환.
   */
  function renderDimensionDiagram(product, selectedOption, opts) {
    opts = opts || {};
    var m = dimensionModel(product, selectedOption);
    var svg = buildSvg(m, opts);
    if (opts.bare) return svg;
    var cls = 'gc-dim' + (opts.className ? ' ' + opts.className : '');
    var cap = opts.caption === false ? '' :
      '<figcaption class="gc-dim-cap"><b>' + esc(captionFor(m)) + '</b><span class="gc-dim-note">표기 기준 도식</span></figcaption>';
    return '<figure class="' + cls + '" data-kind="' + m.kind + '" data-shape="' + esc(m.shape) + '" data-source="' + esc(m.source) + '">' +
      svg + cap + '</figure>';
  }

  return {
    version: '1.0.0',
    VB_W: VB_W, VB_H: VB_H,
    parseSizeText: parseSizeText,
    classifyShape: classifyShape,
    dimensionModel: dimensionModel,
    renderDimensionSvg: renderDimensionSvg,
    renderDimensionDiagram: renderDimensionDiagram,
    esc: esc
  };
});
