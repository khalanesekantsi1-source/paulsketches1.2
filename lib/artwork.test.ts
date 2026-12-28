import { expect, test } from "vitest";
import { priceLabel, sizeLabel, statusLabel } from "./artwork";

test("prices", () => {
  expect(priceLabel(1500, "LSL")).toBe("LSL 1,500");
  expect(priceLabel(null, "LSL")).toBe("Price on request");
  expect(priceLabel(20, null)).toBe("LSL 20");
});

test("sizes need both sides", () => {
  expect(sizeLabel(30, 42.5)).toBe("30 × 42.5 cm");
  expect(sizeLabel("30.00", 40.04)).toBe("30 × 40 cm");
  expect(sizeLabel(30, null)).toBeNull();
  expect(sizeLabel(0, 40)).toBeNull();
});

test("statuses read as words, even new ones", () => {
  expect(statusLabel("not_for_sale")).toBe("Not for sale");
  expect(statusLabel("on_loan")).toBe("on_loan");
});
