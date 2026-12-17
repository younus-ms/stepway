/* دليل ستيب واي — app shell, router and screens.
   Everything is local: no fetch, no analytics, no accounts. */
(function () {
  'use strict';

  var D = window.APP_DATA;
  var S = window.StepwaySearch;
  var view = document.getElementById('view');
  var updateBar = document.getElementById('updateBar');
  var onboard = document.getElementById('onboard');
  var swReg = null;
  var wantedReload = false;

  /* ------------------------------------------------------------ helpers */
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function ar(n) { return String(n); }
  function store(key, val) {
    try {
      if (val === undefined) {
        var raw = localStorage.getItem('sw.' + key);
        return raw === null ? null : JSON.parse(raw);
      }
      localStorage.setItem('sw.' + key, JSON.stringify(val));
    } catch (e) { /* private mode: keep working, just forget */ }
    return null;
  }
  function badgeClass(b) {
    return { 'قف فورًا': 'stop', 'الجراج الأسبوع ده': 'garage', 'راقبها': 'watch', 'معلومة': 'info' }[b] || 'plain';
  }
  function badge(b) { return '<span class="badge ' + badgeClass(b) + '">' + esc(b) + '</span>'; }
  function srcList(ids) {
    if (!ids || !ids.length) return '';
    return '<div class="src"><b>المصادر:</b> ' + ids.map(function (s) {
      return '<a href="#/sources/' + encodeURIComponent(s) + '">' + esc(s) + '</a>';
    }).join(' · ') + '</div>';
  }
  function byId(list, id) { for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i]; return null; }
  function variant() { return state.variant ? byId(D.variants, state.variant) : null; }
  function myFaults() {
    var v = variant();
    return D.faults.filter(function (f) {
      if (!state.onlyMine || !v) return true;
      if (f.g.indexOf(v.gen) < 0) return false;
      if (f.gb.indexOf(v.gearbox) < 0) return false;
      return true;
    });
  }

  var ICON = {
    home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10.5 12 3l9 7.5"/><path d="M5.5 9.5V21h13V9.5"/><path d="M9.5 21v-6h5v6"/></svg>',
    alert: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3.5 22 20H2L12 3.5z"/><path d="M12 9.5v5"/><circle cx="12" cy="17.4" r="1.1" fill="currentColor" stroke="none"/></svg>',
    bulb: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18h6"/><path d="M10 21h4"/><path d="M12 3a6 6 0 0 0-3.5 10.9V16h7v-2.1A6 6 0 0 0 12 3z"/></svg>',
    wrench: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14.5 3.5a5 5 0 0 0 6 6.4L11 19.4a2.9 2.9 0 0 1-4.1-4.1L16.4 5.8"/><path d="M4 20l2-2"/></svg>',
    dots: '<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="5" cy="12" r="1.9"/><circle cx="12" cy="12" r="1.9"/><circle cx="19" cy="12" r="1.9"/></svg>',
    search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/></svg>',
    back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6l6 6-6 6"/></svg>',
    car: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 15.5V12l1.8-4.2A2 2 0 0 1 7.6 6.5h8.8a2 2 0 0 1 1.8 1.3L20 12v3.5"/><path d="M4 12h16"/><circle cx="7.5" cy="17" r="1.6"/><circle cx="16.5" cy="17" r="1.6"/></svg>',
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12.5 9 17.5 20 6.5"/></svg>'
  };

  var state = {
    variant: store('variant'),
    onlyMine: store('onlyMine') !== false,
    faultBadge: 'all',
    lightBadge: 'all',
    maintTab: null,
    checkGroup: null,
    onb: { step: 'gen', gen: null, engine: null, gearbox: null },
    q: ''
  };
  var checks = store('checks') || {};

  /* ------------------------------------------------------------ chrome */
  function paintHeader() {
    var v = variant();
    var el = document.getElementById('carChip');
    el.innerHTML = v ? ('عربيتك: <span>' + esc(v.label) + '</span>') : 'لسه مختارتش عربيتك';
  }
  function paintTabs(active) {
    var tabs = [
      ['#/', 'الرئيسية', 'home'],
      ['#/faults', 'الأعطال', 'alert'],
      ['#/lights', 'اللمبات', 'bulb'],
      ['#/maint', 'الصيانة', 'wrench'],
      ['#/more', 'المزيد', 'dots']
    ];
    document.getElementById('tabbar').innerHTML = tabs.map(function (t) {
      var on = t[0] === active ? ' aria-current="page"' : '';
      return '<a href="' + t[0] + '"' + on + '>' + ICON[t[2]] + '<span>' + t[1] + '</span></a>';
    }).join('');
  }

  /* ------------------------------------------------------------ home */
  function renderHome() {
    var v = variant();
    var faults = myFaults();
    var h = '<div class="wrap">';

    if (!v) {
      h += '<div class="card" style="border:1px solid #f0dca6;background:#fffaeb">' +
        '<h3>اختار عربيتك الأول</h3>' +
        '<p class="sub">الجيل والمحرك والفتيس — بعدها التطبيق يوريك بس اللي ينطبق عليها.</p>' +
        '<button class="btn-primary" data-act="pick">اختار عربيتي</button></div>';
    } else {
      h += '<div class="card tap" data-act="pick"><div class="row"><div class="grow">' +
        '<div class="src">عربيتك</div><h3 style="margin-top:2px">' + esc(v.label) + '</h3>' +
        '<p class="sub">' + esc(v.note) + '</p></div><span class="chev">‹</span></div></div>';
    }

    h += '<form class="searchbox" data-act="search" style="margin-top:12px">' + ICON.search +
      '<input id="homeSearch" type="search" placeholder="اكتب العرض: بتسخن، صوت فرامل، بتنتش" autocomplete="off" enterkeyhint="search">' +
      '</form>';
    h += '<div class="sugg">' + ['بتسخن', 'صوت فرامل', 'بتنتش', 'لمبة المحرك', 'تكييف', 'مارش'].map(function (q) {
      return '<button data-q="' + esc(q) + '">' + esc(q) + '</button>';
    }).join('') + '</div>';

    h += '<h2 class="sect">الأربعة اللي بيدمروا الموتور</h2>';
    h += '<p class="lead">لو واحدة منهم ظهرت، مشوار الجراج بيستنى. الباقي كله يتظبط.</p>';
    D.critical.forEach(function (c, i) {
      h += '<div class="card"><div class="row"><div class="grow"><h3>' + esc(c.title) + '</h3></div>' +
        badge('قف فورًا') + '</div>' +
        '<details class="more"><summary>ليه وإيه العمل</summary>' +
        '<p class="sub" style="margin-top:8px">' + esc(c.why) + '</p>' +
        '<p style="margin:8px 0 0">' + esc(c.action) + '</p>' +
        srcList(c.sources) + '</details></div>';
    });

    h += '<h2 class="sect">اقرا إيه</h2><div class="tiles">';
    h += tile('#/faults', 'الأعطال', ar(faults.length) + ' عطل ينطبق على عربيتك', ICON.alert);
    h += tile('#/lights', 'لمبات التابلوه', ar(D.lights.length) + ' لمبة + ' + ar(D.messages.length) + ' رسالة', ICON.bulb);
    h += tile('#/maint', 'الصيانة', 'المواعيد والسوائل', ICON.wrench);
    h += tile('#/check', 'قبل ما تشتري', 'قايمة تعلّم عليها وانت واقف', ICON.check);
    h += '</div>';

    h += '<div class="note plain">الدليل ده مش دليل إصلاح: مفيش عزوم ربط ولا خطوات فك. مكانه يخليك تفهم وتقرر وتسأل صح. ' +
      '<a href="#/limits" style="text-decoration:underline">شوف اللي مش بنوصي بيه</a>.</div>';
    h += '<footer class="foot">بيانات على جهازك بس · <a href="#/about">عن التطبيق</a> · نسخة ' + esc(D.meta.version) + '</footer>';
    h += '</div>';
    return h;
  }

  function tile(href, t, d, ico) {
    return '<a class="tile" href="' + href + '"><span class="ico">' + ico + '</span>' +
      '<span class="t">' + esc(t) + '</span><span class="d">' + esc(d) + '</span></a>';
  }

  /* ------------------------------------------------------------ search */
  function renderSearch(q) {
    state.q = q || '';
    var h = '<div class="wrap"><div class="back"><a href="#/">' + ICON.back + ' الرئيسية</a></div>';
    h += '<form class="searchbox" data-act="search">' + ICON.search +
      '<input id="q" type="search" value="' + esc(state.q) + '" placeholder="اكتب العرض اللي عندك" autocomplete="off" enterkeyhint="search">' +
      '</form>';
    h += '<div id="results"></div></div>';
    return h;
  }
  function paintResults() {
    var box = document.getElementById('results');
    if (!box) return;
    var q = state.q.trim();
    if (!q) {
      box.innerHTML = '<p class="lead">اكتب بالعامية زي ما بتقول للميكانيكي. البحث بيغطي الأعطال ولمبات التابلوه ورسائل الكمبيوتر.</p>' +
        '<div class="sugg">' + ['بتسخن', 'صوت فرامل', 'بتنتش', 'رجة', 'لمبة المحرك', 'تكييف', 'دبرياج', 'مارش', 'استهلاك بنزين'].map(function (x) {
          return '<button data-q="' + esc(x) + '">' + esc(x) + '</button>';
        }).join('') + '</div>';
      return;
    }
    var res = S.search(D, q, { variant: variant(), onlyMine: false });
    if (!res.length) {
      box.innerHTML = '<div class="note">مفيش نتيجة لـ«' + esc(q) + '». جرّب كلمة واحدة بس من العرض، زي «سخونة» أو «نتشة» أو «صوت».</div>';
      return;
    }
    box.innerHTML = '<p class="lead">' + ar(res.length) + ' نتيجة لـ«' + esc(q) + '»</p>' + res.map(function (r) {
      var href = r.type === 'fault' ? '#/fault/' + r.id : (r.type === 'light' ? '#/lights/' + r.id : '#/lights/msg/' + r.id);
      return '<a class="card tap" href="' + href + '"><div class="row"><div class="grow">' +
        '<h3>' + esc(r.title) + '</h3><p class="sub">' + esc((r.sub || '').slice(0, 110)) + '</p>' +
        '<div class="tags" style="margin-top:7px">' + badge(r.badge) + '<span class="badge plain">' + esc(r.meta) + '</span></div>' +
        '</div><span class="chev">‹</span></div></a>';
    }).join('');
  }

  /* ------------------------------------------------------------ faults */
  function renderFaults() {
    var v = variant();
    var list = myFaults();
    if (state.faultBadge !== 'all') list = list.filter(function (f) { return f.band === state.faultBadge; });
    var h = '<div class="wrap"><h2 class="sect">الأعطال <span class="n">' + ar(list.length) + ' من ' + ar(D.faults.length) + '</span></h2>';
    h += '<div class="chips">';
    if (v) h += chip('only', state.onlyMine ? 'بتاع عربيتي بس' : 'كل الفئات', state.onlyMine, 'toggle');
    D.badges.forEach(function (b) {
      h += chip('band', b, state.faultBadge === b, 'band', b);
    });
    if (state.faultBadge !== 'all') h += chip('band', 'الكل', false, 'band', 'all');
    h += '</div>';
    if (!list.length) h += '<div class="note">مفيش أعطال في الفلتر ده.</div>';
    list.forEach(function (f) {
      h += '<a class="card tap" href="#/fault/' + f.id + '"><div class="row"><div class="grow">' +
        '<h3>' + esc(f.name) + '</h3><p class="sub">' + esc(f.symptom.slice(0, 120)) + (f.symptom.length > 120 ? '…' : '') + '</p>' +
        '<div class="tags" style="margin-top:7px">' + badge(f.band) + '<span class="badge plain">' + esc(f.applies_to) + '</span></div>' +
        '</div><span class="chev">‹</span></div></a>';
    });
    h += '</div>';
    return h;
  }
  function chip(kind, label, on, act, val) {
    return '<button class="chip" data-chip="' + kind + '" data-val="' + esc(val == null ? '' : val) + '" aria-pressed="' + (on ? 'true' : 'false') + '">' + esc(label) + '</button>';
  }

  function renderFault(id) {
    var f = byId(D.faults, id);
    if (!f) return '<div class="wrap"><div class="note">العطل مش موجود.</div></div>';
    var h = '<div class="wrap"><div class="back"><a href="#/faults">' + ICON.back + ' الأعطال</a></div>';
    h += '<div class="card"><h3 style="font-size:20px">' + esc(f.name) + '</h3>' +
      '<div class="tags" style="margin-top:8px">' + badge(f.band) + '<span class="badge plain">' + esc(f.applies_to) + '</span></div></div>';
    h += field('العرض', f.symptom);
    h += field('السبب', f.cause);
    h += field('التكلفة', f.cost, 'cost');
    h += field('تعمل إيه', f.action, 'do');
    h += '<div class="card"><div class="kv"><span class="k">درجة التأكد</span><span class="v">' + esc(f.confidence) + '</span></div>' +
      srcList(f.sources) + '</div>';
    h += '<div class="note plain">الأرقام دي مرجعية من مصادر مسمّاة، ومصنعية الورش مش منشورة في مصر. اطلب عرض مكتوب قبل أي شغل.</div>';
    h += '</div>';
    return h;
  }
  function field(k, v, kind) {
    return '<div class="card"><div class="src">' + esc(k) + '</div><p style="margin:4px 0 0;font-size:16.5px">' + esc(v) + '</p></div>';
  }

  /* ------------------------------------------------------------ lights */
  function renderLights() {
    var v = variant();
    var list = D.lights;
    if (v && state.onlyMine) list = list.filter(function (l) { return l.g.indexOf(v.gen) >= 0; });
    if (state.lightBadge !== 'all') list = list.filter(function (l) { return l.badge === state.lightBadge; });
    var h = '<div class="wrap"><h2 class="sect">لمبات التابلوه <span class="n">' + ar(list.length) + '</span></h2>';
    h += '<p class="lead">الرموز مرسومة للدليل على شكل الرمز المعروف، مش صور من عربية ولا رسومات رينو الرسمية. اضغط أي لمبة تشوف معناها وتعمل إيه.</p>';
    h += '<div class="chips">';
    D.badges.forEach(function (b) { h += chip('lband', b, state.lightBadge === b, 'lband', b); });
    if (state.lightBadge !== 'all') h += chip('lband', 'الكل', false, 'lband', 'all');
    h += '</div>';
    h += '<div class="grid-lights">';
    list.forEach(function (l) {
      h += '<a class="ltile" href="#/lights/' + l.id + '"><span class="sym">' + l.svg + '</span>' +
        '<span class="nm">' + esc(l.name) + '</span>' + badge(l.badge) + '</a>';
    });
    h += '</div>';

    h += '<h2 class="sect">رسائل الكمبيوتر النصية <span class="n">' + ar(D.messages.length) + '</span></h2>';
    h += '<p class="lead">الرسالة اللي بتظهر على الشاشة بالكلام، ومعناها وتعمل إيه.</p>';
    D.messages.forEach(function (m, i) {
      h += '<a class="card tap" href="#/lights/msg/' + i + '"><div class="row"><div class="grow">' +
        '<h3>' + esc(m.ar) + '</h3><p class="sub" dir="ltr" style="text-align:start">' + esc(m.name) + '</p>' +
        '<div class="tags" style="margin-top:7px">' + badge(m.badge) + '</div></div><span class="chev">‹</span></div></a>';
    });

    h += '<details class="more"><summary>الفرق بين الجيلين</summary><ul class="plain">' +
      D.lightsDifferences.map(function (d) { return '<li>' + esc(d) + '</li>'; }).join('') + '</ul></details>';
    h += '<details class="more"><summary>اللي مش متأكدين منه في اللمبات</summary><ul class="plain">' +
      D.lightsUnconfirmed.map(function (d) { return '<li>' + esc(d) + '</li>'; }).join('') + '</ul></details>';
    h += '</div>';
    return h;
  }

  function renderLight(id) {
    if (id.indexOf('msg') === 0) {
      var m = D.messages[Number(id.slice(3))];
      if (!m) return '<div class="wrap"><div class="note">الرسالة مش موجودة.</div></div>';
      return '<div class="wrap"><div class="back"><a href="#/lights">' + ICON.back + ' اللمبات</a></div>' +
        '<div class="card"><h3 style="font-size:20px">' + esc(m.ar) + '</h3>' +
        '<p class="sub" dir="ltr" style="text-align:start;font-weight:700">' + esc(m.name) + '</p>' +
        '<div class="tags" style="margin-top:8px">' + badge(m.badge) + '</div></div>' +
        field('المعنى', m.meaning) + field('تعمل إيه', m.action) +
        '<div class="card">' + srcList([m.src]) + '</div>' +
        '<div class="note plain">صياغة الرسالة على شاشتك ممكن تختلف (بتتعرّب أو بتتقصر)، لكن الفئة والمعنى ثابتين.</div></div>';
    }
    var l = byId(D.lights, id);
    if (!l) return '<div class="wrap"><div class="note">اللمبة مش موجودة.</div></div>';
    return '<div class="wrap"><div class="back"><a href="#/lights">' + ICON.back + ' اللمبات</a></div>' +
      '<div class="symbol-hero">' + l.svg + '</div>' +
      '<div class="card"><h3 style="font-size:20px">' + esc(l.name) + '</h3>' +
      '<div class="tags" style="margin-top:8px">' + badge(l.badge) + '<span class="badge plain">لون: ' + esc(l.color) + '</span>' +
      '<span class="badge plain">' + (l.gens === 'both' ? 'الجيلين' : (l.gens === 'g1' ? 'الجيل الأول' : 'الجيل الثاني')) + '</span></div></div>' +
      field('معناها', l.meaning) + field('تعمل إيه', l.action) + field('لو استنيت', l.risk) +
      '<div class="card">' + srcList(l.src.split(',').map(function (s) { return s.trim(); })) + '</div></div>';
  }

  /* ------------------------------------------------------------ maintenance */
  function renderMaint() {
    var v = variant();
    var tabs = [['k7m', D.maintenance.k7m.label], ['k4m', D.maintenance.k4m.label], ['shared', D.maintenance.shared.label]];
    if (!state.maintTab) state.maintTab = v ? v.maint : 'k4m';
    var cur = D.maintenance[state.maintTab] || D.maintenance.k4m;
    var h = '<div class="wrap"><h2 class="sect">الصيانة</h2>';
    h += '<p class="lead">' + esc(D.maintenance.note) + '</p>';

    h += '<div class="card" style="background:#12161b;color:#fff">' +
      '<div style="font-size:13px;color:#c8d0d8">قبل أي حاجة</div>' +
      '<h3 style="color:#fff;margin-top:2px">الأربعة اللي بيدمروا الموتور</h3>' +
      '<div style="display:grid;gap:6px;margin-top:8px">' +
      D.critical.map(function (c) { return '<div style="font-size:15.5px;color:#ffe9a8">• ' + esc(c.title) + '</div>'; }).join('') +
      '</div><details class="more"><summary style="color:#ffcc33">ليه وإيه العمل</summary>' +
      D.critical.map(function (c) {
        return '<div style="margin-top:12px"><b style="color:#ffcc33">' + esc(c.title) + '</b>' +
          '<p style="margin:4px 0 0;font-size:15px;color:#e8ecf0">' + esc(c.why) + '</p>' +
          '<p style="margin:6px 0 0;font-size:15px;color:#fff">' + esc(c.action) + '</p>' +
          '<div class="src" style="color:#93a0ad">' + esc((c.sources || []).join(' · ')) + '</div></div>';
      }).join('') + '</details></div>';

    h += '<div class="chips">' + tabs.map(function (t) {
      return '<button class="chip" data-chip="maint" data-val="' + t[0] + '" aria-pressed="' + (state.maintTab === t[0] ? 'true' : 'false') + '">' + esc(t[1]) + '</button>';
    }).join('') + '</div>';

    h += '<div class="card">';
    cur.rows.forEach(function (r) {
      h += '<div class="mrow"><div class="it">' + esc(r.item) + '</div>' +
        '<div class="iv">' + esc(r.interval) + '</div>' +
        '<div class="sp">' + esc(r.spec) + '</div>' +
        '<div class="tags"><span class="badge plain">' + esc(r.type) + '</span>' +
        '<span class="src">' + esc((r.sources || []).join(' · ')) + '</span></div></div>';
    });
    h += '</div>';

    h += '<h2 class="sect">ظروف مصر</h2><p class="lead">دي الأسباب اللي بتخلي الميعاد المرجعي يتقصّر في مصر.</p>';
    D.egypt.forEach(function (e) {
      h += '<div class="card"><h3>' + esc(e.title) + '</h3><p class="sub">' + esc(e.body) + '</p>' + srcList(e.sources) + '</div>';
    });
    h += '</div>';
    return h;
  }

  /* ------------------------------------------------------------ checklist */
  function renderCheck() {
    var v = variant();
    if (state.checkGroup == null) state.checkGroup = v ? v.checks : 1;
    var g = D.checks[state.checkGroup] || D.checks[1];
    var saved = checks[state.checkGroup] || {};
    var ok = 0, bad = 0;
    g.checks.forEach(function (c, i) { if (saved[i] === 'ok') ok++; else if (saved[i] === 'bad') bad++; });
    var total = g.checks.length;
    var pct = total ? Math.round(((ok + bad) / total) * 100) : 0;

    var h = '<div class="wrap"><h2 class="sect">قبل ما تشتري</h2>';
    h += '<p class="lead">علّم على كل بند وانت واقف عند العربية. كل حاجة بتتحفظ على جهازك، ومفيش حاجة بتتبعت لأي حد.</p>';
    h += '<div class="chips">' + D.checks.map(function (c, i) {
      return '<button class="chip" data-chip="check" data-val="' + i + '" aria-pressed="' + (state.checkGroup === i ? 'true' : 'false') + '">' + esc(c.short || c.variant) + '</button>';
    }).join('') + '</div>';

    h += '<div class="card"><div class="row"><div class="grow"><b>' + esc(g.variant) + '</b>' +
      '<div class="src">' + ar(ok) + ' تمام · ' + ar(bad) + ' فيها مشكلة · ' + ar(total - ok - bad) + ' لسه</div></div>' +
      '<div style="font-size:22px;font-weight:800">' + ar(pct) + '%</div></div>' +
      '<div class="progress"><i style="width:' + pct + '%"></i></div></div>';

    g.checks.forEach(function (c, i) {
      var st = saved[i] || '';
      h += '<div class="ck' + (st === 'ok' ? ' done' : (st === 'bad' ? ' bad-item' : '')) + '">' +
        '<div class="c">' + esc(c.c) + '</div>' +
        '<div class="how">' + esc(c.how) + '</div>' +
        '<div class="m">' + esc(c.m) + '</div>' +
        '<div class="acts"><button class="ok" data-ck="ok" data-i="' + i + '" aria-pressed="' + (st === 'ok') + '">تمام</button>' +
        '<button class="bad" data-ck="bad" data-i="' + i + '" aria-pressed="' + (st === 'bad') + '">فيها مشكلة</button></div></div>';
    });

    h += '<div class="card" style="border:1px solid #f0dca6;background:#fffaeb">' +
      '<h3>الخلاصة</h3>' +
      '<p class="sub">خلصت ' + ar(ok + bad) + ' من ' + ar(total) + '. ' +
      (bad ? 'عندك ' + ar(bad) + ' بند فيها مشكلة — استخدمهم في التفاوض، ومتنساش إن الإصلاح غير مسعّر لو البند متعلق بالموتور أو الفتيس.' :
        (ok === total ? 'كل البنود تمام — ده مش ضمان، بس دي الحاجات اللي بتتكشف بالعين والسمع.' : 'كمّل الباقي قبل ما تدفع عربون.')) + '</p>';
    if (bad) {
      h += '<ul class="plain">' + g.checks.map(function (c, i) {
        return saved[i] === 'bad' ? '<li><b>' + esc(c.c) + '</b> — ' + esc(c.m) + '</li>' : '';
      }).join('') + '</ul>';
    }
    h += '<button class="btn-ghost" data-act="clearCheck">امسح إجاباتي في القايمة دي</button></div>';
    h += '</div>';
    return h;
  }

  /* ------------------------------------------------------------ more / static */
  function renderMore() {
    var rows = [
      ['#/car', 'عربيتي', 'الجيل والمحرك والفتيس والمواصفات'],
      ['#/check', 'قبل ما تشتري', 'قايمة الفحص التفاعلية'],
      ['#/traps', 'أخطاء شائعة', ar(D.traps.length) + ' معلومة مغلوطة بتتكرر'],
      ['#/sources', 'المصادر', ar(D.sources.length) + ' مصدر مسمّى'],
      ['#/limits', 'اللي مش بنوصي بيه', 'حدود الدليل واللي مش متأكدين منه'],
      ['#/about', 'عن التطبيق', 'الإصدار وطريقة العمل']
    ];
    var h = '<div class="wrap"><h2 class="sect">المزيد</h2>';
    rows.forEach(function (r) {
      h += '<a class="card tap" href="' + r[0] + '"><div class="row"><div class="grow"><h3>' + esc(r[1]) + '</h3>' +
        '<p class="sub">' + esc(r[2]) + '</p></div><span class="chev">‹</span></div></a>';
    });
    h += '<button class="btn-ghost" data-act="update">دوّر على تحديث</button>';
    h += '<footer class="foot">نسخة ' + esc(D.meta.version) + ' · ' + esc(D.meta.date) + '</footer>';
    h += '</div>';
    return h;
  }

  function renderSources(anchor) {
    var h = '<div class="wrap"><div class="back"><a href="#/more">' + ICON.back + ' المزيد</a></div>' +
      '<h2 class="sect">المصادر <span class="n">' + ar(D.sources.length) + '</span></h2>' +
      '<p class="lead">كل رقم في الدليل مربوط بواحد من دول. الروابط بتفتح بره التطبيق ومحتاجة إنترنت.</p>';
    D.sources.forEach(function (s) {
      h += '<div class="card" id="s-' + esc(s.id) + '"><div class="row"><div class="grow">' +
        '<h3><span class="badge plain">' + esc(s.id) + '</span> ' + esc(s.title) + '</h3>' +
        '<div class="src">' + esc(s.type) + '</div>' +
        '<p class="sub" style="margin-top:6px">' + esc(s.supports) + '</p>' +
        '<p style="margin:8px 0 0"><a href="' + esc(s.url) + '" target="_blank" rel="noopener noreferrer" style="color:#1f5f8b;text-decoration:underline;font-size:14.5px" dir="ltr">' + esc(s.url) + '</a></p>' +
        '</div></div></div>';
    });
    h += '</div>';
    return h;
  }

  function renderTraps() {
    var h = '<div class="wrap"><div class="back"><a href="#/more">' + ICON.back + ' المزيد</a></div>' +
      '<h2 class="sect">أخطاء شائعة</h2><p class="lead">حاجات بتتقال كتير وبتتكرر، وغلط.</p>';
    D.traps.forEach(function (t) {
      h += '<div class="card"><div class="note warn" style="margin-top:0"><b>بيتقال:</b> ' + esc(t.wrong) + '</div>' +
        '<div class="note" style="background:#eef8f0;border-color:#c9e6d2;color:#17663a"><b>الصح:</b> ' + esc(t.right) + '</div>' +
        '<p class="sub">' + esc(t.why) + '</p>' + srcList(t.sources) + '</div>';
    });
    h += '</div>';
    return h;
  }

  function renderLimits() {
    var h = '<div class="wrap"><div class="back"><a href="#/more">' + ICON.back + ' المزيد</a></div>' +
      '<h2 class="sect">حدود الدليل</h2><ul class="plain">' +
      D.limits.map(function (l) { return '<li>' + esc(l) + '</li>'; }).join('') + '</ul>' +
      '<h2 class="sect">اللي مش قادرين نوصي بيه</h2><p class="lead">مفيش مصدر منشور، فبنقولها بصراحة بدل ما نخترع رقم.</p><ul class="plain">' +
      D.ungrounded.map(function (l) { return '<li>' + esc(l) + '</li>'; }).join('') + '</ul>' +
      '<h2 class="sect">في اللمبات كمان</h2><ul class="plain">' +
      D.lightsUnconfirmed.map(function (l) { return '<li>' + esc(l) + '</li>'; }).join('') + '</ul>' +
      '</div>';
    return h;
  }

  function renderAbout() {
    return '<div class="wrap"><div class="back"><a href="#/more">' + ICON.back + ' المزيد</a></div>' +
      '<h2 class="sect">عن التطبيق</h2>' +
      '<div class="card"><div class="kv"><span class="k">الاسم</span><span class="v">' + esc(D.meta.title) + '</span></div>' +
      '<div class="kv"><span class="k">الإصدار</span><span class="v">' + esc(D.meta.version) + ' · ' + esc(D.meta.date) + '</span></div>' +
      '<div class="kv"><span class="k">المحتوى</span><span class="v">' + ar(D.faults.length) + ' عطل · ' + ar(D.lights.length) + ' لمبة · ' + ar(D.messages.length) + ' رسالة · ' + ar(D.sources.length) + ' مصدر</span></div>' +
      '</div>' +
      '<div class="card"><h3>الخصوصية</h3><p class="sub">مفيش حسابات، مفيش تحليلات، مفيش إعلانات، ومفيش أي اتصال بالشبكة بعد أول تحميل. اختيار عربيتك وإجابات الفحص بتتخزن على جهازك بس.</p></div>' +
      '<div class="card"><h3>الرموز</h3><p class="sub">لمبات التابلوه مرسومة للدليل على شكل الرمز المعروف وبألوان الدليل، مش صور من عربية ولا رسومات رينو الرسمية. الصور دي للتوضيح مش للاستخدام التجاري.</p></div>' +
      '<div class="card"><h3>حدود المسؤولية</h3><p class="sub">' + esc(D.meta.note) + '</p></div>' +
      '</div>';
  }

  function renderCar() {
    var h = '<div class="wrap"><div class="back"><a href="#/more">' + ICON.back + ' المزيد</a></div>' +
      '<h2 class="sect">عربيتي</h2><p class="lead">اختار مرة واحدة، والتطبيق يوري بس اللي ينطبق.</p>';
    D.variants.forEach(function (v) {
      var on = state.variant === v.id;
      h += '<div class="card" style="' + (on ? 'border:1.5px solid #12161b' : '') + '">' +
        '<div class="row"><div class="grow"><h3>' + esc(v.label) + '</h3>' +
        '<p class="sub">' + esc(v.note) + '</p></div>' + (on ? '<span class="badge plain">مختارة</span>' : '') + '</div>' +
        '<div style="margin-top:8px">' + v.specs.map(function (s) {
          return '<div class="kv"><span class="k">' + esc(s[0]) + '</span><span class="v">' + esc(s[1]) + '</span></div>';
        }).join('') + '</div>' +
        '<button class="btn-ghost" data-act="setVariant" data-id="' + esc(v.id) + '">' + (on ? 'هي دي عربيتي' : 'اختار دي') + '</button>' +
        '</div>';
    });
    h += '<div class="note plain">' + esc(D.market.headline) + '</div>';
    h += '<details class="more"><summary>إزاي تعرف فئة عربيتك في دقيقة</summary><ul class="plain">' +
      D.market.identify.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></details>';
    h += '</div>';
    return h;
  }

  /* ------------------------------------------------------------ onboarding */
  function openOnboard() {
    state.onb = { step: 'gen', gen: null, engine: null, gearbox: null };
    onboard.hidden = false;
    paintOnboard();
  }
  function paintOnboard() {
    var o = state.onb;
    var h = '';
    if (o.step === 'gen') {
      h += '<h2>عربيتك إيه؟</h2><p>اختار الجيل الأول، وبعدها المحرك والفتيس.</p>';
      h += opt('g1', 'الجيل الأول — من ٢٠١١ إلى ٢٠١٥', '١.٦ ٨ صباب · مانيوال', o.gen === 'g1');
      h += opt('g2', 'الجيل الثاني — من ٢٠١٤ إلى ٢٠٢٣', '١.٦ ١٦ صباب · أوتوماتيك أو مانيوال', o.gen === 'g2');
      h += '<button class="btn-primary" data-onb="next"' + (o.gen ? '' : ' disabled') + '>التالي</button>';
      h += '<button class="btn-ghost" data-onb="skip">اختار بعدين</button>';
    } else if (o.step === 'engine') {
      h += '<h2>المحرك</h2><p>' + (o.gen === 'g1' ? 'الجيل الأول نزل بمحرك واحد في مصر.' : 'الجيل الثاني نزل بمحرك واحد في مصر.') + '</p>';
      h += opt('k7m', '١.٦ لتر ٨ صباب — ٩٠ حصان', 'K7M · سير كاتينة · كويل باك', o.engine === 'k7m', o.gen !== 'g1');
      h += opt('k4m', '١.٦ لتر ١٦ صباب — ١١٠ حصان', 'K4M · سير كاتينة · كويل لكل بوجيهة', o.engine === 'k4m', o.gen !== 'g2');
      h += '<button class="btn-primary" data-onb="next"' + (o.engine ? '' : ' disabled') + '>التالي</button>';
      h += '<button class="btn-ghost" data-onb="back">رجوع</button>';
    } else {
      h += '<h2>الفتيس</h2><p>' + (o.gen === 'g1' ? 'الجيل الأول مانيوال.' : 'الجيل الثاني نزل أوتوماتيك، وفيه مانيوال في السوق مش موثقة من رينو مصر.') + '</p>';
      if (o.gen === 'g1') {
        h += opt('mt', 'مانيوال ٥ سرعات', 'JR5', o.gearbox === 'mt');
      } else {
        h += opt('at', 'أوتوماتيك ٤ سرعات', 'DP0 · زيت LT 71141 بس', o.gearbox === 'at');
        h += opt('mt', 'مانيوال ٥ سرعات', 'موجودة في السوق، رينو مصر مش موثّقاها', o.gearbox === 'mt');
      }
      h += '<button class="btn-primary" data-onb="done"' + (o.gearbox ? '' : ' disabled') + '>خلصت</button>';
      h += '<button class="btn-ghost" data-onb="back">رجوع</button>';
    }
    onboard.querySelector('.sheet').innerHTML = h;
  }
  function opt(val, t, s, on, disabled) {
    return '<button class="opt" data-onb="opt" data-val="' + val + '" aria-pressed="' + (on ? 'true' : 'false') + '"' + (disabled ? ' disabled' : '') + '>' +
      '<b>' + esc(t) + '</b><span>' + esc(s) + '</span></button>';
  }
  function resolveVariant(o) {
    var id = o.gen + '-' + o.engine + '-' + o.gearbox;
    return byId(D.variants, id);
  }

  /* ------------------------------------------------------------ router */
  function route() {
    var hash = location.hash.replace(/^#\/?/, '');
    var qi = hash.indexOf('?');
    var qs = qi >= 0 ? hash.slice(qi + 1) : '';
    var path = qi >= 0 ? hash.slice(0, qi) : hash;
    var parts = path.split('/').filter(Boolean);
    var head = parts[0] || '';
    var html = '';
    var tab = '#/';

    if (!head) { html = renderHome(); tab = '#/'; }
    else if (head === 'search') {
      var p = {};
      qs.split('&').forEach(function (kv) { var a = kv.split('='); if (a[0]) p[a[0]] = decodeURIComponent(a[1] || ''); });
      html = renderSearch(p.q || ''); tab = '#/';
    }
    else if (head === 'faults') { html = renderFaults(); tab = '#/faults'; }
    else if (head === 'fault') { html = renderFault(parts[1]); tab = '#/faults'; }
    else if (head === 'lights') { html = parts[1] ? renderLight(decodeURIComponent(parts[1] + (parts[2] ? '/' + parts[2] : ''))) : renderLights(); tab = '#/lights'; }
    else if (head === 'maint') { html = renderMaint(); tab = '#/maint'; }
    else if (head === 'check') { html = renderCheck(); tab = '#/check'; }
    else if (head === 'more') { html = renderMore(); tab = '#/more'; }
    else if (head === 'sources') { html = renderSources(parts[1]); tab = '#/more'; }
    else if (head === 'traps') { html = renderTraps(); tab = '#/more'; }
    else if (head === 'limits') { html = renderLimits(); tab = '#/more'; }
    else if (head === 'about') { html = renderAbout(); tab = '#/more'; }
    else if (head === 'car') { html = renderCar(); tab = '#/more'; }
    else { html = renderHome(); }

    view.innerHTML = html;
    paintTabs(tab);
    paintHeader();
    window.scrollTo(0, 0);
    if (head === 'search') {
      paintResults();
      var inp = document.getElementById('q');
      if (inp) {
        inp.focus();
        inp.setSelectionRange(inp.value.length, inp.value.length);
      }
    }
    if (head === 'sources' && parts[1]) {
      var el = document.getElementById('s-' + parts[1]);
      if (el) el.scrollIntoView({ block: 'center' });
    }
  }

  /* ------------------------------------------------------------ events */
  document.addEventListener('click', function (e) {
    var t = e.target.closest('[data-act],[data-chip],[data-ck],[data-onb],[data-q]');
    if (!t) return;

    if (t.hasAttribute('data-q')) {
      e.preventDefault();
      location.hash = '#/search?q=' + encodeURIComponent(t.getAttribute('data-q'));
      return;
    }

    var act = t.getAttribute('data-act');
    if (act === 'pick') { e.preventDefault(); openOnboard(); return; }
    if (act === 'setVariant') {
      state.variant = t.getAttribute('data-id');
      store('variant', state.variant);
      state.checkGroup = null;
      state.maintTab = null;
      toast('تم. التطبيق بقى يوري اللي ينطبق على عربيتك.');
      route();
      return;
    }
    if (act === 'update') {
      if (!swReg) { toast('التحديث بيتظبط لما تفتح التطبيق من الرابط.'); return; }
      swReg.update().then(function () { toast('بندور على تحديث…'); }).catch(function () { toast('مش قادر أدور على تحديث دلوقتي.'); });
      return;
    }
    if (act === 'clearCheck') {
      delete checks[state.checkGroup];
      store('checks', checks);
      route();
      return;
    }

    var chipKind = t.getAttribute('data-chip');
    if (chipKind) {
      var val = t.getAttribute('data-val');
      if (chipKind === 'only') state.onlyMine = !state.onlyMine;
      if (chipKind === 'band') state.faultBadge = val;
      if (chipKind === 'lband') state.lightBadge = val;
      if (chipKind === 'maint') state.maintTab = val;
      if (chipKind === 'check') state.checkGroup = Number(val);
      if (chipKind === 'only') store('onlyMine', state.onlyMine);
      route();
      return;
    }

    var ck = t.getAttribute('data-ck');
    if (ck) {
      var i = Number(t.getAttribute('data-i'));
      var g = checks[state.checkGroup] || (checks[state.checkGroup] = {});
      g[i] = g[i] === ck ? null : ck;
      if (!g[i]) delete g[i];
      store('checks', checks);
      route();
      return;
    }

    var onb = t.getAttribute('data-onb');
    if (onb) {
      var o = state.onb;
      if (onb === 'opt') {
        var v = t.getAttribute('data-val');
        if (o.step === 'gen') { o.gen = v; o.engine = v === 'g1' ? 'k7m' : 'k4m'; o.gearbox = v === 'g1' ? 'mt' : null; }
        else if (o.step === 'engine') { o.engine = v; }
        else { o.gearbox = v; }
        paintOnboard();
        return;
      }
      if (onb === 'next') { o.step = o.step === 'gen' ? 'engine' : 'gearbox'; paintOnboard(); return; }
      if (onb === 'back') { o.step = o.step === 'gearbox' ? 'engine' : 'gen'; paintOnboard(); return; }
      if (onb === 'skip') { onboard.hidden = true; return; }
      if (onb === 'done') {
        var rv = resolveVariant(o);
        if (rv) { state.variant = rv.id; store('variant', rv.id); state.maintTab = null; state.checkGroup = null; }
        onboard.hidden = true;
        route();
        return;
      }
    }
  });

  document.addEventListener('submit', function (e) {
    var f = e.target.closest('[data-act="search"]');
    if (!f) return;
    e.preventDefault();
    var v = (f.querySelector('input') || {}).value || '';
    location.hash = '#/search?q=' + encodeURIComponent(v.trim());
  });

  document.addEventListener('input', function (e) {
    if (e.target.id !== 'q') return;
    state.q = e.target.value;
    paintResults();
  });

  window.addEventListener('hashchange', route);

  function toast(msg) {
    var d = document.createElement('div');
    d.textContent = msg;
    d.style.cssText = 'position:fixed;inset-inline:14px;bottom:calc(84px + env(safe-area-inset-bottom));z-index:60;background:#12161b;color:#fff;padding:12px 14px;border-radius:12px;font-size:15px;text-align:center;box-shadow:0 8px 24px rgba(0,0,0,.25)';
    document.body.appendChild(d);
    setTimeout(function () { d.remove(); }, 2600);
  }

  /* ------------------------------------------------------------ service worker */
  function showUpdate(worker) {
    updateBar.hidden = false;
    updateBar.innerHTML = '<span>فيه نسخة جديدة من الدليل</span><button id="doUpdate">تحديث</button>';
    document.getElementById('doUpdate').onclick = function () {
      wantedReload = true;
      worker.postMessage({ type: 'SKIP_WAITING' });
    };
  }
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    navigator.serviceWorker.register('./sw.js').then(function (reg) {
      swReg = reg;
      if (reg.waiting) showUpdate(reg.waiting);
      reg.addEventListener('updatefound', function () {
        var w = reg.installing;
        if (!w) return;
        w.addEventListener('statechange', function () {
          if (w.state === 'installed' && navigator.serviceWorker.controller) showUpdate(w);
        });
      });
      setInterval(function () { reg.update().catch(function () {}); }, 3600000);
    }).catch(function () {});
    /* reload only when the reader asked for the update, never on first install */
    navigator.serviceWorker.addEventListener('controllerchange', function () {
      if (wantedReload) location.reload();
    });
  }

  /* ------------------------------------------------------------ boot */
  route();
  if (!state.variant) setTimeout(openOnboard, 400);
})();
