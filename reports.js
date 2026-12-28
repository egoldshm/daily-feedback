/* דוחות, מופעים ומגמות. כל החישובים נעשים כאן, על התשובות שהשרת החזיר למי שמחובר. שום דבר לא נשמר בדפדפן. */
function Reports(H) {
  'use strict';
  var el = H.el, node = H.node, btn = H.btn, label = H.label, shift = H.shift, parse = H.parse;
  var D = null, loadedAt = 0, loading = false, PAGE = 30, SLOTS = ['#257de0', '#f47230', '#00b894'], GROUP = '#56675d';
  var R = { from: '', to: '', names: [], shown: PAGE }, T = { from: '', to: '', picks: {} };

  // ---------- נתונים ----------
  // הנתונים נטענים פעם אחת ונשארים בזיכרון של הדף בלבד, עד לחיצה על רענון או עד 9:00 בבוקר
  function current() { return ['Reports', 'Events', 'Trends'].filter(function (v) { return !el('view' + v).hidden; })[0]; }
  function stale() {
    var hour = H.state().morningHour, nine = new Date(); nine.setHours(hour == null ? 9 : hour, 0, 0, 0);
    return !D || (loadedAt < nine.getTime() && Date.now() >= nine.getTime());
  }
  function load(force) {
    if (!force && !stale()) { draw(); return; }
    if (loading) return;
    loading = true; bar();
    H.call('getData', [], function (x) {
      loading = false; D = index(x); loadedAt = Date.now(); bar(); draw();
      if (force) H.refresh(); // גם שורת "ענו X מתוך Y"
    }, function (e) { loading = false; bar(); if (D) draw(); H.fail(e); });
  }
  function bar() {
    var t = new Date(loadedAt), two = function (n) { return (n < 10 ? '0' : '') + n; }, b = el('dataRefresh');
    el('dataBar').hidden = !current();
    el('dataTime').textContent = !D ? 'טוען את התשובות...' : 'התשובות נכונות ל-' + two(t.getHours()) + ':' + two(t.getMinutes()) + (t.toDateString() === new Date().toDateString() ? '' : ', ' + t.getDate() + '/' + (t.getMonth() + 1));
    b.disabled = loading; b.textContent = loading ? 'רגע...' : 'רענון';
  }
  function draw() {
    var name = current(); if (!name) return;
    if (name === 'Reports') { drawReportFilters(); drawReport(); }
    if (name === 'Events') drawEventNames();
    if (name === 'Trends') { drawTrendFilters(); drawTrends(); }
  }

  /** כל תשובה הופכת לשורה אחת: יום, חניך, כותרת, דירוג, טקסט. כך כל סינון עובד אותו דבר על הכול. */
  function index(x) {
    var items = [], filled = {}, first = {}, names = [];
    x.events.forEach(function (r) { items.push({ d: r[0], n: r[1], t: r[2], r: Number(r[3]) || 0, raw: r[3], x: r[4], ev: true }); });
    x.daily.forEach(function (r) {
      filled[r[0] + '|' + r[1]] = true;
      if (!first[r[1]] || r[0] < first[r[1]]) first[r[1]] = r[0];
      if (names.indexOf(r[1]) < 0) names.push(r[1]);
      [['איך היה היום', r[2]], ['מה היה עוזר', r[3]], ['פערים לוגיסטיים', r[4]], [r[5] ? 'שאלה יומית: ' + r[5] : '', r[6]]].forEach(function (p) {
        if (p[0] && p[1]) items.push({ d: r[0], n: r[1], t: p[0], r: 0, x: p[1] });
      });
    });
    x.extra.forEach(function (r) {
      var rate = r[3] === 'rating';
      items.push({ d: r[0], n: r[1], t: r[2], r: rate ? Number(r[4]) || 0 : 0, raw: rate ? r[4] : '', x: rate ? '' : r[4].split('\n').join(r[3] === 'multi' ? ', ' : '\n'), k: r[3], a: r[4] });
    });
    var others = {}; // סכום הדירוגים של כל מופע בכל יום, כדי להשוות חניך לשאר הקבוצה
    items.forEach(function (i) { if (i.ev && i.r) { var k = i.d + '|' + i.t, o = others[k] = others[k] || [0, 0]; o[0] += i.r; o[1]++; } });
    var days = x.days.slice(); items.forEach(function (i) { if (days.indexOf(i.d) < 0) days.push(i.d); }); days.sort();
    return { items: items, filled: filled, first: first, names: names, days: days, others: others };
  }

  function avg(list) { return list.length ? list.reduce(function (a, b) { return a + b; }, 0) / list.length : null; }
  function f1(n) { return n == null ? '-' : n.toFixed(1); }
  function signed(n) { if (n == null) return '-'; var r = Math.round(n * 10) / 10; return r === 0 ? '0' : '\u200e' + (r > 0 ? '+' : '−') + Math.abs(r).toFixed(1); }
  function rated(items) { return items.filter(function (i) { return i.ev && i.r; }); }
  function mean(items) { return avg(rated(items).map(function (i) { return i.r; })); }
  function uniq(list) { return list.filter(function (x, i) { return list.indexOf(x) === i; }); }
  function by(items, key) { var m = {}; items.forEach(function (i) { (m[i[key]] = m[i[key]] || []).push(i); }); return m; }
  function within(from, to) { return D.items.filter(function (i) { return i.d >= from && i.d <= to; }); }
  function daysIn(from, to) { return D.days.filter(function (d) { return d >= from && d <= to; }); }
  function has(d, n) { return !!D.filled[d + '|' + n]; }
  function plain(s) { return String(s).replace(/["״׳'”“’]/g, '').replace(/\s+/g, ' ').trim().toLowerCase(); }
  function isLow(i) { return i.r > 0 && i.r <= H.state().lowRating; }
  function everyone() { var act = H.state().roster; return act.concat(D.names.filter(function (n) { return act.indexOf(n) < 0; }).sort()); }
  function short(d) { var x = parse(d); return x.getUTCDate() + '/' + (x.getUTCMonth() + 1); }
  function range(a, b) { return a === b ? label(a) : short(a) + ' עד ' + short(b); }

  /** הפער של חניך משאר הקבוצה, על אותם מופעים בדיוק. מנטרל ימים שהיו קשים או טובים לכולם. */
  function gap(items) {
    return avg(rated(items).map(function (i) { var o = D.others[i.d + '|' + i.t]; return o[1] > 1 ? i.r - (o[0] - i.r) / (o[1] - 1) : null; }).filter(function (x) { return x != null; }));
  }
  /** חמשת הימים האחרונים שמילא מול הימים שלפניהם. מתחת לשמונה ימים אין מספיק נתונים. */
  function move(items) {
    var m = by(rated(items), 'd'), days = Object.keys(m).sort();
    if (days.length < 8) return null;
    var val = function (list) { return avg(list.map(function (d) { return mean(m[d]); })); };
    return val(days.slice(-5)) - val(days.slice(0, -5));
  }
  function missedDays(n, from, to) {
    var today = H.state().today, active = H.state().roster.indexOf(n) >= 0;
    return !active || !D.first[n] ? [] : daysIn(from, to).filter(function (d) { return d >= D.first[n] && d < today && !has(d, n); });
  }

  // ---------- רכיבים ----------
  function table(heads, rows) {
    var wrap = node('div', null, 'scroll'), t = node('table'), tr = node('tr');
    heads.forEach(function (h) { tr.appendChild(node('th', h)); });
    t.appendChild(node('thead')).appendChild(tr);
    var tb = t.appendChild(node('tbody'));
    rows.forEach(function (r) {
      var x = tb.appendChild(node('tr'));
      r.forEach(function (c) { var td = x.appendChild(node('td')); if (c instanceof Node) td.appendChild(c); else td.textContent = c == null ? '-' : c; });
    });
    wrap.appendChild(t); return wrap;
  }
  function score(n) { return H.rate(n == null ? '' : f1(n)); }
  function link(text, fn) { return btn(text, fn, 'link'); }
  function section(box, title, hint) {
    var c = node('section', null, 'dcard'); c.appendChild(node('h3', title));
    if (hint) c.appendChild(node('p', hint, 'hint first')); box.appendChild(c); return c;
  }
  function tiles(box, list) {
    var w = node('div', null, 'tiles');
    list.forEach(function (x) { var t = node('div', null, 'tile'); t.appendChild(node('span', x[0])); t.appendChild(node('b', x[1])); if (x[2]) t.appendChild(node('small', x[2])); w.appendChild(t); });
    box.appendChild(w);
  }

  /** בחירת טווח: כפתורים מהירים ושני תאריכים. */
  function rangePicker(box, S, change) {
    box.textContent = '';
    var last = lastDay(), week = shift(last, -parse(last).getUTCDay()), a = node('input'), b = node('input');
    var set = function (from, to) { S.from = from; S.to = to; rangePicker(box, S, change); change(); };
    var row = node('div', null, 'chips tight');
    [['היום האחרון', last, last], ['השבוע', week, last], ['השבוע הקודם', shift(week, -7), shift(week, -1)], ['30 יום', shift(last, -29), last], ['הכול', D.days[0] || last, last]].forEach(function (p) {
      var x = btn(p[0], function () { set(p[1], p[2]); }); x.setAttribute('aria-pressed', String(S.from === p[1] && S.to === p[2])); row.appendChild(x);
    });
    box.appendChild(row);
    var pick = node('div', null, 'pick');
    [[a, 'מתאריך', 'from'], [b, 'עד תאריך', 'to']].forEach(function (p) {
      var w = node('label', p[1]); p[0].type = 'date'; p[0].value = S[p[2]]; w.appendChild(p[0]); pick.appendChild(w);
      p[0].onchange = function () {
        if (!p[0].value) return;
        var from = a.value, to = b.value; if (from > to) { if (p[2] === 'from') to = from; else from = to; }
        set(from, to);
      };
    });
    box.appendChild(pick);
  }
  function lastDay() {
    var today = H.state().today, full = D.days.filter(function (d) { return d <= today && D.items.some(function (i) { return i.d === d; }); });
    return full.pop() || today;
  }

  /** גרף קו עם סמן, חלונית ערכים וטבלה. הזמן מתקדם משמאל לימין. */
  function lineChart(box, dates, series) {
    var NS = 'http://www.w3.org/2000/svg', W = Math.max(280, box.clientWidth - 32), Hh = 220, L = 26, Rr = 22, Tt = 12, B = 26;
    var svg = document.createElementNS(NS, 'svg'), wrap = node('div', null, 'chart'), max = H.state().maxRating;
    var all = []; series.forEach(function (s) { s.values.forEach(function (v) { if (v != null) all.push(v); }); });
    if (!all.length) { box.appendChild(node('p', 'אין דירוגים בטווח הזה.', 'hint')); return; }
    var min = Math.max(1, Math.min(max - 2, Math.floor(Math.min.apply(null, all) - 0.01)));
    var x = function (i) { return dates.length === 1 ? (L + W - Rr) / 2 : L + 6 + i * (W - L - Rr - 6) / (dates.length - 1); };
    var y = function (v) { return Tt + (max - v) * (Hh - Tt - B) / (max - min); };
    var add = function (tag, at, text) { var n = document.createElementNS(NS, tag); Object.keys(at).forEach(function (k) { n.setAttribute(k, at[k]); }); if (text != null) n.textContent = text; svg.appendChild(n); return n; };
    svg.setAttribute('width', W); svg.setAttribute('height', Hh); svg.setAttribute('tabindex', '0'); svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', 'גרף ממוצעים, ' + series.map(function (s) { return s.name; }).join(', ') + '. הערכים בטבלה שמתחת');
    for (var g = min; g <= max; g++) { add('line', { x1: L, x2: W - Rr, y1: y(g), y2: y(g), stroke: '#dfe7e2', 'stroke-width': 1 }); add('text', { x: L - 8, y: y(g) + 4, 'text-anchor': 'end', 'class': 'axis' }, g); }
    var step = Math.ceil(dates.length / Math.max(2, Math.floor((W - L) / 48)));
    dates.forEach(function (d, i) { if ((dates.length - 1 - i) % step === 0) add('text', { x: x(i), y: Hh - 6, 'text-anchor': 'middle', 'class': 'axis' }, short(d)); });
    var cross = add('line', { y1: Tt, y2: Hh - B, stroke: '#8fa398', 'stroke-width': 1, visibility: 'hidden' });
    series.forEach(function (s) {
      var p = '', pen = false;
      s.values.forEach(function (v, i) { if (v == null) { pen = false; return; } p += (pen ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(v).toFixed(1); pen = true; });
      add('path', { d: p, fill: 'none', stroke: s.color, 'stroke-width': 2, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' });
      s.values.forEach(function (v, i) {
        var alone = v != null && s.values[i - 1] == null && s.values[i + 1] == null;
        if (v != null && (alone || dates.length <= 25)) add('circle', { cx: x(i), cy: y(v), r: 4, fill: s.color, stroke: '#fff', 'stroke-width': 2 });
      });
    });
    var tip = node('div', null, 'tip'); tip.hidden = true; var at = -1;
    var show = function (i) {
      at = i; cross.setAttribute('visibility', 'visible'); cross.setAttribute('x1', x(i)); cross.setAttribute('x2', x(i));
      tip.textContent = ''; tip.appendChild(node('span', label(dates[i])));
      series.forEach(function (s) { var r = node('div'), k = node('i'); k.style.background = s.color; r.appendChild(k); r.appendChild(node('b', f1(s.values[i]))); r.appendChild(document.createTextNode(' ' + s.name)); tip.appendChild(r); });
      tip.hidden = false; tip.style.left = Math.max(0, Math.min(W - tip.offsetWidth, x(i) + (x(i) > W / 2 ? -tip.offsetWidth - 10 : 10))) + 'px';
    };
    var hide = function () { tip.hidden = true; cross.setAttribute('visibility', 'hidden'); };
    svg.addEventListener('pointermove', function (e) {
      var px = e.clientX - svg.getBoundingClientRect().left, best = 0;
      dates.forEach(function (d, i) { if (Math.abs(x(i) - px) < Math.abs(x(best) - px)) best = i; }); show(best);
    });
    svg.addEventListener('pointerleave', hide); svg.addEventListener('blur', hide);
    svg.addEventListener('focus', function () { show(at < 0 ? dates.length - 1 : at); });
    svg.addEventListener('keydown', function (e) { var k = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0; if (k) { e.preventDefault(); show(Math.max(0, Math.min(dates.length - 1, at + k))); } });
    if (series.length > 1) {
      var lg = node('div', null, 'legend');
      series.forEach(function (s) { var i = node('span'), k = node('i'); k.style.background = s.color; i.appendChild(k); i.appendChild(document.createTextNode(s.name)); lg.appendChild(i); });
      box.appendChild(lg);
    }
    wrap.appendChild(svg); wrap.appendChild(tip); box.appendChild(wrap);
    var det = node('details', null, 'data'); det.appendChild(node('summary', 'הנתונים בטבלה'));
    det.appendChild(table(['יום'].concat(series.map(function (s) { return s.name; })), dates.map(function (d, i) { return [label(d)].concat(series.map(function (s) { return f1(s.values[i]); })); }).reverse()));
    box.appendChild(det);
  }

  /** סיכום השאלות הנוספות: ממוצע לשאלות דירוג, וספירה לשאלות בחירה. */
  function extraRows(items) {
    var g = by(items.filter(function (i) { return i.k && i.k !== 'text'; }), 't');
    return Object.keys(g).map(function (q) {
      if (g[q][0].k === 'rating') return [q, 'ממוצע ' + f1(avg(g[q].map(function (i) { return i.r; }).filter(Boolean))), g[q].length];
      var c = {}; g[q].forEach(function (i) { i.a.split('\n').forEach(function (a) { if (a) c[a] = (c[a] || 0) + 1; }); });
      return [q, Object.keys(c).sort(function (a, b) { return c[b] - c[a]; }).map(function (a) { return a + ': ' + c[a]; }).join(' | '), g[q].length];
    });
  }

  // ---------- דוחות ----------
  function drawReportFilters() {
    if (!R.from) { R.from = R.to = lastDay(); }
    rangePicker(el('rRange'), R, function () { R.shown = PAGE; drawReport(); });
    var box = el('rNames'); box.textContent = '';
    var all = btn('כולם', function () { R.names = []; drawReportFilters(); drawReport(); }); all.setAttribute('aria-pressed', String(!R.names.length)); box.appendChild(all);
    everyone().forEach(function (n) {
      var on = R.names.indexOf(n) >= 0, b = btn(n, function () { R.names = on ? R.names.filter(function (x) { return x !== n; }) : R.names.concat(n); R.shown = PAGE; drawReportFilters(); drawReport(); });
      b.setAttribute('aria-pressed', String(on)); if (H.state().roster.indexOf(n) < 0) b.title = 'חניך קודם'; box.appendChild(b);
    });
    el('rBy').disabled = R.names.length === 1;
  }

  function drawReport(full) {
    var q = el('rFind').value.trim().toLowerCase(), low = el('rLow').checked, one = R.names.length === 1;
    var mode = one ? 'name' : el('rBy').value, sum = el('rSum'), body = el('rBody'); sum.textContent = ''; body.textContent = '';
    var base = within(R.from, R.to).filter(function (i) { return !R.names.length || R.names.indexOf(i.n) >= 0; });
    var items = base.filter(function (i) { return (!low || isLow(i)) && (!q || (i.n + '\n' + i.t + '\n' + i.x).toLowerCase().indexOf(q) >= 0); });
    var days = daysIn(R.from, R.to), who = one ? R.names[0] : R.names.length ? R.names.length + ' חניכים' : 'כל החניכים';
    el('rTitle').textContent = 'דוח משוב: ' + who + ', ' + range(R.from, R.to);
    if (!base.length) { sum.appendChild(node('p', 'אין תשובות בבחירה הזאת.')); return; }

    var people = everyone().filter(function (n) { return base.some(function (i) { return i.n === n; }) || (R.names.length ? R.names.indexOf(n) >= 0 : missedDays(n, R.from, R.to).length); });
    var list = [['ממוצע', f1(mean(base)), 'מתוך ' + H.state().maxRating], ['ימים', String(uniq(base.map(function (i) { return i.d; })).length), ''], ['דירוגים נמוכים', String(rated(base).filter(isLow).length), 'עד ' + H.state().lowRating]];
    if (R.names.length) list.splice(1, 0, ['לעומת שאר הקבוצה', signed(gap(base)), 'באותם מופעים']);
    tiles(sum, list);
    if (one) { var miss = missedDays(R.names[0], R.from, R.to); if (miss.length) sum.appendChild(node('p', 'לא מילא: ' + miss.map(label).join(', ') + '.')); }
    else {
      var d = node('details'); d.open = !!R.names.length || days.length > 1; d.className = 'data'; d.appendChild(node('summary', 'סיכום לפי חניך'));
      d.appendChild(table(['חניך', 'ממוצע', 'מהקבוצה', 'מילא', 'נמוכים'], people.map(function (n) {
        var mine = base.filter(function (i) { return i.n === n; }), done = days.filter(function (x) { return has(x, n); }).length, miss = missedDays(n, R.from, R.to).length;
        return [link(n, function () { R.names = [n]; drawReportFilters(); drawReport(); el('viewReports').scrollIntoView(); }), score(mean(mine)), signed(gap(mine)), done + '/' + (done + miss), rated(mine).filter(isLow).length];
      })));
      sum.appendChild(d);
    }
    var ex = extraRows(base); if (ex.length) sum.appendChild(table(['שאלה נוספת', 'תוצאה', 'ענו'], ex));
    if (q || low) sum.appendChild(node('p', items.length ? 'מוצגות ' + items.length + ' תשובות שמתאימות לסינון.' : 'אין תשובות שמתאימות לסינון.', 'hint'));

    var cards = mode === 'name' ? byPerson(items, people) : byDay(items, q || low);
    cards.slice(0, full ? cards.length : R.shown).forEach(function (make) { body.appendChild(make()); });
    if (!full && cards.length > R.shown) body.appendChild(btn('עוד ' + Math.min(PAGE, cards.length - R.shown) + ' מתוך ' + (cards.length - R.shown), function () { R.shown += PAGE; drawReport(); }));
  }

  function line(head, i) {
    var p = node('p'); if (i.r || i.ev) p.appendChild(H.rate(i.raw)); p.appendChild(node('b', head));
    if (i.x) p.appendChild(document.createTextNode((/[?:]$/.test(head) ? ' ' : ': ') + i.x)); return p;
  }
  function byDay(items, filtered) {
    var m = by(items, 'd');
    return Object.keys(m).sort().reverse().map(function (d) {
      return function () {
        var c = node('div', null, 'dcard'), h = node('h3', label(d) + '/' + d.slice(0, 4) + ' '), all = m[d], t = by(all, 't');
        if (!filtered) h.appendChild(node('span', 'ממוצע ' + f1(mean(all)) + ', ענו ' + uniq(all.map(function (i) { return i.n; })).length)); c.appendChild(h);
        if (!filtered && !R.names.length) { var miss = H.state().roster.filter(function (n) { return missedDays(n, d, d).length; }); if (miss.length) c.appendChild(node('p', 'לא ענו: ' + miss.join(', '), 'hint first')); }
        uniq(all.map(function (i) { return i.t; })).forEach(function (title) {
          var g = t[title], a = mean(g); c.appendChild(node('h4', title + (a == null || filtered ? '' : ' - ממוצע ' + f1(a))));
          g.slice().sort(function (x, y) { return (x.r || 99) - (y.r || 99); }).forEach(function (i) { c.appendChild(line(i.n, i)); });
        });
        return c;
      };
    });
  }
  function byPerson(items, people) {
    var out = [];
    people.forEach(function (n) {
      var m = by(items.filter(function (i) { return i.n === n; }), 'd');
      Object.keys(m).sort().reverse().forEach(function (d) {
        out.push(function () {
          var c = node('div', null, 'dcard'), h = node('h3', (R.names.length === 1 ? '' : n + ', ') + label(d) + '/' + d.slice(0, 4) + ' '), whole = D.items.filter(function (i) { return i.d === d; });
          h.appendChild(node('span', 'ממוצע ' + f1(mean(whole.filter(function (i) { return i.n === n; }))) + ', הקבוצה ' + f1(mean(whole)))); c.appendChild(h);
          m[d].forEach(function (i) { c.appendChild(line(i.t, i)); }); return c;
        });
      });
    });
    return out;
  }
  function print() {
    drawReport(true); var t = document.title; document.title = el('rTitle').textContent.replace(/[/:]/g, '.');
    window.addEventListener('afterprint', function () { document.title = t; drawReport(); }, { once: true });
    window.print();
  }
  function open(from, to, names) { R.from = from; R.to = to; R.names = names || []; R.shown = PAGE; el('rFind').value = ''; el('rLow').checked = false; H.view('Reports'); }

  // ---------- מופעים ----------
  function eventGroups(items) {
    var g = {}; rated(items).forEach(function (i) { var k = plain(i.t); (g[k] = g[k] || { name: i.t, items: [] }).items.push(i); });
    return Object.keys(g).map(function (k) { var x = g[k]; x.days = uniq(x.items.map(function (i) { return i.d; })).sort(); return x; });
  }
  function drawEventNames() {
    var g = eventGroups(D.items).sort(function (a, b) { return b.days.length - a.days.length || (a.name < b.name ? -1 : 1); }), dl = el('evNames'), chips = el('evChips'); dl.textContent = ''; chips.textContent = '';
    g.forEach(function (e, i) { dl.appendChild(new Option(e.name)); if (i < 8) chips.appendChild(btn(e.name, function () { el('evq').value = e.name; drawEvent(); })); });
    if (!g.length) el('eventSum').textContent = 'עוד אין משובים.'; else drawEvent();
  }
  function drawEvent() {
    var q = plain(el('evq').value), box = el('times'), sum = el('eventSum'); box.textContent = ''; sum.textContent = ''; if (!q) return;
    var all = D.items.filter(function (i) { return i.ev; }), exact = all.filter(function (i) { return plain(i.t) === q; }), rows = exact.length ? exact : all.filter(function (i) { return plain(i.t).indexOf(q) >= 0; });
    if (!rows.length) { sum.textContent = 'לא נמצא מופע כזה.'; return; }
    var g = {}; rows.forEach(function (i) { var k = i.d + '|' + i.t; (g[k] = g[k] || []).push(i); });
    var keys = Object.keys(g).sort().reverse(), days = uniq(rows.map(function (i) { return i.d; })).sort(), m = by(rows, 'd');
    sum.textContent = (keys.length === 1 ? 'פעם אחת' : keys.length + ' פעמים') + ', ממוצע ' + f1(mean(rows)) + '.';
    if (days.length > 2) lineChart(section(box, 'הממוצע לאורך זמן'), days, [{ name: el('evq').value.trim(), color: SLOTS[0], values: days.map(function (d) { return mean(m[d]); }) }]);
    keys.forEach(function (k) {
      var x = g[k], n = rated(x).length, c = node('div', null, 'dcard'), h = node('h3', label(x[0].d) + ' - ' + x[0].t + ' '); h.appendChild(node('span', n ? 'ממוצע ' + f1(mean(x)) + ', דירגו ' + n : 'בלי דירוג')); c.appendChild(h);
      x.sort(function (a, b) { return (a.r || 99) - (b.r || 99); }).forEach(function (i) { c.appendChild(line(i.n, i)); }); box.appendChild(c);
    });
  }
  function openEvent(name) { el('evq').value = name; H.view('Events'); }

  // ---------- מגמות ----------
  function drawTrendFilters() {
    if (!T.from) { T.to = lastDay(); T.from = D.days[0] || T.to; }
    rangePicker(el('tRange'), T, drawTrends);
    var box = el('tNames'); box.textContent = '';
    everyone().forEach(function (n) {
      var on = T.picks[n] != null, b = btn(n, function () {
        if (on) delete T.picks[n]; else { var used = Object.keys(T.picks).map(function (k) { return T.picks[k]; }), free = [0, 1, 2].filter(function (s) { return used.indexOf(s) < 0; })[0]; if (free == null) { H.say('אפשר להשוות עד שלושה חניכים', true); return; } T.picks[n] = free; }
        drawTrendFilters(); drawTrends();
      }); b.setAttribute('aria-pressed', String(on)); box.appendChild(b);
    });
  }
  function drawTrends() {
    var box = el('tBody'); box.textContent = '';
    var items = within(T.from, T.to), days = uniq(rated(items).map(function (i) { return i.d; })).sort(), m = by(items, 'd');
    if (!days.length) { box.appendChild(node('p', 'אין דירוגים בטווח הזה.', 'hint')); return; }
    var people = everyone().filter(function (n) { return items.some(function (i) { return i.n === n; }); }), P = by(items, 'n');
    var stats = people.map(function (n) {
      var mine = P[n], done = daysIn(T.from, T.to).filter(function (d) { return has(d, n); }).length;
      return { n: n, avg: mean(mine), gap: gap(mine), move: move(mine), done: done, miss: missedDays(n, T.from, T.to).length, low: rated(mine).filter(isLow).length };
    });
    var groups = eventGroups(items).map(function (g) {
      var a = avg(g.items.map(function (i) { return i.r; })), v = avg(g.items.map(function (i) { return (i.r - a) * (i.r - a); }));
      var dm = by(g.items, 'd'), half = Math.floor(g.days.length / 2), side = function (ds) { return avg(ds.map(function (d) { return mean(dm[d]); })); };
      return { name: g.name, days: g.days.length, count: g.items.length, avg: a, sd: Math.sqrt(v), move: g.days.length >= 4 ? side(g.days.slice(-half)) - side(g.days.slice(0, half)) : null };
    });
    var solid = groups.filter(function (g) { return g.count >= 5; }).sort(function (a, b) { return a.avg - b.avg; });

    // מה בולט
    var say = section(box, 'מה בולט'), ul = say.appendChild(node('ul')), tell = function (t) { ul.appendChild(node('li', t)); };
    var moved = stats.filter(function (s) { return s.move != null; }).sort(function (a, b) { return a.move - b.move; });
    var len = Math.round((parse(T.to) - parse(T.from)) / 864e5) + 1, before = mean(within(shift(T.from, -len), shift(T.from, -1)));
    tell('הממוצע בטווח הוא ' + f1(mean(items)) + (before == null ? '.' : ', לעומת ' + f1(before) + ' בתקופה הקודמת באותו אורך.'));
    if (solid.length > 1) { tell('המופע עם הדירוג הגבוה ביותר: ' + solid[solid.length - 1].name + ' (' + f1(solid[solid.length - 1].avg) + '). הנמוך ביותר: ' + solid[0].name + ' (' + f1(solid[0].avg) + ').'); }
    if (moved.length && moved[0].move <= -0.3) tell('הירידה הגדולה ביותר: ' + moved[0].n + ', ' + signed(moved[0].move) + ' בחמשת הימים האחרונים לעומת הימים שלפניהם.');
    if (moved.length && moved[moved.length - 1].move >= 0.3) tell('העלייה הגדולה ביותר: ' + moved[moved.length - 1].n + ', ' + signed(moved[moved.length - 1].move) + ' בחמשת הימים האחרונים לעומת הימים שלפניהם.');
    var absent = stats.slice().sort(function (a, b) { return b.miss - a.miss; })[0]; if (absent && absent.miss > 1) tell('הכי הרבה ימים בלי משוב: ' + absent.n + ', ' + absent.miss + ' ימים.');
    var split = solid.slice().sort(function (a, b) { return b.sd - a.sd; })[0]; if (split && split.sd >= 1) tell('המופע שהכי חילק את הקבוצה: ' + split.name + '. חלק דירגו גבוה וחלק נמוך.');

    // קו זמן
    var picks = Object.keys(T.picks).sort(function (a, b) { return T.picks[a] - T.picks[b]; });
    lineChart(section(box, 'הממוצע היומי', picks.length ? '' : 'אפשר לבחור למעלה עד שלושה חניכים להשוואה.'), days, [{ name: 'כל הקבוצה', color: GROUP, values: days.map(function (d) { return mean(m[d]); }) }].concat(picks.map(function (n) {
      return { name: n, color: SLOTS[T.picks[n]], values: days.map(function (d) { return mean(m[d].filter(function (i) { return i.n === n; })); }) };
    })));

    // מפת חום
    var heat = section(box, 'כל חניך בכל יום', 'מהיום האחרון אחורה. לחיצה על תא פותחת את הדוח של אותו יום.'), back = days.slice().reverse();
    var ht = table(['חניך'].concat(back.map(short)), people.map(function (n) {
      return [n].concat(back.map(function (d) {
        if (!has(d, n)) return node('span', '·', 'none');
        var a = mean(m[d].filter(function (i) { return i.n === n; })), b = btn(f1(a), function () { open(d, d, [n]); }, H.rate(a == null ? '' : f1(a)).className); b.setAttribute('aria-label', n + ', ' + label(d) + ', ממוצע ' + f1(a)); return b;
      }));
    })); ht.classList.add('heat'); heat.appendChild(ht);
    heat.appendChild(node('p', 'אדום: עד ' + H.state().lowRating + '. צהוב: מתחת ל-' + (H.state().maxRating - 1) + '. ירוק: ' + (H.state().maxRating - 1) + ' ומעלה. נקודה: לא מילא.', 'hint'));

    // חניכים
    var pt = section(box, 'חניכים, מהירידה הגדולה לעלייה', '"מהקבוצה" הוא הפער משאר החניכים על אותם מופעים. "שינוי" הוא חמשת הימים האחרונים לעומת הימים שלפניהם, ודורש לפחות שמונה ימים.');
    pt.appendChild(table(['חניך', 'ממוצע', 'מהקבוצה', 'שינוי', 'מילא', 'נמוכים'], stats.sort(function (a, b) { return (a.move == null ? 9 : a.move) - (b.move == null ? 9 : b.move); }).map(function (s) {
      return [link(s.n, function () { open(T.from, T.to, [s.n]); }), score(s.avg), signed(s.gap), signed(s.move), s.done + '/' + (s.done + s.miss), s.low];
    })));

    // מופעים
    var rep = groups.filter(function (g) { return g.days >= 3; }).sort(function (a, b) { return b.days - a.days; });
    var name = function (g) { return link(g.name, function () { openEvent(g.name); }); };
    if (rep.length) section(box, 'מופעים שחוזרים', '"שינוי" משווה את המחצית האחרונה של הפעמים לראשונה, מארבע פעמים ומעלה.').appendChild(table(['מופע', 'פעמים', 'ממוצע', 'שינוי'], rep.map(function (g) { return [name(g), g.days, score(g.avg), signed(g.move)]; })));
    if (solid.length > 3) {
      var k = Math.min(5, Math.floor(solid.length / 2)), rows = function (l) { return l.map(function (g) { return [name(g), score(g.avg), g.count]; }); };
      section(box, 'המופעים הגבוהים ביותר', 'רק מופעים עם חמישה דירוגים ומעלה.').appendChild(table(['מופע', 'ממוצע', 'דירוגים'], rows(solid.slice(-k).reverse())));
      section(box, 'המופעים הנמוכים ביותר').appendChild(table(['מופע', 'ממוצע', 'דירוגים'], rows(solid.slice(0, k))));
      var wide = solid.filter(function (g) { return g.sd >= 0.8; }).sort(function (a, b) { return b.sd - a.sd; }).slice(0, 5);
      if (wide.length) section(box, 'מופעים שחילקו את הקבוצה', 'פיזור גדול: חלק אהבו וחלק לא. הממוצע לבדו לא מראה את זה.').appendChild(table(['מופע', 'ממוצע', 'כמה נתנו כל דירוג'], wide.map(function (g) {
        var c = {}; items.forEach(function (i) { if (i.ev && i.r && plain(i.t) === plain(g.name)) c[i.r] = (c[i.r] || 0) + 1; });
        return [name(g), score(g.avg), Object.keys(c).sort().reverse().map(function (r) { return r + ': ' + c[r]; }).join(' | ')];
      })));
    }

    // ימי השבוע
    var wd = {}; days.forEach(function (d) { var k = parse(d).getUTCDay(); (wd[k] = wd[k] || []).push(mean(m[d])); });
    if (Object.keys(wd).length > 1 && days.length >= 6) {
      var ws = section(box, 'לפי יום בשבוע'), max = H.state().maxRating;
      Object.keys(wd).sort().forEach(function (k) {
        var r = node('div', null, 'bar'), track = node('span', null, 'track'), fill = node('i'), a = avg(wd[k]); fill.style.width = a / max * 100 + '%'; track.appendChild(fill);
        r.appendChild(node('span', H.names[k])); r.appendChild(track); r.appendChild(node('b', f1(a))); r.title = wd[k].length === 1 ? 'יום אחד' : wd[k].length + ' ימים'; ws.appendChild(r);
      });
    }
    var ex = extraRows(items); if (ex.length) section(box, 'שאלות נוספות').appendChild(table(['שאלה', 'תוצאה', 'תשובות'], ex));
  }

  el('dataRefresh').onclick = function () { load(true); };
  var tick = function () { if (D && document.visibilityState === 'visible' && !el('app').hidden && current() && stale()) load(false); };
  setInterval(tick, 60000); document.addEventListener('visibilitychange', tick);
  el('rFind').oninput = function () { R.shown = PAGE; drawReport(); };
  el('rLow').onchange = function () { R.shown = PAGE; drawReport(); };
  el('rBy').onchange = function () { R.shown = PAGE; drawReport(); };
  el('rPrint').onclick = print;
  el('evq').onchange = function () { if (D) drawEvent(); };
  var wide = window.innerWidth;
  window.addEventListener('resize', function () { if (window.innerWidth === wide || !D) return; wide = window.innerWidth; if (!el('viewTrends').hidden) drawTrends(); if (!el('viewEvents').hidden) drawEvent(); });

  return {
    open: open,
    show: function () { bar(); if (current()) load(false); },
  };
}
