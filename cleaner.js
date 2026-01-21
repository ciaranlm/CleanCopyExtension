// PasteToClean — shared cleaner module (no DOM)
// Extracted from app.js

function normalizeNewlines(text) {
  return String(text ?? "").replace(/\r\n/g, "\n").replace(/\r/g, "\n");
}

export function cleanText(inputText, preserveBreaks = false, stats = {}) {
  let s = normalizeNewlines(inputText);

  s = stripMetadataAndNoise(s, { preserveSpacing: preserveBreaks, stats });
  if (!preserveBreaks) s = repairStructure(s);
  s = standardizeTypography(s, stats);

  s = s.replace(/[ \t]+$/gm, "").replace(/\n{3,}/g, "\n\n");
  return s.replace(/[ \t]+$/g, "").replace(/\n+$/g, "");
}

function repairStructure(text) {
  let s = String(text ?? "");

  // If it looks like code, don’t try to merge lines aggressively.
  const lines = s.split("\n");
  if (isCodeBlock(lines)) {
    return s.replace(/\n{3,}/g, "\n\n");
  }

  const mergedLines = [];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i] ?? "";
    const trimmed = line.trim();

    // Preserve blank lines
    if (!trimmed) {
      mergedLines.push("");
      continue;
    }

    // Preserve chat-like lines
    if (isChatLine(trimmed)) {
      mergedLines.push(trimmed);
      continue;
    }

    // Preserve list lines, merge wrapped lines into the list item
    if (isListLine(trimmed)) {
      const indent = line.match(/^\s*/)?.[0] ?? "";
      let combined = trimmed;
      let nextIndex = i + 1;

      while (nextIndex < lines.length) {
        const next = lines[nextIndex];
        if (!next || !next.trim()) break;

        const nextTrimmed = next.trim();
        if (isListLine(nextTrimmed) || isChatLine(nextTrimmed)) break;

        combined = mergeHyphenation(combined, nextTrimmed);
        nextIndex++;
      }

      mergedLines.push(indent + combined);
      i = nextIndex - 1;
      continue;
    }

    // Normal text lines: merge into previous unless it clearly starts a new sentence/paragraph
    if (mergedLines.length === 0) {
      mergedLines.push(trimmed);
      continue;
    }

    const prev = mergedLines[mergedLines.length - 1];
    const prevTrimmed = (prev ?? "").trim();

    if (!prevTrimmed) {
      mergedLines[mergedLines.length - 1] = trimmed;
      continue;
    }

    // If previous ends with sentence punctuation, keep new line
    if (/[.!?]["')\]]?$/.test(prevTrimmed)) {
      mergedLines.push(trimmed);
      continue;
    }

    // If line looks like a heading, keep it separate
    if (looksLikeHeading(trimmed)) {
      mergedLines.push(trimmed);
      continue;
    }

    mergedLines[mergedLines.length - 1] = mergeHyphenation(prevTrimmed, trimmed);
  }

  s = mergedLines.join("\n");
  s = normalizeListMarkers(s);
  s = s.replace(/\n{3,}/g, "\n\n");

  return s;
}

function stripMetadataAndNoise(text, { preserveSpacing = false, stats = {} } = {}) {
  let s = String(text ?? "");

  const originalChars = s.length;

  // Common “UI noise”
  const before = s;
  s = s
    .replace(/^\s*copy code\s*$/gim, "")
    .replace(/^\s*copied\s*!?\s*$/gim, "")
    .replace(/^\s*share\s*$/gim, "")
    .replace(/^\s*read more\s*$/gim, "")
    .replace(/^\s*show more\s*$/gim, "")
    .replace(/^\s*show less\s*$/gim, "");
  if (before !== s) stats.uiNoiseRemoved = (stats.uiNoiseRemoved || 0) + 1;

  // Strip line numbers (only if most lines look numbered)
  const beforeLineNumbers = s;
  s = stripLineNumbers(s);
  if (beforeLineNumbers !== s) stats.lineNumbersRemoved = (stats.lineNumbersRemoved || 0) + 1;

  // Remove zero-width chars and odd spaces
  const beforeZW = s;
  s = s
    .replace(/[\u200B-\u200D\uFEFF]/g, "")
    .replace(/\u00A0/g, " ")
    .replace(/\u202F/g, " ")
    .replace(/\u2007/g, " ");
  if (beforeZW !== s) stats.invisibleCharsRemoved = (stats.invisibleCharsRemoved || 0) + 1;

  // Normalize bullets
  const beforeBullets = s;
  s = s.replace(/^[\t ]*[•·‣∙◦]\s+/gm, "* ");
  if (beforeBullets !== s) stats.bulletsNormalized = (stats.bulletsNormalized || 0) + 1;

  // Tabs -> spaces
  if (!preserveSpacing) {
    const beforeTabs = s;
    s = s.replace(/\t+/g, " ");
    if (beforeTabs !== s) stats.tabsNormalized = (stats.tabsNormalized || 0) + 1;
  }

  s = s.replace(/[ \t]+$/gm, "");

  // Collapse multiple spaces
  if (!preserveSpacing) {
    const beforeSpaces = s;
    s = s.replace(/[ ]{2,}/g, " ");
    if (beforeSpaces !== s) stats.extraSpacesCollapsed = (stats.extraSpacesCollapsed || 0) + 1;
  }

  // Normalize spacing around punctuation
  const beforePunct = s;
  s = s
    .replace(/\s+([,.;:!?])/g, "$1")
    .replace(/([(\[])\s+/g, "$1")
    .replace(/\s+([)\]])/g, "$1");
  if (beforePunct !== s) stats.punctuationSpacingFixed = (stats.punctuationSpacingFixed || 0) + 1;

  s = s.trim();
  stats.charsRemoved = (stats.charsRemoved || 0) + Math.max(0, originalChars - s.length);

  return s;
}

function stripLineNumbers(text) {
  const lines = String(text ?? "").split("\n");
  const numbered = lines.filter((l) => /^\s*\d+\s+/.test(l));
  if (lines.length < 3) return text;
  if (numbered.length / lines.length < 0.6) return text;

  return lines
    .map((l) => l.replace(/^\s*\d+\s+/, ""))
    .join("\n")
    .replace(/\n{3,}/g, "\n\n");
}

function normalizeListMarkers(text) {
  let s = String(text ?? "");

  s = s.replace(/^(\s*\d+)\)\s+/gm, "$1. ");
  s = s.replace(/^(\s*[A-Za-z])\)\s+/gm, "$1. ");
  s = s.replace(/^(\s*(?:\*\s*|-\s*|\d+\.\s*|[A-Za-z]\.\s*))(\S)/gm, "$1 $2");

  return s;
}

function standardizeTypography(text, stats = {}) {
  let s = String(text ?? "");

  const beforeQuotes = s;
  s = s
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/…/g, "...")
    .replace(/–/g, "-")
    .replace(/—/g, "-");
  if (beforeQuotes !== s) stats.typographyStandardized = (stats.typographyStandardized || 0) + 1;

  const beforePunc = s;
  s = s
    .replace(/\.{4,}/g, "...")
    .replace(/!{3,}/g, "!!")
    .replace(/\?{3,}/g, "??");
  if (beforePunc !== s) stats.punctuationReduced = (stats.punctuationReduced || 0) + 1;

  return s;
}

function mergeHyphenation(prev, next) {
  if (/-$/.test(prev) && /^[A-Za-z]/.test(next)) {
    return prev.slice(0, -1) + next;
  }
  return prev + " " + next;
}

function looksLikeHeading(line) {
  if (/:$/.test(line)) return true;
  if (line.length <= 60 && /^[A-Z0-9][A-Za-z0-9\s,'"-]+$/.test(line) && !/[.!?]$/.test(line)) {
    const wordCount = line.trim().split(/\s+/).length;
    if (wordCount <= 8) return true;
  }
  return false;
}

function isListLine(line) {
  return /^\s*(?:\*\s+|-\s+|\d+\s*[.)]\s+|[A-Za-z]\s*[.)]\s+)/.test(line);
}

function isChatLine(line) {
  return /^\s*(?:\d{1,2}:\d{2}(?::\d{2})?\s+\S+?:|\S{1,20}:\s+)/.test(line);
}

function isCodeBlock(lines) {
  if (lines.length < 2) return false;
  return lines.some(
    (line) =>
      /[{};]/.test(line) ||
      /^\s*(function|if|for|while|return|const|let|var|class|switch)\b/.test(line)
  );
}
