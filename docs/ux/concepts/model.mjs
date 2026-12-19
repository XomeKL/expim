export const seed = [
  ["12-01", "А", 1, 800],
  ["12-03", "А", 3, 1000],
  ["12-04", "Б", 5, 600],
  ["12-05", "А", 2, 1500, "Ozon", 300, 100, 150],
  ["12-06", "А", 1, 1500, "WB", 150, 50, 100],
  ["12-07", "Б", 2, 1200, "Ozon", 240, 120, 80],
].map(
  ([day, sku, qty, price, market = "", fee = 0, shipping = 0, ads = 0]) => ({
    day: "2026-" + day,
    sku,
    qty,
    price,
    market,
    fee,
    shipping,
    ads,
  }),
);

// Isolated browser fixture. The production ledger stays server-side.
export function calculate(items) {
  const rows = items
    .map((r, i) => ({
      ...r,
      id: i + 1,
      amount: r.qty * r.price,
      expenses: r.fee + r.shipping + r.ads,
    }))
    .sort(
      (a, b) =>
        a.day.localeCompare(b.day) ||
        Number(!!a.market) - Number(!!b.market) ||
        a.id - b.id,
    );
  const lots = [];
  for (const row of rows) {
    if (!row.market) {
      lots.push({ ...row, left: row.qty });
      continue;
    }
    row.parts = [];
    row.cost = 0;
    let need = row.qty;
    for (const lot of lots) {
      if (!need) break;
      if (lot.sku !== row.sku || !lot.left) continue;
      const used = Math.min(need, lot.left);
      lot.left -= used;
      need -= used;
      row.parts.push({ id: lot.id, day: lot.day, used, price: lot.price });
      row.cost += used * lot.price;
    }
    if (need)
      throw Error(
        "Товар " +
          row.sku +
          " · " +
          row.day +
          " · не хватает " +
          need +
          " шт. Проверьте поступления.",
      );
    row.profit = row.amount - row.cost - row.expenses;
  }
  return rows;
}
