/*! 그랑쉐프몰 V2 · 열원(heat_source)·재질(material) SVG 아이콘 모듈 v1.0
 *  작성: 3번(@jin_3) · 2026-11-28 · 4번(@jin_4) V2 시안에 그대로 꽂아 쓰는 독립 모듈
 *  - index.html·assets/app.js(V1 화면)는 건드리지 않는다. 로드만 하면 window.GC_V2_ICONS 로 쓴다.
 *  - 스타일은 assets/v2-components.css(.gc-heat/.gc-mat …)에서 온다. CSS 없이도 글자는 읽힌다.
 *
 *  API
 *    GC_V2_ICONS.renderHeatSourceBadges(heatSourceText, opts) -> string(HTML)
 *    GC_V2_ICONS.heatSourceInfo(heatSourceText)               -> [{key,label,full,state}]
 *    GC_V2_ICONS.renderMaterialChips(materialText, opts)      -> string(HTML)
 *    GC_V2_ICONS.materialInfo(materialText)                   -> [{key,label,feature}]
 *    GC_V2_ICONS.icon(name)                                   -> string(<svg>…</svg>)
 *    GC_V2_ICONS.HEAT_DEVICES / MATERIAL_FAMILIES             -> 정의표
 *    opts: {max:number, size:'sm'|'md', className:string}
 */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module && module.exports) module.exports = api;
  if (root) root.GC_V2_ICONS = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  /* ── 공통 유틸 ───────────────────────────────────────────── */
  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function norm(t) {
    return String(t == null ? '' : t)
      .replace(/[\uFF08]/g, '(').replace(/[\uFF09]/g, ')')
      .replace(/[\u00B7\u2027\u30FB]/g, '·')
      .replace(/\s+/g, ' ')
      .trim();
  }

  /* ── 아이콘(24×24, stroke=currentColor) ─────────────────── */
  var ICONS = {
    /* 열원 */
    ih: '<rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="12" cy="12" r="6.4" stroke-dasharray="2.4 2"/>' +
        '<circle cx="12" cy="12" r="2.1"/>',
    gas: '<circle cx="12" cy="13.6" r="6.2"/><path d="M12 7.4V4.4M6 9.2 3.6 7.6M18 9.2l2.4-1.6"/>' +
         '<path d="M12 9.6c1.5 1.7 2.4 2.7 2.4 3.9a2.4 2.4 0 1 1-4.8 0c0-1.2.9-2.2 2.4-3.9z"/>',
    highlight: '<circle cx="12" cy="12" r="5.6" stroke-dasharray="1.8 1.8"/><circle cx="12" cy="12" r="2.4"/>' +
               '<path d="M12 3.2v1.6M12 19.2v1.6M4.4 12H2.8M21.2 12h-1.6M6.6 6.6 5.5 5.5M17.4 6.6l1.1-1.1M6.6 17.4l-1.1 1.1M17.4 17.4l1.1 1.1"/>',
    oven: '<rect x="3.4" y="3" width="17.2" height="18" rx="2"/><path d="M3.4 8.4h17.2"/>' +
          '<circle cx="7" cy="5.7" r=".9"/><circle cx="10" cy="5.7" r=".9"/><path d="M6.4 14.4h11.2v4.2H6.4z"/>',
    microwave: '<rect x="2.6" y="5.4" width="18.8" height="13.2" rx="2"/><path d="M14.6 8.4v7.4H5.2V8.4z"/>' +
               '<path d="M17 9.4h1.6M17 12h1.6M17 14.6h1.6"/>',
    dishwasher: '<rect x="3.2" y="3" width="17.6" height="18" rx="2"/><path d="M3.2 7.6h17.6"/>' +
                '<circle cx="6.6" cy="5.3" r=".8"/><path d="M6.8 11.6c0-1.4 3-1.4 3 0M13.4 11.6c0-1.4 3-1.4 3 0"/>' +
                '<path d="M8.6 16.6h6.8"/>',
    direct_fire: '<path d="M12 2.8c3 3.8 5.4 6.1 5.4 9.4a5.4 5.4 0 0 1-10.8 0c0-3.3 2.4-5.6 5.4-9.4z"/>' +
                 '<path d="M12 10.6c1.3 1.6 2.1 2.5 2.1 3.6a2.1 2.1 0 0 1-4.2 0c0-1.1.8-2 2.1-3.6z"/>',
    electric: '<path d="M9 2.6v4.2M15 2.6v4.2"/><rect x="6.4" y="6.8" width="11.2" height="7.4" rx="2.6"/>' +
              '<path d="M12 14.2v3.4c0 1.6 1.4 2.6 3 2.4"/>',
    fuel: '<path d="M4.6 19.4l8.2-8.2M9.4 20.2l7.6-7.6"/><path d="M4.6 19.4l-1.4 1.4"/><path d="M13 3.2c2 2.4 3.6 4 3.6 6.2a3.6 3.6 0 0 1-7.2 0c0-2.2 1.6-3.8 3.6-6.2z"/>',
    brazier: '<path d="M3.6 10.4h16.8l-2 8.2H5.6z"/><circle cx="8.6" cy="12.8" r="1.4"/><circle cx="12" cy="12.4" r="1.4"/>' +
             '<circle cx="15.4" cy="12.9" r="1.4"/><path d="M9.2 8.2c.8-1.2 1.8-2 2.8-2s2 .8 2.8 2"/>',
    igniter: '<rect x="8" y="9.6" width="8" height="11.4" rx="2"/><path d="M10.4 9.6V7.2h3.2v2.4"/>' +
             '<path d="M12 2.6c1.6 2 2.6 3.2 2.6 4.6a2.6 2.6 0 0 1-5.2 0c0-1.4 1-2.6 2.6-4.6z"/>',
    none: '<circle cx="12" cy="12" r="8.4"/><path d="M12 7.4c1.7 2.1 2.8 3.3 2.8 5a2.8 2.8 0 0 1-5.6 0c0-1.7 1.1-2.9 2.8-5z"/><path d="M5 19 19 5" stroke-width="2.1"/>',
    /* 재질 */
    stainless: '<path d="M5.4 9.6h13.2v7.2a3.6 3.6 0 0 1-3.6 3.6H9a3.6 3.6 0 0 1-3.6-3.6z"/><path d="M3.6 9.6h16.8"/>' +
               '<path d="M12 2.4l.9 2.1 2.1.9-2.1.9-.9 2.1-.9-2.1L9 5.4l2.1-.9z"/>',
    aluminum: '<path d="M4.6 10.4h14.8l-1.6 8.2a2.4 2.4 0 0 1-2.4 2H8.6a2.4 2.4 0 0 1-2.4-2z"/><path d="M3 10.4h18"/>' +
              '<path d="M7.6 6.4 8.8 3.2M12 6.4V2.8M16.4 6.4l-1.2-3.2"/>',
    coating: '<path d="M3.6 12.6h12.8v3.2a4.4 4.4 0 0 1-4.4 4.4H8a4.4 4.4 0 0 1-4.4-4.4z"/><path d="M16.4 14.2h2.2a2 2 0 0 1 0 4h-2.2"/>' +
             '<circle cx="7" cy="9" r=".7"/><circle cx="10.2" cy="7.4" r=".7"/><circle cx="13.4" cy="9" r=".7"/><circle cx="8.6" cy="5.8" r=".7"/><circle cx="11.8" cy="4.2" r=".7"/>',
    cast_iron: '<path d="M3.4 12h12.4v3.4a4.6 4.6 0 0 1-4.6 4.6H8a4.6 4.6 0 0 1-4.6-4.6z"/><path d="M15.8 13.6H19a2.2 2.2 0 0 1 0 4.4h-3.2"/>' +
               '<path d="M6.4 9.4h6.6M7.4 6.8h4.6"/><path d="M5.6 20.8h9.2"/>',
    glass: '<path d="M7.4 3.4h9.2l-1 13.2a3.4 3.4 0 0 1-3.4 3.1h-.4a3.4 3.4 0 0 1-3.4-3.1z"/><path d="M8.2 8.8h7.6"/>' +
           '<path d="M10.2 12.4c1.2 1.2 2.2 1.2 3.4 0"/>',
    silicone: '<path d="M9.2 2.8h5.6v7.4c0 2.4 2.4 2.6 2.4 4.6 0 2-1.6 3.4-5.2 3.4s-5.2-1.4-5.2-3.4c0-2 2.4-2.2 2.4-4.6z"/>' +
              '<path d="M9.2 6.2h5.6"/>',
    wood: '<rect x="3.6" y="9.2" width="14" height="7" rx="3.4"/>' +
          '<ellipse cx="17.6" cy="12.7" rx="2.3" ry="3.5"/><path d="M17.6 10.2v5M16 12.7h3.2"/>' +
          '<path d="M6.6 12.7h7.4"/>',
    plastic: '<path d="M9.4 2.8h5.2v2.8l1.4 2v11a2 2 0 0 1-2 2h-4a2 2 0 0 1-2-2v-11l1.4-2z"/>' +
             '<path d="M8 10.4h8"/><path d="M10 14.4h4"/>',
    charcoal: '<path d="M4.6 15.4l2.8-3.2 3.4.9 1.2 3.4-2.6 2.6-3.6-.6z"/>' +
              '<path d="M12.6 12.2l2.6-2.2 3.6 1.2.6 3.4-2.8 2-3-1z"/><path d="M9.4 22l.8-1.4M15 21.4l.6-1.2"/>',
    paper: '<path d="M6 2.8h7.6L18.4 8v13.2H6z"/><path d="M13.4 2.8V8h5"/><path d="M8.6 12.4h6.4M8.6 15.6h6.4M8.6 18.4h4"/>',
    fabric: '<path d="M3.4 6.4c2.6 0 2.6 2.2 5.2 2.2s2.6-2.2 5.2-2.2 2.6 2.2 5.2 2.2"/>' +
            '<path d="M3.4 12c2.6 0 2.6 2.2 5.2 2.2s2.6-2.2 5.2-2.2 2.6 2.2 5.2 2.2"/>' +
            '<path d="M3.4 17.6c2.6 0 2.6 2.2 5.2 2.2s2.6-2.2 5.2-2.2 2.6 2.2 5.2 2.2"/>',
    metal: '<rect x="3.2" y="3.2" width="17.6" height="17.6" rx="1.6"/><path d="M9.1 3.2v17.6M14.9 3.2v17.6M3.2 9.1h17.6M3.2 14.9h17.6"/>',
    ceramic: '<path d="M4 11.4h16c0 5.2-3.6 9-8 9s-8-3.8-8-9z"/><path d="M4 11.4c1.4-1.2 3-1.8 8-1.8s6.6.6 8 1.8"/>' +
             '<path d="M9.4 13.6l1.6 1.8M13.6 14.6l1.2 1.4"/>',
    default: '<circle cx="12" cy="12" r="8.4"/><path d="M12 7.6v5.2l3 2"/>'
  };

  function icon(name, cls) {
    var body = ICONS[name] || ICONS['default'];
    return '<svg class="' + (cls || 'gc-ic') + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" ' +
      'stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' +
      body + '</svg>';
  }

  /* ── 열원 정의 ───────────────────────────────────────────── */
  /* order: 배지 표시 순서. re: 본문에서 찾을 패턴. */
  var HEAT_DEVICES = [
    { key: 'ih',         label: '인덕션',      full: '인덕션(IH)',        icon: 'ih',         re: /인덕션|(?:^|[^a-z])ih(?:[^a-z]|$)/i },
    { key: 'gas',        label: '가스',        full: '가스레인지',        icon: 'gas',        re: /가스/ },
    { key: 'highlight',  label: '하이라이트',  full: '전기 하이라이트',   icon: 'highlight',  re: /하이라이트|전기\s*레인지|전기\s*쿡\s*탑/ },
    { key: 'oven',       label: '오븐',        full: '오븐',              icon: 'oven',       re: /오븐/ },
    { key: 'microwave',  label: '전자레인지',  full: '전자레인지',        icon: 'microwave',  re: /전자\s*레인지/ },
    { key: 'dishwasher', label: '식기세척기',  full: '식기세척기',        icon: 'dishwasher', re: /식기\s*세척기|식세기/ },
    { key: 'direct_fire',label: '직화·숯불',   full: '직화·숯불',         icon: 'direct_fire',re: /직화|숯불|숯에\s*직접|불에\s*직접/ },
    { key: 'electric',   label: '전기(220V)',  full: '전기 코드 사용',    icon: 'electric',   re: /220\s*V|전기\s*전용|코드형/i },
    { key: 'brazier',    label: '숯 화구',     full: '숯을 담는 화구',    icon: 'brazier',    re: /화구/ },
    { key: 'fuel',       label: '연료',        full: '연료(숯·장작)',     icon: 'fuel',       re: /연료|태워|장작|연탄/ },
    { key: 'igniter',    label: '불꽃 점화',   full: '불꽃 점화 도구',    icon: 'igniter',    re: /점화|불꽃/ }
  ];
  var NEG_RE = /미지원|불가|불가능|사용할\s*수\s*없|사용\s*못|지원하지\s*않|지원\s*안|안\s*됨|안됨|사용\s*금지|✕|×/;
  var WARN_RE = /확인\s*필요|주의|일부|제한/;

  function clauses(text) {
    return norm(text).split(/[·,\/|;>]+/).map(function (c) { return c.trim(); }).filter(Boolean);
  }

  /**
   * 열원 문구를 기기별 상태로 파싱한다.
   * @returns {Array<{key,label,full,state}>} state: 'ok' | 'no' | 'warn'
   */
  function heatSourceInfo(heatSourceText) {
    var text = norm(heatSourceText);
    if (!text) return [];
    if (/직접\s*가열하지\s*않|가열하지\s*않|열을\s*가하지\s*않|불에\s*올리지\s*않/.test(text)) {
      return [{ key: 'none', label: '직접 가열 없음', full: '불에 직접 올리지 않는 제품', state: 'ok', icon: 'none' }];
    }
    var cs = clauses(text);
    var found = {}, order = [];
    for (var i = 0; i < HEAT_DEVICES.length; i++) {
      var dev = HEAT_DEVICES[i];
      for (var j = 0; j < cs.length; j++) {
        var c = cs[j];
        if (!dev.re.test(c)) continue;
        var state = 'ok';
        if (NEG_RE.test(c)) state = 'no';
        else if (WARN_RE.test(c)) state = 'warn';
        if (dev.key === 'electric' && !/전기\s*전용|220\s*V|코드형/i.test(c)) continue; /* '전기'만 = 하이라이트 */
        var prev = found[dev.key];
        var lb = dev.label;
        /* 원문이 '전기'라고만 적었으면 배지도 '전기'로 (하이라이트로 단정하지 않는다) */
        if (dev.key === 'highlight' && /전기/.test(c) && !/하이라이트/.test(c)) lb = '전기';
        /* 같은 기기가 긍정·부정 두 번 나오면 부정(미지원)을 남긴다. */
        if (!prev) { found[dev.key] = { key: dev.key, label: lb, full: dev.full, state: state, icon: dev.icon }; order.push(dev.key); }
        else if (prev.state === 'ok' && state === 'no') prev.state = 'no';
      }
    }
    /* '가스·전기 사용' 처럼 전기만 적힌 경우 → 하이라이트로 본다. */
    if (!found.highlight && !found.electric && /전기/.test(text) && !/전기\s*전용|220\s*V/i.test(text)) {
      found.highlight = {
        key: 'highlight',
        label: (/전기/.test(text) && !/하이라이트/.test(text)) ? '전기' : '하이라이트',
        full: '전기 하이라이트', state: NEG_RE.test(text) ? 'no' : 'ok', icon: 'highlight'
      };
      order.push('highlight');
    }
    var out = order.map(function (k) { return found[k]; });
    /* 지원 → 주의 → 미지원 순으로 정렬하되, 정의 순서를 유지한다. */
    var rank = { ok: 0, warn: 1, no: 2 };
    out = out.map(function (d, i) { return { d: d, i: i }; })
      .sort(function (a, b) { return (rank[a.d.state] - rank[b.d.state]) || (a.i - b.i); })
      .map(function (x) { return x.d; });
    if (!out.length) {
      /* 사전에 없는 문구라도 비워 두지 않고 원문을 그대로 한 칩으로 보여 준다. */
      var short = text.replace(/\s+/g, ' ').slice(0, 14);
      out = [{ key: 'etc', label: short, full: text, state: 'warn', icon: 'none' }];
    }
    return out;
  }

  /**
   * 열원 배지 HTML.
   * @param {string} heatSourceText  specs.heat_source 값
   * @param {{max?:number,size?:string,className?:string}} [opts]
   */
  function renderHeatSourceBadges(heatSourceText, opts) {
    opts = opts || {};
    var list = heatSourceInfo(heatSourceText);
    if (!list.length) return '';
    var max = opts.max || 6;
    var shown = list.slice(0, max);
    var html = shown.map(function (d) {
      var st = d.state === 'no' ? ' is-off' : (d.state === 'warn' ? ' is-warn' : ' is-on');
      var label = d.state === 'no' ? d.label + ' 미지원' : d.label;
      var title = d.full + (d.state === 'no' ? ' 사용 불가' : (d.state === 'warn' ? ' 사용 조건 확인' : ' 사용 가능'));
      return '<span class="gc-hb' + st + '" data-dev="' + d.key + '" data-state="' + d.state + '" role="listitem" title="' + esc(title) + '" aria-label="' + esc(title) + '">' +
        icon(d.icon, 'gc-hb-ic') + '<span class="gc-hb-t">' + esc(label) + '</span></span>';
    }).join('');
    if (list.length > max) {
      html += '<span class="gc-hb is-more" role="listitem" title="' + esc(list.slice(max).map(function (d) { return d.label; }).join(', ')) + '">+' + (list.length - max) + '</span>';
    }
    var cls = 'gc-heat' + (opts.size === 'sm' ? ' is-sm' : '') + (opts.className ? ' ' + opts.className : '');
    return '<div class="' + cls + '" role="list" aria-label="사용 열원">' + html + '</div>';
  }

  /* ── 재질 정의 ───────────────────────────────────────────── */
  var MATERIAL_FAMILIES = [
    { key: 'stainless', label: '스테인리스', icon: 'stainless', test: /스테인리스|스텐|sts|18-8|304|430|201(?![0-9])|통3중|3중|3겹/i,
      feature: '녹과 냄새가 적어 오래 씁니다' },
    { key: 'cast_iron', label: '무쇠·주철', icon: 'cast_iron', test: /무쇠|주철/,
      feature: '열을 오래 머금어 굽기에 좋습니다' },
    { key: 'aluminum',  label: '알루미늄', icon: 'aluminum', test: /알루미늄|양은|경질|다이캐스팅|아노다이징/,
      feature: '가볍고 열이 빠르게 퍼집니다' },
    { key: 'coating',   label: '코팅', icon: 'coating', test: /코팅|테프론|불소수지|마블|다이아몬드|그래핀|논스틱|법랑|에나멜|티타늄/,
      feature: '표면 코팅으로 눌어붙음이 적습니다' },
    { key: 'glass',     label: '유리', icon: 'glass', test: /유리|글라스/,
      feature: '내용물이 보이고 냄새가 배지 않습니다' },
    { key: 'silicone',  label: '실리콘', icon: 'silicone', test: /실리콘/,
      feature: '열에 강하고 유연합니다' },
    { key: 'wood',      label: '나무', icon: 'wood', test: /나무|원목|목재|대나무|마호가니|옻칠|우드/,
      feature: '손에 열이 덜 오고 질감이 좋습니다' },
    { key: 'plastic',   label: '플라스틱', icon: 'plastic', test: /플라스틱|폴리|PP(?![a-z])|PE(?![a-z])|PET(?![a-z])|PS(?![a-z])|ABS|PC(?![a-z])|PVC|나일론|아크릴|합성수지|베이클라이트|베이크라이트|폴리카보네이트|폴리아미드/,
      feature: '가볍고 물에 강합니다' },
    { key: 'charcoal',  label: '숯', icon: 'charcoal', test: /숯|목탄|연탄|브리켓|백탄|검탄|챠콜|장작/,
      feature: '연료용 숯으로 불이 오래갑니다' },
    { key: 'ignition',  label: '착화제', icon: 'fuel', test: /착화제|발화제|점화제/,
      feature: '불을 붙이는 데 쓰는 소재입니다' },
    { key: 'paper',     label: '종이', icon: 'paper', test: /종이|펄프|크라프트|전분/,
      feature: '한 번 쓰고 버리는 위생 소재입니다' },
    { key: 'fabric',    label: '섬유', icon: 'fabric', test: /부직포|면|타포린|폴리에스터|비스코스|레이온|아크릴사|원단|솔모|수세미|스펀지|PEVA/,
      feature: '흡수와 세척에 알맞은 소재입니다' },
    { key: 'metal',     label: '금속', icon: 'metal', test: /금속|철|스틸|철망|망|와이어|스프링|연마석|고리/,
      feature: '튼튼하고 변형이 적습니다' },
    { key: 'ceramic',   label: '도자기', icon: 'ceramic', test: /도자기|자기|흙|황토|점토|유약|페타라이트|세라믹/,
      feature: '담는 그릇으로 위생적입니다' }
  ];

  function featureFor(fam, text) {
    if (fam.key === 'stainless') {
      if (/3중|3겹|통3중/.test(text)) return '3중 바닥이라 열이 고르게 퍼집니다';
      if (/304|18-8/.test(text)) return '위생적인 304 계열 스테인리스입니다';
      return fam.feature;
    }
    if (fam.key === 'aluminum') {
      if (/코팅|경질피막|아노다이징|불소수지/.test(text)) return '가볍고 표면이 긁힘에 강합니다';
      return fam.feature;
    }
    if (fam.key === 'wood') {
      if (/옻칠/.test(text)) return '옻칠 마감으로 물과 때가 덜 뱁니다';
      if (/대나무/.test(text)) return '대나무라 가볍고 통풍이 잘 됩니다';
      return fam.feature;
    }
    return fam.feature;
  }

  /* 재질 문구에서 '손잡이/뚜껑/날' 같은 역할을 뽑아 칩 이름을 다듬는다. */
  function roleLabel(fam, text, idx, matched) {
    var after = text.slice(idx + matched.length, idx + matched.length + 8);
    var roles = ['손잡이', '뚜껑', '날', '거치대', '받침', '내솥', '테두리', '심', '상판'];
    for (var i = 0; i < roles.length; i++) {
      if (after.indexOf(roles[i]) >= 0 && !/^(과|와|은|는|이|가)/.test(after)) {
        if (fam.key === 'plastic' || fam.key === 'wood' || fam.key === 'silicone' || fam.key === 'metal' || fam.key === 'steel') {
          return fam.label + ' ' + roles[i];
        }
      }
    }
    return fam.label;
  }

  /**
   * 재질 문구를 패밀리 목록으로 파싱한다(복합 재질은 여러 개).
   * @returns {Array<{key,label,feature}>}
   */
  function materialInfo(materialText) {
    var text = norm(materialText);
    if (!text) return [];
    /* '표면·내면'의 '면'을 섬유로 읽지 않도록 지운다. */
    var probe = text.replace(/표면|내면|외면|이면|단면|하면/g, '□');
    var hits = [];
    for (var i = 0; i < MATERIAL_FAMILIES.length; i++) {
      var fam = MATERIAL_FAMILIES[i];
      var m = fam.test.exec(probe);
      if (!m) continue;
      /* '알루미늄 주물'은 알루미늄이지 무쇠가 아니다 */
      if (fam.key === 'cast_iron' && /알루미늄/.test(text)) continue;
      /* '세라믹 글라스'는 유리로 본다 */
      if (fam.key === 'ceramic' && /글라스|유리/.test(text) && !/도자기|자기|흙/.test(text)) continue;
      /* 숯이 있으면 '참나무'의 나무는 재질로 보지 않는다 */
      if (fam.key === 'wood' && /숯|목탄|연탄/.test(text) && !/장작|원목|나무\s*축|손잡이/.test(text)) continue;
      /* '세라믹 글라스 상판'은 유리다. */
      if (fam.key === 'ceramic' && /세라믹\s*글라스/.test(text)) continue;
      /* '세라믹 코팅'은 코팅이지 도자기 몸체가 아니다. */
      if (fam.key === 'ceramic' && /코팅/.test(text) && !/도자기|자기|흙|황토|점토/.test(text)) continue;
      /* 경질피막만 있으면 코팅 칩을 따로 만들지 않는다 */
      if (fam.key === 'coating' && /경질피막/.test(text) && !/코팅|불소수지|테프론|세라믹|마블|다이아몬드|그래핀|티타늄|법랑|에나멜/.test(text)) continue;
      var lb = roleLabel(fam, text, m.index, m[0]);
      if (fam.key === 'wood' && /대나무/.test(text)) lb = '대나무';
      if (fam.key === 'wood' && /마호가니|자작나무/.test(text) && !/대나무/.test(text)) lb = '나무';
      hits.push({
        key: fam.key,
        label: lb,
        feature: featureFor(fam, text),
        at: m.index
      });
    }
    /* 같은 패밀리 중복 제거 + 문구에 먼저 나온 재질을 앞세운다 */
    hits.sort(function (a, b) { return a.at - b.at; });
    var seen = {}, out = [];
    for (var k = 0; k < hits.length; k++) {
      if (seen[hits[k].key]) continue;
      seen[hits[k].key] = 1;
      out.push({ key: hits[k].key, label: hits[k].label, feature: hits[k].feature });
    }
    if (!out.length) {
      /* 사전에 없는 재질도 빈칸 대신 한 칩으로 남긴다. */
      out = [{ key: 'etc', label: text.slice(0, 12), feature: '상품 정보 표기 기준입니다' }];
    }
    return out;
  }

  /**
   * 재질 칩 HTML.
   * @param {string} materialText  specs.material 값
   * @param {{max?:number,size?:string,className?:string}} [opts]
   */
  function renderMaterialChips(materialText, opts) {
    opts = opts || {};
    var list = materialInfo(materialText);
    if (!list.length) return '';
    var max = opts.max || 4;
    var shown = list.slice(0, max);
    var iconOf = {};
    MATERIAL_FAMILIES.forEach(function (f) { iconOf[f.key] = f.icon; });
    var html = shown.map(function (d) {
      return '<span class="gc-mt" data-fam="' + d.key + '" role="listitem" title="' + esc(d.label + ' — ' + d.feature) + '">' +
        icon(iconOf[d.key] || 'default', 'gc-mt-ic') +
        '<span class="gc-mt-b"><b>' + esc(d.label) + '</b><i>' + esc(d.feature) + '</i></span></span>';
    }).join('');
    var cls = 'gc-mat' + (opts.size === 'sm' ? ' is-sm' : '') + (opts.className ? ' ' + opts.className : '');
    return '<div class="' + cls + '" role="list" aria-label="재질">' + html + '</div>';
  }

  return {
    version: '1.0.0',
    esc: esc,
    norm: norm,
    icon: icon,
    ICONS: ICONS,
    HEAT_DEVICES: HEAT_DEVICES,
    MATERIAL_FAMILIES: MATERIAL_FAMILIES,
    heatSourceInfo: heatSourceInfo,
    renderHeatSourceBadges: renderHeatSourceBadges,
    materialInfo: materialInfo,
    renderMaterialChips: renderMaterialChips
  };
});
