// Paste to clean — Tailwind version
// Includes: smart cleanup + HTML/plain copy + donate modal + active nav state

import { cleanText } from "./cleaner.js";

document.addEventListener("DOMContentLoaded", () => {
  const $ = (id) => document.getElementById(id);

  const input = $("input");
  const output = $("output");
  const inCount = $("inCount");
  const outCount = $("outCount");
  const hint = $("hint");
  const changeSummary = $("changeSummary");

  const btnClean = $("btnClean");
  const btnCopy = $("btnCopy");
  const btnClear = $("btnClear");

  const preserveLineBreaks = $("preserveLineBreaks");

  const btnDonate = $("btnDonate");
  const btnDonateFooter = $("btnDonateFooter");
  const modal = $("modal");
  const donateLink = $("donateLink");
  const copyLabel = btnCopy?.textContent || "Copy";
  let copyResetTimer;

  // ======= EDIT THIS =======
  const DONATE_URL = "https://widepigeon.gumroad.com/l/pastetoclean-donate";
  // =========================

  function updateCounts() {
    const raw = input.value || "";
    const cleaned = output.value || "";
    if (inCount) inCount.textContent = String(raw.length);
    if (outCount) outCount.textContent = String(cleaned.length);

    if (hint) {
      if (!raw.trim()) {
        hint.textContent = "Paste messy text above, then Clean.";
      } else if (!cleaned.trim()) {
        hint.textContent = "Hit Clean to generate output.";
      } else {
        hint.textContent = "Copy when ready.";
      }
    }
  }

  function escapeHtml(s) {
    return String(s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  function textToHtml(text) {
    // Keep paragraphs (double newlines) and simple lists if they exist.
    const safe = escapeHtml(text);
    const blocks = safe.split(/\n{2,}/).filter(Boolean);

    const htmlBlocks = blocks.map((block) => {
      const lines = block.split("\n").map((l) => l.trimEnd());

      // List detection
      const isList = lines.every((l) => /^(\* |- |\d+\.\s)/.test(l.trim()));

      if (isList) {
        const items = lines
          .map((l) => l.trim().replace(/^(\* |- |\d+\.\s)/, ""))
          .map((li) => `<li>${li}</li>`)
          .join("");
        return `<ul>${items}</ul>`;
      }

      // Otherwise, keep line breaks inside a paragraph.
      const para = lines.join("<br>");
      return `<p>${para}</p>`;
    });

    return htmlBlocks.join("");
  }

  function renderChangeSummary(stats) {
    if (!changeSummary) return;
    const items = [];

    if (stats.uiNoiseRemoved) items.push("Removed UI noise");
    if (stats.lineNumbersRemoved) items.push("Removed line numbers");
    if (stats.invisibleCharsRemoved) items.push("Removed invisible chars");
    if (stats.bulletsNormalized) items.push("Normalized bullets");
    if (stats.tabsNormalized) items.push("Normalized tabs");
    if (stats.extraSpacesCollapsed) items.push("Collapsed extra spaces");
    if (stats.punctuationSpacingFixed) items.push("Fixed punctuation spacing");
    if (stats.typographyStandardized) items.push("Standardized typography");
    if (stats.punctuationReduced) items.push("Reduced repeated punctuation");

    changeSummary.textContent = items.length ? items.join(" • ") : "No major changes detected";
  }

  function runClean({ silent = false } = {}) {
    const stats = {};
    const rawText = input.value || "";
    const cleanedText = cleanText(rawText, Boolean(preserveLineBreaks?.checked), stats);
    output.value = cleanedText;
    updateCounts();
    renderChangeSummary(stats);

    if (!silent && btnCopy) {
      btnCopy.disabled = !cleanedText.trim();
    }
  }

  async function runCopy() {
    const text = output.value || "";
    if (!text.trim()) return;

    const html = textToHtml(text);

    try {
      // Prefer rich HTML copy where supported
      if (navigator.clipboard && window.ClipboardItem) {
        const blobText = new Blob([text], { type: "text/plain" });
        const blobHtml = new Blob([html], { type: "text/html" });

        await navigator.clipboard.write([
          new ClipboardItem({
            "text/plain": blobText,
            "text/html": blobHtml,
          }),
        ]);
      } else {
        await navigator.clipboard.writeText(text);
      }

      if (btnCopy) {
        btnCopy.textContent = "Copied ✓";
        clearTimeout(copyResetTimer);
        copyResetTimer = setTimeout(() => {
          btnCopy.textContent = copyLabel;
        }, 1200);
      }
    } catch (e) {
      console.error(e);
      // Fallback
      try {
        await navigator.clipboard.writeText(text);
      } catch (e2) {
        console.error(e2);
      }
    }
  }

  function runClear() {
    input.value = "";
    output.value = "";
    renderChangeSummary({});
    updateCounts();
    if (btnCopy) btnCopy.disabled = true;
    input?.focus();
  }

  function openModal() {
    if (!modal) return;
    modal.classList.remove("hidden");
    modal.setAttribute("aria-hidden", "false");
  }

  function closeModal() {
    if (!modal) return;
    modal.classList.add("hidden");
    modal.setAttribute("aria-hidden", "true");
  }

  function initDonateLinks() {
    if (donateLink) donateLink.href = DONATE_URL;

    const go = (e) => {
      e?.preventDefault?.();
      openModal();
    };

    btnDonate?.addEventListener("click", go);
    btnDonateFooter?.addEventListener("click", go);

    modal?.addEventListener("click", (e) => {
      if (e.target?.dataset?.close === "true") closeModal();
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") closeModal();
    });

    // If your modal has a direct "Donate" button inside:
    const modalDonate = $("modalDonate");
    if (modalDonate) {
      modalDonate.addEventListener("click", () => {
        window.open(DONATE_URL, "_blank", "noopener,noreferrer");
        closeModal();
      });
    }
  }

  function initNav() {
    // Optional: set active nav state based on current path
    const path = window.location.pathname || "";
    document.querySelectorAll("[data-nav]").forEach((el) => {
      const href = el.getAttribute("href") || "";
      const isActive = href && path.endsWith(href);
      el.classList.toggle("opacity-100", isActive);
      el.classList.toggle("opacity-70", !isActive);
    });
  }

  function bindEvents() {
    input?.addEventListener("input", () => {
      updateCounts();
      // Don’t constantly re-clean on every keystroke; just keep UI updated.
      if (btnCopy) btnCopy.disabled = true;
    });

    btnClean?.addEventListener("click", () => runClean());

    btnCopy?.addEventListener("click", (e) => {
      e.preventDefault();
      runCopy();
    });

    btnClear?.addEventListener("click", (e) => {
      e.preventDefault();
      runClear();
    });

    preserveLineBreaks?.addEventListener("change", () => runClean({ silent: true }));

    // Cmd/Ctrl+Enter to clean, Cmd/Ctrl+C to copy output (when focused)
    document.addEventListener("keydown", (e) => {
      const isMac = navigator.platform.toUpperCase().includes("MAC");
      const mod = isMac ? e.metaKey : e.ctrlKey;

      if (mod && e.key === "Enter") {
        e.preventDefault();
        runClean();
      }

      if (mod && (e.key === "c" || e.key === "C")) {
        // Only intercept if output is focused
        if (document.activeElement === output) {
          e.preventDefault();
          runCopy();
        }
      }
    });
  }

  function init() {
    initDonateLinks();
    bindEvents();
    updateCounts();
    runClean({ silent: true });
    input?.focus();
    initNav();
  }

  init();
});
