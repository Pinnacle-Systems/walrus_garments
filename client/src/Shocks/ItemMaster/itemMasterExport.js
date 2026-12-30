const toPriceValue = (price) => {
  if (price === undefined || price === null || String(price).trim() === "") return "";
  const numericPrice = Number(price);
  return Number.isNaN(numericPrice) ? price : numericPrice;
};

// One row per size/color variant. Legacy items have no variants, so Size and Color stay empty.
export const buildItemExportRows = (items = []) =>
  items
    .flatMap((item) => {
      const priceRows = item.ItemPriceList?.length ? item.ItemPriceList : [{}];
      return priceRows.map((priceRow) => ({ item, priceRow }));
    })
    .map(({ item, priceRow }, index) => ({
      "S.No": index + 1,
      "Item Name": item.name ?? "",
      "Item Code": item.code ?? "",
      Size: item.isLegacy ? "" : priceRow.Size?.name ?? "",
      Color: item.isLegacy ? "" : priceRow.Color?.name ?? "",
      Barcode: (priceRow.ItemBarcodes ?? []).map(({ barcode }) => barcode).join(", "),
      "Sales Price": toPriceValue(priceRow.salesPrice),
      Status: item.active ? "Active" : "Inactive",
    }));
