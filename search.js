/* Search by symptom, not by part.
   Arabic text is normalised (harakat, tatweel, alef/ya/ta-marbuta variants)
   and Egyptian complaint words are expanded through a small synonym table so
   «بتسخن» finds «تسخن» and «بتنتش» finds «نتشة». No network, no index build:
   the corpus is small enough to scan on every keystroke. */
(function (global) {
  'use strict';

  var HARAKAT = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g;

  function normalize(s) {
    if (!s) return '';
    return String(s)
      .replace(HARAKAT, '')
      .replace(/[أإآٱ]/g, 'ا')
      .replace(/ى/g, 'ي')
      .replace(/ة/g, 'ه')
      .replace(/ؤ/g, 'و')
      .replace(/ئ/g, 'ي')
      .replace(/[^\w\u0600-\u06FF]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .toLowerCase();
  }

  /* Groups of single words an Egyptian owner uses for the same complaint.
     Query words are expanded through these; document text is never rewritten. */
  var GROUPS = [
    ['سخن', 'سخونه', 'حراره', 'حرار', 'تبريد', 'ردياتير', 'مروحه', 'ترموستات', 'غليان'],
    ['فرامل', 'فرمله', 'بريك', 'بريكات', 'تيل', 'اقراص', 'abs', 'بتحدف'],
    ['صوت', 'صرير', 'صفير', 'ونه', 'طقطقه', 'خبطه', 'خشونه', 'رنه'],
    ['نتش', 'نتشه', 'رجه', 'اهتزاز', 'رعشه', 'تعليق'],
    ['زيت', 'الزيت'],
    ['لمبه', 'انذار', 'تحذير', 'تشيك', 'check', 'علامه'],
    ['دخان', 'دخنه'],
    ['ريحه', 'رايحه'],
    ['دبرياج', 'كلتش', 'فرشته'],
    ['فتيس', 'جير', 'نقل', 'غيار', 'غيارات', 'اتوماتيك', 'مانيوال', 'dp0'],
    ['دركسيون', 'توجيه', 'باور', 'steering'],
    ['عفشه', 'مساعدين', 'مقصات', 'جلب', 'دروبلينك'],
    ['بطاريه', 'شحن', 'دينامو', 'مارش', 'بطلت'],
    ['تكييف', 'كمبروسر', 'فريون'],
    ['بنزين', 'وقود', 'تفويل', 'استهلاك'],
    ['ميه', 'مية', 'تسريب', 'تنقيط', 'خرطوم'],
    ['كاوتش', 'اطار', 'عجل', 'بنشر'],
    ['كاتينه', 'سير', 'طقم', 'شداد', 'بليه'],
    ['شكمان', 'حساس', 'اكسجين', 'تلوث', 'cel'],
    ['صدا', 'صاج', 'بارومه', 'دهان'],
    ['استدعاء', 'recall', 'حملات']
  ];

  /* English words an owner might type, mapped to the Arabic word used in the text. */
  var LATIN = {
    oil: 'زيت', brake: 'فرامل', brakes: 'فرامل', check: 'تشيك', gearbox: 'فتيس',
    gear: 'غيار', coolant: 'تبريد', battery: 'بطاريه', clutch: 'دبرياج',
    ac: 'تكييف', abs: 'abs', smoke: 'دخان', leak: 'تسريب', tyre: 'كاوتش', tire: 'كاوتش'
  };

  var EXPAND = {};
  GROUPS.forEach(function (g) {
    var norm = g.map(normalize);
    norm.forEach(function (w) { EXPAND[w] = norm; });
  });

  var QPREFIX = /^(وال|بال|فال|كال|لل|ال|بت|بي|ب|ت|ي|ن|و|ف|ك|ل)/;
  var DPREFIX = /^(وال|بال|فال|كال|لل|ال|و)/;

  function tokens(s) {
    var n = normalize(s);
    return n ? n.split(' ') : [];
  }

  /* document words lose the article so «الفرملة» answers «فرامل» */
  function docTokens(s) {
    return tokens(s).map(function (t) {
      var x = t.replace(DPREFIX, '');
      return x.length >= 3 ? x : t;
    });
  }

  /* query words lose the article and the present-tense prefix: «بتنتش» -> «نتش» */
  function stems(tok) {
    var out = [tok], x = tok;
    for (var k = 0; k < 2; k++) {
      var y = x.replace(QPREFIX, '');
      if (y === x || y.length < 3) break;
      x = y;
      out.push(x);
    }
    return out;
  }

  function alternatives(tok) {
    var out = {};
    stems(tok).forEach(function (st) {
      out[st] = 1;
      if (LATIN[st]) out[LATIN[st]] = 1;
      var group = EXPAND[st];
      if (group) group.forEach(function (w) { out[w] = 1; });
    });
    return Object.keys(out);
  }

  function hit(docTokens, alts) {
    var best = 0;
    for (var i = 0; i < alts.length; i++) {
      var a = alts[i];
      if (a.length < 3 && a !== 'abs' && a !== 'cel') continue;
      for (var j = 0; j < docTokens.length; j++) {
        var d = docTokens[j];
        if (d === a) return 2;
        if (a.length >= 3 && d.length >= 3 && (d.indexOf(a) === 0 || a.indexOf(d) === 0)) best = best || 1;
        else if (a.length >= 4 && d.indexOf(a) >= 0) best = best || 1;
      }
    }
    return best;
  }

  function fieldScore(text, alts, weight) {
    var h = hit(docTokens(text), alts);
    return h ? weight * h : 0;
  }

  function search(data, query, opts) {
    opts = opts || {};
    var q = tokens(query);
    if (!q.length) return [];
    var groups = q.map(alternatives);
    var results = [];

    (data.faults || []).forEach(function (f) {
      if (opts.variant && opts.onlyMine) {
        if (opts.variant.g.indexOf(f.g) < 0) return;
        if (opts.variant.gearbox && f.gb.indexOf(opts.variant.gearbox) < 0) return;
      }
      var score = 0, matched = 0;
      groups.forEach(function (alts) {
        var s = fieldScore(f.name, alts, 4) + fieldScore(f.symptom, alts, 3) +
                fieldScore(f.cause, alts, 1) + fieldScore(f.action, alts, 1);
        if (s) { score += s; matched++; }
      });
      if (matched) {
        results.push({
          type: 'fault', id: f.id, title: f.name, badge: f.band,
          sub: f.symptom, meta: f.applies_to, all: matched === groups.length,
          score: score * (matched / groups.length) * (matched === groups.length ? 2 : 1)
        });
      }
    });

    (data.lights || []).forEach(function (l) {
      if (opts.variant && opts.onlyMine && l.g.indexOf(opts.variant.gen) < 0) return;
      var score = 0, matched = 0;
      groups.forEach(function (alts) {
        var s = fieldScore(l.name, alts, 4) + fieldScore(l.meaning, alts, 3) + fieldScore(l.action, alts, 1);
        if (s) { score += s; matched++; }
      });
      if (matched) {
        results.push({
          type: 'light', id: l.id, title: l.name, badge: l.badge,
          sub: l.meaning, meta: 'لمبة في التابلوه', all: matched === groups.length,
          score: score * (matched / groups.length) * (matched === groups.length ? 2 : 1)
        });
      }
    });

    (data.messages || []).forEach(function (m, i) {
      var score = 0, matched = 0;
      groups.forEach(function (alts) {
        var s = fieldScore(m.name, alts, 3) + fieldScore(m.ar, alts, 4) +
                fieldScore(m.meaning, alts, 3) + fieldScore(m.action, alts, 1);
        if (s) { score += s; matched++; }
      });
      if (matched) {
        results.push({
          type: 'message', id: 'msg' + i, title: m.ar, badge: m.badge,
          sub: m.name + ' — ' + m.meaning, meta: 'رسالة على الشاشة', all: matched === groups.length,
          score: score * (matched / groups.length) * (matched === groups.length ? 2 : 1)
        });
      }
    });

    results.sort(function (a, b) { return (b.all - a.all) || (b.score - a.score); });
    var full = results.filter(function (r) { return r.all; });
    var partial = results.filter(function (r) { return !r.all; });
    return (full.length >= 2 ? full : full.concat(partial)).slice(0, 14);
  }

  var api = { search: search, normalize: normalize, tokens: tokens, alternatives: alternatives };
  global.StepwaySearch = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
