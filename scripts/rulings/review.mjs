#!/usr/bin/env node
// Writes a self-contained HTML page listing every ruling in rulings.json,
// shown or pending, with the publisher's words and the question beside each,
// for reading on a phone before merging:
//
//   node scripts/rulings/review.mjs rulings-review.html

import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { isShown } from "./build.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const read = (name) => JSON.parse(readFileSync(join(HERE, name), "utf8"));
const { rulings, notUsed = [] } = read("rulings.json");
const comments = read("stonemaier-comments.json").comments;
const cards = JSON.parse(readFileSync(join(HERE, "..", "..", "src", "assets", "cards.json"), "utf8"));
const cardsById = new Map(cards.map((c) => [c.id, c]));

const esc = (s) =>
  String(s ?? "").replace(/[&<>"]/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[ch]);
const short = (s, n = 500) => (s.length > n ? s.slice(0, n) + " …" : s);

function cardLabel(c) {
  const card = cardsById.get(c.id);
  const kind = card.group === "forage" ? "forage fish on the ocean mat" : `id ${card.id}`;
  return `${esc(c.name)} <span class="num">${kind}</span>`;
}

function sourceHtml(s) {
  if (s.faq) {
    return `<div class="src"><div class="who">FAQ page: <a href="${esc(s.url)}">${esc(s.faq)}</a></div>
      <blockquote>${esc(s.quote)}</blockquote></div>`;
  }
  const c = comments[String(s.comment)];
  const q = s.question ? comments[String(s.question)] : null;
  const role = c.role === "publisher" ? "" : ` <span class="warn">(${esc(c.role)})</span>`;
  return `<div class="src">
    ${q ? `<div class="q"><b>${esc(q.author)}</b> asked: ${esc(short(q.text))}</div>` : ""}
    <div class="who"><a href="${esc(s.url)}">${esc(c.author)}, ${esc(s.date)}</a>${role}</div>
    <blockquote>${esc(s.quote)}</blockquote>
    <details><summary>Full answer</summary><p>${esc(c.text)}</p></details></div>`;
}

function rulingHtml(r) {
  const cardsLine = r.cards ? `<div class="cards">${r.cards.map(cardLabel).join(", ")}</div>` : "";
  const why = r.reason ? `<p class="reason"><b>Why it waits:</b> ${esc(r.reason)}</p>` : "";
  const note = r.note ? `<p class="note"><b>Note:</b> ${esc(r.note)}</p>` : "";
  return `<article id="${esc(r.id)}" class="${esc(r.confidence)}">
    ${cardsLine}
    <p class="text">${esc(r.text)}</p>
    <div class="meta">${esc(r.confidence)} · <code>${esc(r.id)}</code></div>
    ${why}${note}
    ${r.sources.map(sourceHtml).join("")}
  </article>`;
}

const shown = rulings.filter(isShown);
const pending = rulings.filter((r) => r.confidence !== "high");
const general = rulings.filter((r) => r.scope === "general" && r.confidence === "high");
const shownCards = new Set(shown.flatMap((r) => r.cards.map((c) => c.id)));

const sections = [
  ["shown", `Shown on cards (${shown.length} rulings on ${shownCards.size} cards)`,
    "These appear in the app after merging. Read each against the quote.", shown],
  ["pending", `Waiting for review (${pending.length})`,
    "Not shown. Each says why. To show one, set its confidence to high in rulings.json and run build.mjs. The data test refuses a high ruling that cites a publisher-guest comment.", pending],
  ["general", `General rulings, not shown (${general.length})`,
    "Rated high but not about one card; the app does not show these yet.", general],
];

const notUsedHtml = notUsed.map((n) => {
  const c = comments[String(n.comment)];
  return `<article class="unused"><div class="who"><a href="${esc(n.url)}">${esc(n.author)}, ${esc(n.date)}</a>
    ${n.role === "publisher" ? "" : `<span class="warn">(${esc(n.role)})</span>`}</div>
    <blockquote>${esc(short(c.text, 700))}</blockquote><p class="reason"><b>Not used:</b> ${esc(n.reason)}</p></article>`;
}).join("");

const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Finsearch rulings review</title>
<style>
body{font:16px/1.45 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;margin:0 auto;max-width:860px;padding:12px;color:#222;background:#faf8f5}
h1{font-size:1.4em;margin:.3em 0} h2{font-size:1.15em;margin:1.6em 0 .3em;padding-top:.6em;border-top:2px solid #0b3d5c}
nav a{margin-right:1em} .intro{color:#444}
article{background:#fff;border:1px solid #ddd;border-left:6px solid #2e7d32;border-radius:6px;padding:10px 12px;margin:10px 0}
article.medium{border-left-color:#ed6c02} article.low{border-left-color:#c62828} article.unused{border-left-color:#777}
.cards{font-weight:600;color:#0b3d5c} .num{font-weight:400;color:#777}
.text{font-size:1.05em;margin:.3em 0} .meta{font-size:.8em;color:#777}
.reason{background:#fff4e5;padding:4px 8px;border-radius:4px} .note{background:#eef4fb;padding:4px 8px;border-radius:4px}
.src{border-top:1px dashed #ddd;margin-top:8px;padding-top:6px;font-size:.93em}
.q{color:#555} .who{margin:.2em 0} .warn{color:#c62828;font-weight:600}
blockquote{margin:.2em 0 .2em .2em;padding:.2em .7em;border-left:3px solid #0b3d5c;background:#f6f2ee}
details summary{cursor:pointer;color:#555;font-size:.9em} a{color:#6b3fa0} code{font-size:.85em}
</style></head><body>
<h1>Finsearch rulings review</h1>
<p class="intro">Every ruling, a summary of Stonemaier's public answers on stonemaiergames.com drafted
with a language model, with the publisher's words and the player's question beside it. Green: high (shown if it is about a card).
Orange: medium. Red: low. Comments marked <span class="warn">(publisher-guest)</span> were posted
under the name Jamey Stegmaier without the site account.</p>
<nav>${sections.map(([id, title]) => `<a href="#${id}">${esc(title.split(" (")[0])}</a>`).join("")}<a href="#unused">Not used</a></nav>
${sections.map(([id, title, intro, list]) => `<h2 id="${id}">${esc(title)}</h2><p class="intro">${esc(intro)}</p>${list.map(rulingHtml).join("")}`).join("")}
<h2 id="unused">Publisher answers read and not used (${notUsed.length})</h2>
<p class="intro">Answers that look like rulings but were left out, and why.</p>
${notUsedHtml}
</body></html>
`;

const out = process.argv[2];
if (!out) {
  console.error("usage: node scripts/rulings/review.mjs <out.html>");
  process.exit(1);
}
writeFileSync(out, html);
console.log(`wrote ${out}: ${shown.length} shown, ${pending.length} pending, ${general.length} general, ${notUsed.length} not used`);
