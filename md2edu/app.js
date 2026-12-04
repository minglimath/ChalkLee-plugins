/* 界面与剪贴板：转换交给 render.js，这里只管粘贴、预览、复制、记下草稿。 */
(function () {
  "use strict";

  var md = window.ChalkleeMd;
  var input = document.getElementById("input");
  var preview = document.getElementById("preview");
  var countLabel = document.getElementById("count");
  var toast = document.getElementById("toast");
  var structureBox = document.getElementById("structure");
  var autoCopyBox = document.getElementById("autoCopy");
  var mathSelect = document.getElementById("math");
  var copyBtn = document.getElementById("copyBtn");
  var clearBtn = document.getElementById("clearBtn");
  var sampleBtn = document.getElementById("sampleBtn");

  var storage = window.chalklee && window.chalklee.storage ? window.chalklee.storage : null;
  var DRAFT_KEY = "draft";
  var SETTINGS_KEY = "settings";
  var EMPTY_TIP = "把 Markdown 粘到左边，这里显示复制出去的样子。<br>Ctrl + Enter 也能直接复制。";

  var toastTimer = 0;
  var renderTimer = 0;
  var saveTimer = 0;

  function options() {
    return { structure: structureBox.checked, math: mathSelect.value };
  }

  function convert() {
    var normalized = md.normalizeAI(input.value);
    return {
      empty: !input.value.trim(),
      html: md.renderHtml(normalized, options()),
      text: md.cleanText(normalized)
    };
  }

  function showToast(message, kind) {
    toast.textContent = message;
    toast.className = "toast show" + (kind === "error" ? " error" : "");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () {
      toast.className = "toast";
    }, kind === "error" ? 5000 : 2600);
  }

  function renderPreview() {
    var text = input.value;
    countLabel.textContent = text.trim() ? text.replace(/\s/g, "").length + " 字" : "0 字";
    if (!text.trim()) {
      preview.innerHTML = '<div class="empty">' + EMPTY_TIP + "</div>";
      return;
    }
    preview.innerHTML = md.renderHtml(md.normalizeAI(text), options());
  }

  function schedulePreview() {
    clearTimeout(renderTimer);
    renderTimer = setTimeout(renderPreview, 140);
  }

  function saveDraft() {
    if (!storage) return;
    clearTimeout(saveTimer);
    saveTimer = setTimeout(function () {
      storage.set(DRAFT_KEY, { text: input.value }).catch(function () {});
    }, 400);
  }

  function saveSettings() {
    if (!storage) return;
    storage.set(SETTINGS_KEY, {
      structure: structureBox.checked,
      autoCopy: autoCopyBox.checked,
      math: mathSelect.value
    }).catch(function () {});
  }

  /* 沙箱里的 navigator.clipboard 未必可用，退回「选中再复制」这条老路。 */
  function copyBySelection(html) {
    if (typeof document.execCommand !== "function") return false;
    var holder = document.createElement("div");
    holder.contentEditable = "true";
    holder.style.cssText = "position:fixed;left:-10000px;top:0;width:640px;background:#ffffff;color:#000000;";
    holder.innerHTML = html;
    document.body.appendChild(holder);
    var done = false;
    try {
      var range = document.createRange();
      range.selectNodeContents(holder);
      var selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      done = document.execCommand("copy");
      selection.removeAllRanges();
    } catch (error) {
      done = false;
    }
    document.body.removeChild(holder);
    return !!done;
  }

  async function copyAll() {
    var result = convert();
    if (result.empty) {
      showToast("先粘一段 Markdown 再复制");
      return;
    }
    var copied = false;
    if (navigator.clipboard && typeof navigator.clipboard.write === "function" && typeof ClipboardItem !== "undefined") {
      try {
        await navigator.clipboard.write([new ClipboardItem({
          "text/html": new Blob([result.html], { type: "text/html" }),
          "text/plain": new Blob([result.text], { type: "text/plain" })
        })]);
        copied = true;
      } catch (error) {
        copied = false;
      }
    }
    if (!copied) copied = copyBySelection(result.html);
    if (copied) showToast("已复制，去 Word 里 Ctrl+V 吧");
    else showToast("复制被拦下了，可以在预览区全选后手动复制", "error");
  }

  input.addEventListener("input", function () {
    schedulePreview();
    saveDraft();
  });

  input.addEventListener("paste", function () {
    if (!autoCopyBox.checked) return;
    setTimeout(function () {
      renderPreview();
      copyAll();
    }, 80);
  });

  input.addEventListener("keydown", function (event) {
    if (event.key === "Enter" && (event.ctrlKey || event.metaKey)) {
      event.preventDefault();
      copyAll();
    }
  });

  structureBox.addEventListener("change", function () {
    renderPreview();
    saveSettings();
  });

  mathSelect.addEventListener("change", function () {
    renderPreview();
    saveSettings();
  });

  autoCopyBox.addEventListener("change", saveSettings);

  copyBtn.addEventListener("click", copyAll);

  clearBtn.addEventListener("click", function () {
    input.value = "";
    renderPreview();
    saveDraft();
    input.focus();
  });

  sampleBtn.addEventListener("click", function () {
    input.value = md.sample;
    renderPreview();
    saveDraft();
    showToast("已填入示例，按「复制」试试");
  });

  async function restore() {
    if (storage) {
      try {
        var settings = await storage.get(SETTINGS_KEY);
        if (settings) {
          if (typeof settings.structure === "boolean") structureBox.checked = settings.structure;
          if (typeof settings.autoCopy === "boolean") autoCopyBox.checked = settings.autoCopy;
          if (settings.math === "latex" || settings.math === "mathml") mathSelect.value = settings.math;
        }
        var draft = await storage.get(DRAFT_KEY);
        if (draft && typeof draft.text === "string" && !input.value) input.value = draft.text;
      } catch (error) {
        /* 读不到就用默认设置，不影响使用 */
      }
    }
    renderPreview();
  }

  restore();
})();
