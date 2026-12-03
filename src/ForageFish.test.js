import { render, screen, fireEvent } from "@testing-library/react";
import App from "./App";
import Card from "./card/Card";
import cards from "./assets/cards.json";

beforeAll(() => {
  global.ResizeObserver = class {
    observe() {}
    disconnect() {}
  };
  // jsdom has no layout; Card measures its title with a Range.
  document.createRange = () => ({ setStart() {}, setEnd() {}, getClientRects: () => [] });
});

test("deck counts leave out the forage fish, which get their own count", () => {
  render(<App />);
  expect(screen.getByLabelText("Main cards").textContent).toBe("200");
  expect(screen.getByLabelText("Starter cards").textContent).toBe("15");
  expect(screen.getByLabelText("Forage fish printed on the ocean mat").textContent).toBe("3mat");
  fireEvent.click(screen.getByTestId("ExpandMoreIcon"));
  expect(screen.getByText("Base (135)")).toBeTruthy();
  expect(screen.getByText("S&R (80)")).toBeTruthy();
});

test("a forage fish shows the mat label instead of cost, points and silhouette", () => {
  const goby = cards.find((card) => card.name === "Catalina Goby");
  render(<Card data={goby} />);
  expect(screen.getByText("FORAGE FISH")).toBeTruthy();
  expect(screen.getByText("Printed on the ocean mat")).toBeTruthy();
  expect(screen.getByText(/Dive site:\s*right \(green\)/)).toBeTruthy();
  expect(screen.getByText("Starting egg")).toBeTruthy();
  expect(screen.queryByAltText("NoCost")).toBeNull();
  expect(screen.queryByAltText("points")).toBeNull();
  expect(screen.queryByAltText("Fish silhouette")).toBeNull();
});
