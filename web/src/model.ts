export type Dataset = "task" | "demo";
export * from "../../shared/finance.ts";
import type { Entry, Row } from "../../shared/finance.ts";
export const money = (n: number) => n.toLocaleString("ru-RU") + " ₽";
export const pct = (n: number, d: number) =>
  d
    ? ((100 * n) / d).toLocaleString("ru-RU", { maximumFractionDigits: 2 }) +
      "%"
    : "—";
export const date = (s: string) => s.split("-").reverse().join(".");
export const labels = {
  amount: "Выручка",
  cost: "Себестоимость",
  expenses: "Расходы площадок",
  profit: "Прибыль",
  stock: "В запасах",
};
export interface ChannelStyle {
  label: string;
  bar: string;
  text: string;
}
export const CHANNEL_STYLES: Record<"" | "Ozon" | "WB", ChannelStyle> = {
  Ozon: { label: "Ozon", bar: "#005BFF", text: "#0050DB" },
  WB: { label: "WB", bar: "#CB11AB", text: "#A30D89" },
  "": { label: "Приход", bar: "#047965", text: "#047965" },
};
export function getChannelStyle(market: string): ChannelStyle {
  if (market === "Ozon" || market === "WB") return CHANNEL_STYLES[market];
  return CHANNEL_STYLES[""];
}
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
