// The note beside each ruling (src/rulings/note.mjs, RulingItem.jsx): the
// rule for when it is shown, its words, what counts as a link to the
// publisher's site, that every ruling shown has such a link for the note
// to hand over, and what the repository says about how the texts were
// written. Run with `npm run test:data`; e2e/ruling-note.spec.mjs tries the
// note in a browser.
//
// The same file in wyrmsearch and finsearch. The shared files are pinned by
// checksum, like the consent banner's; after an intended change to one,
// make it in both repos and put the new checksums here
// (sha256sum src/rulings/note.mjs src/rulings/RulingItem.* e2e/ruling-note.spec.mjs).
// What opens and closes the note is every note's (src/note/), the same in
// expeditions as well, and pinned by test/i18n.test.mjs.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { IN_PLACE, PUBLISHER_HOST, markName, noteAfter, noteSentences, sourceKind } from "../src/rulings/note.mjs";
import { translator } from "../src/i18n/i18n.mjs";
import { interfaceTexts } from "../scripts/i18n-texts.mjs";

const url = (path) => new URL(`../${path}`, import.meta.url);
const read = (path) => readFileSync(url(path), "utf8");
const readJson = (path) => JSON.parse(read(path));
const sha256 = (path) => createHash("sha256").update(readFileSync(url(path))).digest("hex");

const SHARED = {
  "src/rulings/note.mjs": "945d0ffc68bffbd52f03463d549810e3ed33542bd824c3073970f249c65bd77b",
  "src/rulings/RulingItem.jsx": "b355c61906ef649ad6297702d118ce5206c5db2cc7fc68888ffe26ef46c57794",
  "src/rulings/RulingItem.css": "31b8a56ebf125423d8c7f840112468f20d232a9dc06b3b10008253a61fa789d0",
  "src/rulings/RulingItem.test.js": "e5672b104316523faaff4d9bbefe424fe0c7c8eaa4064bb68cc12e08d4b8f9e4",
  "e2e/ruling-note.spec.mjs": "c3c4b110d09a1a82087d1e69e3ae25f711084179afc28170121432b708572fcf",
};

test("the shared files of the note are the same in both repos", () => {
  for (const [path, sum] of Object.entries(SHARED)) assert.equal(sha256(path), sum, `${path} differs from the shared copy`);
});

// ---- When a note is shown

const look = (id) => ({ id, pinned: false });
const pin = (id) => ({ id, pinned: true });
const EVENTS = ["hover", "unhover", "focus", "unfocus", "press", "escape", "away"];

test("the pointer or the keyboard on the ⓘ shows its note, and leaving ends that look", () => {
  for (const [come, go] of [["hover", "unhover"], ["focus", "unfocus"]]) {
    assert.deepEqual(noteAfter(null, come, "a"), look("a"));
    assert.equal(noteAfter(look("a"), go, "a"), null);
  }
  // Coming twice changes nothing, and what is handed back is the same object.
  const shown = look("a");
  assert.equal(noteAfter(shown, "hover", "a"), shown);
  assert.equal(noteAfter(shown, "focus", "a"), shown);
});

test("a press opens the note on purpose, and a second press closes it", () => {
  assert.deepEqual(noteAfter(null, "press", "a"), pin("a"));
  // A look that is pressed stays: it is not closed by the press that meant to open it.
  assert.deepEqual(noteAfter(look("a"), "press", "a"), pin("a"));
  assert.equal(noteAfter(pin("a"), "press", "a"), null);
});

test("a note opened on purpose stays while the pointer and the keyboard wander, and Escape or going away closes it", () => {
  const shown = pin("a");
  for (const what of ["unhover", "unfocus", "hover", "focus"]) assert.equal(noteAfter(shown, what, "a"), shown, what);
  for (const what of ["escape", "away"]) assert.equal(noteAfter(shown, what, "a"), null, what);
  // And the same two close a note that is only looked at.
  for (const what of ["escape", "away"]) assert.equal(noteAfter(look("a"), what, "a"), null, what);
});

test("at most one note is shown: another ruling's takes its place, but a look does not take the place of one opened on purpose", () => {
  assert.deepEqual(noteAfter(look("a"), "hover", "b"), look("b"));
  assert.deepEqual(noteAfter(look("a"), "focus", "b"), look("b"));
  assert.deepEqual(noteAfter(look("a"), "press", "b"), pin("b"));
  assert.deepEqual(noteAfter(pin("a"), "press", "b"), pin("b"));
  const shown = pin("a");
  assert.equal(noteAfter(shown, "hover", "b"), shown);
  assert.equal(noteAfter(shown, "focus", "b"), shown);
});

test("what happens to one ruling's note never closes another's, and with no note shown only coming or a press shows one", () => {
  for (const shown of [look("a"), pin("a")])
    for (const what of ["unhover", "unfocus", "escape", "away"]) assert.equal(noteAfter(shown, what, "b"), shown, what);
  for (const what of ["unhover", "unfocus", "escape", "away"]) assert.equal(noteAfter(null, what, "a"), null, what);
  // Something the rule does not know changes nothing.
  for (const shown of [null, look("a"), pin("a")]) assert.equal(noteAfter(shown, "scroll", "a"), shown);
  // Whatever happens, what is shown is nothing or one ruling's note.
  for (const shown of [null, look("a"), pin("a")])
    for (const what of EVENTS)
      for (const id of ["a", "b"]) {
        const after = noteAfter(shown, what, id);
        assert.ok(after === null || (["a", "b"].includes(after.id) && typeof after.pinned === "boolean"), `${what} on ${id}`);
      }
});

test("the note stands in the list on the same windows on which the ⓘ takes a finger's press", () => {
  // A touch screen, and a window narrower than 700 px.
  assert.equal(IN_PLACE, "(pointer: coarse), (max-width: 699.98px)");
  // The style sheet gives the ⓘ its larger press area under the same question.
  const css = read("src/rulings/RulingItem.css");
  const asked = [...css.matchAll(/@media ([^{]+?)\s*\{/g)].map((match) => match[1]);
  assert.deepEqual(asked, [IN_PLACE]);
  // And the part asks it, of the window it is drawn in: with what every
  // note of the site is opened and closed by (src/note/useNote.js).
  assert.match(read("src/note/useNote.js"), /useMediaQuery\(IN_PLACE\b/);
  assert.match(read("src/rulings/RulingItem.jsx"), /const note = useNote\(ruling\.id, notes, \{ beside: besideRuling \}\);/);
});

// ---- The words

const words = (text) => text.split(/\s+/).filter(Boolean).length;

test("the note says in two short sentences what the text is, how it was written and where the answer is", () => {
  for (const sources of [1, 2, 5]) {
    const sentences = noteSentences(sources);
    assert.equal(sentences.length, 2);
    const [summary, where] = sentences;
    assert.match(summary, /\bsummary of Stonemaier Games' answers?,/);
    assert.match(summary, /\bdrafted with a language model\.$/);
    assert.match(where, /\bat the sources?:$/);
    // Short: a line or two of a phone's screen each.
    assert.ok(words(summary) <= 16, summary);
    assert.ok(words(where) <= 8, where);
    // It does not say more than is so: nothing about a person having checked it.
    assert.doesNotMatch(sentences.join(" "), /\b(checked|verified|reviewed|official|by hand)\b/i);
  }
  // One answer or several, as the ruling has them.
  assert.deepEqual(noteSentences(1), [
    "This text is a summary of Stonemaier Games' answer, drafted with a language model.",
    "The answer itself is at the source:",
  ]);
  assert.deepEqual(noteSentences(3), [
    "This text is a summary of Stonemaier Games' answers, drafted with a language model.",
    "The answers themselves are at the sources:",
  ]);
});

test("the ⓘ has a name, and says which ruling it belongs to where a card has several", () => {
  assert.equal(markName(1, 1), "About this summary");
  assert.equal(markName(2, 4), "About this summary (ruling 2 of 4)");
  const names = [1, 2, 3, 4].map((number) => markName(number, 4));
  assert.equal(new Set(names).size, 4);
});

test("every word of the note goes through the lookup, each sentence whole", () => {
  // What the code hands to the lookup (README, "Languages").
  const said = interfaceTexts().texts;
  const text = (wording) => said.find((entry) => entry.text === wording);
  for (const [one, other] of [
    [noteSentences(1)[0], noteSentences(2)[0]],
    [noteSentences(1)[1], noteSentences(2)[1]],
  ]) {
    assert.equal(text(other)?.kind, "plural", `not a text with a count: ${other}`);
    assert.equal(text(other).one, one);
    assert.ok(text(other).files.includes("src/rulings/note.mjs"));
  }
  for (const wording of ["About this summary", "About this summary (ruling {number} of {count})", "Source", "Source {number}"])
    assert.ok(text(wording), `not handed to the lookup: ${wording}`);
  assert.deepEqual(interfaceTexts().problems, []);

  // A language says them its own way, with the numbers put in.
  const t = translator({
    language: "de",
    texts: {
      "About this summary": "Zu dieser Zusammenfassung",
      "About this summary (ruling {number} of {count})": "Zu dieser Zusammenfassung ({number}. von {count})",
      "This text is a summary of Stonemaier Games' answers, drafted with a language model.": { one: "eins", other: "mehrere" },
      "The answer itself is at the source:": "Die Antwort:",
      "The answers themselves are at the sources:": "Die Antworten:",
    },
  });
  assert.equal(markName(1, 1, t), "Zu dieser Zusammenfassung");
  assert.equal(markName(3, 4, t), "Zu dieser Zusammenfassung (3. von 4)");
  assert.deepEqual(noteSentences(1, t), ["eins", "Die Antwort:"]);
  assert.deepEqual(noteSentences(2, t), ["mehrere", "Die Antworten:"]);
});

// ---- The links

test("a link to the publisher's site is a comment or a page there, and nothing else is one", () => {
  assert.equal(PUBLISHER_HOST, "stonemaiergames.com");
  assert.equal(sourceKind("https://stonemaiergames.com/games/wyrmspan/rules-faq/comment-page-12/#comment-69623"), "comment");
  assert.equal(sourceKind("https://stonemaiergames.com/games/finspan/#comment-1"), "comment");
  assert.equal(sourceKind("https://stonemaiergames.com/games/wyrmspan/rules-faq/"), "page");
  for (const not of [
    "",
    undefined,
    null,
    "stonemaiergames.com/games/wyrmspan/",
    "http://stonemaiergames.com/games/wyrmspan/",
    "https://www.stonemaiergames.com/games/wyrmspan/",
    "https://stonemaiergames.com.example.org/games/wyrmspan/",
    "https://example.org/stonemaiergames.com/",
    "https://example.org/?to=https://stonemaiergames.com/games/wyrmspan/",
    "https://stonemaiergames.com@example.org/games/wyrmspan/",
    "https://user@stonemaiergames.com/games/wyrmspan/",
    "https://stonemaiergames.com:8443/games/wyrmspan/",
    "https://STONEMAIERGAMES.com/games/wyrmspan/",
    "https://stonemaiergames.com/games/wyrmspan/#comment-",
    "https://stonemaiergames.com/games/wyrmspan/#comment-12a",
    "https://stonemaiergames.com/games/wyrmspan/#respond",
    "https://stonemaiergames.com/games/wyrmspan/?replytocom=5",
    " https://stonemaiergames.com/games/wyrmspan/",
    "javascript:alert(1)",
  ])
    assert.equal(sourceKind(not), null, String(not));
});

// ---- The rulings shown

const site = readJson("package.json").name;
const shipped = readJson("src/assets/rulings.json");
const gamePage = readJson("src/footer/sites.json").find((entry) => entry.id === site).gamePage;

/** What is wrong with the sources of the rulings in `byCard`, as a list of sentences. */
function sourceProblems(byCard) {
  const problems = [];
  for (const [card, rulings] of Object.entries(byCard)) {
    for (const ruling of rulings) {
      const where = `${ruling.id} (card ${card})`;
      const sources = Array.isArray(ruling.sources) ? ruling.sources : [];
      const kinds = sources.map((source) => sourceKind(source?.url));
      if (!kinds.some(Boolean)) problems.push(`${where} has no link to the publisher's site`);
      sources.forEach((source, index) => {
        if (!kinds[index]) problems.push(`${where}: ${source?.url} is no link to the publisher's site`);
        else if (!source.url.startsWith(gamePage)) problems.push(`${where}: ${source.url} is not under ${gamePage}`);
        // The link is named after who answered.
        if (typeof source?.author !== "string" || !source.author.trim()) problems.push(`${where}: a source without a name`);
      });
      // The dialog and the note key their links by address.
      if (new Set(sources.map((source) => source?.url)).size !== sources.length) problems.push(`${where} repeats a source`);
    }
  }
  return problems;
}

test("every ruling shown has a link to the publisher's own answer, and every source is such a link", (t) => {
  const rulings = Object.values(shipped).flat();
  assert.ok(rulings.length > 0, "no rulings are shown");
  assert.deepEqual(sourceProblems(shipped), []);
  const kinds = rulings.flatMap((ruling) => ruling.sources.map((source) => sourceKind(source.url)));
  const count = (kind) => kinds.filter((each) => each === kind).length;
  // Most go to the comment itself; the rest to the page as a whole. A page
  // alone is allowed, and today no ruling rests on one alone.
  assert.equal(count("comment") + count("page"), kinds.length);
  assert.ok(count("comment") > count("page"));
  t.diagnostic(
    `${rulings.length} rulings shown on ${Object.keys(shipped).length} cards; ` +
      `${count("comment")} source links to a comment, ${count("page")} to a page as a whole; ` +
      `${rulings.filter((ruling) => ruling.sources.every((source) => sourceKind(source.url) === "page")).length} rulings with a page alone`
  );
});

test("the check speaks: a ruling without such a link is found", () => {
  const good = { url: `${gamePage}comment-page-2/#comment-7`, author: "Somebody", date: "2026-01-01" };
  const ruling = (sources) => ({ 1: [{ id: "c-made-up", text: "A made-up ruling.", sources }] });
  assert.deepEqual(sourceProblems(ruling([good])), []);
  assert.deepEqual(sourceProblems(ruling([{ ...good, url: gamePage }])), []);
  const found = (sources) => sourceProblems(ruling(sources)).join("; ");
  assert.match(found([]), /has no link to the publisher's site/);
  assert.match(found(undefined), /has no link to the publisher's site/);
  assert.match(found([{ ...good, url: "https://boardgamegeek.com/thread/1" }]), /has no link to the publisher's site/);
  assert.match(found([{ ...good, url: "" }]), /has no link to the publisher's site/);
  // One good link is enough for the note, but a source that is none is still named.
  assert.match(found([good, { ...good, url: "https://example.org/" }]), /^c-made-up \(card 1\): https:\/\/example\.org\/ is no link to the publisher's site$/);
  assert.match(found([{ ...good, url: "https://stonemaiergames.com/games/another-game/#comment-7" }]), /is not under /);
  assert.match(found([{ ...good, author: " " }]), /a source without a name/);
  assert.match(found([good, { ...good }]), /repeats a source/);
});

test("the dialog draws every ruling with its note", () => {
  // Each ruling of the list is a RulingItem, and a RulingItem always has
  // the ⓘ: nothing decides ruling by ruling whether to draw one.
  const dialog = read("src/rulings/Rulings.jsx");
  assert.match(dialog, /\{rulings\.map\(\(ruling, index\) => \(\s*<RulingItem\b/);
  assert.equal(dialog.match(/<li\b/g), null, "Rulings.jsx draws a ruling itself");
  const item = read("src/rulings/RulingItem.jsx");
  assert.equal(item.match(/<li\b/g).length, 1);
  assert.equal(item.match(/className="ruling-note-mark"/g).length, 1);
  assert.doesNotMatch(item, /\{[^{}]*(&&|\?)\s*\(?\s*<button\b/, "the ⓘ is drawn on a condition");
});

// ---- What the repository says about how the texts were written

const DOCS = ["README.md", "CLAUDE.md", "NOTICE", "scripts/rulings/README.md", "scripts/rulings/build.mjs", "scripts/rulings/review.mjs"].filter((path) =>
  existsSync(url(path))
);

test("no file says the rulings were written by hand", () => {
  assert.ok(DOCS.includes("scripts/rulings/README.md") && DOCS.includes("CLAUDE.md"));
  const byHand = /\b(by hand|hand[- ]?written|hand[- ]?edited|hand[- ]?made|manually)\b/i;
  for (const path of DOCS) {
    // Paragraph by paragraph: a sentence about the rulings may run over lines.
    for (const paragraph of read(path).split(/\n\s*\n|\n(?=[-|#])/)) {
      if (!/ruling/i.test(paragraph)) continue;
      assert.equal(paragraph.match(byHand)?.[0], undefined, `${path}: ${paragraph.trim().slice(0, 160)}`);
    }
  }
});

test("the rulings' own README says how the texts were written and that a new one is marked the same way", () => {
  const readme = read("scripts/rulings/README.md").replace(/\s+/g, " ");
  // A section of it: from its heading to the next.
  const section = (title) => {
    const from = readme.indexOf(`## ${title}`);
    assert.ok(from >= 0, `scripts/rulings/README.md has no section "${title}"`);
    const next = readme.indexOf(" ## ", from);
    return readme.slice(from, next < 0 ? undefined : next);
  };
  const how = section("How the texts were written");
  // (The same section goes on to quote the note, which has the words as well.)
  assert.match(how, /texts were drafted with a language model/);
  assert.match(how, /read against the answer it links to/);
  assert.match(how, /[Nn]ot all of them have been read by a person/);
  // Of the quotes it says what the data test checks, and no more: some
  // quotes of rulings that are not shown are a guest's words.
  assert.match(how, /Each quote in `rulings\.json` is in the comment or FAQ entry it cites/);
  assert.doesNotMatch(how, /the publisher's own words/);
  // The instruction for a new ruling.
  const rules = section("Rules for writing a ruling");
  assert.match(rules, /same note/);
  assert.match(rules, /src\/rulings\/note\.mjs/);
});

test("wherever the repository says what the rulings' texts are, the same sentence says how they were written", () => {
  // "short summaries of ... answers" is how each of these files describes
  // the texts. The words that follow are looked at, not the file as a
  // whole: other paragraphs quote the note, which has the words as well.
  for (const path of ["README.md", "NOTICE", "CLAUDE.md", "scripts/rulings/README.md"]) {
    const text = read(path).replace(/\s+/g, " ");
    const described = [...text.matchAll(/short summaries of [^.,]*answers[^.,]*,? ?([^.]*)/g)];
    assert.ok(described.length > 0, `${path} does not say what the rulings' texts are`);
    for (const [whole, goesOn] of described)
      assert.match(goesOn, /^drafted with a language model\b/, `${path} says what the rulings' texts are and not how they were written: "${whole}"`);
  }
});
