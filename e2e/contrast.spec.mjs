// The measuring stick of readable-text.spec.mjs, held against colours whose
// contrast is known. e2e/contrast.mjs must give 21:1 for black on white, tell
// #767676 on white (4.54:1, just over the line) from #777777 (4.48:1, just
// under), and follow a see-through colour, a tinted ground, a faded layer and
// a field's placeholder to what is on screen. It must say so when it meets a
// colour it does not read, and must not wait for an animation that has no
// end. No page of the site is opened.
// The same file in wyrmsearch, finsearch and expeditions.
import { test, expect } from "./fixtures.mjs";
import { textsIn, steadyTexts, expectReadable } from "./contrast.mjs";

const PAGE = `<!doctype html>
<html style="background: #ffffff">
<head><style>
  body { margin: 0; font: 16px sans-serif; color: #000000; }
  #hint::placeholder { color: rgba(0, 0, 0, 0.6); opacity: 1; }
  #faint-hint::placeholder { color: #000000; opacity: 0.4; }
</style></head>
<body>
  <p id="black">black on white</p>
  <p id="passes" style="color: #767676">the faintest grey that passes</p>
  <p id="fails" style="color: #777777">one step fainter</p>
  <p id="see-through" style="color: rgba(0, 0, 0, 0.6)">black at 60%</p>
  <p id="mixed" style="color: color-mix(in srgb, #000000 60%, #ffffff)">black mixed with white</p>
  <p id="filled" style="color: #000000; -webkit-text-fill-color: #777777">black, filled with a grey</p>
  <div style="background: #f5f6f1"><div style="background: rgba(0, 0, 0, 0.12)">
    <p id="tinted" style="color: #1976d2">blue on a ground darkened by 12%</p>
  </div></div>
  <div style="opacity: 0.5; background: #000000"><p id="faded" style="color: #ffffff">white on black, the layer at half strength</p></div>
  <p id="large" style="font-size: 24px; color: #949494">large type</p>
  <p id="large-bold" style="font-size: 19px; font-weight: 700; color: #949494">large bold type</p>
  <p id="small-bold" style="font-size: 18px; font-weight: 700; color: #949494">bold type that is not large</p>
  <div style="transform: scale(0.75); transform-origin: top left"><p id="shrunk" style="font-size: 24px">drawn at three quarters</p></div>
  <input id="hint" placeholder="a hint">
  <input id="faint-hint" placeholder="a faint hint">
  <input id="typed" value="typed text" style="color: #767676; background: #ffffff">
  <button id="off" disabled style="color: #cccccc; background: #dddddd">cannot be pressed</button>
  <div style="background-image: linear-gradient(#ffffff, #000000)"><p id="on-a-gradient">on a gradient</p></div>
  <p id="oklch" style="color: oklch(0.95 0.01 100)">a colour the reading does not know</p>
  <div style="background: oklch(0.2 0.01 100)"><p id="on-oklch" style="color: #333333">on a ground the reading does not know</p></div>
  <p id="hidden" style="visibility: hidden">not shown</p>
  <p id="no-colour" style="color: transparent">no colour</p>
</body></html>`;

// A page that does not stand still: a spinner that turns for ever, one that is
// paused, and a text that grows by a pixel a second for ten minutes.
const MOVING = `<!doctype html>
<html style="background: #ffffff">
<head><style>
  body { margin: 0; font: 16px sans-serif; color: #000000; }
  @keyframes turn { to { transform: rotate(360deg); } }
  @keyframes grow { to { font-size: 616px; } }
  #spinner, #paused { display: inline-block; width: 16px; height: 16px; }
  #spinner { animation: turn 1s linear infinite; }
  #paused { animation: turn 1s linear infinite paused; }
  #growing { position: absolute; top: 100px; white-space: nowrap; animation: grow 600s linear; }
</style></head>
<body>
  <p id="beside-a-spinner"><span id="spinner"></span><span id="paused"></span> a text beside a spinner</p>
  <p id="growing">a text that does not come to rest</p>
</body></html>`;

test.beforeEach(async ({ page }) => {
  await page.setContent(PAGE);
});

const read = async (page, id) => page.locator(`#${id}`).evaluate(textsIn);

test("known pairs of colours give the known ratios", async ({ page }) => {
  const one = async (id) => {
    const rows = await read(page, id);
    expect(rows.length, `#${id}: rows`).toBe(1);
    return rows[0];
  };
  expect(await one("black")).toMatchObject({ colour: "#000000", ground: "#ffffff", ratio: 21, line: 4.5, kind: "text" });
  expect(await one("passes")).toMatchObject({ ratio: 4.54, line: 4.5 });
  expect(await one("fails")).toMatchObject({ ratio: 4.48, line: 4.5 });
  expect(await one("see-through")).toMatchObject({ colour: "#666666", ground: "#ffffff", ratio: 5.74 });
  // color-mix() in sRGB comes out of the browser as color(srgb 0.4 0.4 0.4).
  expect(await one("mixed")).toMatchObject({ colour: "#666666", ground: "#ffffff", ratio: 5.74 });
  // The letters are painted in the fill colour, not in the colour.
  expect(await one("filled")).toMatchObject({ colour: "#777777", ratio: 4.48 });
  expect(await one("tinted")).toMatchObject({ colour: "#1976d2", ground: "#d8d8d4", ratio: 3.23 });
  expect(await one("faded")).toMatchObject({ colour: "#ffffff", ground: "#808080", ratio: 3.98 });
  expect(await one("hint")).toMatchObject({ kind: "placeholder", colour: "#666666", ratio: 5.74 });
  expect(await one("faint-hint")).toMatchObject({ kind: "placeholder", colour: "#999999", ratio: 2.85 });
  expect(await one("typed")).toMatchObject({ kind: "field text", colour: "#767676", ratio: 4.54 });
});

test("the line is 3:1 for large type and 4.5:1 for the rest", async ({ page }) => {
  const line = async (id) => (await read(page, id))[0].line;
  expect(await line("large")).toBe(3);
  expect(await line("large-bold")).toBe(3);
  expect(await line("small-bold")).toBe(4.5);
  // 24 px drawn at three quarters is 18 px on screen, and not large.
  expect((await read(page, "shrunk"))[0]).toMatchObject({ size: 18, line: 4.5 });
});

test("what is not on screen is not read, and what cannot be judged is said", async ({ page }) => {
  expect(await read(page, "hidden")).toEqual([]);
  expect(await read(page, "no-colour")).toEqual([]);
  expect((await read(page, "off"))[0]).toMatchObject({ disabled: true });
  expect((await read(page, "on-a-gradient"))[0]).toMatchObject({ picture: true });
  // A colour in oklch() is on screen, but not one this reading works out: the
  // row is there, without a ratio, and names the colour.
  expect(await read(page, "oklch")).toEqual([expect.objectContaining({ unread: expect.stringMatching(/^oklch\(/), colour: null, ratio: null })]);
  expect(await read(page, "on-oklch")).toEqual([expect.objectContaining({ unread: expect.stringMatching(/^oklch\(/), ground: null, ratio: null })]);
  expect((await read(page, "black"))[0]).toMatchObject({ disabled: false, picture: false, unread: null });
});

test("the check fails for a text under its line and passes for one over it", async ({ page }) => {
  await expectReadable(page.locator("#passes"), "the grey that passes");
  await expectReadable(page.locator("#large"), "large type at 3.03:1");
  await expectReadable(page.locator("#off"), "a button that cannot be pressed");
  await expect(expectReadable(page.locator("#fails"), "the grey that fails")).rejects.toThrow(/texts under their line/);
  await expect(expectReadable(page.locator("#small-bold"), "bold type that is not large")).rejects.toThrow(/texts under their line/);
  await expect(expectReadable(page.locator("#faint-hint"), "a faint hint")).rejects.toThrow(/texts under their line/);
  await expect(expectReadable(page.locator("#filled"), "black, filled with a grey that fails")).rejects.toThrow(/texts under their line/);
  await expect(expectReadable(page.locator("#on-a-gradient"), "a text on a gradient")).rejects.toThrow(/picture or gradient/);
  // Near-white on white and dark on dark, both written in oklch(): the check
  // does not pass what it cannot read.
  await expect(expectReadable(page.locator("#oklch"), "a colour in oklch")).rejects.toThrow(/cannot read/);
  await expect(expectReadable(page.locator("#on-oklch"), "a ground in oklch")).rejects.toThrow(/cannot read/);
  // The whole page holds texts under their line, so it fails as a whole too.
  await expect(expectReadable(page.locator("body"), "the whole page")).rejects.toThrow();
});

test("an animation without an end does not hold the reading up, and a text that never rests is named", async ({ page }) => {
  await page.setContent(MOVING);
  // Waiting for every animation to end would wait here until the test runs
  // out of time.
  const rows = await steadyTexts(page.locator("#beside-a-spinner"));
  expect(rows).toEqual([expect.objectContaining({ text: "a text beside a spinner", ratio: 21 })]);
  await expect(steadyTexts(page.locator("#growing"))).rejects.toThrow(/did not come to rest; still running: .*grow/);
});
