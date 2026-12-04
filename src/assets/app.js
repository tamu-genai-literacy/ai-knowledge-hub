/* Browse page: search, topic / type / difficulty filters, sorting. State lives in the URL hash. */
(function () {
  'use strict';
  var H = window.Hub, el = H.el, ALL = 'All';
  var $ = function (id) { return document.getElementById(id); };
  var data = { topics: [], resources: [] };
  var state = { q: '', topic: ALL, type: ALL, level: ALL, sort: 'topic' };

  // ---------- state <-> URL ----------
  function readHash() {
    var p = new URLSearchParams(location.hash.slice(1));
    state.q = p.get('q') || '';
    state.topic = p.get('topic') || ALL;
    state.type = p.get('type') || ALL;
    state.level = p.get('level') || ALL;
    state.sort = p.get('sort') || 'topic';
  }
  function writeHash() {
    var p = new URLSearchParams();
    if (state.q) p.set('q', state.q);
    if (state.topic !== ALL) p.set('topic', state.topic);
    if (state.type !== ALL) p.set('type', state.type);
    if (state.level !== ALL) p.set('level', state.level);
    if (state.sort !== 'topic') p.set('sort', state.sort);
    var h = p.toString();
    history.replaceState(null, '', h ? '#' + h : location.pathname + location.search);
  }

  // ---------- filtering ----------
  function tokens(q) { return H.norm(q).split(/\s+/).filter(Boolean); }
  function matches(r, f) {
    if (f.topic !== ALL && r.topics.indexOf(f.topic) === -1) return false;
    if (f.type !== ALL && r.type !== f.type) return false;
    if (f.level !== ALL && r.difficulty !== f.level) return false;
    for (var i = 0; i < f.terms.length; i++) if (r._hay.indexOf(f.terms[i]) === -1) return false;
    return true;
  }
  function withState(over) {
    return { topic: state.topic, type: state.type, level: state.level, terms: tokens(state.q), ...over };
  }
  function primaryTopic(r) {
    for (var i = 0; i < data.topics.length; i++) if (r.topics.indexOf(data.topics[i]) !== -1) return data.topics[i];
    return r.topics[0];
  }

  // ---------- rendering ----------
  function setTopic(t) {
    state.topic = t; update();
    window.scrollTo({ top: $('topics').getBoundingClientRect().top + window.scrollY - 90, behavior: 'smooth' });
  }

  function renderTopics() {
    var box = $('topics'); box.textContent = '';
    var counts = {}, total = 0, f = withState({ topic: ALL });
    data.resources.forEach(function (r) {
      if (!matches(r, f)) return;
      total++;
      r.topics.forEach(function (t) { counts[t] = (counts[t] || 0) + 1; });
    });
    [ALL].concat(data.topics).forEach(function (t) {
      var n = t === ALL ? total : (counts[t] || 0);
      if (t !== ALL && !n && state.topic !== t) return;
      box.appendChild(el('button', {
        class: 'chip', type: 'button', 'aria-pressed': String(state.topic === t),
        on: { click: function () { state.topic = t; update(); } }
      }, [t === ALL ? 'All topics' : t, el('span', { class: 'n', text: String(n) })]));
    });
  }

  function renderSeg(boxId, key, values, labelFor, allLabel) {
    var box = $(boxId); box.textContent = '';
    [ALL].concat(values).forEach(function (v) {
      box.appendChild(el('button', {
        type: 'button', 'aria-pressed': String(state[key] === v), text: v === ALL ? allLabel : labelFor(v),
        on: { click: function () { state[key] = v; update(); } }
      }));
    });
  }

  function renderList() {
    var list = $('list'); list.textContent = '';
    var f = withState({});
    var rows = data.resources.filter(function (r) { return matches(r, f); });

    var status = $('status'); status.textContent = '';
    var filtered = state.q || state.topic !== ALL || state.type !== ALL || state.level !== ALL;
    status.appendChild(document.createTextNode(rows.length + (rows.length === 1 ? ' resource' : ' resources') +
      (filtered ? (rows.length === 1 ? ' matches' : ' match') + ' your filters. ' : '.')));
    if (filtered) status.appendChild(el('button', { type: 'button', text: 'Clear filters', on: { click: reset } }));

    if (!rows.length) {
      list.appendChild(el('div', { class: 'empty' }, [
        el('p', { text: 'Nothing matches that yet.' }),
        el('p', null, [el('a', { 'data-suggest': '', href: document.querySelector('[data-suggest]').href, target: '_blank', rel: 'noopener', text: 'Suggest a resource' })])
      ]));
      return;
    }

    if (state.sort === 'new') rows.sort(function (a, b) { return (b.added || '').localeCompare(a.added || '') || a.title.localeCompare(b.title); });
    else rows.sort(function (a, b) { return a.title.localeCompare(b.title, undefined, { sensitivity: 'base' }); });

    var opts = { terms: f.terms, onTopic: setTopic };
    if (state.sort === 'topic' && state.topic === ALL) {
      data.topics.forEach(function (t) {
        var g = rows.filter(function (r) { return primaryTopic(r) === t; });
        if (!g.length) return;
        list.appendChild(el('section', { class: 'group' }, [
          el('h2', null, [t, el('span', { text: String(g.length) })]),
          el('div', { class: 'grid' }, g.map(function (r) { return H.card(r, opts); }))
        ]));
      });
    } else {
      list.appendChild(el('div', { class: 'grid' }, rows.map(function (r) { return H.card(r, opts); })));
    }
  }

  function update() {
    writeHash();
    renderTopics();
    var counts = {};
    data.resources.forEach(function (r) { counts[r.type] = (counts[r.type] || 0) + 1; });
    var types = Object.keys(counts).sort(function (a, b) { return counts[b] - counts[a] || a.localeCompare(b); });
    renderSeg('types', 'type', types, function (v) { return v; }, 'All types');
    var levels = Object.keys(H.LEVELS).filter(function (l) { return data.resources.some(function (r) { return r.difficulty === l; }); });
    $('levels').hidden = !levels.length;
    renderSeg('levels', 'level', levels, function (v) { return H.LEVELS[v]; }, 'Any level');
    renderList();
  }
  function reset() { state.q = ''; state.topic = ALL; state.type = ALL; state.level = ALL; $('q').value = ''; update(); }

  // ---------- boot ----------
  var qInput = $('q'), sortSel = $('sort'), timer;
  readHash();
  qInput.value = state.q;
  sortSel.value = state.sort;
  qInput.addEventListener('input', function () {
    clearTimeout(timer);
    timer = setTimeout(function () { state.q = qInput.value.trim(); update(); }, 120);
  });
  sortSel.addEventListener('change', function () { state.sort = sortSel.value; update(); });
  document.addEventListener('keydown', function (e) {
    var tag = document.activeElement && document.activeElement.tagName;
    if (e.key === '/' && !/input|select|textarea/i.test(tag)) { e.preventDefault(); qInput.focus(); }
    else if (e.key === 'Escape' && document.activeElement === qInput && qInput.value) { qInput.value = ''; state.q = ''; update(); }
  });
  window.addEventListener('hashchange', function () { readHash(); qInput.value = state.q; sortSel.value = state.sort; update(); });

  H.load().then(function (d) {
    data = d;
    $('lede').textContent = 'An open, curated library of ' + d.resources.length +
      ' papers, videos, courses and tools across ' + d.topics.length + ' topics.';
    update();
  }).catch(function () {
    $('status').textContent = 'Could not load the resource list. Run "npm run build" and serve the _site folder (see README).';
  });
})();
