export type Entry = {
  day: string;
  sku: string;
  market: string;
  qty: number;
  price: number;
  fee: number;
  shipping: number;
  ads: number;
};
export type Row = Entry & {
  id: number;
  amount: number;
  expenses: number;
  cost?: number;
  profit?: number;
  parts?: { day: string; id: number; used: number; price: number }[];
};
export type Metric = "amount" | "cost" | "expenses" | "profit" | "stock";
export type Filter = { from: string; to: string; sku: string; market: string };
const tuples: [
  string,
  string,
  number,
  number,
  string?,
  number?,
  number?,
  number?,
][] = [
  ["12-01", "А", 1, 800],
  ["12-03", "А", 3, 1000],
  ["12-04", "Б", 5, 600],
  ["12-05", "А", 2, 1500, "Ozon", 300, 100, 150],
  ["12-06", "А", 1, 1500, "WB", 150, 50, 100],
  ["12-07", "Б", 2, 1200, "Ozon", 240, 120, 80],
];
export const seed: Entry[] = tuples.map(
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

export type JournalEntry = Entry & { id: number };
export function validate({
  day,
  sku,
  qty,
  price,
  market,
  fee,
  shipping,
  ads,
}: Entry) {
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
}
export function calculate(events: readonly JournalEntry[]): Row[] {
  const ids = new Set<number>();
  const rows: Row[] = events
    .map(({ id, day, sku, qty, price, market, fee, shipping, ads }) => {
      if (!Number.isSafeInteger(id) || id < 1 || ids.has(id))
        throw Error("Некорректный номер операции");
      ids.add(id);
      const entry = { day, sku, qty, price, market, fee, shipping, ads };
      validate(entry);
      return {
        ...entry,
        id,
        amount: qty * price,
        expenses: fee + shipping + ads,
      };
    })
    .sort((a, b) =>
      a.day < b.day
        ? -1
        : a.day > b.day
          ? 1
          : Number(!!a.market) - Number(!!b.market) || a.id - b.id,
    );
  const lots: (Row & { left: number })[] = [];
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
export const sum = (
  rows: Row[],
  field:
    | "qty"
    | "amount"
    | "profit"
    | "cost"
    | "fee"
    | "shipping"
    | "ads"
    | "expenses",
) => rows.reduce((s, r) => s + (r[field] ?? 0), 0);
export function summarize(rows: Row[], f: Filter) {
  const history = rows.filter((r) => !f.sku || r.sku === f.sku);
  const all = history.filter((r) => !f.market || r.market === f.market);
  const journal = all.filter((r) => r.day >= f.from && r.day <= f.to);
  const sales = journal.filter((r) => r.market);
  const used = new Map<number, number>();
  for (const r of history)
    if (r.day <= f.to)
      for (const part of r.parts ?? [])
        used.set(part.id, (used.get(part.id) ?? 0) + part.used);
  const lots = history
    .filter((r) => !r.market && r.day <= f.to)
    .map((r) => ({
      ...r,
      qty: r.qty - (used.get(r.id) ?? 0),
      amount: (r.qty - (used.get(r.id) ?? 0)) * r.price,
    }))
    .filter((r) => r.qty > 0);
  const stock = lots.reduce((s, r) => s + r.qty * r.price, 0);
  const totals = {
    amount: sum(sales, "amount"),
    cost: sum(sales, "cost"),
    expenses: sum(sales, "expenses"),
    profit: sum(sales, "profit"),
    stock,
  };
  return { all, journal, sales, lots, totals, f };
}
export type Report = ReturnType<typeof summarize>;

export function previewOperation(
  events: readonly JournalEntry[],
  entry: Entry,
) {
  const f = { from: "0000-01-01", to: "9999-12-31", sku: "", market: "" };
  const before = summarize(calculate(events), f);
  const id = events.reduce((max, e) => Math.max(max, e.id), 0) + 1;
  const after = summarize(calculate([...events, { ...entry, id }]), f);
  const previous = new Map(before.sales.map((r) => [r.id, r]));
  const changes = after.sales.flatMap((r) => {
    const old = previous.get(r.id);
    if (!old || JSON.stringify(old.parts) === JSON.stringify(r.parts))
      return [];
    return [
      {
        id: r.id,
        day: r.day,
        market: r.market,
        beforeCost: old.cost!,
        afterCost: r.cost!,
        delta: r.profit! - old.profit!,
      },
    ];
  });
  return { before, after, changes };
}
