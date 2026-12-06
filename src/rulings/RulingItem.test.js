// The note beside each ruling, drawn in the rulings dialog: every ruling
// has its ⓘ, the box says what the text is and holds the ruling's own
// source links, one note is shown at a time, and Escape closes the note
// before it closes the dialog. The test's page answers no question about
// its window, so the box is the floating one unless a test says otherwise.
// e2e/ruling-note.spec.mjs tries the same in a browser, where the box has a
// place. The same file in wyrmsearch and finsearch
// (test/ruling-note.test.mjs pins its checksum).
import "@testing-library/jest-dom";
import { act, createEvent, fireEvent, render, screen, within } from "@testing-library/react";
import cards from "../assets/cards.json";
import rulingsByCard from "../assets/rulings.json";
import { RulingsDialog } from "./Rulings";
import { IN_PLACE } from "./note.mjs";

// The first card with more than one ruling.
const cardId = Object.keys(rulingsByCard).find((id) => rulingsByCard[id].length > 1);
const card = cards.find((entry) => String(entry.id) === cardId);
const rulings = rulingsByCard[cardId];

const SUMMARY = /^This text is a summary of Stonemaier Games' answers?, drafted with a language model\.$/;
const WHERE = /^The (answer itself is at the source|answers themselves are at the sources):$/;

const marks = () => screen.getAllByRole("button", { name: /^About this summary/ });
const boxes = () => document.querySelectorAll(".ruling-note");
const hrefs = (root) => within(root).queryAllByRole("link").map((link) => link.getAttribute("href"));

/** The keyboard goes to `element`. (While the focus moves from one element
 * to the next, the test's page says its window has none. A browser's says
 * it has, and so does this.) */
function focus(element) {
  const window = jest.spyOn(document, "hasFocus").mockReturnValue(true);
  act(() => element.focus());
  window.mockRestore();
}

/** A mouse's pointer event at a place of the window. (The test's page has
 * no pointer events of its own, so the event is told where it is.) */
function pointerAt(kind, element, x, y) {
  const event = createEvent[kind](element);
  for (const [name, value] of Object.entries({ clientX: x, clientY: y, pointerType: "mouse" })) Object.defineProperty(event, name, { value });
  fireEvent(element, event);
}

function open() {
  const onClose = jest.fn();
  render(<RulingsDialog card={card} open onClose={onClose} />);
  return onClose;
}

/** From here on the window is one on which the note stands in the list: a touch screen, or a narrow window. */
function withAFinger() {
  window.matchMedia = (query) => ({
    matches: query === IN_PLACE,
    media: query,
    addListener() {},
    removeListener() {},
    addEventListener() {},
    removeEventListener() {},
  });
}

afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
  delete window.matchMedia;
  delete Element.prototype.scrollIntoView;
});

test("every ruling of the list has its ⓘ, shut, and the source links are as they were", () => {
  open();
  const items = screen.getAllByRole("listitem");
  expect(items).toHaveLength(rulings.length);
  expect(marks()).toHaveLength(rulings.length);
  items.forEach((item, index) => {
    const mark = within(item).getByRole("button");
    expect(mark).toHaveAccessibleName(`About this summary (ruling ${index + 1} of ${rulings.length})`);
    expect(mark).toHaveAttribute("aria-expanded", "false");
    // The place the note is said from is there, and empty.
    const region = within(item).getByRole("status");
    expect(mark).toHaveAttribute("aria-controls", region.id);
    expect(mark).not.toHaveAttribute("aria-describedby");
    expect(region).toBeEmptyDOMElement();
    // The ruling's text first, then the ⓘ, then its links.
    expect(item.firstElementChild).toHaveTextContent(rulings[index].text);
    expect(hrefs(item)).toEqual(rulings[index].sources.map((source) => source.url));
    expect(within(item).getAllByRole("link")[0]).toHaveTextContent(/^Source: /);
  });
  expect(boxes()).toHaveLength(0);
});

test("every ruling shown, on every card, has its ⓘ with a name of its own", () => {
  let count = 0;
  for (const [id, list] of Object.entries(rulingsByCard)) {
    const entry = cards.find((each) => String(each.id) === id);
    const { unmount } = render(<RulingsDialog card={entry} open onClose={() => {}} />);
    const items = screen.getAllByRole("listitem");
    expect(items).toHaveLength(list.length);
    const names = items.map((item) => within(item).getByRole("button").getAttribute("aria-label"));
    for (const name of names) expect(name).toMatch(/^About this summary/);
    expect(new Set(names).size).toBe(list.length);
    // And under each, the links its note will hand over.
    items.forEach((item, index) => expect(hrefs(item)).toEqual(list[index].sources.map((source) => source.url)));
    count += items.length;
    unmount();
  }
  expect(count).toBe(Object.values(rulingsByCard).flat().length);
  expect(count).toBeGreaterThan(0);
}, 120000);

test("a press shows the box with the two sentences and the ruling's own links, and a second press shuts it", () => {
  open();
  const item = screen.getAllByRole("listitem")[0];
  const mark = marks()[0];
  fireEvent.click(mark);
  expect(mark).toHaveAttribute("aria-expanded", "true");
  const box = within(item).getByRole("status").querySelector(".ruling-note");
  const [summary, where, links] = box.querySelectorAll("p");
  expect(summary).toHaveTextContent(SUMMARY);
  expect(where).toHaveTextContent(WHERE);
  expect(summary.textContent.includes("answers")).toBe(rulings[0].sources.length > 1);
  // The same links as under the ruling, each to a new tab, and the keyboard reaches them.
  expect(hrefs(links)).toEqual(rulings[0].sources.map((source) => source.url));
  for (const link of within(links).getAllByRole("link")) {
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
    expect(link).not.toHaveAttribute("tabindex");
  }
  // The links under the ruling are still there.
  expect(hrefs(item.querySelector(".rulings-sources"))).toEqual(rulings[0].sources.map((source) => source.url));
  // The box is no tooltip and no second description of the button.
  expect(box).not.toHaveAttribute("role");
  expect(mark).not.toHaveAttribute("aria-describedby");

  fireEvent.click(mark);
  expect(mark).toHaveAttribute("aria-expanded", "false");
  expect(boxes()).toHaveLength(0);
});

test("one note is shown at a time", () => {
  open();
  const [first, second] = marks();
  fireEvent.click(first);
  // The press on the second ⓘ is a press outside the first note.
  fireEvent.pointerDown(second);
  fireEvent.click(second);
  expect(first).toHaveAttribute("aria-expanded", "false");
  expect(second).toHaveAttribute("aria-expanded", "true");
  expect(boxes()).toHaveLength(1);
  expect(screen.getAllByRole("listitem")[1]).toContainElement(boxes()[0]);
});

test("Escape closes the note and leaves the dialog open; the next Escape closes the dialog", () => {
  const onClose = open();
  const mark = marks()[0];
  fireEvent.click(mark);
  expect(boxes()).toHaveLength(1);
  fireEvent.keyDown(mark, { key: "Escape" });
  expect(boxes()).toHaveLength(0);
  expect(onClose).not.toHaveBeenCalled();
  expect(screen.getByRole("dialog")).toBeInTheDocument();
  fireEvent.keyDown(mark, { key: "Escape" });
  expect(onClose).toHaveBeenCalledTimes(1);
});

test("Escape in the box gives the focus back to the ⓘ", () => {
  const onClose = open();
  const mark = marks()[0];
  fireEvent.click(mark);
  const link = within(boxes()[0]).getAllByRole("link")[0];
  focus(link);
  expect(link).toHaveFocus();
  fireEvent.keyDown(link, { key: "Escape" });
  expect(boxes()).toHaveLength(0);
  expect(mark).toHaveFocus();
  expect(onClose).not.toHaveBeenCalled();
});

test("a press elsewhere in the dialog closes the note, a press in the box does not", () => {
  open();
  fireEvent.click(marks()[0]);
  expect(boxes()[0]).toHaveClass("ruling-note-floating");
  fireEvent.pointerDown(boxes()[0].querySelector("p"));
  expect(boxes()).toHaveLength(1);
  fireEvent.pointerDown(screen.getByRole("heading"));
  expect(boxes()).toHaveLength(0);
});

test("the pointer resting on the ⓘ shows the note as a look, and leaving the ruling ends it", () => {
  jest.useFakeTimers();
  open();
  const item = screen.getAllByRole("listitem")[0];
  const mark = marks()[0];
  // Passing over the ⓘ shows nothing.
  fireEvent.pointerEnter(mark);
  fireEvent.pointerLeave(mark);
  act(() => jest.advanceTimersByTime(1000));
  expect(boxes()).toHaveLength(0);
  // Resting on it does.
  fireEvent.pointerEnter(mark);
  act(() => jest.advanceTimersByTime(200));
  expect(boxes()).toHaveLength(1);
  // The links of a look are for the pointer; the keyboard goes on to the links under the ruling.
  for (const link of within(boxes()[0]).getAllByRole("link")) expect(link).toHaveAttribute("tabindex", "-1");
  // Leaving the ruling and coming back in time, as on the way to the box, keeps it.
  fireEvent.pointerLeave(item);
  act(() => jest.advanceTimersByTime(100));
  fireEvent.pointerEnter(item);
  act(() => jest.advanceTimersByTime(1000));
  expect(boxes()).toHaveLength(1);
  // Leaving for good ends the look.
  fireEvent.pointerLeave(item);
  act(() => jest.advanceTimersByTime(300));
  expect(boxes()).toHaveLength(0);
});

test("a note that was pressed open stays when the pointer leaves, and a finger opens none by touching", () => {
  jest.useFakeTimers();
  open();
  const item = screen.getAllByRole("listitem")[0];
  const mark = marks()[0];
  fireEvent.pointerEnter(mark);
  fireEvent.click(mark);
  fireEvent.pointerLeave(item);
  act(() => jest.advanceTimersByTime(1000));
  expect(boxes()).toHaveLength(1);
  fireEvent.click(mark);
  expect(boxes()).toHaveLength(0);
  // A finger's touch is no resting pointer: only its tap, a click, opens
  // the note. (The test's page has no pointer events of its own, so the
  // event is told what kind of pointer it is from.)
  const touch = createEvent.pointerOver(mark);
  Object.defineProperty(touch, "pointerType", { value: "touch" });
  fireEvent(mark, touch);
  act(() => jest.advanceTimersByTime(1000));
  expect(boxes()).toHaveLength(0);
  // The same event from a mouse does open it: the check above can fail.
  const mouse = createEvent.pointerOver(mark);
  Object.defineProperty(mouse, "pointerType", { value: "mouse" });
  fireEvent.pointerLeave(mark);
  fireEvent(mark, mouse);
  act(() => jest.advanceTimersByTime(1000));
  expect(boxes()).toHaveLength(1);
});

test("on a touch screen or a narrow window the note stands in the list, between the ruling's text and its links", () => {
  withAFinger();
  Element.prototype.scrollIntoView = jest.fn();
  open();
  const item = screen.getAllByRole("listitem")[0];
  const mark = marks()[0];
  fireEvent.click(mark);
  expect(mark).toHaveAttribute("aria-expanded", "true");
  expect(boxes()).toHaveLength(1);
  const box = boxes()[0];
  expect(box).toHaveClass("ruling-note-in-place");
  expect(box).not.toHaveClass("ruling-note-floating");
  // The ruling's text, the ⓘ, the note, the ruling's links: in that order, in the ruling.
  const region = within(item).getByRole("status");
  expect(region).toContainElement(box);
  expect([...item.children]).toEqual([item.querySelector("p"), mark, region, item.querySelector(".rulings-sources")]);
  // The same words and links as in the floating box, and the keyboard reaches the links.
  const [summary, where, links] = box.querySelectorAll("p");
  expect(summary).toHaveTextContent(SUMMARY);
  expect(where).toHaveTextContent(WHERE);
  expect(hrefs(links)).toEqual(rulings[0].sources.map((source) => source.url));
  for (const link of within(links).getAllByRole("link")) expect(link).not.toHaveAttribute("tabindex");
  expect(hrefs(item.querySelector(".rulings-sources"))).toEqual(rulings[0].sources.map((source) => source.url));
  // Opened on purpose, it is brought into view, once.
  expect(Element.prototype.scrollIntoView).toHaveBeenCalledTimes(1);
  expect(Element.prototype.scrollIntoView.mock.instances[0]).toBe(box);
});

test("a note that stands in the list stays through a press elsewhere, and the ⓘ, Escape or another ruling's ⓘ shuts it", () => {
  withAFinger();
  const onClose = open();
  const [first, second] = marks();
  fireEvent.click(first);
  // A press elsewhere would move the list under the finger: the note stays.
  fireEvent.pointerDown(screen.getByRole("heading"));
  fireEvent.pointerDown(screen.getAllByRole("listitem")[1].querySelector("p"));
  expect(boxes()).toHaveLength(1);
  // So does it when the keyboard goes on from its last link.
  const links = within(boxes()[0]).getAllByRole("link");
  const next = screen.getAllByRole("listitem")[0].querySelector(".rulings-sources a");
  focus(links[links.length - 1]);
  focus(next);
  expect(next).toHaveFocus();
  expect(boxes()).toHaveLength(1);
  // The ⓘ shuts it.
  fireEvent.click(first);
  expect(boxes()).toHaveLength(0);
  // Escape shuts it and leaves the dialog.
  fireEvent.click(first);
  fireEvent.keyDown(first, { key: "Escape" });
  expect(boxes()).toHaveLength(0);
  expect(onClose).not.toHaveBeenCalled();
  // Another ruling's ⓘ moves the note there.
  fireEvent.click(first);
  fireEvent.pointerDown(second);
  fireEvent.click(second);
  expect(boxes()).toHaveLength(1);
  expect(screen.getAllByRole("listitem")[1]).toContainElement(boxes()[0]);
  expect(first).toHaveAttribute("aria-expanded", "false");
});

test("a floating note shuts when the keyboard goes on from it", () => {
  open();
  const mark = marks()[0];
  const next = screen.getAllByRole("listitem")[0].querySelector(".rulings-sources a");
  fireEvent.click(mark);
  const links = within(boxes()[0]).getAllByRole("link");
  // From the ⓘ into the box and back: the note stays.
  focus(mark);
  focus(links[0]);
  focus(mark);
  expect(boxes()).toHaveLength(1);
  // On to the links under the ruling: it shuts.
  focus(links[links.length - 1]);
  focus(next);
  expect(boxes()).toHaveLength(0);
});

test("a note stays when the whole window loses the focus, as when one of its links opens a new tab", () => {
  open();
  const mark = marks()[0];
  fireEvent.click(mark);
  const link = within(boxes()[0]).getAllByRole("link")[0];
  focus(link);
  const window = jest.spyOn(document, "hasFocus");
  // The focus leaves the link for nothing in the page, and the window has lost it.
  window.mockReturnValue(false);
  fireEvent.blur(link, { relatedTarget: null });
  expect(boxes()).toHaveLength(1);
  // The same with the window still in front: the note shuts. The check above can fail.
  window.mockReturnValue(true);
  fireEvent.blur(link, { relatedTarget: null });
  expect(boxes()).toHaveLength(0);
});

test("the keyboard reaching the ⓘ shows the note as a look, and going on ends it, in the list as well", () => {
  for (const inList of [false, true]) {
    if (inList) withAFinger();
    const { unmount } = render(<RulingsDialog card={card} open onClose={() => {}} />);
    const mark = marks()[0];
    const next = screen.getAllByRole("listitem")[0].querySelector(".rulings-sources a");
    focus(mark);
    expect(boxes()).toHaveLength(1);
    expect(boxes()[0]).toHaveClass(inList ? "ruling-note-in-place" : "ruling-note-floating");
    // The keyboard does not go into a look: on to the links under the ruling.
    for (const link of within(boxes()[0]).getAllByRole("link")) expect(link).toHaveAttribute("tabindex", "-1");
    focus(next);
    expect(boxes()).toHaveLength(0);
    unmount();
  }
});

test("when the page moves under a pointer at rest the note neither shuts nor opens; it shuts when the pointer moves on", () => {
  jest.useFakeTimers();
  open();
  const item = screen.getAllByRole("listitem")[0];
  const [mark, other] = marks();
  // The pointer comes to the ⓘ and rests there: the note shows.
  pointerAt("pointerOver", mark, 300, 100);
  pointerAt("pointerMove", mark, 300, 100);
  act(() => jest.advanceTimersByTime(200));
  expect(boxes()).toHaveLength(1);
  // The note has moved the list, and the browser says that the pointer has
  // left the ruling, at the place where it already was. The note stays.
  pointerAt("pointerOut", item, 300, 100);
  act(() => jest.advanceTimersByTime(1000));
  expect(boxes()).toHaveLength(1);
  // Another ⓘ has come under the pointer the same way: nothing opens there.
  pointerAt("pointerOver", other, 300, 100);
  act(() => jest.advanceTimersByTime(1000));
  expect(mark).toHaveAttribute("aria-expanded", "true");
  expect(other).toHaveAttribute("aria-expanded", "false");
  // The pointer moves on, to somewhere outside the ruling: the look ends.
  pointerAt("pointerMove", screen.getByRole("heading"), 60, 20);
  act(() => jest.advanceTimersByTime(300));
  expect(boxes()).toHaveLength(0);
  // A pointer that did move away ends the look by leaving: the checks above can fail.
  pointerAt("pointerOver", mark, 300, 100);
  pointerAt("pointerMove", mark, 300, 100);
  act(() => jest.advanceTimersByTime(200));
  expect(boxes()).toHaveLength(1);
  pointerAt("pointerOut", item, 280, 140);
  act(() => jest.advanceTimersByTime(300));
  expect(boxes()).toHaveLength(0);
  // And one that moved onto the other ⓘ opens its note.
  pointerAt("pointerOver", other, 300, 160);
  act(() => jest.advanceTimersByTime(200));
  expect(other).toHaveAttribute("aria-expanded", "true");
});
