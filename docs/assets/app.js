/* 主题切换、公式渲染、阅读工具（抽屉目录 / 复制代码 / 进度条 / 回到顶部）、全站搜索 */
(function () {
  var root = document.documentElement;

  // ---------- 主题 ----------
  function currentTheme() {
    return root.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
  }

  // giscus 评论框跟随站内主题（评论区未启用时页面上没有这个 iframe）。
  // iframe 加载完成前 contentWindow 还是同源空白页，此时发消息会被浏览器丢弃并报警告，
  // 所以先等 giscus 主动向父页面发来消息，再同步主题。
  var giscusReady = false;

  function syncGiscusTheme() {
    var frame = document.querySelector('iframe.giscus-frame');
    if (!giscusReady || !frame || !frame.contentWindow) return false;
    try {
      frame.contentWindow.postMessage(
        { giscus: { setConfig: { theme: currentTheme() } } },
        'https://giscus.app'
      );
      return true;
    } catch (e) {
      return false;
    }
  }

  window.addEventListener('message', function (event) {
    if (!event || event.origin !== 'https://giscus.app') return;
    if (!giscusReady) {
      giscusReady = true;
      syncGiscusTheme();
    }
  });

  var toggle = document.getElementById('theme-toggle');
  if (toggle) {
    toggle.addEventListener('click', function () {
      var next = currentTheme() === 'dark' ? 'light' : 'dark';
      root.setAttribute('data-theme', next);
      try { localStorage.setItem('theme', next); } catch (e) {}
      syncGiscusTheme();
    });
  }

  // ---------- 公式渲染 ----------
  function renderMath() {
    if (typeof window.renderMathInElement !== 'function') return;
    window.renderMathInElement(document.body, {
      delimiters: [
        { left: '\\[', right: '\\]', display: true },
        { left: '\\(', right: '\\)', display: false }
      ],
      throwOnError: false
    });
  }

  function whenReady(fn) {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', fn);
    } else {
      fn();
    }
  }
  whenReady(renderMath);

  // ---------- 阅读工具：移动端抽屉（左侧章节导航 / 右侧本文目录） ----------
  var backdrop = document.getElementById('drawer-backdrop');
  var drawers = {
    rail: document.getElementById('rail'),
    toc: document.getElementById('toc-panel')
  };

  function closeDrawers() {
    Object.keys(drawers).forEach(function (k) {
      if (drawers[k]) drawers[k].classList.remove('drawer-open');
    });
    if (backdrop) backdrop.hidden = true;
    document.body.classList.remove('drawer-lock');
  }

  function openDrawer(name) {
    var el = drawers[name];
    if (!el) return;
    closeDrawers();
    el.classList.add('drawer-open');
    if (backdrop) backdrop.hidden = false;
    document.body.classList.add('drawer-lock');
  }

  Array.prototype.forEach.call(document.querySelectorAll('[data-drawer]'), function (btn) {
    btn.addEventListener('click', function () {
      var name = btn.getAttribute('data-drawer');
      var el = drawers[name];
      if (!el) return;
      if (el.classList.contains('drawer-open')) closeDrawers();
      else openDrawer(name);
    });
  });

  if (backdrop) backdrop.addEventListener('click', closeDrawers);
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') closeDrawers();
  });
  Object.keys(drawers).forEach(function (k) {
    var el = drawers[k];
    if (!el) return;
    el.addEventListener('click', function (e) {
      if (e.target && e.target.tagName === 'A' && el.classList.contains('drawer-open')) {
        closeDrawers();
      }
    });
  });

  // ---------- 代码块复制 ----------
  function fallbackCopy(text, done) {
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); done(); } catch (e) {}
    document.body.removeChild(ta);
  }

  Array.prototype.forEach.call(document.querySelectorAll('.note-body pre'), function (pre) {
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'copy-btn';
    btn.textContent = '复制';
    btn.setAttribute('aria-label', '复制代码');
    btn.addEventListener('click', function () {
      var text = pre.innerText || pre.textContent || '';
      var done = function () {
        btn.textContent = '已复制';
        btn.classList.add('copied');
        setTimeout(function () {
          btn.textContent = '复制';
          btn.classList.remove('copied');
        }, 1600);
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(done, function () { fallbackCopy(text, done); });
      } else {
        fallbackCopy(text, done);
      }
    });
    pre.appendChild(btn);
  });

  // ---------- 文章页：目录高亮 ----------
  var tocLinks = Array.prototype.slice.call(document.querySelectorAll('.toc a'));
  if (tocLinks.length) {
    var map = {};
    tocLinks.forEach(function (a) {
      var id = decodeURIComponent(a.getAttribute('href').slice(1));
      if (!map[id]) map[id] = [];
      map[id].push(a);
    });
    var targets = Object.keys(map)
      .map(function (id) { return document.getElementById(id); })
      .filter(Boolean);

    function activate(id) {
      tocLinks.forEach(function (a) { a.classList.remove('active'); });
      (map[id] || []).forEach(function (a) { a.classList.add('active'); });
    }

    if ('IntersectionObserver' in window && targets.length) {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (e) {
          if (e.isIntersecting) activate(e.target.id);
        });
      }, { rootMargin: '0px 0px -70% 0px' });
      targets.forEach(function (t) { io.observe(t); });
    }
  }

  // ---------- 阅读进度条 ----------
  var bar = document.getElementById('progress-bar');
  if (bar) {
    var updateProgress = function () {
      var doc = document.documentElement;
      var max = doc.scrollHeight - doc.clientHeight;
      var pct = max > 0 ? (window.scrollY / max) * 100 : 0;
      bar.style.width = (pct < 0 ? 0 : pct > 100 ? 100 : pct) + '%';
    };
    window.addEventListener('scroll', updateProgress, { passive: true });
    window.addEventListener('resize', updateProgress);
    updateProgress();
  }

  // ---------- 回到顶部 ----------
  var topBtn = document.getElementById('back-to-top');
  if (topBtn) {
    window.addEventListener('scroll', function () {
      topBtn.classList.toggle('show', window.scrollY > 400);
    }, { passive: true });
    topBtn.addEventListener('click', function () {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  }

  // ---------- 全站搜索 ----------
  function escapeHtml(s) {
    return String(s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }
  function escapeRe(s) {
    return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }
  function highlight(text, terms) {
    var out = escapeHtml(text);
    terms.forEach(function (t) {
      if (!t) return;
      var pat = escapeRe(escapeHtml(t));
      if (!pat) return;
      out = out.replace(new RegExp(pat, 'gi'), function (m) { return '<mark>' + m + '</mark>'; });
    });
    return out;
  }

  function initSearch() {
    var data = window.KB_SEARCH;
    var form = document.getElementById('kb-search-form');
    if (!form || !data) return;

    var input = document.getElementById('kb-q');
    var resultsEl = document.getElementById('kb-results');
    var countEl = document.getElementById('kb-count');
    var courseBox = document.getElementById('filter-courses');
    var tagBox = document.getElementById('filter-tags');

    var entries = data.entries || [];
    var notesBySlug = {};
    (data.notes || []).forEach(function (n) { notesBySlug[n.slug] = n; });

    var params = new URLSearchParams(window.location.search);
    var state = {
      q: (params.get('q') || '').trim(),
      course: params.get('course') || '',
      tag: params.get('tag') || ''
    };
    if (input) input.value = state.q;

    // Fuse 只负责短字段的模糊匹配；正文用关键词子串匹配，速度与准确度都更好
    var fuse = null;
    if (window.Fuse) {
      fuse = new window.Fuse(entries, {
        keys: [
          { name: 'title', weight: 0.4 },
          { name: 'section', weight: 0.25 },
          { name: 'tags', weight: 0.2 },
          { name: 'course', weight: 0.15 }
        ],
        includeScore: true,
        threshold: 0.42,
        ignoreLocation: true,
        minMatchCharLength: 2
      });
    }

    function entryKey(e) {
      return e.slug + '#' + (e.sectionId || '') + '#' + (e.section || '');
    }

    function scoreEntry(e, terms) {
      var title = (e.title || '').toLowerCase();
      var section = (e.section || '').toLowerCase();
      var tags = (e.tags || []).join(' ').toLowerCase();
      var course = (e.course || '').toLowerCase();
      var text = (e.text || '').toLowerCase();
      var shortHay = [title, section, tags, course].join(' ');
      var hits = 0, weight = 0, pos = -1;

      terms.forEach(function (raw) {
        var t = raw.toLowerCase();
        if (!t) return;
        var inText = text.indexOf(t);
        var inShort = shortHay.indexOf(t);
        if (inText === -1 && inShort === -1) return;
        hits++;
        weight += 1;
        if (inShort !== -1) weight += 3;
        if (title.indexOf(t) !== -1) weight += 4;
        if (tags.indexOf(t) !== -1) weight += 2;
        if (section.indexOf(t) !== -1) weight += 2;
        if (inText !== -1 && (pos === -1 || inText < pos)) pos = inText;
      });
      return { hits: hits, score: weight, pos: pos };
    }

    function snippet(e, terms) {
      var text = e.text || e.summary || '';
      if (!text) return '';
      var pos = -1;
      terms.forEach(function (t) {
        var i = text.toLowerCase().indexOf(t.toLowerCase());
        if (i !== -1 && (pos === -1 || i < pos)) pos = i;
      });
      if (pos === -1) {
        return highlight(text.slice(0, 150) + (text.length > 150 ? '…' : ''), terms);
      }
      var start = Math.max(0, pos - 60);
      var end = Math.min(text.length, pos + 110);
      var s = (start > 0 ? '…' : '') + text.slice(start, end) + (end < text.length ? '…' : '');
      return highlight(s, terms);
    }

    function noteUrl(slug, sectionId) {
      return 'notes/' + encodeURIComponent(slug) + '.html' + (sectionId ? '#' + encodeURIComponent(sectionId) : '');
    }

    function groupBySlug(items) {
      var order = [], map = {};
      items.forEach(function (it) {
        var k = it.e.slug;
        if (!map[k]) {
          map[k] = {
            note: notesBySlug[k] || {
              slug: it.e.slug, title: it.e.title,
              course: it.e.course, courseSlug: it.e.courseSlug,
              summary: it.e.summary, tags: it.e.tags
            },
            items: []
          };
          order.push(k);
        }
        map[k].items.push(it);
      });
      return order.map(function (k) { return map[k]; });
    }

    function groupHtml(g, terms, fuzzy) {
      var n = g.note;
      var secs = g.items.slice(0, 4);
      var more = g.items.length - secs.length;
      var html = '<section class="result-group">';
      html += '<div class="result-head">'
        + '<a class="result-title" href="' + noteUrl(n.slug) + '">' + escapeHtml(n.title) + '</a>'
        + '<a class="result-course" href="courses/' + encodeURIComponent(n.courseSlug) + '.html">'
        + escapeHtml(n.course) + '</a>'
        + (fuzzy ? '<span class="result-fuzzy">模糊匹配</span>' : '')
        + '</div>';
      secs.forEach(function (it) {
        var e = it.e;
        var sec = e.section
          ? '<a class="result-section" href="' + noteUrl(e.slug, e.sectionId) + '">' + escapeHtml(e.section) + '</a>'
          : '';
        html += '<div class="result-item">' + sec
          + '<p class="result-snippet">' + snippet(e, terms) + '</p></div>';
      });
      if (more > 0) html += '<p class="result-more">还有 ' + more + ' 处匹配</p>';
      html += '</section>';
      return html;
    }

    function noteRowHtml(n) {
      var tags = (n.tags || []).slice(0, 6).map(function (t) {
        return '<span class="tag">' + escapeHtml(t) + '</span>';
      }).join('');
      return '<article class="note-card">'
        + '<div class="card-meta"><span class="cat-badge">' + escapeHtml(n.course) + '</span>'
        + (n.full ? '<span class="mode-badge">通读版</span>' : '')
        + '<time datetime="' + escapeHtml(n.date) + '">' + escapeHtml(n.date) + '</time></div>'
        + '<h2><a href="' + noteUrl(n.slug) + '">' + escapeHtml(n.title) + '</a></h2>'
        + '<p class="summary">' + escapeHtml(n.summary || '') + '</p>'
        + '<div class="card-foot"><span class="stat">约 ' + n.words + ' 字 · ' + n.minutes + ' 分钟</span>'
        + '<span class="tags">' + tags + '</span></div></article>';
    }

    function render() {
      var terms = state.q ? state.q.split(/\s+/).filter(Boolean) : [];

      if (!terms.length) {
        var list = (data.notes || []).filter(function (n) {
          if (state.course && n.courseSlug !== state.course) return false;
          if (state.tag && (n.tags || []).indexOf(state.tag) === -1) return false;
          return true;
        });
        var bits = ['共 ' + list.length + ' 篇笔记'];
        if (state.course) bits.push('课程已筛选');
        if (state.tag) bits.push('知识点：' + state.tag);
        countEl.textContent = bits.join(' · ');
        resultsEl.innerHTML = list.map(noteRowHtml).join('') ||
          '<p class="empty">没有符合条件的笔记。</p>';
        return;
      }

      var pool = entries.filter(function (e) {
        if (state.course && e.courseSlug !== state.course) return false;
        if (state.tag && (e.tags || []).indexOf(state.tag) === -1) return false;
        return true;
      });

      var exact = [];
      pool.forEach(function (e) {
        var s = scoreEntry(e, terms);
        if (s.hits === terms.length) exact.push({ e: e, s: s });
      });
      exact.sort(function (a, b) {
        return (b.s.score - a.s.score) || (a.s.pos - b.s.pos);
      });

      var seen = {};
      exact.forEach(function (x) { seen[entryKey(x.e)] = true; });

      var fuzzy = [];
      if (fuse) {
        fuse.search(state.q).forEach(function (r) {
          var e = r.item;
          if (seen[entryKey(e)]) return;
          if (state.course && e.courseSlug !== state.course) return;
          if (state.tag && (e.tags || []).indexOf(state.tag) === -1) return;
          seen[entryKey(e)] = true;
          fuzzy.push({ e: e, s: { hits: 0, score: 0, pos: -1 }, fuseScore: r.score });
        });
        fuzzy.sort(function (a, b) { return a.fuseScore - b.fuseScore; });
      }

      var html = '';
      var groups = groupBySlug(exact);
      groups.forEach(function (g) { html += groupHtml(g, terms, false); });
      var fgroups = groupBySlug(fuzzy);
      fgroups.forEach(function (g) { html += groupHtml(g, terms, true); });

      var total = exact.length + fuzzy.length;
      countEl.textContent = '匹配 ' + total + ' 处，来自 '
        + (groups.length + fgroups.length) + ' 篇笔记'
        + (fuzzy.length ? '（其中 ' + fuzzy.length + ' 处为模糊匹配）' : '');

      resultsEl.innerHTML = html || '<p class="empty">没有找到匹配的内容，换个关键词试试。</p>';
    }

    function buildChips(box, items, kind, valueOf, labelOf) {
      if (!box) return;
      box.innerHTML = '';
      var all = document.createElement('button');
      all.type = 'button';
      all.className = 'chip';
      all.textContent = '全部';
      all.setAttribute('data-value', '');
      all.addEventListener('click', function () { state[kind] = ''; sync(); });
      box.appendChild(all);
      items.forEach(function (it) {
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'chip';
        b.textContent = labelOf(it);
        b.setAttribute('data-value', valueOf(it));
        b.addEventListener('click', function () { state[kind] = valueOf(it); sync(); });
        box.appendChild(b);
      });
    }

    function markActive(box, value) {
      if (!box) return;
      Array.prototype.forEach.call(box.querySelectorAll('.chip'), function (b) {
        b.classList.toggle('active', b.getAttribute('data-value') === value);
      });
    }

    function syncUrl() {
      var p = new URLSearchParams();
      if (state.q) p.set('q', state.q);
      if (state.course) p.set('course', state.course);
      if (state.tag) p.set('tag', state.tag);
      var qs = p.toString();
      var url = window.location.pathname + (qs ? '?' + qs : '');
      try { window.history.replaceState(null, '', url); } catch (e) {}
    }

    function sync() {
      markActive(courseBox, state.course);
      markActive(tagBox, state.tag);
      syncUrl();
      render();
    }

    buildChips(courseBox, data.courses || [], 'course',
      function (c) { return c.slug; },
      function (c) { return c.name + ' ' + c.count; });
    buildChips(tagBox, data.tags || [], 'tag',
      function (t) { return t.name; },
      function (t) { return t.name + ' ' + t.count; });

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      state.q = input ? input.value.trim() : '';
      sync();
    });

    if (input) {
      var timer = null;
      input.addEventListener('input', function () {
        clearTimeout(timer);
        timer = setTimeout(function () {
          state.q = input.value.trim();
          sync();
        }, 220);
      });
    }

    sync();
  }

  whenReady(initSearch);
})();
