import { useState } from "react";
import { series, shiftDay } from "../../shared/periods.mjs";
import { date, getChannelStyle, money, pct, sum, type Report, type Row } from "./model";
import { Breakdown } from "./Panels";
function axis(n: number) {
  const unit = Math.abs(n) >= 1e6 ? 1e6 : Math.abs(n) >= 1000 ? 1000 : 1;
  return (
    (n / unit).toLocaleString("ru-RU", { maximumFractionDigits: 1 }) +
    (unit === 1e6 ? "м" : unit === 1000 ? "к" : "")
  );
}
export function Trend({ report, demo }: { report: Report; demo: boolean }) {
  const [metric, setMetric] = useState("profit"),
    [acc, setAcc] = useState(true),
    [compare, toggle] = useState(true),
    [point, setPoint] = useState<number>();
  const { all, f } = report;
  const data = series(
    all,
    f.from,
    f.to,
    metric,
    acc,
    demo ? "2026-10-01" : "2026-12-01",
    demo ? "2026-12-31" : "2026-12-07",
  );
  if (!data) return <p>Выберите период до 366 дней</p>;
  const now: number[] = data.current,
    prev: number[] | null = compare ? data.previous : null;
  const values = now.concat(prev || []),
    low = Math.min(0, ...values),
    high = Math.max(1, ...values);
  const x = (i: number) =>
    now.length === 1 ? 290 : 44 + (i * 488) / (now.length - 1);
  const y = (n: number) => 144 - ((n - low) * 120) / (high - low);
  const points = (a: number[]) => a.map((n, i) => x(i) + "," + y(n)).join(" ");
  const index = Math.min(point ?? now.length - 1, now.length - 1);
  return (
    <>
      <div className="line">
        <h2>{acc ? "Накоплено по дням" : "По дням продаж"}</h2>
        <select
          aria-label="Показатель"
          value={metric}
          onChange={(e) => setMetric(e.target.value)}
        >
          <option value="profit">Прибыль</option>
          <option value="amount">Выручка</option>
        </select>
      </div>
      <div className="line my-3">
        <button className="link" onClick={() => setAcc(!acc)}>
          {acc ? "По дням" : "Нарастающим итогом"} ⇄
        </button>
        {data.previous ? (
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={compare}
              onChange={() => toggle(!compare)}
            />
            {date(data.before).slice(0, 5)} –{" "}
            {date(shiftDay(f.from, -1)).slice(0, 5)} · пунктир
          </label>
        ) : (
          <small>Нет полного периода для сравнения</small>
        )}
      </div>
      <div className="relative">
        <svg
          viewBox="0 0 564 175"
          className="w-full text-[13px] fill-slate-500"
          aria-label="Динамика в рублях"
        >
          <defs>
            <linearGradient id="wash" x2="0" y2="1">
              <stop stopColor="#3173cb" stopOpacity=".16" />
              <stop offset="1" stopColor="#3173cb" stopOpacity="0" />
            </linearGradient>
          </defs>
          {[0, 0.5, 1].map((t) => (
            <g key={t}>
              <text y={148 - 120 * t}>{axis(low + (high - low) * t)}</text>
              <path
                d={"M44 " + (144 - 120 * t) + "H532"}
                stroke="#dce4ec"
                strokeDasharray="3 4"
              />
            </g>
          ))}
          {[
            ...new Set(
              [0, 0.25, 0.5, 0.75, 1].map((t) =>
                Math.round(t * (now.length - 1)),
              ),
            ),
          ].map((i) => (
            <text key={i} x={x(i)} y="169" textAnchor="middle">
              {date(shiftDay(f.from, i)).slice(0, 5)}
            </text>
          ))}
          <polygon
            fill="url(#wash)"
            points={
              points(now) +
              " " +
              x(now.length - 1) +
              "," +
              y(0) +
              " " +
              x(0) +
              "," +
              y(0)
            }
          />
          {prev && (
            <polyline
              stroke="#8397ae"
              strokeWidth="2"
              fill="none"
              strokeDasharray="6 5"
              points={points(prev)}
            />
          )}
          <polyline
            stroke="#205fb7"
            strokeWidth="3"
            strokeLinejoin="round"
            fill="none"
            points={points(now)}
          />
          <line stroke="#8ba9c9" x1={x(index)} x2={x(index)} y1="15" y2="145" />
          <circle
            cx={x(index)}
            cy={y(now[index])}
            r="5"
            stroke="white"
            strokeWidth="2"
            fill="#205fb7"
          />
        </svg>
        <input
          aria-label="День графика"
          aria-valuetext={
            date(shiftDay(f.from, index)) + " " + money(now[index])
          }
          className="absolute inset-y-0 left-[7.8%] w-[86.5%] opacity-0 cursor-crosshair focus-visible:opacity-30"
          type="range"
          min="0"
          max={now.length - 1}
          value={index}
          onChange={(e) => setPoint(+e.target.value)}
          onPointerMove={(e) => {
            if (e.pointerType === "mouse")
              setPoint(
                Math.max(
                  0,
                  Math.round(
                    (e.nativeEvent.offsetX / e.currentTarget.clientWidth) *
                      (now.length - 1),
                  ),
                ),
              );
          }}
          onPointerLeave={() => setPoint(undefined)}
        />
      </div>
      <div className="line text-xs mt-3">
        <b className="text-brand">
          {date(shiftDay(f.from, index)).slice(0, 5)} · {money(now[index])}
        </b>
        {prev && (
          <>
            <span>
              {date(shiftDay(data.before, index)).slice(0, 5)} ·{" "}
              {money(prev[index])}
            </span>
            <b>
              Δ {now[index] > prev[index] ? "+" : ""}
              {money(now[index] - prev[index])}
            </b>
          </>
        )}
      </div>
    </>
  );
}
export function Mix({
  report,
  flat = false,
}: {
  report: Report;
  flat?: boolean;
}) {
  const [split, setSplit] = useState(false);
  const { sales, totals: t } = report;
  const costs = flat || split,
    base = costs ? t.expenses : t.amount;
  const parts: [string, number, string][] = costs
    ? [
        ["Комиссия", sum(sales, "fee"), "#2768c0"],
        ["Логистика", sum(sales, "shipping"), "#00a496"],
        ["Реклама", sum(sales, "ads"), "#e5a545"],
      ]
    : [
        ["Себестоимость", t.cost, "#2667ab"],
        ["Расходы", t.expenses, "#e6a544"],
        ["Прибыль", t.profit, "#008776"],
      ];
  const a = (100 * parts[0][1]) / base,
    b = a + (100 * parts[1][1]) / base;
  return (
    <>
      <h2>
        {flat
          ? "Состав расходов · " + money(base)
          : costs
            ? "Расходы площадок"
            : "Распределение выручки"}
      </h2>
      <div className="flex gap-4 mt-4 items-center flex-wrap">
        {!flat && base > 0 && (costs || t.profit >= 0) && (
          <div
            className="ring"
            style={{
              background: `conic-gradient(${parts[0][2]} 0 ${a}%,${parts[1][2]} 0 ${b}%,${parts[2][2]} 0)`,
            }}
          >
            <div>
              <small>{costs ? "Расходы" : "Выручка"}</small>
              <b>{money(base)}</b>
            </div>
          </div>
        )}
        <div className="min-w-[220px] flex-1">
          {parts.map(([k, n, c]) => (
            <div
              key={k}
              className="flex gap-2 items-center py-3 border-b last:border-none border-slate-200 text-[13px]"
            >
              <i className="size-2 rounded-xs" style={{ background: c }} />
              <span className="flex-1">{k}</span>
              <b>{money(n)}</b>
              <small className="text-right w-14">{pct(n, base)}</small>
            </div>
          ))}
        </div>
      </div>
      {!flat && (t.expenses > 0 || split) && (
        <button className="link mt-3" onClick={() => setSplit(!split)}>
          {split ? "← К выручке" : "Разобрать расходы →"}
        </button>
      )}
    </>
  );
}
export function Rates({ sales }: { sales: Row[] }) {
  return (
    <>
      <h2>Доля расходов в выручке</h2>
      {["Ozon", "WB"].map((k) => {
        const a = sales.filter((r) => r.market === k),
          e = sum(a, "expenses"),
          r = sum(a, "amount"),
          style = getChannelStyle(k);
        return (
          <div key={k} className="flex items-center gap-3 mt-5">
            <b className="w-12" style={{ color: style.text }}>
              {style.label}
            </b>
            <div className="h-2 flex-1 bg-slate-100 rounded-full overflow-hidden">
              <div
                className="h-full rounded-full"
                style={{
                  width: (r ? Math.min(100, (e / r) * 100) : 0) + "%",
                  background: style.bar,
                }}
              />
            </div>
            <b className="w-16 text-right">{pct(e, r)}</b>
          </div>
        );
      })}
    </>
  );
}
export function Compare({
  sales,
  by,
  select,
}: {
  sales: Row[];
  by: "market" | "sku";
  select: (k: string) => void;
}) {
  const product = by === "sku";
  const groups = [...new Set(sales.map((r) => r[by]))].map((k) => {
    const a = sales.filter((r) => r[by] === k);
    return {
      k,
      rev: sum(a, "amount"),
      p: sum(a, "profit"),
      e: sum(a, "expenses"),
    };
  });
  const max = Math.max(1, ...groups.map((g) => Math.abs(g.p)));
  return (
    <>
      <h2>{product ? "Прибыль по товарам" : "Расходы площадок"}</h2>
      <div className="overflow-auto">
        <table>
          <thead>
            <tr>
              {[
                product ? "Товар" : "Канал",
                "Выручка",
                "Расходы",
                "Прибыль",
                product ? "Маржа" : "% затрат",
              ].map((n) => (
                <th key={n}>{n}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {groups.map(({ k, rev, p, e }) => (
              <tr key={k}>
                <th>
                  <button className="link" onClick={() => select(k)}>
                    {product ? "Товар " : ""}
                    {k} ↘
                  </button>
                </th>
                <td>{money(rev)}</td>
                <td>{money(e)}</td>
                <td className="relative font-semibold">
                  {money(p)}
                  <i
                    className="absolute bottom-1 right-0 h-0.5"
                    style={{
                      background: p < 0 ? "#ab4221" : "#008776",
                      width: (Math.abs(p) * 100) / max + "%",
                    }}
                  />
                </td>
                <td>{pct(product ? p : e, rev)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!groups.length && <p>Нет продаж</p>}
    </>
  );
}
export function Journal({
  rows,
  focus,
  clear,
  tourStep,
}: {
  rows: Row[];
  tourStep?: number | null;
  focus: string;
  clear: () => void;
}) {
  const [q, query] = useState(""),
    [type, filter] = useState(""),
    [sort, order] = useState("new");
  const list = rows
    .filter(
      (r) =>
        (!focus || (r.market && [r.sku, r.market].includes(focus))) &&
        (!type || (type === "sale") === !!r.market) &&
        (
          "№" +
          r.id +
          " " +
          date(r.day) +
          " товар " +
          r.sku +
          " " +
          (r.market || "поступление")
        )
          .toLowerCase()
          .includes(q.trim().toLowerCase()),
    )
    .sort((a, b) =>
      sort === "amount"
        ? b.amount - a.amount
        : (sort === "new" ? -1 : 1) *
          (a.day.localeCompare(b.day) || a.id - b.id),
    );
  return (
    <section id="log" className="tile" data-tour="journal">
      <div className="line">
        <h2>Операции · {list.length}</h2>
        {focus ? (
          <button onClick={clear}>{focus} ×</button>
        ) : (
          <small>Откройте строку для расчёта</small>
        )}
      </div>
      <div className="flex gap-2 flex-wrap my-4">
        <input
          className="flex-1 min-w-48"
          type="search"
          aria-label="Поиск операций"
          placeholder="Дата, товар, площадка или №"
          value={q}
          onChange={(e) => query(e.target.value)}
        />
        <select
          aria-label="Тип операции"
          value={type}
          onChange={(e) => filter(e.target.value)}
        >
          <option value="">Все операции</option>
          <option value="sale">Продажи</option>
          <option value="buy">Поступления</option>
        </select>
        <select
          aria-label="Порядок"
          value={sort}
          onChange={(e) => order(e.target.value)}
        >
          <option value="new">Сначала новые</option>
          <option value="old">Сначала старые</option>
          <option value="amount">Сначала крупные</option>
        </select>
      </div>
      {list.map((r, i) => (
        <details
          key={r.id}
          open={tourStep === 1 ? r.id === 4 : !!focus && i === 0}
        >
          <summary>
            <span>
              {date(r.day)} <small>№{r.id}</small>
            </span>
            <b style={{ color: getChannelStyle(r.market).text }}>
              {getChannelStyle(r.market).label}
            </b>
            <span>Товар {r.sku}</span>
            <span>{r.qty} шт.</span>
            <span>{money(r.amount)}</span>
            <b>{r.market ? "Прибыль " + money(r.profit!) : "—"}</b>
          </summary>
          <Breakdown r={r} />
        </details>
      ))}
      {!list.length && (
        <p>Нет операций. Проверьте фильтры и поисковый запрос.</p>
      )}
    </section>
  );
}
