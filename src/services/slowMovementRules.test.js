import test from "node:test";
import assert from "node:assert/strict";

import {
    buildAgingRows,
    buildSalesQtyRows,
    getDaysSince,
    getLastSaleDateByItem,
    getNetSalesQtyByItem,
} from "./slowMovementRules.js";

const now = new Date(2026, 11, 30, 9, 0);

test("nets returns off the sold quantity and prefers the delivered quantity", () => {
    const qty = getNetSalesQtyByItem({
        posItems: [{ itemId: 1, qty: "10" }, { itemId: 1, qty: "3", isReturn: true }, { itemId: null, qty: "9" }],
        deliveryItems: [{ itemId: 1, qty: "8", deliveryQty: "5" }, { itemId: 2, qty: "4", deliveryQty: null }],
        returnItems: [{ itemId: 2, qty: "1" }],
    });
    assert.deepEqual([...qty], [[1, 12], [2, 3]]);
});

test("ranks items highest first and keeps unsold items at zero", () => {
    const rows = buildSalesQtyRows(
        [{ id: 1, name: "A" }, { id: 2, name: "B", code: "B1" }, { id: 3, name: "C" }],
        new Map([[1, 5], [2, 9]])
    );
    assert.deepEqual(rows.map((r) => [r.itemName, r.qtySold]), [["B", 9], ["A", 5], ["C", 0]]);
});

test("counts calendar days", () => {
    assert.equal(getDaysSince(new Date(2026, 11, 29, 23, 0), now), 1);
    assert.equal(getDaysSince(now, now), 0);
});

test("uses createdAt when the bill has no date and ignores returns", () => {
    const sold = new Date(2026, 11, 20);
    const last = getLastSaleDateByItem({
        posItems: [
            { itemId: 1, Pos: { date: null, createdAt: sold } },
            { itemId: 1, isReturn: true, Pos: { date: null, createdAt: now } },
        ],
        deliveryItems: [{ itemId: 1, SalesDelivery: { date: new Date(2026, 11, 10) } }],
    });
    assert.equal(last.get(1), sold);
});

test("ages sold items from the last sale and never-sold items from first stock", () => {
    const rows = buildAgingRows(
        [{ id: 1, name: "SOLD" }, { id: 2, name: "NEVER" }],
        {
            lastSaleByItem: new Map([[1, new Date(2026, 11, 20)]]),
            stockQtyByItem: new Map([[1, 4], [2, 7]]),
            firstStockDateByItem: new Map([[1, new Date(2026, 6, 1)], [2, new Date(2026, 11, 1)]]),
        },
        now
    );
    assert.deepEqual(
        rows.map((r) => [r.itemName, r.aging, r.lastSaleDate === null, r.stockQty]),
        [["NEVER", 29, true, 7], ["SOLD", 10, false, 4]]
    );
});
