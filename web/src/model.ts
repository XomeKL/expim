export type Dataset = "task" | "demo";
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
export const money = (n: number) => n.toLocaleString("ru-RU") + " ₽";
export const pct = (n: number, d: number) =>
  d
    ? ((100 * n) / d).toLocaleString("ru-RU", { maximumFractionDigits: 2 }) +
      "%"
    : "—";
export const date = (s: string) => s.split("-").reverse().join(".");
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
    .map((r) => ({ ...r, qty: r.qty - (used.get(r.id) ?? 0) }))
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
export const labels = {
  amount: "Выручка",
  cost: "Себестоимость",
  expenses: "Расходы площадок",
  profit: "Прибыль",
  stock: "В запасах",
};
export async function request(
  dataset: Dataset,
  entry?: Entry | "reset",
): Promise<Row[]> {
  const res = await fetch(
    "/api/" + dataset + (entry === "reset" ? "/reset" : ""),
    entry
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(entry),
        }
      : {},
  );
  const data = await res.json();
  if (!res.ok) throw Error(data.error || "Ошибка загрузки");
  return data;
}
