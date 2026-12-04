/* AI 提示词：只读浏览 + 搜索 + 分类 + 一键复制，不写任何本地数据。 */
(function () {
  "use strict";

  var BUNDLE = window.PromptData;
  var CATEGORIES = BUNDLE.categories;
  var ITEMS = BUNDLE.items;

  var ACCENT = {};
  var CATEGORY_NOTE = {};
  CATEGORIES.forEach(function (category) {
    ACCENT[category.id] = category.accent;
    CATEGORY_NOTE[category.id] = category.note;
  });

  var state = {
    query: "",
    category: "全部",
    onlyComplete: false,
    expanded: {}
  };

  var el = {};
  var toastTimer = 0;

  function h(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = text;
    return node;
  }

  function showToast(message, kind) {
    el.toast.textContent = message;
    el.toast.className = "toast show" + (kind === "error" ? " error" : "");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.toast.className = "toast"; }, kind === "error" ? 4200 : 2400);
  }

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

  function countOf(categoryId) {
    return ITEMS.filter(function (item) {
      return categoryId === "全部" || item.category === categoryId;
    }).length;
  }

  function completeCount() {
    return ITEMS.filter(function (item) { return item.complete; }).length;
  }

  function filtered() {
    var keyword = state.query.trim().toLowerCase();
    return ITEMS.filter(function (item) {
      if (state.category !== "全部" && item.category !== state.category) return false;
      if (state.onlyComplete && !item.complete) return false;
      if (!keyword) return true;
      var hay = [item.title, item.desc, (item.tags || []).join(" "), item.body].join(" ").toLowerCase();
      return hay.indexOf(keyword) !== -1;
    });
  }

  function renderCats() {
    el.cats.textContent = "";
    var entries = [{ id: "全部", accent: "", note: "" }].concat(CATEGORIES);
    entries.forEach(function (category) {
      var chip = h("button", "chip");
      chip.type = "button";
      chip.setAttribute("aria-pressed", String(state.category === category.id));
      if (category.accent) {
        var dot = h("span", "dot");
        dot.style.background = category.accent;
        chip.appendChild(dot);
      }
      chip.appendChild(h("span", "", category.id));
      chip.appendChild(h("span", "n", String(countOf(category.id))));
      if (category.note) chip.title = category.note;
      chip.addEventListener("click", function () {
        state.category = category.id;
        renderCats();
        renderList();
      });
      el.cats.appendChild(chip);
    });
  }

  function cardFor(item) {
    var card = h("article", "pcard");
    card.dataset.id = item.id;
    if (ACCENT[item.category]) card.style.setProperty("--cat", ACCENT[item.category]);

    var head = h("div", "phead");
    var title = h("h3", "", item.title);
    title.title = "点击展开正文";
    title.addEventListener("click", function () { toggle(item.id); });
    head.appendChild(title);
    var badge = h("span", "cat-badge", item.category);
    badge.style.background = ACCENT[item.category] || "#64748b";
    head.appendChild(badge);
    card.appendChild(head);

    if (item.desc) card.appendChild(h("p", "desc", item.desc));

    if (item.tags && item.tags.length) {
      var tags = h("div", "tags");
      item.tags.forEach(function (tag) { tags.appendChild(h("span", "tag", tag)); });
      card.appendChild(tags);
    }

    if (!item.complete) {
      card.appendChild(h("p", "warn", "原文件里这条只留下了开头，正文不完整。"));
    }

    if (state.expanded[item.id]) {
      card.appendChild(h("pre", "body", item.body || "（没有正文）"));
    }

    var foot = h("div", "pfoot");
    var expandButton = h("button", "btn", state.expanded[item.id] ? "收起" : "展开正文");
    expandButton.type = "button";
    expandButton.addEventListener("click", function () { toggle(item.id); });
    foot.appendChild(expandButton);

    foot.appendChild(h("span", "spacer"));
    var copyButton = h("button", "btn primary", "复制");
    copyButton.type = "button";
    if (!item.body) {
      copyButton.disabled = true;
      copyButton.title = "这条没有正文";
    }
    copyButton.addEventListener("click", function () { copyItem(item.id); });
    foot.appendChild(copyButton);

    card.appendChild(foot);
    return card;
  }

  function renderList() {
    var list = filtered();
    el.count.textContent = list.length === ITEMS.length
      ? "共 " + ITEMS.length + " 条提示词"
      : "筛出 " + list.length + " / 共 " + ITEMS.length + " 条";
    el.list.textContent = "";
    list.forEach(function (item) { el.list.appendChild(cardFor(item)); });

    var empty = list.length === 0;
    el.empty.hidden = !empty;
    if (empty) el.empty.textContent = "没有符合条件的提示词，换个关键词试试。";
  }

  function toggle(id) {
    if (state.expanded[id]) delete state.expanded[id];
    else state.expanded[id] = true;
    renderList();
  }

  function findItem(id) {
    for (var i = 0; i < ITEMS.length; i++) {
      if (ITEMS[i].id === id) return ITEMS[i];
    }
    return null;
  }

  function copyItem(id) {
    var item = findItem(id);
    if (!item || !item.body) {
      showToast("这条没有可复制的正文", "error");
      return;
    }
    copyText(item.body).then(function (ok) {
      if (!ok) {
        showToast("复制被拦下了，可以展开后手动选中", "error");
        return;
      }
      showToast("已复制「" + (item.title.length > 16 ? item.title.slice(0, 16) + "…" : item.title) + "」");
    });
  }

  function bind() {
    el.cats = document.getElementById("cats");
    el.search = document.getElementById("search");
    el.list = document.getElementById("list");
    el.count = document.getElementById("count");
    el.empty = document.getElementById("empty");
    el.toast = document.getElementById("toast");
    el.onlyComplete = document.getElementById("onlyComplete");
    el.total = document.getElementById("total");

    el.total.textContent = "共 " + ITEMS.length + " 条 · " + completeCount() + " 条内容完整";

    el.search.addEventListener("input", function () {
      state.query = el.search.value;
      renderList();
    });

    el.onlyComplete.addEventListener("click", function () {
      state.onlyComplete = !state.onlyComplete;
      el.onlyComplete.setAttribute("aria-pressed", String(state.onlyComplete));
      renderList();
    });
  }

  bind();
  renderCats();
  renderList();
})();
