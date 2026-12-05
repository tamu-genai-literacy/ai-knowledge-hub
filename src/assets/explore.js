/* Explore (home page): a zoomable map of the field built from data/taxonomy.json.
   Areas contain sub-areas, sub-areas contain topics, and each topic holds one dot per resource.
   Placement ports the original hub's buildBubbleTree(): a topic claims resources by exact title or
   content type first (in tree order), then by tag; each resource appears once. */
(function () {
  'use strict';
  var H = window.Hub, el = H.el;
  var $ = function (id) { return document.getElementById(id); };
  var SVG = 'http://www.w3.org/2000/svg';
  var OTHER_COLOR = '#b4aca5';
  var DOT = 2.4, DOT_GAP = 1.2, PAD = 3.4, MIN_LEAF = 8;
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Old links such as ./#topic=RAG belonged to the Browse page, which used to be the home page.
  (function legacyRedirect() {
    var p = new URLSearchParams(location.hash.slice(1));
    if (['q', 'topic', 'type', 'level', 'sort'].some(function (k) { return p.has(k); })) {
      location.replace('browse.html' + location.hash);
    }
  })();

  var data, root, byPath = {}, focus = null, view = null, anim = null;
  var svg, world, labels, dotsById = {};

  // ---------- tree ----------
  function buildTree(resources, taxonomy) {
    var leaves = [];
    (function collect(nodes) { nodes.forEach(function (n) { if (n.children) collect(n.children); else leaves.push(n); }); })(taxonomy);
    var claimed = {}, byLeaf = {};
    leaves.forEach(function (l) { byLeaf[l.id] = []; });
    function claim(leaf, r) { claimed[r.id] = true; byLeaf[leaf.id].push(r); }
    leaves.forEach(function (leaf) {
      var titles = leaf.titles || [], types = leaf.contentTypes || [];
      resources.forEach(function (r) {
        if (!claimed[r.id] && (titles.indexOf(r.title.trim()) !== -1 || types.indexOf(r.type) !== -1)) claim(leaf, r);
      });
    });
    leaves.forEach(function (leaf) {
      if (!leaf.tags) return;
      resources.forEach(function (r) {
        if (!claimed[r.id] && r.topics.some(function (t) { return leaf.tags.indexOf(t) !== -1; })) claim(leaf, r);
      });
    });

    function build(node, color) {
      var children = (node.children || []).map(function (c) { return build(c, color); }).filter(Boolean);
      var own = (byLeaf[node.id] || []).slice().sort(byTitle);
      var all = own.slice();
      children.forEach(function (c) { all = all.concat(c.all); });
      if (!all.length) return null;
      return { id: node.id, label: node.label, description: node.description || '', color: color, children: children, own: own, all: all };
    }
    var areas = taxonomy.map(function (n) { return build(n, n.color || OTHER_COLOR); }).filter(Boolean);
    var rest = resources.filter(function (r) { return !claimed[r.id]; }).sort(byTitle);
    if (rest.length) {
      areas.push({ id: 'other', label: 'More to explore', description: 'Resources that are not placed on the map yet.', color: OTHER_COLOR, children: [], own: rest, all: rest });
    }
    return { id: '', label: 'All areas', children: areas, own: [], all: resources.slice().sort(byTitle) };
  }
  function byTitle(a, b) { return a.title.localeCompare(b.title, undefined, { sensitivity: 'base' }); }

  function index(node, parent, depth, path) {
    node.parent = parent; node.depth = depth; node.path = path;
    node.area = depth === 1 ? node : (parent && parent.area);
    byPath[path] = node;
    node.children.forEach(function (c) { index(c, node, depth + 1, path ? path + '/' + c.id : c.id); });
  }

  // ---------- layout: greedy circle packing, children first ----------
  function pack(items, gap) {
    var placed = [], box = { minX: 0, minY: 0, maxX: 0, maxY: 0 };
    function grow(c) {
      box.minX = Math.min(box.minX, c.x - c.r); box.maxX = Math.max(box.maxX, c.x + c.r);
      box.minY = Math.min(box.minY, c.y - c.r); box.maxY = Math.max(box.maxY, c.y + c.r);
    }
    items.slice().sort(function (a, b) { return b.r - a.r; }).forEach(function (c) {
      if (!placed.length) { c.x = 0; c.y = 0; placed.push(c); grow(c); return; }
      var step = Math.max(0.5, c.r * 0.3), best = null, firstFit = -1;
      for (var d = step; ; d += step) {
        var n = Math.max(16, Math.ceil((2 * Math.PI * d) / (c.r * 0.6)));
        for (var s = 0; s < n; s++) {
          var a = (s / n) * Math.PI * 2;
          var x = Math.cos(a) * d, y = Math.sin(a) * d;
          var ok = true;
          for (var i = 0; i < placed.length; i++) {
            var p = placed[i];
            if (Math.hypot(p.x - x, p.y - y) < p.r + c.r + gap) { ok = false; break; }
          }
          if (ok) {
            // Prefer the spot that keeps the group's bounding box smallest and squarest.
            var w = Math.max(box.maxX, x + c.r) - Math.min(box.minX, x - c.r);
            var h = Math.max(box.maxY, y + c.r) - Math.min(box.minY, y - c.r);
            var score = Math.max(w, h) * 4 + w + h + Math.hypot(x, y) * 0.1;
            if (!best || score < best.score) best = { x: x, y: y, score: score };
          }
        }
        // Keep searching a few rings past the first fit: a spot further out can keep the group tighter.
        if (best && firstFit < 0) firstFit = d;
        if (firstFit >= 0 && d >= firstFit + step * 4) { c.x = best.x; c.y = best.y; placed.push(c); grow(c); return; }
      }
    });
  }
  function enclose(items) {
    var minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    items.forEach(function (c) {
      minX = Math.min(minX, c.x - c.r); maxX = Math.max(maxX, c.x + c.r);
      minY = Math.min(minY, c.y - c.r); maxY = Math.max(maxY, c.y + c.r);
    });
    var cx = (minX + maxX) / 2, cy = (minY + maxY) / 2, R = 0;
    items.forEach(function (c) { c.x -= cx; c.y -= cy; R = Math.max(R, Math.hypot(c.x, c.y) + c.r); });
    return R;
  }
  function layout(node) {
    if (!node.children.length) {
      node.dots = node.own.map(function (r) { return { res: r, r: DOT }; });
      pack(node.dots, DOT_GAP);
      node.r = Math.max(MIN_LEAF, enclose(node.dots) + PAD * 0.8);
      return;
    }
    node.children.forEach(layout);
    pack(node.children, PAD);
    node.r = enclose(node.children) + PAD;
  }
  function absolutize(node, ox, oy) {
    node.ax = ox + (node.x || 0); node.ay = oy + (node.y || 0);
    node.children.forEach(function (c) { absolutize(c, node.ax, node.ay); });
    (node.dots || []).forEach(function (d) { d.ax = node.ax + d.x; d.ay = node.ay + d.y; });
  }

  // ---------- drawing ----------
  function svgEl(tag, attrs) {
    var n = document.createElementNS(SVG, tag);
    Object.keys(attrs || {}).forEach(function (k) { n.setAttribute(k, attrs[k]); });
    return n;
  }

  var colorIds = {};
  function colorId(color) {
    if (!(color in colorIds)) colorIds[color] = Object.keys(colorIds).length;
    return colorIds[color];
  }
  function gradient(id, attrs, stops) {
    var g = svgEl('radialGradient', Object.assign({ id: id }, attrs));
    stops.forEach(function (s) { g.appendChild(svgEl('stop', { offset: s[0], 'stop-color': s[1], 'stop-opacity': s[2] })); });
    return g;
  }
  function glassDefs() {
    var defs = svgEl('defs');
    // Pale in the middle and stronger at the rim, like a soap bubble.
    (function walk(n) { if (n.depth) colorId(n.color); n.children.forEach(walk); })(root);
    Object.keys(colorIds).forEach(function (color) {
      defs.appendChild(gradient('fill-' + colorIds[color], { cx: 0.5, cy: 0.5, r: 0.5 },
        [[0, color, 0.42], [0.7, color, 0.62], [0.93, color, 0.95], [1, color, 1]]));
    });
    defs.appendChild(gradient('gloss', { cx: 0.5, cy: 0.5, r: 0.5, fx: 0.33, fy: 0.27 },
      [[0, '#fff', 0.7], [0.16, '#fff', 0.3], [0.45, '#fff', 0.05], [0.8, '#fff', 0], [0.96, '#fff', 0.12], [1, '#fff', 0]]));
    return defs;
  }

  function draw() {
    var box = $('bubbles'); box.textContent = '';
    svg = svgEl('svg', { class: 'map', role: 'group', 'aria-label': 'Map of ' + root.all.length + ' resources' });
    svg.addEventListener('click', function (e) { if (e.target === svg) zoomOut(); });
    world = svgEl('g'); labels = svgEl('g', { class: 'labels', 'aria-hidden': 'true' });
    svg.appendChild(glassDefs());
    svg.appendChild(world); svg.appendChild(labels);

    (function walk(node) {
      if (node.depth > 0) {
        var c = svgEl('circle', {
          cx: node.ax, cy: node.ay, r: node.r, class: 'node depth-' + Math.min(node.depth, 3) + (node.children.length ? '' : ' leaf'),
          fill: 'url(#fill-' + colorId(node.color) + ')', stroke: node.color
        });
        c.appendChild(svgEl('title')).textContent = node.label + ' (' + node.all.length + ')';
        c.addEventListener('click', function (e) { e.stopPropagation(); onPick(node); });
        c.addEventListener('keydown', function (e) {
          if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onPick(node); }
        });
        node.el = c;
        world.appendChild(c);
        // A soft highlight on top makes each bubble read as glass.
        node.gloss = svgEl('circle', { cx: node.ax, cy: node.ay, r: node.r, class: 'gloss', fill: 'url(#gloss)' });
        world.appendChild(node.gloss);
      }
      node.children.forEach(walk);
      (node.dots || []).forEach(function (d) {
        var a = svgEl('a', { href: d.res.url, target: '_blank', rel: 'noopener noreferrer', class: 'dot-link' });
        var dot = svgEl('circle', { cx: d.ax, cy: d.ay, r: d.r, class: 'dot', stroke: node.color });
        a.appendChild(dot);
        a.appendChild(svgEl('title')).textContent = d.res.title + ' (' + d.res.type + ')';
        a.addEventListener('click', function (e) {
          e.stopPropagation();
          if (focus !== node) { e.preventDefault(); onPick(node); return; }
          if (e.metaKey || e.ctrlKey || e.shiftKey) return; // let people open it in a new tab
          e.preventDefault();
          openPreview(node, node.dots.indexOf(d));
        });
        a.addEventListener('mouseenter', function () { hotCard(d.res.id, true); });
        a.addEventListener('mouseleave', function () { hotCard(d.res.id, false); });
        dotsById[d.res.id] = dot;
        world.appendChild(a);
      });
    })(root);
    box.appendChild(svg);
  }

  /** Clicking anything zooms to the child of the current focus that contains it. */
  function onPick(node) {
    if (node === focus) return;
    var target = node;
    while (target.parent && target.parent !== focus && target.depth > 1) target = target.parent;
    if (!isInside(target, focus)) target = node.area;
    go(target);
  }
  function isInside(node, ancestor) {
    for (var n = node; n; n = n.parent) if (n === ancestor) return true;
    return false;
  }
  function zoomOut() { if (focus && focus.parent) go(focus.parent); }
  function go(node) { location.hash = node.path ? 'path=' + encodeURIComponent(node.path) : ''; if (!node.path) show(''); }

  function viewFor(node) {
    if (!node.depth) return { x: 0, y: 0, r: node.r * 1.02 };
    // Topics zoom out a little further so neighbouring topics stay in view.
    return { x: node.ax, y: node.ay, r: node.r * (node.children.length ? 1.08 : 1.55) };
  }
  function setView(v) {
    view = v;
    svg.setAttribute('viewBox', [v.x - v.r, v.y - v.r, v.r * 2, v.r * 2].join(' '));
  }
  function animateTo(target, done) {
    if (anim) cancelAnimationFrame(anim);
    if (!view || reduceMotion) { setView(target); done(); return; }
    var from = view, t0 = performance.now(), dur = 650;
    (function frame(now) {
      var t = Math.min(1, (now - t0) / dur);
      var e = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
      setView({
        x: from.x + (target.x - from.x) * e,
        y: from.y + (target.y - from.y) * e,
        r: from.r * Math.pow(target.r / from.r, e)
      });
      if (t < 1) anim = requestAnimationFrame(frame); else { anim = null; done(); }
    })(t0);
  }

  function updateClasses() {
    (function walk(node) {
      if (node.el) {
        var inFocus = isInside(node, focus);
        var isChild = node.parent === focus;
        node.el.classList.toggle('dim', !inFocus && node !== focus && !isInside(focus, node));
        node.el.classList.toggle('pickable', isChild);
        node.el.classList.toggle('current', node === focus);
        node.gloss.classList.toggle('dim', node.el.classList.contains('dim'));
        node.gloss.classList.toggle('current', node === focus);
        node.el.setAttribute('tabindex', isChild ? '0' : '-1');
        if (isChild) {
          node.el.setAttribute('role', 'button');
          node.el.setAttribute('aria-label', node.label + ', ' + node.all.length + ' resources');
        } else {
          node.el.removeAttribute('role');
          node.el.removeAttribute('aria-label');
        }
      }
      node.children.forEach(walk);
    })(root);
    svg.classList.toggle('at-leaf', !focus.children.length);
  }

  function drawLabels() {
    labels.textContent = '';
    var px = svg.getBoundingClientRect().width || 600;
    var unit = (view.r * 2) / px; // world units per screen pixel
    if (!focus.children.length) {
      // A topic: number its dots to match the numbered cards in the panel.
      (focus.dots || []).forEach(function (d, i) {
        var t = svgEl('text', { x: d.ax, y: d.ay + d.r * 0.36, 'text-anchor': 'middle', 'font-size': d.r * 0.95, class: 'dot-num' });
        t.textContent = String(i + 1);
        labels.appendChild(t);
      });
      labels.classList.remove('hidden');
      return;
    }
    focus.children.forEach(function (c) {
      var screenR = c.r / unit;
      if (screenR < 22) return;
      var fs = Math.min(Math.max(12, screenR / 5), focus.depth ? 18 : 17) * unit;
      var maxChars = Math.max(7, Math.floor((c.r * 1.55) / (fs * 0.56)));
      var words = c.label.split(' '), lines = [], line = '';
      words.forEach(function (w) {
        if ((line + ' ' + w).trim().length > maxChars && line) { lines.push(line); line = w; } else line = (line + ' ' + w).trim();
      });
      lines.push(line);
      var lh = fs * 1.15;
      var y0 = c.ay - ((lines.length) * lh) / 2 + fs * 0.35;
      var text = svgEl('text', { x: c.ax, 'text-anchor': 'middle', 'font-size': fs, class: 'label' });
      lines.forEach(function (l, k) {
        var t = svgEl('tspan', { x: c.ax, y: y0 + k * lh });
        t.textContent = l;
        text.appendChild(t);
      });
      var count = svgEl('tspan', { x: c.ax, y: y0 + lines.length * lh + fs * 0.1, class: 'count', 'font-size': fs * 0.78 });
      count.textContent = c.all.length + (c.all.length === 1 ? ' resource' : ' resources');
      text.appendChild(count);
      labels.appendChild(text);
    });
    labels.classList.remove('hidden');
  }

  // ---------- panel ----------
  function swatch(color) { return el('span', { class: 'swatch', style: 'background:' + color }); }

  function areaRow(node) {
    return el('li', null, [el('button', { class: 'area-row', type: 'button', on: { click: function () { go(node); } } }, [
      swatch(node.color),
      el('span', { class: 'area-text' }, [
        el('strong', { text: node.label }),
        node.description && node.depth === 1 ? el('span', { text: node.description }) : null
      ]),
      el('span', { class: 'area-count', text: String(node.all.length) })
    ])]);
  }

  function renderPanel() {
    var panel = $('panel'); panel.textContent = '';
    var node = focus;
    var head = [];
    if (node.depth) head.push(el('p', { class: 'eyebrow', text: node.area === node ? 'Area' : node.area.label }));
    head.push(el('h2', { text: node.depth ? node.label : 'Start with an area' }));
    var desc = node.depth ? (node.depth === 1 ? node.description : '') : 'Six areas, from the foundations of neural networks to building AI applications. Each dot on the map is one resource.';
    if (desc) head.push(el('p', { class: 'panel-desc', text: desc }));
    panel.appendChild(el('div', { class: 'panel-head', style: node.depth ? '--area:' + node.color : '' }, head));

    if (node.children.length) {
      panel.appendChild(el('ul', { class: 'area-list' }, node.children.map(areaRow)));
    }
    if (node.depth) {
      var list = node.children.length ? node.all : node.dots.map(function (d) { return d.res; });
      panel.appendChild(el('h3', { class: 'panel-sub' }, [
        node.children.length ? 'All ' + list.length + ' resources here' : list.length + (list.length === 1 ? ' resource' : ' resources')
      ]));
      var cards = el('div', { class: 'panel-cards' }, list.map(function (r) {
        var c = H.card(r, { compact: true });
        if (!node.children.length) {
          c.querySelector('.card-top').prepend(el('span', { class: 'num', 'aria-hidden': 'true', style: '--area:' + node.color, text: String(list.indexOf(r) + 1) }));
        }
        c.addEventListener('mouseenter', function () { hot(r.id, true); });
        c.addEventListener('mouseleave', function () { hot(r.id, false); });
        return c;
      }));
      panel.appendChild(cards);
    } else {
      panel.appendChild(el('a', { class: 'btn btn-ghost panel-browse', href: 'browse.html', text: 'Or browse all ' + node.all.length + ' resources as a list →' }));
    }
  }
  function hot(id, on) { var d = dotsById[id]; if (d) d.classList.toggle('hot', on); }
  function hotCard(id, on) {
    var c = document.querySelector('.panel-cards [data-id="' + CSS.escape(id) + '"]');
    if (c) c.classList.toggle('hot', on);
  }

  function renderCrumbs() {
    var crumbs = $('crumbs'); crumbs.textContent = '';
    var trail = [];
    for (var n = focus; n; n = n.parent) trail.unshift(n);
    trail.forEach(function (n, i) {
      if (i) crumbs.appendChild(el('span', { class: 'sep', 'aria-hidden': 'true', text: '/' }));
      crumbs.appendChild(i === trail.length - 1
        ? el('span', { 'aria-current': 'location', text: n.label })
        : el('a', { href: n.path ? '#path=' + encodeURIComponent(n.path) : '#', text: n.label, on: { click: function (e) { if (!n.path) { e.preventDefault(); go(n); } } } }));
    });
    $('zoom-out').hidden = !focus.depth;
    $('map-hint').textContent = focus.children.length
      ? 'Click an area to zoom in. Click empty space to zoom out.'
      : 'Each dot is a resource: click one for a preview, or pick from the list.';
  }

  // ---------- resource preview ----------
  var previewAt = null;
  function openPreview(node, i) {
    var list = node.dots.map(function (d) { return d.res; });
    var r = list[i];
    if (previewAt) hot(previewAt.id, false);
    previewAt = r; hot(r.id, true);

    var dlg = $('preview');
    dlg.setAttribute('data-type', r.type);
    var top = [el('span', { class: 'type' }, [H.icon(r.type), r.type])];
    if (r.difficulty) top.push(H.levelBadge(r));
    top.push(el('span', { class: 'domain', text: H.domain(r.url) }));
    top.push(el('button', { class: 'btn btn-icon preview-close', type: 'button', 'aria-label': 'Close preview', on: { click: function () { dlg.close(); } } }, [
      svgIcon('M6 6l12 12M18 6L6 18')
    ]));

    var facts = [];
    if (r.estimated_time) facts.push(el('span', null, ['⏱ ', r.estimated_time]));
    if (r.prerequisites) facts.push(el('span', null, ['Needs: ', r.prerequisites]));

    var step = function (k) { return function () { openPreview(node, (i + k + list.length) % list.length); }; };
    var open = el('a', { class: 'btn btn-primary', href: H.safeUrl(r.url), target: '_blank', rel: 'noopener noreferrer' }, [
      'Open resource', svgIcon('M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5')
    ]);
    var body = el('div', { class: 'preview-body', style: '--area:' + node.color }, [
      el('div', { class: 'preview-top' }, top),
      el('h2', { id: 'preview-title', text: r.title }),
      r.summary ? el('p', { class: 'preview-summary' }, [r.summary, H.isAi(r, 'summary') ? ' ' : null, H.isAi(r, 'summary') ? H.aiBadge(r) : null])
        : el('p', { class: 'preview-summary muted', text: 'No summary yet. Open it to take a look.' }),
      facts.length ? el('div', { class: 'facts' }, facts) : null,
      el('div', { class: 'tags' }, r.topics.map(function (t) {
        return el('button', { class: 'tag', type: 'button', text: t, title: 'Show all ' + t + ' resources', on: { click: function () { H.goTopic(t); } } });
      })),
      el('div', { class: 'preview-actions' }, [
        open,
        el('button', { class: 'btn btn-ghost', type: 'button', text: 'Keep exploring', on: { click: function () { dlg.close(); } } }),
        list.length > 1 ? el('div', { class: 'preview-step' }, [
          el('button', { class: 'btn btn-icon btn-small', type: 'button', 'aria-label': 'Previous resource', on: { click: step(-1) } }, [svgIcon('M15 6l-6 6 6 6')]),
          el('span', { class: 'num', style: '--area:' + node.color, text: String(i + 1) }),
          el('span', { text: 'of ' + list.length }),
          el('button', { class: 'btn btn-icon btn-small', type: 'button', 'aria-label': 'Next resource', on: { click: step(1) } }, [svgIcon('M9 6l6 6-6 6')])
        ]) : null
      ])
    ]);
    dlg.replaceChildren(body);
    if (!dlg.open) dlg.showModal();
    open.focus();
  }
  function svgIcon(d) {
    var s = svgEl('svg', { viewBox: '0 0 24 24', width: 16, height: 16, 'aria-hidden': 'true' });
    s.appendChild(svgEl('path', { d: d, fill: 'none', stroke: 'currentColor', 'stroke-width': 2.2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }));
    return s;
  }
  (function wirePreview() {
    var dlg = $('preview');
    dlg.addEventListener('click', function (e) { if (e.target === dlg) dlg.close(); }); // click outside the card
    dlg.addEventListener('close', function () { if (previewAt) hot(previewAt.id, false); previewAt = null; });
    dlg.addEventListener('keydown', function (e) {
      var btn = e.key === 'ArrowRight' ? '[aria-label="Next resource"]' : e.key === 'ArrowLeft' ? '[aria-label="Previous resource"]' : null;
      if (btn && dlg.querySelector(btn)) { e.preventDefault(); dlg.querySelector(btn).click(); }
    });
  })();

  // ---------- hero: slow-moving rows of real resources below the intro (they pause under the pointer) ----------
  function renderWall(resources) {
    var wall = $('hero-wall');
    var pool = resources.slice().sort(function (a, b) {
      return (b.summary ? 1 : 0) - (a.summary ? 1 : 0) || (hash(a.id) - hash(b.id));
    });
    var rows = 2, per = 12;
    for (var k = 0; k < rows; k++) {
      var picks = [];
      for (var j = 0; j < per; j++) picks.push(pool[(k * per + j) % pool.length]);
      var row = el('div', { class: 'wall-row' });
      // Two copies, so the row can loop without a seam.
      picks.concat(picks).forEach(function (r) { row.appendChild(H.card(r, { compact: true })); });
      wall.appendChild(row);
    }
    // The cards click through, but stay out of the tab order and away from screen readers: each card is shown
    // twice, and the same resources are reachable through the map and Browse.
    wall.querySelectorAll('a, button').forEach(function (n) { n.tabIndex = -1; });
    driveWall(wall);
  }

  // The rows drift on their own, pause under the mouse, and can be held and dragged left or right (with a
  // little momentum on release). A drag never counts as a click on the card under it.
  function driveWall(wall) {
    var rows = [].slice.call(wall.querySelectorAll('.wall-row')).map(function (row, i) {
      return { row: row, x: 0, v: i % 2 ? 20 : -24, fling: 0, half: 0 };
    });
    var hover = false, drag = null, suppressClick = false, last = 0;
    function measure() { rows.forEach(function (s) { s.half = s.row.scrollWidth / 2; }); }
    function place(s) {
      if (s.half) s.x = ((s.x % s.half) - s.half) % s.half; // keep it within one copy, so the loop has no seam
      s.row.style.transform = 'translate3d(' + s.x + 'px,0,0)';
    }
    function tick(t) {
      var dt = last ? Math.min((t - last) / 1000, 0.1) : 0;
      last = t;
      rows.forEach(function (s) {
        if (drag && drag.s === s) return;
        if (s.fling) {
          s.x += s.fling * dt;
          s.fling *= Math.pow(0.04, dt);
          if (Math.abs(s.fling) < 8) s.fling = 0;
        } else if (!hover && !reduceMotion) s.x += s.v * dt;
        place(s);
      });
      requestAnimationFrame(tick);
    }

    rows.forEach(function (s) {
      s.row.addEventListener('pointerdown', function (e) {
        if (e.button !== 0) return;
        suppressClick = false;
        s.fling = 0;
        drag = { s: s, id: e.pointerId, x0: e.clientX, start: s.x, moved: false, px: e.clientX, pt: e.timeStamp, vel: 0 };
      });
      s.row.addEventListener('pointermove', function (e) {
        if (!drag || drag.s !== s || e.pointerId !== drag.id) return;
        var dx = e.clientX - drag.x0;
        if (!drag.moved) {
          if (Math.abs(dx) < 6) return;
          drag.moved = true;
          s.row.setPointerCapture(e.pointerId);
          wall.classList.add('dragging');
        }
        var dt = e.timeStamp - drag.pt;
        if (dt > 0) drag.vel = 0.7 * ((e.clientX - drag.px) / dt * 1000) + 0.3 * drag.vel;
        drag.px = e.clientX;
        drag.pt = e.timeStamp;
        s.x = drag.start + dx;
        place(s);
      });
      function end(e) {
        if (!drag || drag.s !== s || e.pointerId !== drag.id) return;
        if (drag.moved) {
          suppressClick = e.type === 'pointerup';
          if (!reduceMotion && e.timeStamp - drag.pt < 80) s.fling = Math.max(-2500, Math.min(2500, drag.vel));
          wall.classList.remove('dragging');
        }
        drag = null;
      }
      s.row.addEventListener('pointerup', end);
      s.row.addEventListener('pointercancel', end);
    });
    wall.addEventListener('click', function (e) {
      if (!suppressClick) return;
      suppressClick = false;
      e.preventDefault();
      e.stopPropagation();
    }, true);
    wall.addEventListener('dragstart', function (e) { e.preventDefault(); });
    wall.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') hover = true; });
    wall.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse') hover = false; });
    window.addEventListener('resize', measure);
    measure();
    requestAnimationFrame(tick);
  }
  function hash(s) { var h = 0; for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return h; }

  // ---------- navigation ----------
  function show(path) {
    var node = byPath[path] || root;
    var changed = node !== focus;
    focus = node;
    labels.classList.add('hidden');
    updateClasses();
    renderCrumbs();
    if (changed) renderPanel();
    animateTo(viewFor(node), drawLabels);
  }
  function current() { return new URLSearchParams(location.hash.slice(1)).get('path') || ''; }

  function renderStats() {
    var areas = root.children.filter(function (a) { return a.id !== 'other'; }).length;
    var types = {};
    data.resources.forEach(function (r) { types[r.type] = 1; });
    var items = [[data.resources.length, 'resources'], [data.topics.length, 'topics'], [areas, 'areas'], [Object.keys(types).length, 'formats']];
    $('stats').replaceChildren.apply($('stats'), items.map(function (s) {
      return el('li', null, [el('strong', { text: String(s[0]) }), ' ' + s[1]]);
    }));
  }

  // ---------- boot ----------
  $('zoom-out').addEventListener('click', zoomOut);
  document.addEventListener('keydown', function (e) {
    if ($('preview').open) return; // Escape closes the preview first
    if (e.key === 'Escape' && !/input|textarea|select/i.test(document.activeElement.tagName)) zoomOut();
  });
  $('hero-search').addEventListener('submit', function (e) {
    e.preventDefault();
    var q = $('q').value.trim();
    location.href = 'browse.html' + (q ? '#q=' + encodeURIComponent(q) : '');
  });

  H.load().then(function (d) {
    data = d;
    root = buildTree(d.resources, d.taxonomy);
    index(root, null, 0, '');
    layout(root);
    absolutize(root, 0, 0);
    $('lede').textContent = 'A free, open map of ' + d.resources.length +
      ' hand-picked papers, videos, courses and tools. Zoom into an area to see what to learn, or search everything.';
    renderStats();
    renderWall(d.resources);
    draw();
    show(current());
    window.addEventListener('hashchange', function () { show(current()); });
    var t;
    window.addEventListener('resize', function () { clearTimeout(t); t = setTimeout(drawLabels, 150); });
  }).catch(function (err) {
    $('panel').textContent = 'Could not load the map. Run "npm run build" and serve the _site folder (see README).';
    if (window.console) console.error(err);
  });
})();
