const DAY_IN_MS = 24 * 60 * 60 * 1000;

function toQty(value) {
    const parsed = parseFloat(value ?? 0);
    return Number.isFinite(parsed) ? parsed : 0;
}

function startOfDay(value) {
    const date = new Date(value);
    date.setHours(0, 0, 0, 0);
    return date;
}

// Whole calendar days, so something sold yesterday evening is 1 day old this morning.
export function getDaysSince(value, now = new Date()) {
    if (!value) return 0;
    return Math.max(0, Math.round((startOfDay(now) - startOfDay(value)) / DAY_IN_MS));
}

// Net quantity sold per item: POS sales + deliveries - POS returns - delivery returns.
export function getNetSalesQtyByItem({ posItems = [], deliveryItems = [], returnItems = [] }) {
    const qtyByItem = new Map();
    const add = (itemId, qty) => {
        if (itemId) qtyByItem.set(itemId, (qtyByItem.get(itemId) || 0) + qty);
    };

    posItems.forEach((row) => add(row.itemId, row.isReturn ? -toQty(row.qty) : toQty(row.qty)));
    deliveryItems.forEach((row) => add(row.itemId, toQty(row.deliveryQty || row.qty)));
    returnItems.forEach((row) => add(row.itemId, -toQty(row.qty)));

    return qtyByItem;
}

// Bills are usually saved without a date, so createdAt is the fallback (same as the other sales cards).
export function getLastSaleDateByItem({ posItems = [], deliveryItems = [] }) {
    const lastSaleByItem = new Map();
    const add = (itemId, bill) => {
        const saleDate = bill?.date || bill?.createdAt;
        if (!itemId || !saleDate) return;
        const current = lastSaleByItem.get(itemId);
        if (!current || saleDate > current) lastSaleByItem.set(itemId, saleDate);
    };

    posItems.forEach((row) => {
        if (!row.isReturn) add(row.itemId, row.Pos);
    });
    deliveryItems.forEach((row) => add(row.itemId, row.SalesDelivery));

    return lastSaleByItem;
}

function describeItem(item) {
    return {
        itemId: item.id,
        itemGroup: item.MainCategory?.name || 'Uncategorized',
        itemName: item.name || 'Unknown',
        docId: item.code || String(item.id),
    };
}

export function buildSalesQtyRows(items, qtyByItem) {
    return items
        .map((item) => ({ ...describeItem(item), qtySold: qtyByItem.get(item.id) || 0 }))
        .sort((a, b) => b.qtySold - a.qtySold || a.itemName.localeCompare(b.itemName));
}

// Days since the last sale. Never-sold items count from the day their stock first came in.
export function buildAgingRows(items, { lastSaleByItem, stockQtyByItem, firstStockDateByItem }, now = new Date()) {
    return items
        .map((item) => {
            const lastSaleDate = lastSaleByItem.get(item.id) || null;
            return {
                ...describeItem(item),
                lastSaleDate,
                stockQty: stockQtyByItem.get(item.id) || 0,
                aging: getDaysSince(lastSaleDate || firstStockDateByItem.get(item.id), now),
            };
        })
        .sort((a, b) => b.aging - a.aging);
}
