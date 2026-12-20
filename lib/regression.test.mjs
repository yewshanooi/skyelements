import { expect, test } from "bun:test";
import { getNextPacificMidnight, getPacificCalendarDate } from "./ai/models";
import { getProfileMetadata, getUserProfile } from "./profile";
import { findMiniApp, MINI_APPS } from "../components/mini-apps";
import { sanitizeRedirectTo } from "./auth/redirect";
import { getPopoverPosition } from "../sales/views/table/useTablePopover";
import { setItemPinned, sortByPinned } from "./utils";
import { formatDateInput, generateCalendarGrid, parseDateString } from "../sales/lib/dateUtils";
import {
  buildSearchParamsFromFilters,
  DEFAULT_EMPTY_FILTERS,
  filterSales,
  parseFiltersFromSearchParams,
  salesViewPath,
  sortSales,
} from "../sales/lib/filterUtils";
import { groupMapSales } from "../sales/lib/locationParser";
import { mergeSuggestions, searchLocal } from "../sales/lib/geocoder";
import { computeKpiStats, computeTrendData } from "../sales/lib/chartUtils";
import { buildSalesPdfReport } from "../sales/services/exportPdfService";
import { applySalesFormula, DEFAULT_FORMULA, evaluateSalesFormula } from "../sales/lib/formulaEngine";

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

test("profile writes validate trimmed names and retain the server instruction limit", () => {
  const displayName = "A".repeat(80);
  const systemInstruction = "B".repeat(4000);
  const input = { displayName, systemInstruction };
  const metadata = getProfileMetadata({
    displayName: " " + displayName,
    systemInstruction: systemInstruction + " ",
    avatarUrl: " https://example.org/avatar ",
  });
  expect(getUserProfile({ id: "test", user_metadata: metadata })).toEqual({
    id: "test", email: "user@example.com", displayName, systemInstruction,
    avatarUrl: "https://example.org/avatar",
  });
  expect(() => getProfileMetadata({ ...input, displayName: displayName + "A" })).toThrow("80 characters");
  expect(() => getProfileMetadata({ ...input, systemInstruction: systemInstruction + "B" })).toThrow("4000 characters");
});

test("removing a custom avatar keeps the provider image hidden", () => {
  const user = { id: "test", user_metadata: { avatar_url: "provider" } };
  expect(getUserProfile(user).avatarUrl).toBe("provider");
  Object.assign(user.user_metadata, getProfileMetadata({ displayName: "", systemInstruction: "", avatarUrl: "" }));
  expect(getUserProfile(user).avatarUrl).toBe("");
});

test("the app switcher matches whole path segments and nested Sales views", () => {
  expect(MINI_APPS.map(app => app.href)).toEqual(["/sales", "/notes", "/skye"]);
  for (const app of MINI_APPS) {
    expect(findMiniApp(app.href)).toBe(app);
    expect(findMiniApp(app.href + "-preview")).toBeUndefined();
  }
  expect(findMiniApp("/sales/chart")?.id).toBe("sales");
  expect(findMiniApp("/apps")).toBeUndefined();
});

test("pinning and rolling back preserve timestamps, titles and ordering", () => {
  const newer = { id: "a", title: "New", updated_at: "2026-01-02", is_pinned: false };
  const older = Object.freeze({ id: "b", title: "Old", updated_at: "2026-01-01", is_pinned: false });
  const initial = Object.freeze([newer, older]);
  const pinned = setItemPinned(initial, "b", true);
  expect(pinned).toEqual([{ ...older, is_pinned: true }, newer]);
  expect(setItemPinned(pinned, "b", false)).toEqual(initial);
  expect(setItemPinned([newer], "b", false)).toEqual([newer]);
});

test("Sales login destinations preserve repeated filters and encoded search text", () => {
  const params = { q: "a+b & c", store: ["North", "South"], unused: undefined };
  const path = salesViewPath("chart", params);
  const login = new URLSearchParams({ auth: "login", redirectTo: path });
  const destination = sanitizeRedirectTo(new URLSearchParams(login.toString()).get("redirectTo"));
  expect(destination).toBe("/sales/chart?q=a%2Bb+%26+c&store=North&store=South");
  expect(salesViewPath("table", {})).toBe("/sales/table");
  const query = new URL(destination, "https://example.org").searchParams;
  for (const source of [params, query, "?" + query]) {
    expect(parseFiltersFromSearchParams(source).filters).toMatchObject({ search: params.q, stores: params.store });
  }
  expect(sanitizeRedirectTo("//example.org", "/apps")).toBe("/apps");
  expect(sanitizeRedirectTo("https://example.org", "/apps")).toBe("/apps");
});

test("calendar input accepts pasted ISO dates and typed local dates", () => {
  for (const raw of ["2024-02-29", "29022024", "29/02/2024"]) {
    const formatted = formatDateInput(raw);
    expect(formatted).toEqual({ value: "29/02/2024", cursorPosition: 10 });
    expect(parseDateString(formatted.value)).toBe("2024-02-29");
  }
  for (const invalid of ["29/02/2025", "2025-02-29", "Feb 30, 2024", "31 Apr 2025"]) {
    expect(parseDateString(invalid)).toBeNull();
  }
  expect(formatDateInput("2025-02-29").value).toBe("2025-02-29");
});

test("Sales panels stay inside narrow and short viewports", () => {
  const right = { left: 270, right: 315, top: 20, bottom: 52 };
  expect(getPopoverPosition(right, 270, 320, 320, 600)).toEqual({ left: 38, top: 56, maxHeight: 532 });
  const lower = { left: 0, right: 80, top: 215, bottom: 245 };
  expect(getPopoverPosition(lower, 256, 280, 320, 320)).toEqual({ left: 12, bottom: 109, maxHeight: 199 });
  expect(getPopoverPosition(lower, 256, 280, 320, 800)).toEqual({ left: 12, top: 249, maxHeight: 539 });
});

test("filtered ledger, monthly chart and PDF agree on custom profits and losses", () => {
  const filters = {
    ...DEFAULT_EMPTY_FILTERS,
    paymentMethods: ["Card"],
    dateFilter: { startDate: "2024-02-29", endDate: "2024-03-01" },
  };
  const rows = [
    { item: "Leap", date: "2024-02-29", subtotal: 20, cost: 4 },
    { item: "Loss", date: "2024-03-01", subtotal: 4, cost: 10 },
    { item: "ExcludedCash", date: "2024-03-01", subtotal: 99, cost: 0, payment_method: "Cash" },
    { item: "ExcludedDate", date: "2024-03-02", subtotal: 99, cost: 0 },
  ].map(row => ({
    quantity: 1, payment_method: "Card", ...row,
    sales: row.subtotal - row.cost,
  }));
  const filtered = applySalesFormula(filterSales(rows, filters), "# Subtotal * 0.5 - # Cost");
  expect(filtered.map(row => row.item)).toEqual(["Leap", "Loss"]);
  expect(computeKpiStats(filtered)).toMatchObject({ totalOrders: 2, totalSubtotal: 24, totalSales: -2 });
  expect(computeTrendData(filtered, "monthly").map(point => point.profit)).toEqual([6, -8]);
  const report = buildSalesPdfReport(filtered, filters);
  const pdf = report.output();
  expect(pdf.startsWith("%PDF-")).toBe(true);
  expect(pdf).toContain("Method: Card | Dates: 29/02/2024 - 01/03/2024");
  expect(pdf).toContain("RM -2.00");
  expect(pdf).toContain("Leap");
  expect(pdf).not.toContain("Excluded");
  expect(report.getNumberOfPages()).toBeGreaterThanOrEqual(2);
  expect(() => buildSalesPdfReport([])).toThrow("No sales records");
});

test("table, board and timeline sort shared rows without changing their order", () => {
  const rows = Object.freeze([
    { item: "beta", date: "invalid", sales: 9, subtotal: 12, cost: 9 },
    { item: "Alpha", date: "2026-04-10", sales: 4, subtotal: 8, cost: 1 },
    { item: "alpha", date: "2026-04-11", sales: 0, subtotal: 4, cost: 4 },
  ]);
  const names = sorted => sorted.map(row => row.item);
  expect(names(sortSales(rows, "item", "asc"))).toEqual(["Alpha", "alpha", "beta"]);
  expect(names(sortSales(rows, "date", "desc"))).toEqual(["alpha", "Alpha", "beta"]);
  expect(names(sortSales(rows, "sales", "desc"))).toEqual(["beta", "Alpha", "alpha"]);
  const custom = applySalesFormula(rows, "# Subtotal - # Cost(s) - 1");
  expect(names(sortSales(custom, "sales", "desc"))).toEqual(["Alpha", "beta", "alpha"]);
  expect(applySalesFormula(rows, DEFAULT_FORMULA)).toBe(rows);
  expect(applySalesFormula(rows, "# Sales - 5").map(row => row.sales)).toEqual([4, -1, -5]);
  expect(rows.map(row => row.sales)).toEqual([9, 4, 0]);
  expect(names(rows)).toEqual(["beta", "Alpha", "alpha"]);
});

test("map suggestions prefer pasted coordinates over postcodes and remote matches", () => {
  const postcode = searchLocal("12345")[0];
  expect(postcode.displayName).toContain("12345");
  for (const query of ["3.12345, 101.67890", "https://maps.example/@3.12345,101.67890,14z"]) {
    const suggestions = mergeSuggestions(searchLocal(query), [postcode]);
    expect(suggestions[0]).toMatchObject({ lat: 3.12345, lng: 101.6789, displayName: query });
  }
});

test("sale edits refresh filtered chart totals, pins and missing addresses together", () => {
  const filters = { ...DEFAULT_EMPTY_FILTERS, stores: ["North"] };
  const first = { marketplace: "North", date: "2026-04-10", sales: 3, location: "KL" };
  const blank = { ...first, location: "  ", latitude: 999, longitude: 999 };
  const hidden = { ...first, marketplace: "South", sales: 100, latitude: 1, longitude: 103 };
  const before = filterSales([first, blank, hidden], filters);
  expect(groupMapSales(before)).toEqual({
    locatedSales: [], unlocatedSales: [first, blank], geocodableUnlocatedSales: [first],
  });
  expect(computeKpiStats(before).totalSales).toBe(6);
  const edited = { ...first, sales: 12, latitude: 101.686789, longitude: 3.14 };
  const after = filterSales([edited, blank, hidden], filters);
  expect(groupMapSales(after)).toEqual({
    locatedSales: [{ sale: edited, lat: 3.14, lng: 101.68679 }],
    unlocatedSales: [blank], geocodableUnlocatedSales: [],
  });
  expect(computeKpiStats(after).totalSales).toBe(15);
  expect(computeTrendData(after, "monthly").map(point => point.profit)).toEqual([15]);
  expect(groupMapSales(filterSales([{ ...edited, marketplace: "South" }], filters)).locatedSales).toEqual([]);
});
