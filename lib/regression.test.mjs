import { expect, test } from "bun:test";
import { getNextPacificMidnight, getPacificCalendarDate } from "./ai/models";
import { sortByPinned } from "./utils";
import { generateCalendarGrid } from "../sales/lib/dateUtils";
import {
  buildSearchParamsFromFilters,
  DEFAULT_EMPTY_FILTERS,
  parseFiltersFromSearchParams,
} from "../sales/lib/filterUtils";
import { DEFAULT_FORMULA, evaluateSalesFormula } from "../sales/lib/formulaEngine";

test("sidebar orders each pin group newest first without mutating the input", () => {
  const items = Object.freeze([
    { is_pinned: false, updated_at: "2026-05-03" },
    { is_pinned: true, updated_at: "2026-05-01" },
    { is_pinned: false, updated_at: "2026-05-04" },
    { is_pinned: true, updated_at: "2026-05-02" },
  ]);
  expect(sortByPinned(items)).toEqual([items[3], items[1], items[2], items[0]]);
});

test("Pacific reset follows both daylight saving transitions", () => {
  for (const [start, end] of [
    ["2026-03-08T08:00Z", "2026-03-09T07:00Z"],
    ["2026-11-01T07:00Z", "2026-11-02T08:00Z"],
  ]) {
    const reset = getNextPacificMidnight(new Date(start));
    expect(reset).toBe(Date.parse(end));
    expect(getPacificCalendarDate(new Date(reset - 1))).toBe(start.slice(0, 10));
    expect(getPacificCalendarDate(new Date(reset))).toBe(end.slice(0, 10));
  }
});

test("Sales URLs preserve filters and use one-based months", () => {
  const filters = { ...DEFAULT_EMPTY_FILTERS, search: "A&B + C", categories: ["a", "b"], stores: ["Online"] };
  for (const month of [0, 11]) {
    const options = { year: 2026, month, sortOrder: "asc" };
    const params = buildSearchParamsFromFilters(filters, options);
    expect(params.get("month")).toBe(String(month + 1));
    expect(parseFiltersFromSearchParams(params.toString())).toMatchObject({
      ...options,
      filters: { search: filters.search, categories: filters.categories, stores: filters.stores },
    });
  }
});

test("calendar grids include leap day and adjacent years", () => {
  const february = generateCalendarGrid(2024, 1).filter(cell => cell.isCurrentMonth);
  expect(february).toHaveLength(29);
  expect(february.at(-1).dateStr).toBe("2024-02-29");
  expect(generateCalendarGrid(2025, 0)[0].dateStr).toBe("2024-12-30");
  expect(generateCalendarGrid(2024, 11).at(-1).dateStr).toBe("2025-01-05");
});

test("profit handles rounding, losses, custom formulas and invalid input", () => {
  const sale = { subtotal: 12.34, cost: 2.1 };
  expect(evaluateSalesFormula(DEFAULT_FORMULA, sale)).toBe(10.24);
  expect(evaluateSalesFormula(DEFAULT_FORMULA, { cost: 3 })).toBe(-3);
  expect(evaluateSalesFormula("# Subtotal * 2", sale)).toBe(24.68);
  expect(evaluateSalesFormula("(", sale)).toBe(10.24);
});
