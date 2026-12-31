/**
 * Offer figures shown on printed bills, shared by the thermal, PDF and DOS formats.
 * Informational only: the offer is already included in `price`.
 */

/**
 * @param {Object} item - Cart line (`salesPrice`) or saved PosItems row (`originalSalesPrice`).
 * @returns {{regularPrice: number, offerPrice: number, saved: number}|null} null when no offer lines should print.
 */
export function getOfferLineDetails(item) {
  if (!item || item.isReturn || item.priceType !== 'offerPrice') return null;

  const regularPrice = parseFloat(item.originalSalesPrice ?? item.salesPrice ?? 0) || 0;
  const offerPrice = parseFloat(item.price ?? 0) || 0;
  const saved = (regularPrice - offerPrice) * (parseFloat(item.qty) || 0);

  // Ignore differences that would print as 0.00
  if (saved < 0.005) return null;

  return { regularPrice, offerPrice, saved };
}

/** Total offer savings across all items on the bill. */
export function getTotalOfferSavings(items = []) {
  return items.reduce((sum, item) => sum + (getOfferLineDetails(item)?.saved || 0), 0);
}
