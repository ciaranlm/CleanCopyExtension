const btnClean = document.getElementById("clean");
const btnCopy = document.getElementById("copy");
const btnClear = document.getElementById("clear");
const preserve = document.getElementById("preserve");
const status = document.getElementById("status");
const out = document.getElementById("out");
const outWrap = document.getElementById("outWrap");
const dot = document.getElementById("dot");
const hint = document.getElementById("hint");
const hintDefault = hint?.textContent ?? "";


function setStatus(msg, tone = "neutral") {
  status.textContent = msg;

  if (!dot) return;
  dot.classList.remove("bg-emerald-500", "bg-red-500", "bg-gray-400");

  if (tone === "good") dot.classList.add("bg-emerald-500");
  if (tone === "bad") dot.classList.add("bg-red-500");
  if (tone === "neutral") dot.classList.add("bg-gray-400");
}

function setOutput(text) {
  out.value = text || "";
  const has = Boolean(out.value.trim());
  btnCopy.disabled = !has;
  btnClear.disabled = !has;
  if (outWrap) {
    outWrap.classList.toggle("hidden", !has);
  }
  if (hint) {
    hint.textContent = has ? hintDefault : "Select text or copy, then Clean.";
  }
}

async function getActiveTabId() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  return tab?.id;
}

async function getSelectionAllFrames(tabId) {
  const res = await chrome.scripting.executeScript({
    target: { tabId, allFrames: true },
    func: () => {
      try {
        return window.getSelection?.().toString() || "";
      } catch {
        return "";
      }
    },
  });

  const best = (res || [])
    .map((r) => (typeof r.result === "string" ? r.result : ""))
    .sort((a, b) => b.length - a.length)[0];

  return best || "";
}

(async function init() {
  setStatus("Loading cleaner…");

  let cleanText;
  try {
    // Dynamic import so we can show a friendly error if it fails
    const mod = await import("./cleaner.js");
    cleanText = mod.cleanText;
    if (typeof cleanText !== "function") throw new Error("cleanText export missing");
  } catch (e) {
    console.error("Failed to import cleaner.js", e);
    setStatus("❌ Couldn’t load cleaner.js — check it’s in the extension folder + name matches exactly");
    return;
  }

  setStatus("Ready");

  btnClean.addEventListener("click", async () => {
    const t0 = performance.now();
    try {
      setStatus("Getting text…");
      setOutput("");

      const tabId = await getActiveTabId();

      let raw = "";
      let source = "clipboard";

      if (tabId) {
        try {
          raw = await getSelectionAllFrames(tabId);
          if (raw.trim()) source = "selection";
        } catch (e) {
          console.warn("Selection blocked, falling back to clipboard", e);
        }
      }

      if (!raw.trim()) {
        raw = await navigator.clipboard.readText();
        source = "clipboard";
      }

      if (!raw.trim()) {
        setStatus("Nothing to clean — select text or copy first");
        return;
      }

      setStatus(`Cleaning (${source})…`);
      const stats = {};
      const cleaned = cleanText(raw, preserve.checked, stats);

      setOutput(cleaned);
      await navigator.clipboard.writeText(cleaned);

      const ms = Math.round(performance.now() - t0);
      setStatus(`✅ Cleaned (${source}) • ${ms}ms • copied`);
    } catch (err) {
      console.error(err);
      setStatus("❌ Blocked on this page — copy (Ctrl/Cmd+C) then clean");
    }
  });

  btnCopy.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(out.value || "");
      setStatus("Copied cleaned text ✅");
    } catch (e) {
      console.error(e);
      setStatus("Copy failed (clipboard permission) ❌");
    }
  });

  btnClear.addEventListener("click", () => {
    setOutput("");
    setStatus("Ready");
  });
})();
