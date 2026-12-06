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

/** A pointer event at a place of the window, a mouse's unless it says
 * otherwise. (The test's page has no pointer events of its own, so the
 * event is told where it is and what kind of pointer it is from.) */
function pointerAt(kind, element, x, y, pointerType = "mouse") {
  const event = createEvent[kind](element);
  for (const [name, value] of Object.entries({ clientX: x, clientY: y, pointerType })) Object.defineProperty(event, name, { value });
  fireEvent(element, event);
}

/** The pointer moves to a place of the window, where `element` lies on top. */
const movesTo = (element, x, y, pointerType) => pointerAt("pointerMove", element, x, y, pointerType);

/** Gives `element` a place in the window: the test's page lays nothing out. */
function stands(element, left, top, width, height) {
  element.getBoundingClientRect = () => ({ left, top, width, height, right: left + width, bottom: top + height, x: left, y: top });
}

/** The first two rulings as a browser lays them out: 60px high, 12px apart,
 * each with its ⓘ half outside its right end. */
function laidOut() {
  screen.getAllByRole("listitem").slice(0, 2).forEach((item, index) => stands(item, 44, 80 + 72 * index, 500, 60));
  marks().slice(0, 2).forEach((mark, index) => stands(mark, 534, 81 + 72 * index, 20, 20));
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

test("the pointer coming to rest on the ⓘ shows the note as a look, and leaving the ruling ends it", () => {
  jest.useFakeTimers();
  open();
  laidOut();
  const item = screen.getAllByRole("listitem")[0];
  const mark = marks()[0];
  const heading = screen.getByRole("heading");
  // Passing over the ⓘ shows nothing.
  movesTo(item.querySelector("p"), 500, 90);
  movesTo(mark, 540, 90);
  movesTo(heading, 540, 30);
  act(() => jest.advanceTimersByTime(1000));
  expect(boxes()).toHaveLength(0);
  // Coming to rest on it does.
  movesTo(mark, 544, 91);
  act(() => jest.advanceTimersByTime(200));
  expect(boxes()).toHaveLength(1);
  // The links of a look are for the pointer; the keyboard goes on to the links under the ruling.
  for (const link of within(boxes()[0]).getAllByRole("link")) expect(link).toHaveAttribute("tabindex", "-1");
  // Leaving the ruling and coming into the box in time, across the gap under the ruling, keeps it.
  movesTo(item.parentElement, 500, 142);
  act(() => jest.advanceTimersByTime(100));
  movesTo(boxes()[0], 500, 150);
  act(() => jest.advanceTimersByTime(1000));
  expect(boxes()).toHaveLength(1);
  // Leaving for good ends the look.
  movesTo(heading, 300, 30);
  act(() => jest.advanceTimersByTime(300));
  expect(boxes()).toHaveLength(0);
});

test("Escape shuts a note that the pointer shows, and it stays shut until the pointer has been off the ⓘ", () => {
  jest.useFakeTimers();
  const onClose = open();
  laidOut();
  const mark = marks()[0];
  movesTo(mark, 544, 91);
  act(() => jest.advanceTimersByTime(200));
  expect(boxes()).toHaveLength(1);
  fireEvent.keyDown(mark, { key: "Escape" });
  expect(boxes()).toHaveLength(0);
  expect(onClose).not.toHaveBeenCalled();
  // The pointer is still on the ⓘ, and not still.
  movesTo(mark, 545, 91);
  movesTo(mark, 544, 91);
  act(() => jest.advanceTimersByTime(1000));
  expect(boxes()).toHaveLength(0);
  // Off the ⓘ and back on it: the note shows again.
  movesTo(screen.getByRole("heading"), 300, 30);
  movesTo(mark, 544, 91);
  act(() => jest.advanceTimersByTime(200));
  expect(boxes()).toHaveLength(1);
});

test("a note that was pressed open stays when the pointer leaves, and a finger opens none by touching", () => {
  jest.useFakeTimers();
  open();
  laidOut();
  const mark = marks()[0];
  movesTo(mark, 544, 91);
  fireEvent.click(mark);
  movesTo(screen.getByRole("heading"), 300, 30);
  act(() => jest.advanceTimersByTime(1000));
  expect(boxes()).toHaveLength(1);
  fireEvent.click(mark);
  expect(boxes()).toHaveLength(0);
  // A finger's touch is no resting pointer: only its tap, a click, opens the note.
  movesTo(mark, 545, 91, "touch");
  act(() => jest.advanceTimersByTime(1000));
  expect(boxes()).toHaveLength(0);
  // The same from a mouse does open it: the check above can fail.
  movesTo(mark, 546, 91);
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

test("a note that the pointer opened in the list stays while the pointer is where it opened it or beside its ruling, whatever the page does under it", () => {
  jest.useFakeTimers();
  withAFinger();
  open();
  laidOut();
  const item = screen.getAllByRole("listitem")[0];
  const [mark, other] = marks();
  const margin = item.closest(".MuiDialogContent-root");
  // The pointer comes to rest on the right third of the ⓘ: the note shows, in the list.
  movesTo(mark, 548, 91);
  act(() => jest.advanceTimersByTime(200));
  expect(boxes()).toHaveLength(1);
  expect(boxes()[0]).toHaveClass("ruling-note-in-place");
  // The note has moved the list up. The pointer has not moved: it lies in
  // the dialog's margin now, beside the note, and the browser says that it
  // has left the ⓘ and the ruling. The note stays.
  stands(item, 44, 10, 500, 200);
  stands(mark, 534, 11, 20, 20);
  pointerAt("pointerOut", mark, 548, 91);
  pointerAt("pointerOut", item, 548, 91);
  act(() => jest.advanceTimersByTime(1000));
  expect(boxes()).toHaveLength(1);
  // A hand is not still: a pixel to and fro, there in the margin.
  for (let i = 0; i < 6; i++) {
    movesTo(margin, 549 - (i % 2), 91);
    act(() => jest.advanceTimersByTime(300));
    expect(mark).toHaveAttribute("aria-expanded", "true");
  }
  // Down the margin, beside the ruling and away from where the ⓘ was: the note stays.
  movesTo(margin, 549, 180);
  act(() => jest.advanceTimersByTime(1000));
  expect(boxes()).toHaveLength(1);
  // The ruling is moved away altogether, as when a note above it shuts.
  // Where the ⓘ was when the pointer opened the note, the note still stays.
  stands(item, 44, 300, 500, 200);
  stands(mark, 534, 301, 20, 20);
  movesTo(margin, 548, 91);
  movesTo(margin, 549, 91);
  act(() => jest.advanceTimersByTime(1000));
  expect(boxes()).toHaveLength(1);
  // From there to a place that is neither: the look ends.
  movesTo(margin, 549, 120);
  act(() => jest.advanceTimersByTime(300));
  expect(boxes()).toHaveLength(0);
  expect(other).toHaveAttribute("aria-expanded", "false");
  // Beside the ruling but outside the dialog is not with the ruling.
  movesTo(mark, 540, 310);
  act(() => jest.advanceTimersByTime(200));
  expect(boxes()).toHaveLength(1);
  movesTo(document.body, 700, 320);
  act(() => jest.advanceTimersByTime(300));
  expect(boxes()).toHaveLength(0);
});

test("an ⓘ that the page brings under a pointer at rest shows nothing until the pointer moves on it, and a pointer that leaves the window ends its look", () => {
  jest.useFakeTimers();
  open();
  laidOut();
  const [mark, other] = marks();
  // The dialog has opened under the pointer, and the browser says that the
  // pointer has come to the ⓘ. Of a movement nothing is known.
  pointerAt("pointerOver", mark, 544, 91);
  act(() => jest.advanceTimersByTime(1000));
  expect(boxes()).toHaveLength(0);
  // It moves on the ⓘ: the note shows.
  movesTo(mark, 545, 91);
  act(() => jest.advanceTimersByTime(200));
  expect(mark).toHaveAttribute("aria-expanded", "true");
  // The list is scrolled, and the next ⓘ comes to where the pointer rests.
  // The browser says so. The first note stays and the other does not open.
  stands(screen.getAllByRole("listitem")[0], 44, 8, 500, 60);
  stands(mark, 534, 9, 20, 20);
  stands(screen.getAllByRole("listitem")[1], 44, 80, 500, 60);
  stands(other, 534, 81, 20, 20);
  pointerAt("pointerOut", mark, 545, 91);
  pointerAt("pointerOver", other, 545, 91);
  // Some browsers also tell of a movement, to the place where the pointer already is.
  movesTo(other, 545, 91);
  act(() => jest.advanceTimersByTime(1000));
  expect(mark).toHaveAttribute("aria-expanded", "true");
  expect(other).toHaveAttribute("aria-expanded", "false");
  // That ⓘ is not dead to the pointer: a move on it shows its note.
  movesTo(other, 546, 91);
  act(() => jest.advanceTimersByTime(200));
  expect(other).toHaveAttribute("aria-expanded", "true");
  expect(mark).toHaveAttribute("aria-expanded", "false");
  expect(boxes()).toHaveLength(1);
  // The pointer leaves the window: the look ends.
  pointerAt("pointerLeave", document.documentElement, 700, 91);
  act(() => jest.advanceTimersByTime(300));
  expect(boxes()).toHaveLength(0);
});
