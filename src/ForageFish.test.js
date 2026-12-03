import { render, screen, fireEvent, waitFor } from "@testing-library/react";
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
  expect(screen.getByText("Base game (135)")).toBeTruthy();
  expect(screen.getByText("Sharks & Reefs (80)")).toBeTruthy();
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

test.each(["forage", "forage fish", "Forage Fish", "forager", "ocean mat"])("searching %s finds exactly the three forage fish", async (text) => {
  // The search index is filled asynchronously from cards.json.
  await import("./assets/cards.json");
  await new Promise((resolve) => setTimeout(resolve, 0));
  render(<App />);
  fireEvent.change(screen.getByRole("textbox"), { target: { value: text } });
  await waitFor(() => expect(screen.getByLabelText("Main cards").textContent).toBe("0"));
  expect(screen.getByLabelText("Starter cards").textContent).toBe("0");
  expect(screen.getByLabelText("Forage fish printed on the ocean mat").textContent).toBe("3mat");
  expect(screen.getByText("Catalina Goby")).toBeTruthy();
  expect(screen.getByText("Showy Bristlemouth")).toBeTruthy();
  expect(screen.getByText("Glasshead Grenadier")).toBeTruthy();
});

test("existing cards still match their own names", async () => {
  await import("./assets/cards.json");
  await new Promise((resolve) => setTimeout(resolve, 0));
  render(<App />);
  fireEvent.change(screen.getByRole("textbox"), { target: { value: "goby" } });
  await waitFor(() => expect(screen.getByLabelText("Main cards").textContent).toBe("2"));
  expect(screen.getByLabelText("Forage fish printed on the ocean mat").textContent).toBe("1mat");
});
