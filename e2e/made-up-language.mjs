// A made-up language for the tests of the languages' plumbing
// (e2e/i18n.spec.mjs). No site ships it: it lives here only, and the tests
// answer the browser's requests for its files themselves, so nothing of it
// is in the build, whatever languages a site has.
//
// It is English with every Latin letter replaced by its wide form (ａ for a,
// Ｂ for B) and, in the cards' texts, "。" for the full stop. So a text that
// went through the lookup, or was laid over a card, has no letter of a to z
// left in it, and one that did not is found by its letters. The parts of a
// text that are not words stay as they are: [Egg], {count}, <br>, <page>.
//
// Beside it stand what the tests of the picker, of a first visit and of the
// note on a card need (e2e/language-choice.spec.mjs,
// e2e/translation-note.spec.mjs): two more made-up languages, a list long
// enough to fill the picker, and the line that makes a page say it has
// languages at all, written into the page or taken out of it. None of it is
// in the build either.
//
// The same file in wyrmsearch, finsearch and expeditions
// (test/i18n.test.mjs pins its checksum).
import { readFileSync } from "node:fs";
import { interfaceTexts } from "../scripts/i18n-texts.mjs";
import { languageCode, withoutNote } from "../src/i18n/i18n.mjs";
import { SWITCH } from "../src/i18n/languages.mjs";
import chips from "./count-chips.site.mjs";
import ships from "./languages.site.mjs";

/** Its code: from the range kept for private use, so it is no real language. */
export const CODE = "qps-ploc";

/** A second made-up language: it has shipped, and nobody has read it. */
export const UNREAD = "qps-plocm";

/** A third: only partly there. */
export const PARTLY = "qps-ploca";

/** What ends a sentence in it. */
export const SENTENCE_END = "。";

const WIDE = 0xff00 - 0x20;
const wide = (text) => text.replace(/[A-Za-z]/g, (letter) => String.fromCharCode(letter.charCodeAt(0) + WIDE));

/** `text` in the made-up language. */
export const madeUp = (text) =>
  text
    .split(/(\[[^\]]*\]|\{\w+\}|<\/?\w+>)/)
    .map((part, index) => (index % 2 ? part : wide(part)))
    .join("");

/** A card's text in it: the same, with its own full stop. */
export const madeUpCardText = (text) => madeUp(text).split(".").join(SENTENCE_END);

/** Whether `text` holds a letter the made-up language does not have. */
export const hasEnglishLetter = (text) => /[A-Za-z]/.test(text);

const readJson = (path) => JSON.parse(readFileSync(new URL(`../${path}`, import.meta.url), "utf8"));

/**
 * The language's file (see src/i18n/i18n.mjs): every text of the interface
 * that scripts/i18n-texts.mjs finds, the names of `symbols`, and `cards`
 * (the card's id -> its texts, already in the made-up language).
 */
export function languageFile({ symbols = [], cards = {} } = {}) {
  const texts = {};
  // A text is looked up with its note (i18n.mjs) and shown without it.
  const shown = (text) => madeUp(withoutNote(text));
  for (const entry of interfaceTexts().texts) {
    if (entry.kind === "plural") {
      texts[entry.one] = shown(entry.one);
      // By plural category, as a language with more than two forms gives them.
      texts[entry.text] = { one: shown(entry.one), other: shown(entry.text) };
    } else texts[entry.text] = shown(entry.text);
  }
  return {
    language: CODE,
    sentenceEnd: SENTENCE_END,
    texts,
    symbols: Object.fromEntries(symbols.map((name) => [name, madeUp(name)])),
    cards,
  };
}

/** The rulings in it: ruling id -> text, from src/assets/rulings.json. */
export function rulingTexts() {
  const byCard = readJson("src/assets/rulings.json");
  return Object.fromEntries(
    Object.values(byCard)
      .flat()
      .map((ruling) => [ruling.id, madeUp(ruling.text)])
  );
}

/** What the made-up languages are called, in themselves and in English. */
export const NAMES = {
  [CODE]: { name: madeUp("Made-up"), english: "Made-up" },
  [UNREAD]: { name: madeUp("Unread"), english: "Unread" },
  [PARTLY]: { name: madeUp("Partly"), english: "Partly" },
};

/** The sentence that offers the unread language, in itself. */
export const OFFER = madeUp("This site is also in Unread, as a machine translation.");

/**
 * The list of a site that has the three made-up languages (see
 * src/i18n/languages.mjs for what an entry says): the first was read, so a
 * site shows it by itself to a browser that asks for it; the second has
 * shipped unread, so it is offered; the third is partly there. `more`
 * further languages fill the picker: each has a code from the range kept
 * for private use ("qaa" and on), and two of them the names of Polish and
 * Portuguese, which a search for "po" finds.
 */
export function languageList({ rulings = false, more = 0 } = {}) {
  const list = [
    { code: CODE, ...NAMES[CODE], state: "shipped", read: "by the tests", rulings },
    { code: UNREAD, ...NAMES[UNREAD], state: "shipped", offer: OFFER },
    { code: PARTLY, ...NAMES[PARTLY], state: "listed" },
  ];
  for (let i = 0; i < more; i++) {
    const code = `q${String.fromCharCode(97 + Math.floor(i / 26))}${String.fromCharCode(97 + (i % 26))}`;
    const english = i === 3 ? "Polish" : i === 40 ? "Portuguese" : `Speech ${String(i + 1).padStart(2, "0")}`;
    list.push({ code, name: i === 3 ? "Polski" : i === 40 ? "Português" : madeUp(english), english, state: "shipped" });
  }
  return list;
}

const script = (value) => ({ contentType: "text/javascript", body: `export default ${JSON.stringify(value)};` });

/**
 * Makes the site under test have the made-up language: answers the requests
 * for the list of languages, for the file of each language of the list
 * (`file`, as that language's) and, when `rulings` is given, for its
 * rulings. Returns the requests seen, by file name. The site's own list
 * and files are not asked for meanwhile.
 */
export async function speak(page, { file, rulings, languages } = {}) {
  const asked = [];
  const list = languages || [{ code: CODE, ...NAMES[CODE], rulings: !!rulings }];
  const codes = list.map((entry) => languageCode(entry.code));
  await page.route("**/i18n/*.js", (route) => {
    const name = new URL(route.request().url()).pathname.replace(/^.*\/|\.js$/g, "");
    asked.push(name);
    if (name === "languages") return route.fulfill(script(list));
    if (codes.includes(name)) return route.fulfill(script({ ...file, language: name }));
    if (rulings && codes.includes(name.replace(/\.rulings$/, ""))) return route.fulfill(script(rulings));
    return route.fulfill({ status: 404, body: "Not found" });
  });
  return asked;
}

// The page's line that says the site has languages (SWITCH in
// src/i18n/languages.mjs), as a page holds it, and the page without it and
// with it.
const LINE = new RegExp(`<meta\\s+name="${SWITCH}"[^>]*>`, "g");
const withoutLine = (html) => html.replace(LINE, "");
const withLine = (html) => withoutLine(html).replace("</head>", `<meta name="${SWITCH}" content="on"/></head>`);

// The page is changed by `rewrite` on its way to the browser.
async function pageRewritten(page, rewrite) {
  // Where the build is shown as the published site, the fixtures answer for
  // the page (serveBuildAt in e2e/fixtures.mjs).
  page.context().rewritePage = rewrite;
  await page.route(
    (url) => url.hostname === "127.0.0.1" && url.pathname.endsWith("/"),
    async (route) => {
      if (route.request().resourceType() !== "document") return route.fallback();
      const response = await route.fetch();
      return route.fulfill({ response, body: rewrite(await response.text()) });
    }
  );
}

/**
 * Makes the page say that the site has languages besides English: the line
 * a site's page gets with its first language is written into the page on
 * its way to the browser, where the page does not have it already. Without
 * it a site is English only, whatever its list says.
 */
export const sayMoreLanguages = (page) => pageRewritten(page, withLine);

/**
 * Makes the page say nothing of languages: the line is taken out of the
 * page on its way to the browser, so a site that ships languages is shown
 * as one that ships none.
 */
export const sayEnglishOnly = (page) => pageRewritten(page, withoutLine);

/**
 * What a visit in English asks for of the site's languages, by file name:
 * the list, once for each page load, on a site whose page says that it has
 * languages (e2e/languages.site.mjs), and nothing on any other. Never a
 * language's own file.
 */
export const askedInEnglish = (loads = 1) => Array(loads).fill(ships.switch ? ["languages"] : []).flat();

/** Makes the browser ask for `languages`, in that order (navigator.languages). */
export const browserAsksFor = (page, languages) =>
  page.addInitScript((list) => {
    Object.defineProperty(Navigator.prototype, "languages", { get: () => list });
    Object.defineProperty(Navigator.prototype, "language", { get: () => list[0] });
  }, languages);

/**
 * Every text on the page that still holds an English letter: the text nodes
 * of the body and the `alt`, `title`, `aria-label` and `placeholder` of
 * every element, each as "where: text". `allow` lists what may stay English,
 * by name: texts (strings) that are taken out before a text is looked at,
 * and elements (`selectors`) whose text is not looked at.
 */
export function englishLeft(page, { texts = [], selectors = [] } = {}) {
  return page.evaluate(
    ({ texts, selectors }) => {
      // The longest first: one allowed text can be part of another.
      const allowed = [...texts].sort((a, b) => b.length - a.length);
      const english = (text) => {
        let rest = text;
        for (const text of allowed) rest = rest.split(text).join("");
        return /[A-Za-z]/.test(rest);
      };
      const skip = ["script", "style", "noscript", ...selectors].join(",");
      const where = (element) =>
        `${element.tagName.toLowerCase()}${typeof element.className === "string" && element.className ? `.${element.className.trim().split(/\s+/).join(".")}` : ""}`;
      const left = [];
      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        if (node.parentElement.closest(skip)) continue;
        if (english(node.nodeValue)) left.push(`${where(node.parentElement)}: ${node.nodeValue.trim()}`);
      }
      for (const element of document.body.querySelectorAll("[alt],[title],[aria-label],[placeholder]")) {
        if (element.closest(skip)) continue;
        for (const name of ["alt", "title", "aria-label", "placeholder"]) {
          const value = element.getAttribute(name);
          if (value && english(value)) left.push(`${where(element)} ${name}: ${value}`);
        }
      }
      return [...new Set(left)];
    },
    { texts, selectors }
  );
}

// ---------------------------------------------------------------------------
// The tests every card search runs the same way. A site's e2e/i18n.spec.mjs
// calls languageTests with what is its own, and adds tests for its own cards.
// The count chips are tried with what e2e/count-chips.site.mjs says of them.

const SITE = readJson("package.json").name;
const TITLE = /<title>([^<]*)<\/title>/.exec(readFileSync(new URL("../public/index.html", import.meta.url), "utf8"))[1];
const GAMES = readJson("src/footer/sites.json").map((site) => site.game);

const params = (page) => Object.fromEntries(new URL(page.url()).searchParams);
const expectParams = (expect, page, expected) =>
  expect.poll(() => params(page), { message: "the address" }).toEqual(expected);
const expectLanguage = (expect, page, code) => expect(page.locator("html")).toHaveAttribute("lang", code);

// In place of Google's tag, which a test must not load: a script that
// reports whatever of the page it can see, the seven ways Google's tag for
// these sites was found to learn of one (README, "Languages"): the address
// given with "config" or else the address bar, a search named in the
// address bar, every change of the address, a page shown again from the
// back/forward cache, the referrer, the address of a clicked link, and the
// page's title, which goes with every hit. Its hits go to Google's address
// for hits and are answered by the test.
const WATCHING_TAG = `(() => {
  let told = null;
  let count = 0;
  const hit = (event, address, more = {}) => {
    const sent = new URLSearchParams({ n: ++count, en: event, dl: address, dt: document.title, dr: document.referrer, ...more });
    fetch("https://www.google-analytics.com/g/collect?" + sent, { method: "POST", mode: "no-cors", keepalive: true }).catch(() => {});
  };
  const run = (args) => {
    if (args[0] !== "config") return;
    told = (args[2] && args[2].page_location) || null;
    hit("page_view", told || location.href);
  };
  [...window.dataLayer].forEach(run);
  const push = window.dataLayer.push;
  window.dataLayer.push = function (...list) {
    list.forEach(run);
    return push.apply(this, list);
  };
  const inAddressBar = new URLSearchParams(location.search);
  const name = ["q", "s", "search", "query", "keyword"].find((name) => inAddressBar.has(name));
  if (name) hit("view_search_results", told || location.href, { "ep.search_term": inAddressBar.get(name) });
  for (const name of ["pushState", "replaceState"]) {
    const original = history[name];
    history[name] = function (...args) {
      const result = original.apply(this, args);
      hit("page_view", location.href);
      return result;
    };
  }
  for (const name of ["popstate", "hashchange"]) addEventListener(name, () => hit("page_view", location.href));
  addEventListener("pageshow", (event) => event.persisted && hit("page_view", location.href));
  addEventListener("click", (event) => {
    const link = event.target.closest && event.target.closest("a[href]");
    hit("click", told || location.href, link ? { "ep.link_url": link.href } : {});
  }, true);
})();`;

/** Answers every request to an analytics host with the watching stand-in
 * for the tag, and keeps them: `sent` is what each request held, decoded. */
export async function watchingTag(page, analytics) {
  const tag = { sent: [], hits: [] };
  await page.route(analytics, (route) => {
    const request = route.request();
    const url = new URL(request.url());
    tag.sent.push(decodeURIComponent(`${request.url()} ${request.postData() || ""}`));
    if (url.pathname === "/gtag/js") return route.fulfill({ contentType: "text/javascript", body: WATCHING_TAG });
    tag.hits.push(Object.fromEntries(url.searchParams));
    return route.fulfill({ status: 204, body: "" });
  });
  return tag;
}

/** What of the language `sent` holds: its code, the parameter's name, or a
 * letter or a full stop of the made-up language. */
export const ofTheLanguage = (sent) => sent.filter((text) => /qps|ploc|\blang=|[Ａ-ｚ。]/i.test(text));

/**
 * @param fixtures  what e2e/fixtures.mjs exports
 * @param site      `file`: the language's file; `rulings`: its rulings, on a
 *   site that has them; `ready(page)`: a locator of the first entry drawn;
 *   `searchBox(page)`; `word`: an English search text that finds entries;
 *   `short`: the parameters of a view short enough to show the footer;
 *   `views`: the views that together draw every kind of text, each
 *   { name, address, open(page) }; `allow`: what may stay English (see
 *   englishLeft), by name.
 */
export function languageTests({ test, expect, expectHealthyPage, pageAtRest, ANALYTICS }, site) {
  // The picker's button writes the language's code on a narrow window: a
  // code is no word of the language.
  const allow = { selectors: [".language-button-code", ...(site.allow?.selectors || [])], texts: [...GAMES, ...(site.allow?.texts || [])] };
  const speaking = (page, more) => speak(page, { file: site.file, rulings: site.rulings, ...more });
  const inTheLanguage = async (page, address) => {
    await page.goto(address);
    await expectLanguage(expect, page, CODE);
    await expect(site.ready(page)).toBeVisible();
  };

  test("the English site asks for no language's file", async ({ page }) => {
    const asked = await speaking(page);
    await page.goto("./");
    await expect(site.ready(page)).toBeVisible();
    await pageAtRest(page);
    await expectLanguage(expect, page, "en");
    await expect(page.locator("html")).not.toHaveAttribute("dir");
    expect(asked).toEqual(askedInEnglish());
    expectHealthyPage(page);
  });

  test("a link with a search text and no language is English, whatever languages the site has", async ({ page }) => {
    const asked = await speaking(page);
    await page.goto(`./?find=${site.word}`);
    await expect(site.ready(page)).toBeVisible();
    await pageAtRest(page);
    await expectLanguage(expect, page, "en");
    await expectParams(expect, page, { find: site.word });
    expect(asked).toEqual(askedInEnglish());
  });

  for (const view of site.views) {
    test(`in the made-up language every text is in it: ${view.name}`, async ({ page }) => {
      await speaking(page);
      await inTheLanguage(page, `./?lang=${CODE}${view.address ? `&${view.address}` : ""}`);
      if (view.open) await view.open(page);
      await pageAtRest(page);
      expect(await englishLeft(page, allow)).toEqual([]);
      // The title is the one thing that stays English on purpose: Google's
      // tag reads it.
      await expect(page).toHaveTitle(TITLE);
      // Nothing is kept for the language, and no cookie is set.
      expect(await page.evaluate(() => [Object.keys(localStorage), document.cookie])).toEqual([[], ""]);
      expectHealthyPage(page);
    });
  }

  // The count chips beside the search field (src/kinds/): what each says to
  // a screen reader and in its tooltip, the line under them, the two notes
  // for an empty list, and the buttons. On a first visit, with the question
  // about analytics still on the page, and every control hit at its middle.
  // What the page should say is the English of the test's own copy of the
  // rules, in wide letters: the made-up language is English letter for letter.
  const KINDS = chips.kinds;
  const [FIRST, SECOND] = KINDS;
  const LAST = KINDS[KINDS.length - 1];
  const kindOf = (key) => KINDS.find((kind) => kind.key === key);
  const chip = (page, kind) => page.locator(".kind-chip").nth(KINDS.indexOf(kind));
  const shownLine = (page) => page.locator(".kinds-shown [role=status]");
  const showAll = (page) => page.locator(".kinds-shown .kinds-button");
  const hiddenNote = (page) => page.locator(".hidden-matches");
  const listed = (words) =>
    words.length < 2 ? words.join("") : `${words.slice(0, -1).join(", ")} and ${words[words.length - 1]}`;
  const counted = (count, kind) => `${count} ${count === 1 ? kind.one : kind.many}`;
  const named = (kind) => kind.tip || kind.many;

  for (const size of [null, { width: 1000, height: 800 }])
    test(`the count chips say everything in the made-up language, on a first visit${size ? ` at ${size.width}x${size.height}` : ""}`, async ({ page }, testInfo) => {
      if (size) await page.setViewportSize(size);
      const finger = !!testInfo.project.use.hasTouch;
      let tapped = false;
      const hit = async (locator) => {
        await page.mouse.move(0, 0);
        await locator.scrollIntoViewIfNeeded();
        const box = await locator.boundingBox();
        const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
        const onTop = await locator.evaluate((element, [px, py]) => {
          const top = document.elementFromPoint(px, py);
          return element === top || element.contains(top);
        }, [x, y]);
        expect(onTop, `the control is what is at its own middle (${Math.round(x)}, ${Math.round(y)})`).toBe(true);
        if (finger) await page.touchscreen.tap(x, y);
        else await page.mouse.click(x, y);
        tapped = finger;
      };
      // A chip that was pressed keeps its tooltip shut until the pointer and
      // the keyboard have left it (Kinds.jsx), so both leave before a look.
      // After a finger's tap a tooltip opens for a long press only, for a
      // while: the run with a finger reads the first one, the other run all.
      const says = async (kind, tip) => {
        if (tapped) return;
        await page.mouse.move(0, 0);
        await page.evaluate(() => document.activeElement?.blur());
        await chip(page, kind).hover();
        await expect(page.getByRole("tooltip", { name: madeUp(tip), exact: true })).toBeVisible();
      };
      const nothingEnglish = async () => expect(await englishLeft(page, allow)).toEqual([]);

      await speaking(page);
      await inTheLanguage(page, `./?lang=${CODE}`);
      const question = page.locator(".consent-banner");
      await expect(question).toBeVisible();

      // Every kind is in the list: a click would show the chip's kind alone.
      for (const kind of KINDS)
        await expect(chip(page, kind)).toHaveAccessibleName(madeUp(`${counted(kind.total, kind)}: show only ${named(kind)}`));
      await says(FIRST, `Show only ${named(FIRST)}`);
      await nothingEnglish();

      // One kind alone: the line under the chips, the way back, a chip that
      // would bring all back and one that is hidden.
      await hit(chip(page, LAST));
      await expect(shownLine(page)).toHaveText(madeUp(`Showing only ${LAST.many}.`));
      await expect(showAll(page)).toHaveText(madeUp("Show all"));
      await expect(chip(page, LAST)).toHaveAccessibleName(madeUp(`${counted(LAST.total, LAST)}: show all again`));
      await expect(chip(page, FIRST)).toHaveAccessibleName(
        madeUp(`${counted(FIRST.total, FIRST)}, hidden: also show ${named(FIRST)}`)
      );
      await says(LAST, "Show all again");
      await says(FIRST, `Also show ${named(FIRST)}`);
      await nothingEnglish();

      // Two kinds, and three where the site has more than three: a list,
      // and a chip that a click would hide.
      await hit(chip(page, FIRST));
      await expect(shownLine(page)).toHaveText(madeUp(`Showing only ${listed([FIRST.many, LAST.many])}.`));
      await expect(chip(page, FIRST)).toHaveAccessibleName(madeUp(`${counted(FIRST.total, FIRST)}: hide ${named(FIRST)}`));
      if (KINDS.length > 3) {
        await hit(chip(page, SECOND));
        await expect(shownLine(page)).toHaveText(madeUp(`Showing only ${listed([FIRST.many, SECOND.many, LAST.many])}.`));
      }
      await says(FIRST, `Hide ${named(FIRST)}`);
      await nothingEnglish();
      await hit(showAll(page));
      await expect(shownLine(page)).toHaveText("");

      // A search whose only match is of a kind that is not in the list.
      const kind = kindOf(chips.one.kind);
      const other = KINDS.find((each) => each !== kind);
      const view = (text, shown) => `./?lang=${CODE}&find=${encodeURIComponent(madeUp(text))}&${chips.param}=${shown.address}`;
      await pageAtRest(page);
      await page.goto(view(chips.one.text, other));
      await expectLanguage(expect, page, CODE);
      await expect(hiddenNote(page)).toHaveText(madeUp(`1 match is hidden. Show ${kind.many}`));
      await nothingEnglish();
      await hit(hiddenNote(page).getByRole("button"));
      await expect(site.ready(page)).toBeVisible();
      await expect(hiddenNote(page)).toHaveCount(0);

      // A misspelt name, with only a kind in the list that holds no name
      // near it: the closest names are of kinds that are not in the list.
      await pageAtRest(page);
      await page.goto(view(chips.typo.text, kindOf(chips.typo.without)));
      await expectLanguage(expect, page, CODE);
      await expect(hiddenNote(page)).toBeVisible();
      const numbers = await page.locator(".kind-chip").evaluateAll((all) => all.map((one) => parseInt(one.textContent, 10)));
      const holding = KINDS.filter((each, index) => numbers[index] > 0);
      const hidden = numbers.reduce((sum, number) => sum + number, 0);
      expect(holding.length).toBeGreaterThan(0);
      await expect(hiddenNote(page)).toHaveText(
        madeUp(
          `Nothing matches. The closest ${hidden === 1 ? "name is" : "names are"} hidden. ` +
            `Show ${listed(holding.map((each) => each.many))}`
        )
      );
      await nothingEnglish();

      // The question was in nobody's way and is still there to be answered.
      await expect(question).toBeVisible();
      expectHealthyPage(page);
    });

  test("a language written from right to left turns the page, and English turns it back", async ({ page }) => {
    await speaking(page, { file: { ...site.file, dir: "rtl" } });
    await inTheLanguage(page, `./?lang=${CODE}`);
    await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
    await pageAtRest(page);
    await page.goto(`./?find=${site.word}`);
    await expectLanguage(expect, page, "en");
    await expect(page.locator("html")).not.toHaveAttribute("dir");
  });

  test("the address names the language while it would be read as another without it", async ({ page }) => {
    await speaking(page);
    await inTheLanguage(page, `./?lang=${CODE}`);
    await expectParams(expect, page, { lang: CODE });
    // A search in the language: the link says both.
    await site.searchBox(page).fill(madeUp(site.word));
    await expectParams(expect, page, { find: madeUp(site.word), lang: CODE });
    await expect(site.ready(page)).toBeVisible();
    // A reload keeps the language and the search.
    await pageAtRest(page);
    await page.reload();
    await expectLanguage(expect, page, CODE);
    await expect(site.searchBox(page)).toHaveValue(madeUp(site.word));
    await expectParams(expect, page, { find: madeUp(site.word), lang: CODE });
    // The code is read in capitals too, and written in small letters.
    await pageAtRest(page);
    await inTheLanguage(page, `./?lang=${CODE.toUpperCase()}`);
    await expectParams(expect, page, { lang: CODE });
  });

  test("an address that names no language at all is tidied, and one that names English keeps it only on a site that has languages", async ({ page }) => {
    const asked = await speaking(page);
    // Where the page says that the site has languages, the language an
    // address came with stays in it until the visitor has a choice kept in
    // the browser (src/search/useViewInAddress.js), and English is one.
    const english = ships.switch ? { lang: "en" } : {};
    const addresses = [
      ["./?lang=en", english],
      [`./?find=${site.word}&lang=en`, { find: site.word, ...english }],
      ["./?lang=--", {}],
      ["./?lang=e&lang=", {}],
      ["./?utm_source=bgg&lang=english", { utm_source: "bgg" }],
    ];
    for (const [address, tidied] of addresses) {
      await page.goto(address);
      await expect(site.ready(page)).toBeVisible();
      await expectParams(expect, page, tidied);
      await expectLanguage(expect, page, "en");
      await pageAtRest(page);
    }
    expect(asked).toEqual(askedInEnglish(addresses.length));
    expectHealthyPage(page);
  });

  test("a language the site does not have is shown in English and taken out of the address", async ({ page }) => {
    // As the site is built: its list of languages does not have the made-up one.
    await page.goto(`./?lang=${CODE}&utm_source=bgg`);
    await expect(site.ready(page)).toBeVisible();
    await expectParams(expect, page, { utm_source: "bgg" });
    await expectLanguage(expect, page, "en");
    expectHealthyPage(page);
    // And with a list that has another language: its own file is not asked for.
    await pageAtRest(page);
    const asked = await speaking(page);
    await page.goto(`./?find=${site.word}&lang=xx`);
    await expect(site.ready(page)).toBeVisible();
    await expectParams(expect, page, { find: site.word });
    await expectLanguage(expect, page, "en");
    expect(asked).toEqual(["languages"]);
    // Tidied in place: Back leaves the site, as it does from any tidied address.
    await pageAtRest(page);
    await page.goBack();
    await expectParams(expect, page, { utm_source: "bgg" });
  });

  test("when the list of languages does not arrive the page is English and the address is kept", async ({ page }) => {
    await page.route("**/i18n/languages.js", (route) => route.abort());
    await page.goto(`./?lang=${CODE}`);
    await expect(site.ready(page)).toBeVisible();
    await pageAtRest(page);
    await expectLanguage(expect, page, "en");
    // Kept, so that a reload asks again.
    await expectParams(expect, page, { lang: CODE });
    expect(page.problems.consoleErrors.filter((text) => !/Failed to load resource|ERR_FAILED/.test(text))).toEqual([]);
  });

  test("Google's tag learns nothing of the language", async ({ page }) => {
    const tag = await watchingTag(page, ANALYTICS);
    // The visitor accepted on an earlier visit, so the tag starts with the page.
    await page.addInitScript(([key, value]) => localStorage.setItem(key, value), [
      `${SITE}.analytics-choice`,
      JSON.stringify({ choice: "granted", date: new Date().toISOString() }),
    ]);
    await speaking(page);
    await inTheLanguage(page, `./?utm_source=bgg&lang=${CODE}&${site.short}`);
    const { protocol, hostname, pathname } = new URL(page.url());
    const plain = `${protocol}//${hostname}${pathname}?utm_source=bgg`;
    const bare = `${new URL("./", page.url()).href}?utm_source=bgg`;
    await expect.poll(() => tag.hits.length, { message: "the tag's first hit" }).toBe(1);

    // A search in the language, so the address changes with the language in it.
    await site.searchBox(page).fill(madeUp(site.word));
    await expect.poll(() => params(page).find).toBe(madeUp(site.word));
    await site.searchBox(page).fill("");
    await expect.poll(() => params(page).find).toBe(undefined);
    await expectParams(expect, page, { utm_source: "bgg", lang: CODE, ...Object.fromEntries(new URLSearchParams(site.short)) });
    // The page shown again from the browser's back/forward cache (played:
    // Playwright's Chromium keeps no page there).
    await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true })));
    // A click on every link of the page, which a tag with "Outbound clicks"
    // on reports with the link's address. The links are not followed.
    await page.evaluate(() => document.addEventListener("click", (event) => event.preventDefault()));
    const links = page.locator("a[href]");
    await expect(page.getByRole("contentinfo")).toBeVisible();
    const count = await links.count();
    expect(count).toBeGreaterThan(5);
    for (let i = 0; i < count; i++) await links.nth(i).dispatchEvent("click");
    await expect.poll(() => tag.hits.length, { message: "the tag's hits" }).toBe(2 + count);

    // The stand-in spoke: a page view when it started, one for the page
    // shown again, and a click for each link, with the link's address.
    expect(tag.hits.map((hit) => hit.en)).toEqual(["page_view", "page_view", ...Array(count).fill("click")]);
    expect(tag.hits.filter((hit) => hit["ep.link_url"]).length).toBe(count);
    // The address it was told is the one without the view, so without the
    // language; the address bar it saw when the page was shown again held
    // no view either.
    expect([...new Set(tag.hits.map((hit) => hit.dl))]).toEqual([plain, bare]);
    // The title is the English one, in whatever language the page is.
    expect([...new Set(tag.hits.map((hit) => hit.dt))]).toEqual([TITLE]);
    // And nothing it asked for or sent holds anything of the language.
    expect(ofTheLanguage(tag.sent)).toEqual([]);
    // The sister sites, on this site's origin, are told the origin only.
    for (const link of await page.locator(".site-links a").all()) await expect(link).toHaveAttribute("referrerpolicy", "origin");

    // The check itself: told the address bar as it is, the same stand-in
    // does pass the language on, and the check finds it.
    await page.evaluate(() => window.dataLayer.push(["config", "G-CHECK", { page_location: window.location.href }]));
    await expect.poll(() => ofTheLanguage(tag.sent).length, { message: "a leak, when there is one" }).toBeGreaterThan(0);
  });
}
