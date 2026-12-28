(function () {
  'use strict';
  if (window.top !== window.self) { document.body.textContent = 'הדף לא נפתח בתוך אתר אחר.'; return; } // נגד הטמעה בדף זר
  var S = null, sel = null, dirty = false, msgTimer;
  var NAMES = ['ראשון','שני','שלישי','רביעי','חמישי','שישי','שבת'];
  function el(id) { return document.getElementById(id); }
  function node(tag, text, cls) { var n = document.createElement(tag); if (text != null) n.textContent = text; if (cls) n.className = cls; return n; }
  function btn(text, fn, cls) { var b = node('button', text, cls); b.type = 'button'; b.onclick = fn; return b; }
  function parse(d) { var p = d.split('-'); return new Date(Date.UTC(+p[0], p[1] - 1, +p[2])); }
  function shift(d, n) { var x = parse(d); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); }
  function label(d) { var x = parse(d); return 'יום ' + NAMES[x.getUTCDay()] + ' ' + x.getUTCDate() + '/' + (x.getUTCMonth() + 1); }
  function lines(id) { return el(id).value.split('\n'); }
  function say(text, bad) { var m = el('msg'); m.textContent = text; m.className = bad ? 'bad' : ''; m.style.display = 'block'; clearTimeout(msgTimer); msgTimer = setTimeout(function () { m.style.display = 'none'; }, bad ? 9000 : 3500); }
  function fail(e) { el('loading').hidden = true; say(e.message || String(e), true); }

  // אישור הזהות מ-Google נשמר רק בזיכרון של הדף, ותקף לכשעה
  var token = '', email = '', retry = null, buttonReady = false;

  function call(fn, args, ok, bad) {
    bad = bad || fail;
    if (!token) { showLogin(function () { call(fn, args, ok, bad); }); return; }
    // טקסט רגיל, כדי שהדפדפן לא ישלח בקשה מקדימה ש-Apps Script לא יודע לענות עליה
    fetch(SETTINGS.API_URL, { method: 'POST', body: JSON.stringify({ token: token, fn: fn, args: args }), credentials: 'omit' })
      .then(function (r) { if (!r.ok) throw new Error('השרת לא זמין כרגע (' + r.status + ')'); return r.json(); })
      .then(function (r) {
        if (r.login) { var who = email; token = ''; showLogin(function () { call(fn, args, ok, bad); }, who); }
        else if (r.error) bad(new Error(r.error));
        else ok(r.data);
      })
      .catch(function (e) { bad(e instanceof TypeError ? new Error('אין חיבור לשרת. כדאי לבדוק את האינטרנט ולנסות שוב') : e); });
  }

  // מה שנכתב בדף נשמר, והפעולה שנקטעה ממשיכה לבד אחרי ההתחברות
  function showLogin(next, refused) {
    retry = next;
    ['loading', 'app', 'install', 'update', 'links'].forEach(function (id) { el(id).hidden = true; });
    el('login').hidden = false;
    el('loginText').textContent = refused ? 'החשבון ' + refused + ' לא מורשה, או שההתחברות פגה. אפשר לנסות שוב או לבחור חשבון אחר.' : 'הכניסה פתוחה לצוות הקורס בלבד, עם חשבון Google.';
    showButton(!refused);
  }

  function showButton(auto) {
    if (!SETTINGS.CLIENT_ID) { el('loginText').textContent = 'האתר עוד לא מחובר ל-Google.'; return; }
    if (!window.google || !google.accounts) { setTimeout(function () { showButton(auto); }, 200); return; }
    if (!buttonReady) {
      buttonReady = true;
      google.accounts.id.initialize({ client_id: SETTINGS.CLIENT_ID, callback: signedIn, auto_select: true });
      google.accounts.id.renderButton(el('googleButton'), { theme: 'outline', size: 'large', text: 'signin_with', locale: 'he' });
    }
    if (auto) google.accounts.id.prompt();
  }

  function signedIn(r) {
    token = r.credential;
    try { email = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).email || ''; } catch (e) { email = ''; }
    el('login').hidden = true;
    if (S) { el('app').hidden = !S.ready; el('links').hidden = !S.ready; } else el('loading').hidden = false;
    var next = retry; retry = null;
    if (next) next(); else start();
  }

  function signOut() {
    if (window.google && google.accounts) google.accounts.id.disableAutoSelect();
    location.reload();
  }

  function run(button, fn) {
    var args = Array.prototype.slice.call(arguments, 2), text = button.textContent;
    button.disabled = true; button.textContent = 'רגע...';
    var back = function () { button.disabled = false; button.textContent = text; };
    call(fn, args, function (s) {
      back();
      var keep = fn !== 'saveDay' && dirty; // שמירת הגדרות לא מוחקת לו"ז שעוד לא נשמר
      if (fn === 'saveForm') formDirty = false;
      S = s; render(keep); say(fn === 'saveForm' ? (S.current ? 'הטופס עודכן' : 'נשמר') : fn === 'saveDay' ? (args[3] ? 'הטופס עודכן' : 'הלו"ז נשמר') : fn.indexOf('preview') === 0 ? 'הסיכום נשלח אליך במייל' : 'בוצע');
    }, function (e) { back(); fail(e); });
  }

  function render(keepEditor) {
    el('loading').hidden = true; el('install').hidden = S.ready; el('app').hidden = !S.ready; el('links').hidden = !S.ready; el('update').hidden = !S.ready || !S.needsUpdate;
    if (!S.ready) return;
    el('settings').hidden = !S.owner;
    if (!sel) sel = S.today;
    var L = el('links'); L.textContent = '';
    [['הטופס', S.links.form], ['גיליון הנתונים', S.links.sheet]].forEach(function (x) { if (!x[1]) return; var a = node('a', x[0]); a.href = x[1]; a.target = '_blank'; a.rel = 'noopener'; L.appendChild(a); });
    var out = node('a', 'יציאה'); out.href = '#'; out.title = email; out.onclick = function (e) { e.preventDefault(); signOut(); }; L.appendChild(out);

    var live = el('live'), c = S.current; live.textContent = '';
    if (!S.roster.length) { live.appendChild(node('p', 'כדי להתחיל, צריך למלא את רשימת החניכים בתחתית העמוד.')); el('settings').open = true; }
    else if (!c) live.appendChild(node('p', 'הטופס עוד לא פורסם. הכנס את הלו"ז של היום ולחץ על עדכון הטופס.'));
    else {
      live.appendChild(node('p', 'בטופס עכשיו: ' + label(c.date) + '. ענו ' + c.answered.length + ' מתוך ' + c.total + '.'));
      if (!c.complete && c.missing.length) live.appendChild(node('p', 'עוד לא ענו: ' + c.missing.join(', '), 'miss'));
    }
    if (S.old) {
      live.appendChild(node('p', 'מהטופס הישן: ' + label(S.old.date) + '. ענו ' + S.old.answered.length + ' מתוך ' + S.old.total + '.'));
      if (!S.old.complete && S.old.missing.length) live.appendChild(node('p', 'עוד לא ענו: ' + S.old.missing.join(', '), 'miss'));
    }
    if (S.authUrl) {
      var ask = node('p', 'חסרה הרשאה לקריאת הטפסים הישנים. '), go = node('a', 'אישור ההרשאה'); go.href = S.authUrl; go.target = '_blank'; go.rel = 'noopener'; ask.appendChild(go); live.appendChild(ask);
    } else if (S.oldError) live.appendChild(node('p', 'קריאת הטפסים הישנים נכשלה: ' + S.oldError, 'miss'));
    if (S.oldError || S.authUrl) live.appendChild(btn('בדיקה חוזרת', function () { run(this, 'retryOldForms'); }));
    if (S.owner) el('mailInfo').textContent = 'סיכום נשלח אל ' + S.recipients.join(', ') + (S.whenComplete ? ' ברגע שכולם ענו' : '') +
      (S.morningHour != null ? (S.whenComplete ? ', ובכל מקרה' : '') + ' למחרת ב-' + S.morningHour + ':00' : '') + '. הנמענים, השעות והנוסחים מוגדרים בקובץ Config בקוד.' + (S.siteUsers.length ? ' לאתר יכולים להיכנס גם: ' + S.siteUsers.join(', ') + '.' : '');
    if (!el('settings').contains(document.activeElement) || !el('roster').value) { el('roster').value = S.roster.join('\n'); el('cohort').value = S.cohort; }
    if (!formDirty) loadForm();
    renderWeek();
    if (!keepEditor) loadDay();
  }

  function renderWeek() {
    var w = el('week'), start = shift(sel, -parse(sel).getUTCDay()); w.textContent = '';
    var prev = btn('‹', function () { go(shift(sel, -7)); }, 'nav'); prev.setAttribute('aria-label', 'שבוע קודם'); w.appendChild(prev);
    for (var i = 0; i < 7; i++) (function (d, i) {
      var day = S.schedule[d], b = btn(null, function () { go(d); }, 'day' + (day && day.events.length ? ' has' : '') + (d === sel ? ' on' : '') + (d === S.today ? ' today' : ''));
      b.appendChild(node('span', "אבגדהוש"[i] + "׳")); b.appendChild(node('small', parse(d).getUTCDate() + '/' + (parse(d).getUTCMonth() + 1))); b.appendChild(node('span', '', 'dot'));
      b.setAttribute('aria-label', label(d)); w.appendChild(b);
    })(shift(start, i), i);
    var next = btn('›', function () { go(shift(sel, 7)); }, 'nav'); next.setAttribute('aria-label', 'שבוע הבא'); w.appendChild(next);
  }

  function go(d) {
    if (dirty && !confirm('יש שינויים שלא נשמרו. לעבור בלי לשמור?')) return;
    sel = d; renderWeek(); loadDay();
  }

  function loadDay() {
    var day = S.schedule[sel] || { events: [], question: '', extras: [] };
    el('dayTitle').textContent = 'לו"ז ' + label(sel);
    el('events').textContent = '';
    (day.events.length ? day.events : ['']).forEach(function (e) { addRow(e); });
    el('question').value = day.question; dayExtras = extrasEditor(el('dayExtras'), day.extras, function () { dirty = true; }); dirty = false;

    var chips = el('chips'); chips.textContent = '';
    S.recent.forEach(function (e) { chips.appendChild(btn('+ ' + e, function () { putEvent(e); })); });
    var last = lastDay(); el('copy').hidden = !last; if (last) el('copy').textContent = 'העתקה מ' + label(last);

    var acts = el('acts'), live = S.current && S.current.date === sel, today = sel === S.today, past = sel < S.today; acts.textContent = '';
    var save = function (pub) { return function () { run(this, 'saveDay', sel, values(), el('question').value, pub, dayExtras()); }; };
    var hint = '';
    if (live) { acts.appendChild(btn('שמירה ועדכון הטופס', save(true), 'main')); hint = 'הלו"ז הזה נמצא עכשיו בטופס. תשובות שכבר נשלחו נשמרות.'; }
    else if (today) {
      acts.appendChild(btn('שמירה ועדכון הטופס עכשיו', save(true), 'main'));
      if (S.autoPublish && S.hour < S.publishHour) { acts.appendChild(btn('שמירה בלבד', save(false))); hint = 'אם רק שומרים, הטופס יתעדכן לבד היום בסביבות ' + S.publishHour + ':00.'; }
    } else if (!past) {
      acts.appendChild(btn('שמירה', save(false), 'main'));
      hint = S.autoPublish ? 'הטופס יתעדכן לבד ב' + label(sel) + ' בסביבות ' + S.publishHour + ':00.' : 'ביום עצמו צריך ללחוץ על עדכון הטופס.';
    } else hint = 'היום הזה כבר עבר.' + (day.mailed ? ' סיכום נשלח: ' + day.mailed + '.' : '');
    el('hint').textContent = hint;
    if (day.published && sel <= S.today) acts.appendChild(btn('הדוח המלא של היום', function () { reports.open(sel, sel, []); }));
    if (day.published) acts.appendChild(btn('שליחת הסיכום רק אליי', function () { run(this, 'previewSummary', sel); }));
    if (sel <= S.today) acts.appendChild(btn('סיכום שבועי רק אליי', function () { run(this, 'previewWeekly', sel); }));
  }

  function lastDay() { return Object.keys(S.schedule).filter(function (d) { return d < sel && S.schedule[d].events.length; }).sort().pop(); }
  function copyLast() { el('events').textContent = ''; S.schedule[lastDay()].events.forEach(function (e) { addRow(e); }); dirty = true; }
  function inputs() { return Array.prototype.slice.call(el('events').querySelectorAll('input')); }
  function values() { return inputs().map(function (i) { return i.value.trim(); }).filter(String); }
  function putEvent(e) {
    if (values().indexOf(e) >= 0) return;
    var empty = inputs().filter(function (i) { return !i.value.trim(); })[0];
    if (empty) empty.value = e; else addRow(e);
    dirty = true;
  }

  function addRow(value, focus, after) {
    var row = node('div', null, 'ev'), input = node('input'); input.type = 'text'; input.value = value; input.maxLength = 120;
    input.placeholder = 'שם המופע, למשל: הרצאה ד׳'; input.setAttribute('aria-label', 'מופע');
    input.oninput = function () { dirty = true; };
    input.onkeydown = function (e) {
      if (e.key === 'Enter') { e.preventDefault(); addRow('', true, row); }
      if (e.key === 'Backspace' && !input.value && inputs().length > 1) { e.preventDefault(); var p = row.previousElementSibling || row.nextElementSibling; row.remove(); p.querySelector('input').focus(); }
    };
    input.onpaste = function (e) { // הדבקת כמה שורות יוצרת כמה מופעים
      var parts = (e.clipboardData.getData('text') || '').split(/\r?\n/).map(function (s) { return s.trim(); }).filter(String);
      if (parts.length < 2) return;
      e.preventDefault(); dirty = true;
      if (!input.value.trim()) input.value = parts.shift();
      var at = row; parts.forEach(function (p) { at = addRow(p, false, at); });
    };
    var up = btn('↑', function () { if (row.previousElementSibling) { row.parentNode.insertBefore(row, row.previousElementSibling); dirty = true; } }); up.setAttribute('aria-label', 'הזזה למעלה');
    var del = btn('✕', function () { row.remove(); dirty = true; if (!inputs().length) addRow(''); }); del.setAttribute('aria-label', 'הסרה');
    row.appendChild(input); row.appendChild(up); row.appendChild(del);
    el('events').insertBefore(row, after ? after.nextSibling : null);
    if (focus) input.focus();
    return row;
  }

  // ---------- שאלות נוספות ----------
  var KINDS = [['text', 'תשובה חופשית'], ['rating', 'דירוג בכוכבים'], ['choice', 'בחירה אחת'], ['multi', 'כמה בחירות']];
  function extrasEditor(box, list, changed, perEvent) {
    box.textContent = '';
    var rows = node('div'), add = btn('+ שאלה', function () { var q = row({ q: perEvent ? 'ב"{מופע}": ' : '', kind: 'text', options: [], required: false }).querySelector('input'); q.focus(); q.setSelectionRange(0, 0); changed(); });
    function row(x) {
      var w = node('div', null, 'ex'), q = node('input'), k = node('select'), o = node('textarea'), line = node('div', null, 'row'), lab = node('label', null, 'check'), need = node('input');
      q.type = 'text'; q.maxLength = 300; q.value = x.q; q.placeholder = 'נוסח השאלה'; q.setAttribute('aria-label', 'נוסח השאלה');
      KINDS.forEach(function (p) { k.appendChild(new Option(p[1], p[0])); }); k.value = x.kind; k.setAttribute('aria-label', 'סוג השאלה');
      o.value = x.options.join('\n'); o.placeholder = 'אפשרות אחת בכל שורה'; o.setAttribute('aria-label', 'אפשרויות'); var pick = function () { o.hidden = k.value !== 'choice' && k.value !== 'multi'; }; pick();
      need.type = 'checkbox'; need.checked = x.required; lab.appendChild(need); lab.appendChild(document.createTextNode('חובה'));
      var up = btn('↑', function () { if (w.previousElementSibling) { rows.insertBefore(w, w.previousElementSibling); changed(); } }), del = btn('✕', function () { w.remove(); changed(); });
      up.setAttribute('aria-label', 'הזזה למעלה'); del.setAttribute('aria-label', 'הסרת השאלה');
      var brief = node('input', null, 'short'); brief.type = 'text'; brief.maxLength = 30; brief.value = x.short || ''; brief.placeholder = 'שם קצר'; brief.setAttribute('aria-label', 'שם קצר בסיכומים'); brief.hidden = !perEvent || k.value !== 'text';
      k.addEventListener('change', function () { brief.hidden = !perEvent || k.value !== 'text'; });
      [q, k, o, need, brief].forEach(function (n) { n.addEventListener('input', changed); }); k.addEventListener('change', pick);
      [k, brief, lab, up, del].forEach(function (n) { line.appendChild(n); }); [q, line, o].forEach(function (n) { w.appendChild(n); });
      w.read = function () { return { q: q.value.trim(), kind: k.value, options: o.hidden ? [] : o.value.split('\n').map(function (s) { return s.trim(); }).filter(String), required: need.checked, id: x.id, short: brief.value.trim() }; };
      rows.appendChild(w); return w;
    }
    list.forEach(row); box.appendChild(rows); box.appendChild(add);
    return function () { return Array.prototype.map.call(rows.children, function (w) { return w.read(); }).filter(function (x) { return x.q; }); };
  }

  // ---------- לשונית הטופס ----------
  var dayExtras = function () { return []; }, every = dayExtras, perEvent = dayExtras, formDirty = false;
  function loadForm() {
    var F = S.form, box = el('fixedBox'); formDirty = false; var touch = function () { formDirty = true; };
    every = extrasEditor(el('everyBox'), F.extras, touch);
    var show = function (list) { perEvent = extrasEditor(el('eventBox'), list, function () { touch(); look(); }, true); look(); };
    show(F.events); el('eventReset').onclick = function () { touch(); show(F.original); }; box.textContent = '';
    F.fixed.forEach(function (f) {
      var w = node('div', null, 'fx'), t = node('input'), l = node('label', null, 'check'), on = node('input'); t.type = 'text'; t.maxLength = 300; t.value = f.title; t.setAttribute('aria-label', 'ניסוח השאלה');
      on.type = 'checkbox'; on.checked = f.on; l.appendChild(on); l.appendChild(document.createTextNode('מופיעה בטופס')); w.appendChild(t); w.appendChild(l);
      t.oninput = touch; on.onchange = touch; w.read = function () { return { key: f.key, title: t.value, on: on.checked }; }; box.appendChild(w);
    });
    el('formHint').textContent = S.current ? 'השינוי נכנס מיד לטופס הפתוח עכשיו, של ' + label(S.current.date) + '. מי שכבר ענה לא יתבקש למלא שוב.' : 'השינוי ייכנס בפרסום הבא של הטופס.';
  }
  function readForm() {
    return { events: perEvent(), extras: every(), fixed: Array.prototype.map.call(el('fixedBox').children, function (w) { return w.read(); }) };
  }
  /** תצוגה של השאלות עם שם מופע אמיתי. */
  function look() {
    var name = S.recent[0] || 'הרצאה', ol = el('eventLook'), kinds = {}; KINDS.forEach(function (p) { kinds[p[0]] = p[1]; }); ol.textContent = '';
    perEvent().forEach(function (x) {
      var q = x.q.indexOf('{מופע}') < 0 ? '{מופע} - ' + x.q : x.q, li = node('li', q.split('{מופע}').join(name) + ' ');
      li.appendChild(node('small', '(' + kinds[x.kind] + (x.required ? ', חובה' : '') + ')')); ol.appendChild(li);
    });
  }

  // ---------- לשוניות ----------
  var VIEWS = ['Plan', 'Form', 'Reports', 'Events', 'Trends'];
  function view(name) {
    VIEWS.forEach(function (v) { el('view' + v).hidden = v !== name; el('tab' + v).setAttribute('aria-selected', String(v === name)); });
    reports.show();
  }
  function rate(value) {
    var n = Number(value);
    return node('span', value || '-', 'rate' + (n > 0 ? (n <= S.lowRating ? ' low' : n < S.maxRating - 1 ? ' mid' : '') : ' none'));
  }
  var reports = Reports({ el: el, node: node, btn: btn, label: label, shift: shift, parse: parse, call: call, fail: fail, say: say, rate: rate, view: view, refresh: function () { call('getState', [], function (s) { S = s; render(dirty); }); }, names: NAMES, state: function () { return S; } });

  el('question').oninput = function () { dirty = true; };
  function start() { el('loading').hidden = false; call('getState', [], function (s) { S = s; render(); }); }
  el('doInstall').onclick = function () { run(this, 'setup'); };
  el('doUpdate').onclick = function () { run(this, 'setup'); };
  el('tabPlan').onclick = function () { view('Plan'); };
  ['Form', 'Reports', 'Events', 'Trends'].forEach(function (v) { el('tab' + v).onclick = function () { view(v); }; });
  el('doForm').onclick = function () { run(this, 'saveForm', readForm()); };
  el('undoForm').onclick = function () { loadForm(); };
  window.addEventListener('beforeunload', function (e) { if (dirty || formDirty) e.preventDefault(); });
  el('addEvent').onclick = function () { addRow('', true); };
  el('copy').onclick = function () { copyLast(); };
  el('doSettings').onclick = function () { run(this, 'saveSettings', lines('roster'), el('cohort').value); };
  el('doApply').onclick = function () { run(this, 'setup'); };
  start();
})();
