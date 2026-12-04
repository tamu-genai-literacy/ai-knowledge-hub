/* Shared helpers for every page: data loading, theme toggle, resource cards. No build step. */
(function () {
  'use strict';

  var ICONS = {
    Paper: 'M6 2h9l5 5v15H6zM14 3v5h5M9 13h8M9 17h8',
    Video: 'M3 5h14v14H3zM17 10l4-3v10l-4-3',
    Course: 'M2 9l10-5 10 5-10 5zM6 11v5c3 2 9 2 12 0v-5',
    Book: 'M4 4h7a3 3 0 0 1 3 3v13a2 2 0 0 0-2-2H4zM20 4h-6M20 4v14h-6',
    Notes: 'M5 3h14v18H5zM9 8h6M9 12h6M9 16h4',
    Article: 'M4 4h16v16H4zM8 8h8M8 12h8M8 16h5',
    Code: 'M8 7l-5 5 5 5M16 7l5 5-5 5',
    Repository: 'M8 7l-5 5 5 5M16 7l5 5-5 5',
    Platform: 'M3 4h18v12H3zM8 20h8M12 16v4',
    Tool: 'M14 6a4 4 0 0 0 5 5l-9 9-3-3 9-9a4 4 0 0 0-2-2z',
    Site: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18',
    Expert: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c1-4 4-6 8-6s7 2 8 6'
  };
  var LEVELS = { beginner: 'Beginner', intermediate: 'Intermediate', advanced: 'Advanced' };

  function el(tag, attrs, children) {
    var n = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) {
      if (k === 'text') n.textContent = attrs[k];
      else if (k === 'on') Object.keys(attrs.on).forEach(function (e) { n.addEventListener(e, attrs.on[e]); });
      else if (attrs[k] !== null && attrs[k] !== undefined) n.setAttribute(k, attrs[k]);
    });
    (children || []).forEach(function (c) { if (c) n.appendChild(typeof c === 'string' ? document.createTextNode(c) : c); });
    return n;
  }
  function icon(type) {
    var ns = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24'); svg.setAttribute('aria-hidden', 'true');
    var p = document.createElementNS(ns, 'path');
    p.setAttribute('d', ICONS[type] || ICONS.Site);
    p.setAttribute('fill', 'none'); p.setAttribute('stroke', 'currentColor');
    p.setAttribute('stroke-width', '2'); p.setAttribute('stroke-linecap', 'round'); p.setAttribute('stroke-linejoin', 'round');
    svg.appendChild(p);
    return svg;
  }
  function safeUrl(u) { return /^https?:\/\//i.test(u || '') ? u : '#'; }
  function domain(u) {
    try { return new URL(u).hostname.replace(/^www\./, '').replace(/^youtu\.be$/, 'youtube.com'); } catch (e) { return ''; }
  }
  function norm(s) { return (s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''); }
  function isAi(r, field) { return (r.ai_generated || []).indexOf(field) !== -1; }
  function levelBadge(r) {
    var ai = isAi(r, 'difficulty');
    return el('span', {
      class: 'level level-' + r.difficulty, text: LEVELS[r.difficulty],
      title: ai ? 'Level suggested by ' + (r.ai_model || 'a language model') : 'Level'
    });
  }
  function aiBadge(r) {
    return el('span', { class: 'ai-badge', title: 'Drafted by ' + (r.ai_model || 'a language model'), text: 'AI-written' });
  }

  // Wraps search terms in <mark> without using innerHTML.
  function highlight(text, terms) {
    if (!terms || !terms.length) return [text];
    var lower = norm(text), marks = [];
    terms.forEach(function (t) {
      var i = lower.indexOf(t);
      while (i !== -1) { marks.push([i, i + t.length]); i = lower.indexOf(t, i + t.length); }
    });
    if (!marks.length) return [text];
    marks.sort(function (a, b) { return a[0] - b[0]; });
    var out = [], pos = 0;
    marks.forEach(function (m) {
      if (m[0] < pos) return;
      if (m[0] > pos) out.push(text.slice(pos, m[0]));
      out.push(el('mark', { text: text.slice(m[0], m[1]) }));
      pos = m[1];
    });
    if (pos < text.length) out.push(text.slice(pos));
    return out;
  }

  /** A resource card. opts.terms highlights the title; opts.onTopic handles topic clicks. */
  function card(r, opts) {
    opts = opts || {};
    var top = [el('span', { class: 'type' }, [icon(r.type), r.type])];
    if (r.difficulty) top.push(levelBadge(r));
    top.push(el('span', { class: 'domain', text: domain(r.url) }));

    var body = [
      el('div', { class: 'card-top' }, top),
      el('h3', null, [el('a', { href: safeUrl(r.url), target: '_blank', rel: 'noopener noreferrer' }, highlight(r.title, opts.terms))])
    ];
    if (r.summary) body.push(el('p', null, [r.summary, isAi(r, 'summary') ? ' ' : null, isAi(r, 'summary') ? aiBadge(r) : null]));

    var facts = [];
    if (r.estimated_time) facts.push(el('span', { title: 'Estimated time' }, ['⏱ ', r.estimated_time]));
    if (r.prerequisites) facts.push(el('span', { title: 'Prerequisites' }, ['Needs: ', r.prerequisites]));
    if (facts.length) {
      var aiFacts = isAi(r, 'prerequisites') || isAi(r, 'estimated_time');
      body.push(el('div', { class: 'facts' }, facts.concat(aiFacts && !isAi(r, 'summary') ? [aiBadge(r)] : [])));
    }

    body.push(el('div', { class: 'tags' }, r.topics.map(function (t) {
      return el('button', {
        class: 'tag', type: 'button', text: t, title: 'Show all ' + t + ' resources',
        on: { click: function () { (opts.onTopic || goTopic)(t); } }
      });
    })));
    return el('article', { class: 'card' + (opts.compact ? ' card-compact' : ''), 'data-id': r.id, 'data-type': r.type }, body);
  }
  function goTopic(t) { location.href = 'browse.html#topic=' + encodeURIComponent(t); }

  function repoUrl(site, path) {
    var base = 'https://github.com/' + (site.repository || '');
    return path ? base + '/blob/main/' + path : base;
  }

  function wireChrome(site) {
    var suggest = 'https://github.com/' + site.repository + '/issues/new?template=suggest-resource.yml';
    document.querySelectorAll('[data-suggest]').forEach(function (a) { a.href = suggest; });
    document.querySelectorAll('[data-repo-link]').forEach(function (a) { a.href = repoUrl(site, a.getAttribute('data-repo-link')); });
    document.querySelectorAll('[data-issue]').forEach(function (a) {
      // Only plain template file names (such as bug-report.yml) are used, and they are URL-encoded.
      var template = a.getAttribute('data-issue') || '';
      if (!/^[\w-]+\.ya?ml$/.test(template)) return;
      a.href = 'https://github.com/' + site.repository + '/issues/new?template=' + encodeURIComponent(template);
    });
  }

  // Marks the current page in the main navigation.
  var page = document.body.getAttribute('data-page');
  document.querySelectorAll('.navlink[data-page]').forEach(function (a) {
    if (a.getAttribute('data-page') === page) a.setAttribute('aria-current', 'page');
  });

  function initTheme() {
    document.querySelectorAll('[data-theme-toggle]').forEach(function (b) {
      b.addEventListener('click', function () {
        var cur = document.documentElement.dataset.theme ||
          (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
        var next = cur === 'dark' ? 'light' : 'dark';
        document.documentElement.dataset.theme = next;
        try { localStorage.setItem('theme', next); } catch (e) { /* ignore */ }
      });
    });
  }

  /** Loads resources.json (made by scripts/build.mjs) and prepares it for searching. */
  function load() {
    return fetch('resources.json', { cache: 'no-cache' })
      .then(function (res) { if (!res.ok) throw new Error('HTTP ' + res.status); return res.json(); })
      .then(function (json) {
        var resources = (json.resources || []).filter(function (r) { return r.title && r.url; });
        resources.forEach(function (r) {
          r.topics = (r.topics && r.topics.length) ? r.topics : ['General'];
          r._hay = norm([r.title, r.type, r.summary, r.prerequisites, r.difficulty, domain(r.url)].concat(r.topics).join(' '));
        });
        var used = {};
        resources.forEach(function (r) { r.topics.forEach(function (t) { used[t] = true; }); });
        var topics = (json.topics || []).filter(function (t) { return used[t]; });
        Object.keys(used).sort().forEach(function (t) { if (topics.indexOf(t) === -1) topics.push(t); });
        wireChrome(json.site || {});
        return { site: json.site || {}, topics: topics, taxonomy: json.taxonomy || [], resources: resources };
      });
  }

  initTheme();
  window.Hub = { el: el, icon: icon, card: card, domain: domain, norm: norm, load: load, LEVELS: LEVELS,
    safeUrl: safeUrl, isAi: isAi, aiBadge: aiBadge, levelBadge: levelBadge, goTopic: goTopic };
})();
