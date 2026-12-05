import { render, screen, fireEvent, waitFor, act } from "@testing-library/react";
import App from "./App";
import cards from "./assets/cards.json";
import rulings from "./assets/rulings.json";

// The parts of the filter panel that live in the components rather than in
// filters.mjs: the counts under the "Has rulings" switch, and the address bar.

beforeAll(() => {
  global.ResizeObserver = class {
    observe() {}
    disconnect() {}
  };
  // jsdom has no layout; Card measures its title with a Range.
  document.createRange = () => ({ setStart() {}, setEnd() {}, getClientRects: () => [] });
});

beforeEach(() => window.history.replaceState(null, "", "/"));

// A count chip of the header: its name begins with its count and its kind.
const chipText = (kind) => screen.getByLabelText(new RegExp(`^\\d+ ${kind}`)).textContent;
const header = () => [chipText("main card"), chipText("starter card"), chipText("forage fish")];
const counts = (list) => [
  `${list.filter((c) => c.group === "main").length}`,
  `${list.filter((c) => c.group === "starter").length}`,
  `${list.filter((c) => c.group === "forage").length}mat`,
];
const openPanel = () => fireEvent.click(screen.getByTestId("ExpandMoreIcon"));

test("with Has rulings on, the header and panel count only the cards left on screen", () => {
  window.history.replaceState(null, "", "/?expansion=sr");
  const { container } = render(<App />);
  const sr = cards.filter((c) => c.expansion === "sr");
  expect(header()).toEqual(counts(sr));

  fireEvent.click(screen.getByRole("checkbox", { name: /Has rulings/ }));
  const left = sr.filter((c) => String(c.id) in rulings);
  expect(left.length).toBeGreaterThan(0);
  expect(left.length).toBeLessThan(sr.length);
  expect(header()).toEqual(counts(left));
  expect(container.querySelectorAll(".card").length).toBe(left.length);
  openPanel();
  expect(screen.getByRole("button", { name: `Sharks & Reefs (${left.length})` })).toBeTruthy();
});

test("a link opens its view, and an icon token without an icon is dropped", () => {
  window.history.replaceState(null, "", "/?q=%5BNope%5D%5BFishEgg%5D&zone=twilight");
  render(<App />);
  expect(screen.getByRole("textbox").value).toBe("[FishEgg]");
  openPanel();
  expect(screen.getByRole("button", { name: /^Twilight/ }).getAttribute("aria-pressed")).toBe("true");
  expect(screen.getByRole("button", { name: /^Sunlight/ }).getAttribute("aria-pressed")).toBe("false");
});

test("a chip adds a Back step, typing does not, and Back restores the view", async () => {
  render(<App />);
  openPanel();
  const start = window.history.length;

  fireEvent.click(screen.getByRole("button", { name: /^Base game/ }));
  expect(window.location.search).toBe("?expansion=sr");
  expect(window.history.length).toBe(start + 1);

  fireEvent.change(screen.getByRole("textbox"), { target: { value: "shark" } });
  fireEvent.change(screen.getByRole("textbox"), { target: { value: "sharks" } });
  expect(window.location.search).toBe("?find=sharks&expansion=sr");
  expect(window.history.length).toBe(start + 1);

  // What the browser does on Back: the address changes, then popstate fires.
  act(() => {
    window.history.replaceState(null, "", "/?zone=twilight");
    window.dispatchEvent(new PopStateEvent("popstate"));
  });
  await waitFor(() => expect(header()).toEqual(counts(cards.filter((c) => c.twilight > 0))));
  expect(screen.getByRole("textbox").value).toBe("");
  expect(screen.getByRole("button", { name: /^Base game/ }).getAttribute("aria-pressed")).toBe("true");
  expect(window.history.length).toBe(start + 1);
});
