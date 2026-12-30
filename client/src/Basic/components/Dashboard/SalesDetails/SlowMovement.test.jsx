import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";

import { BucketModal } from "./SlowMovement";

jest.mock("echarts-for-react", () => () => null);
jest.mock("echarts", () => ({}));
jest.mock("exceljs", () => ({}));
jest.mock("file-saver", () => ({ saveAs: jest.fn() }));
jest.mock("../../../../Utils/helper.js", () => ({ addInsightsRowTurnOver: jest.fn() }));
jest.mock("../../../../redux/uniformService/SalesDashboardService.js", () => ({}));

const item = (itemName, aging) => ({
  itemName, aging, itemGroup: "GROUP", docId: itemName, stockQty: 1, lastSaleDate: null,
});
const allItems = [item("NEW ONE", 5), item("OLD ONE", 100), item("OLD TWO", 110)];

test("opens on the clicked period and can switch to all items", () => {
  render(<BucketModal open onClose={() => { }} selectedLabel="91–120" allItems={allItems} companyName="ABC" />);
  expect(screen.getByText("Showing 2 of 2 items")).toBeTruthy();
  expect(screen.queryAllByText("NEW ONE")).toHaveLength(0);

  const period = screen.getByLabelText("Period:");
  fireEvent.change(period, { target: { value: "All" } });
  expect(screen.getByText("Showing 3 of 3 items")).toBeTruthy();
  expect(screen.queryAllByText("NEW ONE").length).toBeGreaterThan(0);

  fireEvent.change(period, { target: { value: "0–30" } });
  expect(screen.getByText("Showing 1 of 1 item")).toBeTruthy();
});
