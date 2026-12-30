import { buildItemExportRows } from "./itemMasterExport";

describe("buildItemExportRows", () => {
  test("writes one row per variant and leaves size and color empty for legacy items", () => {
    const rows = buildItemExportRows([
      {
        name: "SHIRT", code: "IT1", active: true, isLegacy: false,
        ItemPriceList: [
          { Size: { name: "M" }, Color: { name: "RED" }, salesPrice: "450", ItemBarcodes: [{ barcode: "0012" }, { barcode: "0013" }] },
          { Size: { name: "L" }, Color: { name: "RED" }, salesPrice: "500.50", ItemBarcodes: [] },
        ],
      },
      {
        name: "OLD", code: "IT2", active: false, isLegacy: true,
        ItemPriceList: [{ Size: { name: "M" }, Color: { name: "RED" }, salesPrice: "99", ItemBarcodes: [{ barcode: "L1" }] }],
      },
    ]);

    expect(rows).toEqual([
      { "S.No": 1, "Item Name": "SHIRT", "Item Code": "IT1", Size: "M", Color: "RED", Barcode: "0012, 0013", "Sales Price": 450, Status: "Active" },
      { "S.No": 2, "Item Name": "SHIRT", "Item Code": "IT1", Size: "L", Color: "RED", Barcode: "", "Sales Price": 500.5, Status: "Active" },
      { "S.No": 3, "Item Name": "OLD", "Item Code": "IT2", Size: "", Color: "", Barcode: "L1", "Sales Price": 99, Status: "Inactive" },
    ]);
  });

  test("keeps an item that has no price rows", () => {
    const [row] = buildItemExportRows([{ name: "BARE", active: true, isLegacy: true, ItemPriceList: [] }]);
    expect(row).toMatchObject({ "Item Name": "BARE", Barcode: "", "Sales Price": "" });
  });
});
