import { DatabaseSync } from "node:sqlite";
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

export function ledger(file = ":memory:", initial = seed) {
  const db = new DatabaseSync(file);
  db.exec(`CREATE TABLE IF NOT EXISTS events(
 id INTEGER PRIMARY KEY, day TEXT NOT NULL, sku TEXT NOT NULL, qty INTEGER NOT NULL,
 price INTEGER NOT NULL, market TEXT NOT NULL, fee INTEGER NOT NULL, shipping INTEGER NOT NULL, ads INTEGER NOT NULL) STRICT`);
  function add({ day, sku, qty, price, market, fee, shipping, ads }) {
    if (
      !/^\d{4}-\d\d-\d\d$/.test(day) ||
      !Number.isFinite(Date.parse(day)) ||
      new Date(day).toISOString().slice(0, 10) !== day ||
      !["А", "Б"].includes(sku) ||
      !["", "Ozon", "WB"].includes(market) ||
      ![qty, price, fee, shipping, ads].every(
        (n) => Number.isSafeInteger(n) && n >= 0 && n <= 1e7,
      ) ||
      qty < 1 ||
      qty > 100000 ||
      (!market && fee + shipping + ads)
    )
      throw Error("Проверьте дату, количество и суммы");
    db.prepare("INSERT INTO events VALUES(NULL,?,?,?,?,?,?,?,?)").run(
      day,
      sku,
      qty,
      price,
      market,
      fee,
      shipping,
      ads,
    );
  }
  function report() {
    const rows = db
      .prepare(
        `SELECT *, qty*price AS amount, fee+shipping+ads AS expenses
    FROM events ORDER BY day, market <> '', id`,
      )
      .all();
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
  function commit(items, reset = false) {
    db.exec("BEGIN IMMEDIATE");
    try {
      if (reset) db.exec("DELETE FROM events");
      items.forEach(add);
      const result = report();
      db.exec("COMMIT");
      return result;
    } catch (e) {
      db.exec("ROLLBACK");
      throw e;
    }
  }
  if (!report().length) commit(initial);
  return { commit, report };
}
