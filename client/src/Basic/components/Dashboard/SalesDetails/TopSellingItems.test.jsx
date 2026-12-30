import React from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";

import { ItemSalesModal, TopSellingChart } from "./TopSellingItems";

let mockChartProps;
jest.mock("echarts-for-react", () => (props) => {
  mockChartProps = props;
  return null;
});

const items = Array.from({ length: 50 }, (_, i) => ({
  itemId: i + 1,
  itemGroup: "GROUP",
  itemName: `ITEM ${i + 1}`,
  docId: `C${i + 1}`,
  qtySold: i < 45 ? 100 - i : 0,
}));
const firstRow = () => screen.getAllByRole("row")[1].textContent;

test("chart shows only the top ten and a click opens all items", () => {
  render(<TopSellingChart data={items} height={400} companyName="ABC" />);
  expect(mockChartProps.option.series[0].data).toHaveLength(10);
  expect(mockChartProps.option.series[0].data[0]).toBe(100);

  act(() => mockChartProps.onEvents.click({ componentType: "series", dataIndex: 2 }));

  expect(screen.getByText("Showing 1 to 36 of 50 items")).toBeTruthy();
  expect(screen.getByText("ITEM 3").closest("tr").className).toContain("bg-yellow-100");
});

test("modal sorts both ways and searches", () => {
  render(<ItemSalesModal items={items} selectedItemId={1} onClose={() => { }} />);
  expect(firstRow()).toContain("ITEM 1");

  fireEvent.click(screen.getByText("ASC"));
  expect(firstRow()).toMatch(/ITEM 46.*0$/);

  fireEvent.change(screen.getByPlaceholderText("Item name or code..."), { target: { value: "c17" } });
  expect(screen.getByText("Showing 1 to 1 of 1 items")).toBeTruthy();
});
