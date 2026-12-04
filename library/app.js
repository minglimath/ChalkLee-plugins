/* 素材库：一套列表逻辑跑四个库，字段差异由 data.js 的 fields 决定。 */
(function () {
  "use strict";

  var BUNDLE = window.LibraryData;
  var LIBRARIES = BUNDLE.libraries;
  var SEEDS = BUNDLE.seeds;

  var STORAGE_KEY = "library";
  var EXPORT_EXT = ".txt";

  var storage = window.chalklee && window.chalklee.storage ? window.chalklee.storage : null;

  var state = {
    active: LIBRARIES[0].id,
    items: {},
    query: "",
    category: "全部",
    tags: [],
    sort: "updated",
    favoriteOnly: false,
    expanded: {}
  };

  var el = {};
  var toastTimer = 0;
  var editingId = null;
  var pendingUndo = null;

  /* ---------- 小工具 ---------- */

  function h(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = text;
    return node;
  }

  function uid() {
    return Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 8);
  }

  function activeLibrary() {
    for (var i = 0; i < LIBRARIES.length; i++) {
      if (LIBRARIES[i].id === state.active) return LIBRARIES[i];
    }
    return LIBRARIES[0];
  }

  function currentItems() {
    if (!Array.isArray(state.items[state.active])) state.items[state.active] = [];
    return state.items[state.active];
  }

  function toHexRgba(hex, alpha) {
    var value = String(hex || "").replace("#", "");
    if (value.length === 3) value = value[0] + value[0] + value[1] + value[1] + value[2] + value[2];
    var num = parseInt(value, 16);
    if (isNaN(num)) return "rgba(120, 120, 120, " + alpha + ")";
    return "rgba(" + ((num >> 16) & 255) + ", " + ((num >> 8) & 255) + ", " + (num & 255) + ", " + alpha + ")";
  }

  function normalizeItem(raw) {
    return {
      id: String(raw.id || uid()),
      title: String(raw.title || raw.name || ""),
      content: String(raw.content || ""),
      category: String(raw.category || ""),
      tags: Array.isArray(raw.tags) ? raw.tags.map(String) : [],
      links: Array.isArray(raw.links) ? raw.links.map(String) : [],
      isFavorite: !!raw.isFavorite,
      useCount: Number(raw.useCount) || 0,
      lastUsedAt: Number(raw.lastUsedAt) || 0,
      createdAt: Number(raw.createdAt) || 0,
      updatedAt: Number(raw.updatedAt) || 0
    };
  }

  function shortTitle(title) {
    var text = String(title || "");
    return text.length > 16 ? text.slice(0, 16) + "…" : text;
  }

  /* ---------- 存储 ---------- */

  function persist() {
    if (!storage) return;
    var payload = { active: state.active, items: {} };
    LIBRARIES.forEach(function (library) {
      payload.items[library.id] = state.items[library.id] || [];
    });
    storage.set(STORAGE_KEY, payload).catch(function () {});
  }

  function seedAll() {
    LIBRARIES.forEach(function (library) {
      var seed = SEEDS[library.id] || [];
      state.items[library.id] = seed.map(function (item) {
        var copy = normalizeItem(item);
        if (!copy.createdAt) copy.createdAt = Date.now();
        if (!copy.updatedAt) copy.updatedAt = copy.createdAt;
        return copy;
      });
    });
  }

  async function load() {
    if (!storage) {
      seedAll();
      return;
    }
    try {
      var saved = await storage.get(STORAGE_KEY);
      if (saved && saved.items && typeof saved.items === "object") {
        LIBRARIES.forEach(function (library) {
          var list = saved.items[library.id];
          state.items[library.id] = Array.isArray(list)
            ? list.map(function (item) { return normalizeItem(item); })
            : [];
        });
        if (typeof saved.active === "string" && LIBRARIES.some(function (l) { return l.id === saved.active; })) {
          state.active = saved.active;
        }
      } else {
        seedAll();
        persist();
      }
    } catch (error) {
      seedAll();
    }
  }

  /* ---------- 剪贴板 ---------- */

  function legacyCopy(text) {
    if (typeof document.execCommand !== "function") return false;
    var area = document.createElement("textarea");
    area.value = text;
    area.style.cssText = "position:fixed;left:-10000px;top:0;";
    document.body.appendChild(area);
    if (typeof area.select === "function") area.select();
    else if (typeof area.setSelectionRange === "function") area.setSelectionRange(0, area.value.length);
    var done = false;
    try {
      done = document.execCommand("copy");
    } catch (error) {
      done = false;
    }
    document.body.removeChild(area);
    return !!done;
  }

  function copyText(text) {
    return new Promise(function (resolve) {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
        navigator.clipboard.writeText(text).then(function () { resolve(true); }, function () { resolve(legacyCopy(text)); });
        return;
      }
      resolve(legacyCopy(text));
    });
  }

  /* ---------- 提示条 ---------- */

  function hideToast() {
    el.toast.className = "toast";
    el.toastAction.hidden = true;
    el.toastAction.onclick = null;
  }

  function showToast(message, kind, action) {
    el.toastText.textContent = message;
    el.toast.className = "toast show" + (kind === "error" ? " error" : "");
    el.toastAction.hidden = !action;
    el.toastAction.onclick = null;
    if (action) {
      el.toastAction.textContent = action.label;
      el.toastAction.onclick = function () {
        hideToast();
        action.run();
      };
    }
    clearTimeout(toastTimer);
    toastTimer = setTimeout(hideToast, action ? 6000 : 2400);
  }

  /* ---------- 渲染 ---------- */

  function renderTabs() {
    var library = activeLibrary();
    document.getElementById("app").style.setProperty("--accent", library.accent);
    document.getElementById("app").style.setProperty("--accent-soft", toHexRgba(library.accent, 0.14));
    el.tabs.textContent = "";
    LIBRARIES.forEach(function (item) {
      var button = h("button", "tab");
      button.type = "button";
      button.setAttribute("role", "tab");
      button.setAttribute("aria-selected", String(item.id === state.active));
      var dot = h("span", "dot");
      dot.style.background = item.accent;
      button.appendChild(dot);
      button.appendChild(h("span", "", item.name));
      button.appendChild(h("span", "tab-count", String((state.items[item.id] || []).length)));
      button.addEventListener("click", function () { switchLibrary(item.id); });
      el.tabs.appendChild(button);
    });
    el.tagline.textContent = library.tagline;
    selectSort(state.sort);
  }

  function selectSort(value) {
    var options = el.sort.querySelectorAll("option");
    for (var i = 0; i < options.length; i++) options[i].selected = options[i].value === value;
  }

  function distinct(values) {
    var seen = {};
    var list = [];
    values.forEach(function (value) {
      var text = String(value || "").trim();
      if (!text || seen[text]) return;
      seen[text] = true;
      list.push(text);
    });
    return list.sort(function (a, b) { return a.localeCompare(b, "zh"); });
  }

  function renderFilters() {
    var library = activeLibrary();
    var items = currentItems();

    el.categoryRow.hidden = !library.fields.category;
    if (library.fields.category) {
      var categories = distinct(items.map(function (item) { return item.category; }));
      el.categories.textContent = "";
      ["全部"].concat(categories).forEach(function (name) {
        var chip = h("button", "chip", name);
        chip.type = "button";
        chip.setAttribute("aria-pressed", String(state.category === name));
        chip.addEventListener("click", function () {
          state.category = name;
          renderFilters();
          renderList();
        });
        el.categories.appendChild(chip);
      });
    }

    el.tagRow.hidden = !library.fields.tags;
    if (library.fields.tags) {
      var tags = distinct(items.reduce(function (all, item) { return all.concat(item.tags || []); }, []));
      el.tags.textContent = "";
      if (library.fields.favorite) {
        var favoriteChip = h("button", "chip", "★ 收藏");
        favoriteChip.type = "button";
        favoriteChip.setAttribute("aria-pressed", String(state.favoriteOnly));
        favoriteChip.addEventListener("click", function () {
          state.favoriteOnly = !state.favoriteOnly;
          renderFilters();
          renderList();
        });
        el.tags.appendChild(favoriteChip);
      }
      tags.forEach(function (name) {
        var active = state.tags.indexOf(name) !== -1;
        var chip = h("button", "chip", name);
        chip.type = "button";
        chip.setAttribute("aria-pressed", String(active));
        chip.addEventListener("click", function () {
          var at = state.tags.indexOf(name);
          if (at === -1) state.tags.push(name);
          else state.tags.splice(at, 1);
          renderFilters();
          renderList();
        });
        el.tags.appendChild(chip);
      });
    } else if (library.fields.favorite) {
      el.tagRow.hidden = false;
      el.tags.textContent = "";
      var only = h("button", "chip", "★ 收藏");
      only.type = "button";
      only.setAttribute("aria-pressed", String(state.favoriteOnly));
      only.addEventListener("click", function () {
        state.favoriteOnly = !state.favoriteOnly;
        renderFilters();
        renderList();
      });
      el.tags.appendChild(only);
    }
  }

  function matches(item, library, keyword) {
    if (keyword) {
      var hay = [item.title, item.content, item.category, (item.tags || []).join(" "), (item.links || []).join(" ")]
        .join(" ")
        .toLowerCase();
      if (hay.indexOf(keyword) === -1) return false;
    }
    if (library.fields.category && state.category !== "全部" && item.category !== state.category) return false;
    if (library.fields.tags && state.tags.length) {
      for (var i = 0; i < state.tags.length; i++) {
        if ((item.tags || []).indexOf(state.tags[i]) === -1) return false;
      }
    }
    if (library.fields.favorite && state.favoriteOnly && !item.isFavorite) return false;
    return true;
  }

  function sorted(list) {
    var copy = list.slice();
    copy.sort(function (a, b) {
      if (state.sort === "used") return (b.useCount || 0) - (a.useCount || 0) || (b.updatedAt || 0) - (a.updatedAt || 0);
      if (state.sort === "recentUsed") return (b.lastUsedAt || 0) - (a.lastUsedAt || 0) || (b.updatedAt || 0) - (a.updatedAt || 0);
      if (state.sort === "title") return String(a.title).localeCompare(String(b.title), "zh");
      return (b.updatedAt || 0) - (a.updatedAt || 0) || (b.createdAt || 0) - (a.createdAt || 0);
    });
    return copy;
  }

  function visibleItems() {
    var library = activeLibrary();
    var keyword = state.query.trim().toLowerCase();
    var list = currentItems().filter(function (item) { return matches(item, library, keyword); });
    return sorted(list);
  }

  function cardFor(item) {
    var library = activeLibrary();
    var card = h("article", "card");
    card.dataset.id = item.id;

    var head = h("div", "card-head");
    head.appendChild(h("h3", "card-title", item.title || "（无标题）"));
    if (library.fields.favorite) {
      var star = h("button", "star", item.isFavorite ? "★" : "☆");
      star.type = "button";
      star.title = item.isFavorite ? "取消收藏" : "收藏";
      star.setAttribute("aria-pressed", String(!!item.isFavorite));
      star.addEventListener("click", function () { toggleFavorite(item.id); });
      head.appendChild(star);
    }
    card.appendChild(head);

    if (item.category && library.fields.category) {
      var badges = h("div", "badges");
      badges.appendChild(h("span", "badge", item.category));
      (item.tags || []).forEach(function (tag) { badges.appendChild(h("span", "badge plain", tag)); });
      card.appendChild(badges);
    }

    if (item.content) {
      var open = !!state.expanded[item.id];
      var body = h("p", "card-body" + (open ? " open" : ""), item.content);
      body.title = open ? "点击收起" : "点击展开";
      body.addEventListener("click", function () { toggleExpand(item.id); });
      card.appendChild(body);
    }

    if (library.fields.links && item.links && item.links.length) {
      var ul = h("ul", "card-links");
      item.links.forEach(function (link) { ul.appendChild(h("li", "", "↗ " + link)); });
      card.appendChild(ul);
    }

    var foot = h("div", "card-foot");
    foot.appendChild(h("span", "used", item.useCount ? "用过 " + item.useCount + " 次" : "还没用过"));

    var copyButton = h("button", "btn primary", library.copyAction);
    copyButton.type = "button";
    copyButton.addEventListener("click", function () { copyItem(item.id); });
    foot.appendChild(copyButton);

    var editButton = h("button", "btn", "编辑");
    editButton.type = "button";
    editButton.addEventListener("click", function () { openEditor(item.id); });
    foot.appendChild(editButton);

    var deleteButton = h("button", "btn ghost danger", "删");
    deleteButton.type = "button";
    deleteButton.title = "删除";
    deleteButton.addEventListener("click", function () { removeItem(item.id); });
    foot.appendChild(deleteButton);

    card.appendChild(foot);
    return card;
  }

  function renderList() {
    var library = activeLibrary();
    var list = visibleItems();
    var total = currentItems().length;

    el.count.textContent = list.length === total
      ? "共 " + total + " " + library.countUnit
      : "筛出 " + list.length + " / 共 " + total + " " + library.countUnit;

    el.list.textContent = "";
    list.forEach(function (item) { el.list.appendChild(cardFor(item)); });

    var empty = list.length === 0;
    el.empty.hidden = !empty;
    if (empty) {
      el.emptyText.textContent = total === 0
        ? "这个库还是空的，点右上角「新增」记第一条。"
        : "没有符合条件的条目，换个关键词或清掉筛选试试。";
    }
  }

  function renderAll() {
    renderTabs();
    renderFilters();
    renderList();
  }

  /* ---------- 操作 ---------- */

  function switchLibrary(id) {
    if (state.active === id) return;
    state.active = id;
    state.query = "";
    state.category = "全部";
    state.tags = [];
    state.favoriteOnly = false;
    state.expanded = {};
    el.search.value = "";
    renderAll();
    persist();
  }

  function findItem(id) {
    var list = currentItems();
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === id) return list[i];
    }
    return null;
  }

  function toggleExpand(id) {
    if (state.expanded[id]) delete state.expanded[id];
    else state.expanded[id] = true;
    renderList();
  }

  function toggleFavorite(id) {
    var item = findItem(id);
    if (!item) return;
    item.isFavorite = !item.isFavorite;
    item.updatedAt = Date.now();
    persist();
    renderAll();
  }

  function copyTextFor(item) {
    var library = activeLibrary();
    var lines = [item.title];
    if (library.copyWithCategory && item.category) lines.push("【" + item.category + "】");
    if (item.content) lines.push(item.content);
    (item.links || []).forEach(function (link) { lines.push("🔗 " + link); });
    return lines.filter(function (line) { return String(line).trim(); }).join("\n").trim();
  }

  function copyItem(id) {
    var item = findItem(id);
    if (!item) return;
    var text = copyTextFor(item);
    if (!text) {
      showToast("这条没有可复制的内容", "error");
      return;
    }
    copyText(text).then(function (ok) {
      if (!ok) {
        showToast("复制被拦下了，可以点开卡片手动选中", "error");
        return;
      }
      item.useCount = (item.useCount || 0) + 1;
      item.lastUsedAt = Date.now();
      persist();
      renderAll();
      showToast("已复制「" + shortTitle(item.title) + "」");
    });
  }

  function removeItem(id) {
    var list = currentItems();
    var index = -1;
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === id) index = i;
    }
    if (index === -1) return;
    var removed = list[index];
    var libraryId = state.active;
    list.splice(index, 1);
    persist();
    renderAll();
    showToast("已删除「" + shortTitle(removed.title) + "」", null, {
      label: "撤销",
      run: function () {
        var target = state.items[libraryId];
        if (!Array.isArray(target)) return;
        target.splice(Math.min(index, target.length), 0, removed);
        persist();
        renderAll();
        showToast("已恢复");
      }
    });
  }

  /* ---------- 编辑弹窗 ---------- */

  function addField(key, label, kind, value, hint, options) {
    var wrap = h("div", "field");
    var id = "field-" + key;
    var caption = h("label", "", label);
    caption.setAttribute("for", id);
    wrap.appendChild(caption);

    var input;
    if (kind === "textarea") {
      input = document.createElement("textarea");
      input.rows = key === "content" ? 6 : 4;
    } else {
      input = document.createElement("input");
      input.type = "text";
    }
    input.id = id;
    input.dataset.key = key;
    input.value = value || "";
    if (options && options.list) input.setAttribute("list", options.list);
    wrap.appendChild(input);

    if (hint) {
      var tip = h("p", "hint", hint);
      wrap.appendChild(tip);
    }
    el.formFields.appendChild(wrap);
    return input;
  }

  function openEditor(id) {
    var library = activeLibrary();
    editingId = id || null;
    var item = id ? findItem(id) : null;

    document.getElementById("editorTitle").textContent = item ? "编辑" + library.name : "新增" + library.name;
    document.getElementById("editorSub").textContent = item
      ? "改完记得保存，历史不会自动保留。"
      : "先写标题，其余可以慢慢补。";
    el.formFields.textContent = "";

    addField("title", library.labels.title + " *", "input", item ? item.title : "", library.hints.title);

    if (library.fields.category) {
      var categories = distinct(currentItems().map(function (entry) { return entry.category; }));
      var list = document.createElement("datalist");
      list.id = "categoryOptions";
      categories.forEach(function (name) {
        var option = document.createElement("option");
        option.value = name;
        list.appendChild(option);
      });
      el.formFields.appendChild(list);
      addField("category", library.labels.category, "input", item ? item.category : "", library.hints.category, { list: "categoryOptions" });
    }

    if (library.fields.content) {
      addField("content", library.labels.content, "textarea", item ? item.content : "", library.hints.content);
    }

    if (library.fields.links) {
      addField("links", library.labels.links, "textarea", item ? (item.links || []).join("\n") : "", library.hints.links);
    }

    if (library.fields.tags) {
      addField("tags", library.labels.tags, "input", item ? (item.tags || []).join(" ") : "", "用空格分开，例如：价格敏感 新用户");
    }

    el.editorOverlay.hidden = false;
    var first = el.formFields.querySelector("input");
    if (first) first.focus();
  }

  function closeEditor() {
    el.editorOverlay.hidden = true;
    editingId = null;
    el.formFields.textContent = "";
  }

  function readForm() {
    var values = { title: "", content: "", category: "", tags: [], links: [] };
    var inputs = el.formFields.querySelectorAll("[data-key]");
    for (var i = 0; i < inputs.length; i++) {
      var key = inputs[i].dataset.key;
      var raw = inputs[i].value;
      if (key === "tags") {
        values.tags = raw.split(/[\s,，、]+/).filter(function (part) { return part.trim(); });
      } else if (key === "links") {
        values.links = raw.split("\n").map(function (line) {
          return line.replace(/^🔗\s*/, "").trim();
        }).filter(function (line, index, all) {
          return line && all.indexOf(line) === index;
        });
      } else {
        values[key] = raw.trim();
      }
    }
    return values;
  }

  function saveEditor() {
    var library = activeLibrary();
    var values = readForm();
    if (!values.title) {
      showToast("先写个标题", "error");
      return;
    }
    var now = Date.now();
    if (editingId) {
      var item = findItem(editingId);
      if (item) {
        item.title = values.title;
        if (library.fields.category) item.category = values.category;
        if (library.fields.content) item.content = values.content;
        if (library.fields.links) item.links = values.links;
        if (library.fields.tags) item.tags = values.tags;
        item.updatedAt = now;
      }
      showToast("已保存");
    } else {
      var created = normalizeItem({
        id: uid(),
        title: values.title,
        content: library.fields.content ? values.content : "",
        category: library.fields.category ? values.category : "",
        tags: library.fields.tags ? values.tags : [],
        links: library.fields.links ? values.links : [],
        createdAt: now,
        updatedAt: now
      });
      currentItems().unshift(created);
      showToast("已添加");
    }
    persist();
    closeEditor();
    renderAll();
  }

  /* ---------- 导入 ---------- */

  function openImport() {
    var library = activeLibrary();
    el.importOverlay.hidden = false;
    el.importText.value = "";
    el.importText.placeholder = library.fields.links
      ? "## 二次函数专题讲义（打印版）\n备注：第 3 讲配套\n🔗 https://example.com/a.pdf"
      : "## 试听后 - 我要再考虑一下\n当然要考虑清楚，我可以多问一句……";
    el.importText.focus();
  }

  function parseMarkdown(text, library) {
    var lines = String(text || "").replace(/\r\n?/g, "\n").split("\n");
    var results = [];
    var current = null;
    var buffer = [];

    function flush() {
      if (!current) return;
      var body = buffer.join("\n").replace(/^\s+|\s+$/g, "");
      if (library.fields.links) {
        var links = [];
        var rest = [];
        body.split("\n").forEach(function (line) {
          var candidate = line.replace(/^[-*]?\s*🔗\s*/, "").trim();
          if (/^https?:\/\/\S+$/i.test(candidate)) links.push(candidate);
          else if (line.trim()) rest.push(line);
        });
        current.links = links;
        current.content = rest.join("\n").trim();
      } else {
        current.content = body;
      }
      current.category = "";
      current.tags = [];
      if (current.title) results.push(current);
      current = null;
      buffer = [];
    }

    lines.forEach(function (line) {
      var heading = /^#{1,4}\s+(.+?)\s*#*$/.exec(line);
      if (heading) {
        flush();
        current = normalizeItem({ id: uid(), title: heading[1], createdAt: Date.now(), updatedAt: Date.now() });
        return;
      }
      if (/^---+\s*$/.test(line)) {
        flush();
        return;
      }
      if (current) buffer.push(line);
    });
    flush();

    if (!results.length) {
      var whole = String(text || "").replace(/^\s+|\s+$/g, "");
      if (whole) {
        var firstLine = whole.split("\n")[0];
        var item = normalizeItem({ id: uid(), title: firstLine.slice(0, 40), content: whole, createdAt: Date.now(), updatedAt: Date.now() });
        results.push(item);
      }
    }
    return results;
  }

  function closeImport() {
    el.importOverlay.hidden = true;
  }

  function doImport() {
    var library = activeLibrary();
    var text = el.importText.value;
    if (!text.trim()) {
      showToast("先粘贴或选一个 .md 文件", "error");
      return;
    }
    var parsed = parseMarkdown(text, library);
    if (!parsed.length) {
      showToast("没读出来内容，检查一下是不是用了 ## 标题", "error");
      return;
    }
    var existing = currentItems();
    var titles = {};
    existing.forEach(function (item) { titles[item.title] = true; });
    var fresh = parsed.filter(function (item) { return !titles[item.title]; });
    if (!fresh.length) {
      showToast("这些条目都已经有了", "error");
      return;
    }
    state.items[state.active] = fresh.concat(existing);
    persist();
    closeImport();
    renderAll();
    showToast("导入 " + fresh.length + " 条" + (parsed.length > fresh.length ? "，跳过 " + (parsed.length - fresh.length) + " 条重复" : ""));
  }

  /* ---------- 导出 ---------- */

  function buildMarkdown(items) {
    var library = activeLibrary();
    var stamp = new Date().toLocaleString("zh-CN");
    var out = library.exportHeading + "\n\n> 导出时间：" + stamp + "\n\n---\n\n";
    items.forEach(function (item, index) {
      out += "## " + item.title + "\n\n";
      if (library.fields.category && item.category) out += "【" + item.category + "】\n\n";
      if (item.content) out += item.content + "\n\n";
      (item.links || []).forEach(function (link) { out += "🔗 " + link + "\n"; });
      if (item.links && item.links.length) out += "\n";
      if (index < items.length - 1) out += "---\n\n";
    });
    return out + "*共 " + items.length + " " + library.countUnit + "*";
  }

  function selectedScope() {
    var radios = el.exportOverlay.querySelectorAll("input[name='exportScope']");
    for (var i = 0; i < radios.length; i++) {
      if (radios[i].checked) return radios[i].value;
    }
    return "filtered";
  }

  function exportItems() {
    return selectedScope() === "all" ? sorted(currentItems()) : visibleItems();
  }

  function openExport() {
    var library = activeLibrary();
    var filtered = visibleItems().length;
    el.exportOverlay.hidden = false;
    document.getElementById("exportSub").textContent =
      "这个库共 " + currentItems().length + " " + library.countUnit + "，当前筛选出 " + filtered + " 条。";
    el.exportOverlay.querySelector("input[value='filtered']").checked = true;
    el.exportOverlay.querySelector("input[value='all']").disabled = currentItems().length === 0;
  }

  function closeExport() {
    el.exportOverlay.hidden = true;
  }

  function exportCopy() {
    var items = exportItems();
    if (!items.length) {
      showToast("没有可导出的内容", "error");
      return;
    }
    copyText(buildMarkdown(items)).then(function (ok) {
      if (!ok) {
        showToast("复制被拦下了，可以改用「存成 .txt」", "error");
        return;
      }
      closeExport();
      showToast("已复制 " + items.length + " 条 Markdown");
    });
  }

  function exportFile() {
    var items = exportItems();
    if (!items.length) {
      showToast("没有可导出的内容", "error");
      return;
    }
    if (!window.chalklee || !window.chalklee.files) {
      showToast("这里不能保存文件，改用复制吧", "error");
      return;
    }
    var library = activeLibrary();
    var name = library.name + "-" + new Date().toISOString().slice(0, 10) + EXPORT_EXT;
    window.chalklee.files.save(name, buildMarkdown(items)).then(function () {
      closeExport();
      showToast("已保存 " + name);
    }, function () {
      showToast("保存失败，可以改用复制", "error");
    });
  }

  /* ---------- 启动 ---------- */

  function bind() {
    el.tabs = document.getElementById("tabs");
    el.tagline = document.getElementById("tagline");
    el.search = document.getElementById("search");
    el.sort = document.getElementById("sort");
    el.categories = document.getElementById("categories");
    el.tags = document.getElementById("tags");
    el.categoryRow = document.getElementById("categoryRow");
    el.tagRow = document.getElementById("tagRow");
    el.list = document.getElementById("list");
    el.empty = document.getElementById("empty");
    el.emptyText = document.getElementById("emptyText");
    el.count = document.getElementById("count");
    el.formFields = document.getElementById("formFields");
    el.editorOverlay = document.getElementById("editorOverlay");
    el.importOverlay = document.getElementById("importOverlay");
    el.exportOverlay = document.getElementById("exportOverlay");
    el.importText = document.getElementById("importText");
    el.importFile = document.getElementById("importFile");
    el.toast = document.getElementById("toast");
    el.toastText = document.getElementById("toastText");
    el.toastAction = document.getElementById("toastAction");

    el.search.addEventListener("input", function () {
      state.query = el.search.value;
      renderList();
    });

    el.sort.addEventListener("change", function () {
      state.sort = el.sort.value;
      renderList();
    });

    document.getElementById("addBtn").addEventListener("click", function () { openEditor(null); });
    document.getElementById("editorCancel").addEventListener("click", closeEditor);
    document.getElementById("editorSave").addEventListener("click", saveEditor);

    document.getElementById("importBtn").addEventListener("click", openImport);
    document.getElementById("importCancel").addEventListener("click", closeImport);
    document.getElementById("importDo").addEventListener("click", doImport);

    document.getElementById("exportBtn").addEventListener("click", openExport);
    document.getElementById("exportCancel").addEventListener("click", closeExport);
    document.getElementById("exportCopy").addEventListener("click", exportCopy);
    document.getElementById("exportFile").addEventListener("click", exportFile);

    el.importFile.addEventListener("change", function () {
      var file = el.importFile.files && el.importFile.files[0];
      if (!file) return;
      var reader = new FileReader();
      reader.onload = function (event) {
        el.importText.value = String(event.target.result || "");
        showToast("已读入 " + file.name + "，确认后点导入");
      };
      reader.readAsText(file, "utf-8");
      el.importFile.value = "";
    });

    [el.editorOverlay, el.importOverlay, el.exportOverlay].forEach(function (overlay) {
      overlay.addEventListener("mousedown", function (event) {
        if (event.target === overlay) overlay.hidden = true;
      });
    });

    document.addEventListener("keydown", function (event) {
      if (event.key !== "Escape") return;
      if (!el.editorOverlay.hidden) closeEditor();
      else if (!el.importOverlay.hidden) closeImport();
      else if (!el.exportOverlay.hidden) closeExport();
    });
  }

  async function start() {
    bind();
    await load();
    renderAll();
  }

  start();
})();
