/* Explore page: a zoomable bubble map built from data/taxonomy.json.
   The placement rules port the original hub's buildBubbleTree(): a leaf claims resources by
   exact title or content type first (in tree order), then by tag; each resource lands once. */
(function () {
  'use strict';
  var H = window.Hub, el = H.el;
  var $ = function (id) { return document.getElementById(id); };
  var SVG = 'http://www.w3.org/2000/svg';
  var FALLBACK = '#a8b3c2';
  var tree = [], unplaced = 0, total = 0;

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
    unplaced = resources.filter(function (r) { return !claimed[r.id]; }).length;

    function build(node, color) {
      var children = (node.children || []).map(function (c) { return build(c, color); }).filter(Boolean);
      var own = byLeaf[node.id] || [];
      var all = own.concat.apply(own, children.map(function (c) { return c.all; }));
      return all.length ? { id: node.id, label: node.label, color: color, children: children, all: all } : null;
    }
    return taxonomy.map(function (n) { return build(n, n.color || FALLBACK); }).filter(Boolean);
  }

  // ---------- circle packing (greedy spiral; fine for the ~10 bubbles per level) ----------
  function pack(items) {
    var placed = [];
    items.slice().sort(function (a, b) { return b.r - a.r; }).forEach(function (c) {
      if (!placed.length) { c.x = 0; c.y = 0; placed.push(c); return; }
      for (var d = 0; ; d += 2) {
        var steps = Math.max(12, Math.floor(d / 2));
        for (var s = 0; s < steps; s++) {
          var a = (s / steps) * Math.PI * 2 + d * 0.13;
          var x = Math.cos(a) * d, y = Math.sin(a) * d * 0.8;
          var ok = placed.every(function (p) { return Math.hypot(p.x - x, p.y - y) >= p.r + c.r + 6; });
          if (ok) { c.x = x; c.y = y; placed.push(c); return; }
        }
      }
    });
    return placed;
  }

  function drawBubbles(nodes, onPick) {
    var box = $('bubbles'); box.textContent = '';
    if (!nodes.length) { box.hidden = true; return; }
    box.hidden = false;
    var max = Math.max.apply(null, nodes.map(function (n) { return n.all.length; }));
    var items = nodes.map(function (n) { return { node: n, r: 40 + 80 * Math.sqrt(n.all.length / max) }; });
    pack(items);
    var minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    items.forEach(function (c) {
      minX = Math.min(minX, c.x - c.r); maxX = Math.max(maxX, c.x + c.r);
      minY = Math.min(minY, c.y - c.r); maxY = Math.max(maxY, c.y + c.r);
    });
    var pad = 8, svg = document.createElementNS(SVG, 'svg');
    svg.setAttribute('viewBox', [minX - pad, minY - pad, maxX - minX + pad * 2, maxY - minY + pad * 2].join(' '));
    svg.setAttribute('role', 'list');
    items.forEach(function (c, i) {
      var n = c.node;
      var g = document.createElementNS(SVG, 'g');
      g.setAttribute('class', 'bubble');
      g.setAttribute('role', 'listitem');
      var a = document.createElementNS(SVG, 'a');
      a.setAttribute('href', '#path=' + encodeURIComponent(n.path));
      a.setAttribute('aria-label', n.label + ', ' + n.all.length + ' resources');
      a.addEventListener('click', function (e) { e.preventDefault(); onPick(n); });
      var circle = document.createElementNS(SVG, 'circle');
      circle.setAttribute('cx', c.x); circle.setAttribute('cy', c.y); circle.setAttribute('r', c.r);
      circle.setAttribute('fill', n.color);
      circle.style.animationDelay = (i * 40) + 'ms';
      a.appendChild(circle);
      var words = n.label.split(' '), lines = [], line = '';
      var maxChars = Math.max(6, Math.floor(c.r / 6.2));
      words.forEach(function (w) {
        if ((line + ' ' + w).trim().length > maxChars && line) { lines.push(line); line = w; } else line = (line + ' ' + w).trim();
      });
      lines.push(line);
      var fs = Math.min(17, Math.max(11, c.r / 5));
      var text = document.createElementNS(SVG, 'text');
      text.setAttribute('x', c.x); text.setAttribute('text-anchor', 'middle'); text.setAttribute('font-size', fs);
      var startY = c.y - ((lines.length - 1) * fs * 1.15) / 2 - fs * 0.35;
      lines.concat([String(n.all.length)]).forEach(function (l, k) {
        var t = document.createElementNS(SVG, 'tspan');
        t.setAttribute('x', c.x); t.setAttribute('y', startY + k * fs * 1.15 + (k === lines.length ? fs * 0.25 : 0));
        if (k === lines.length) t.setAttribute('class', 'count');
        t.textContent = l;
        text.appendChild(t);
      });
      a.appendChild(text);
      g.appendChild(a);
      svg.appendChild(g);
    });
    box.appendChild(svg);
  }

  // ---------- navigation ----------
  function setPaths(nodes, prefix) {
    nodes.forEach(function (n) { n.path = prefix ? prefix + '/' + n.id : n.id; setPaths(n.children, n.path); });
  }
  function find(path) {
    var trail = [], nodes = tree;
    (path || '').split('/').filter(Boolean).forEach(function (id) {
      var n = nodes.filter(function (x) { return x.id === id; })[0];
      if (n) { trail.push(n); nodes = n.children; }
    });
    return trail;
  }

  function show(path) {
    var trail = find(path), node = trail[trail.length - 1];
    var crumbs = $('crumbs'); crumbs.textContent = '';
    var parts = [{ label: 'All areas', path: '' }].concat(trail.map(function (n) { return { label: n.label, path: n.path }; }));
    parts.forEach(function (p, i) {
      if (i) crumbs.appendChild(el('span', { class: 'sep', 'aria-hidden': 'true', text: '›' }));
      crumbs.appendChild(i === parts.length - 1
        ? el('span', { 'aria-current': 'page', text: p.label })
        : el('a', { href: '#path=' + encodeURIComponent(p.path), text: p.label }));
    });

    drawBubbles(node ? node.children : tree, function (n) { location.hash = 'path=' + encodeURIComponent(n.path); });

    var list = $('list'); list.textContent = '';
    var status = $('status');
    if (!node) {
      status.textContent = total + ' resources in ' + tree.length + ' areas' +
        (unplaced ? '. ' + unplaced + ' more are not on the map yet; find them under Browse.' : '.');
      return;
    }
    var rows = node.all.slice().sort(function (a, b) { return a.title.localeCompare(b.title, undefined, { sensitivity: 'base' }); });
    status.textContent = rows.length + (rows.length === 1 ? ' resource' : ' resources') + ' in ' + node.label + '.';
    list.appendChild(el('div', { class: 'grid' }, rows.map(function (r) { return H.card(r); })));
  }

  function current() { return new URLSearchParams(location.hash.slice(1)).get('path') || ''; }

  H.load().then(function (d) {
    total = d.resources.length;
    tree = buildTree(d.resources, d.taxonomy);
    setPaths(tree, '');
    show(current());
    window.addEventListener('hashchange', function () { show(current()); window.scrollTo({ top: 0, behavior: 'smooth' }); });
  }).catch(function () {
    $('status').textContent = 'Could not load the resource list. Run "npm run build" and serve the _site folder (see README).';
  });
})();
