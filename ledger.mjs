import { DatabaseSync } from "node:sqlite";
import { seed, validate, calculate } from "./shared/finance.ts";
export { seed };
export const SUMMARY_SQL = `SELECT sku, market, COUNT(*) AS ops, SUM(qty) AS qty,
  SUM(qty * price) AS revenue, SUM(fee + shipping + ads) AS expenses
FROM events
WHERE market <> ''
GROUP BY sku, market
ORDER BY sku, market`;

export function ledger(file = ":memory:", initial = seed) {
  const db = new DatabaseSync(file);
  db.exec(`CREATE TABLE IF NOT EXISTS events(
 id INTEGER PRIMARY KEY, day TEXT NOT NULL, sku TEXT NOT NULL, qty INTEGER NOT NULL,
 price INTEGER NOT NULL, market TEXT NOT NULL, fee INTEGER NOT NULL, shipping INTEGER NOT NULL, ads INTEGER NOT NULL) STRICT`);
  function add({ day, sku, qty, price, market, fee, shipping, ads }) {
    validate({ day, sku, qty, price, market, fee, shipping, ads });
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
    return calculate(db.prepare("SELECT * FROM events").all());
  }
  function summary() {
    return db.prepare(SUMMARY_SQL).all();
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
  function close() {
    db.close();
  }
  if (!report().length) commit(initial);
  return { commit, report, summary, close };
}
