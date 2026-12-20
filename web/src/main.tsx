import { Tour } from "./Tour";
import { useEffect, useState, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import {
  ArrowUpRight,
  ArrowRightLeft,
  Box,
  ChartColumn,
  LayoutGrid,
  Plus,
  Plug,
  SlidersHorizontal,
} from "lucide-react";
import { Grid, base, restore, orderKey } from "./Layout";
import { Drawer, Operation, McpDialog, Modal } from "./Panels";
import { Journal, Compare, Mix, Rates, Trend } from "./Analytics";
import {
  request,
  labels,
  money,
  date,
  sum,
  summarize,
  seed,
  calculate,
  previewOperation,
  pct,
  type Metric,
  type Filter,
  type Entry,
  type Row,
  type Dataset,
} from "./model";
import "./theme.css";
function App() {
  const [dataset, choose] = useState<Dataset>(
    new URLSearchParams(location.search).get("data") === "demo"
      ? "demo"
      : "task",
  );
  const [rows, load] = useState<Row[]>([]),
    [error, fail] = useState(""),
    [notice, notify] = useState("");
  const [f, set] = useState<Filter>({ from: "", to: "", sku: "", market: "" });
  const [focus, select] = useState(""),
    [popup, open] = useState<Metric | "new" | "reset" | "mcp" | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const busy = loading || saving;
  const [edit, editing] = useState(false),
    [order, layout] = useState(restore);
  const [tourStep, setTourStep] = useState<number | null>(null);
  const [tourEntry, setTourEntry] = useState<Entry>({
    ...seed[0],
    day: "2026-12-02",
    qty: 2,
    price: 700,
  });
  const [active, nav] = useState("top");
  function cancel() {
    editing(false);
    layout(restore());
    notify("");
  }
  useEffect(() => {
    const esc = (e: KeyboardEvent) => {
      if (e.key === "Escape" && edit && !popup) cancel();
    };
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [edit, popup]);
  function filter(patch: Partial<Filter>) {
    set((prev) => ({ ...prev, ...patch }));
    select("");
    notify("");
  }
  function reset(data: Row[], recent = false) {
    filter({
      from: recent ? "2026-12-02" : data[0].day,
      to: data.at(-1)!.day,
      market: "",
      sku: "",
    });
  }
  useEffect(() => {
    let alive = true;
    setLoading(true);
    request(dataset)
      .then((data) => {
        if (alive) {
          load(data);
          reset(data, dataset === "demo");
        }
      })
      .catch((e) => {
        if (alive) fail(e.message);
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [dataset]);
  async function save(entry: Entry | "reset") {
    if (busy || tourStep !== null) throw Error("Дождитесь окончания операции");
    setSaving(true);
    try {
      const data = await request(dataset, entry);
      const delta = sum(data, "profit") - sum(rows, "profit");
      const changes = data
        .filter(
          (r) =>
            r.market &&
            rows.some((old) => old.id === r.id && old.cost !== r.cost),
        )
        .map(
          (r) =>
            date(r.day) +
            " · " +
            r.market +
            " " +
            money(rows.find((old) => old.id === r.id)!.cost!) +
            " → " +
            money(r.cost!),
        );
      load(data);
      reset(data, entry === "reset" && dataset === "demo");
      notify(
        entry === "reset"
          ? "Набор восстановлен"
          : "Прибыль за всё время " +
              (delta > 0 ? "+" : "") +
              money(delta) +
              (changes.length
                ? ". Изменение себестоимости: " +
                  changes.slice(0, 4).join(", ") +
                  (changes.length > 4 ? " …" : "")
                : ""),
      );
    } finally {
      setSaving(false);
    }
  }
  if (error)
    return (
      <p role="alert" className="p-8">
        Ошибка загрузки: {error}
      </p>
    );
  if (!rows.length) return <p className="p-8">Загрузка отчёта…</p>;
  const tourRows = calculate(seed.map((r, i) => ({ ...r, id: i + 1 })));
  const tourPreview = previewOperation(tourRows, tourEntry);
  const displayRows =
    tourStep === null ? rows : tourStep >= 3 ? tourPreview.after.all : tourRows;
  const displayFilter =
    tourStep === null
      ? f
      : {
          from: displayRows[0].day,
          to: displayRows.at(-1)!.day,
          sku: "",
          market: "",
        };
  const report = summarize(displayRows, displayFilter);
  const { sales, lots, totals: t } = report;
  const { from: visibleFrom, to: visibleTo } = displayFilter;
  const notes = {
    amount: sum(sales, "qty") + " шт. продано",
    cost: "Метод FIFO",
    expenses: pct(t.expenses, t.amount) + " от выручки",
    profit: "Маржинальность " + pct(t.profit, t.amount),
    stock: sum(lots, "qty") + " шт. на складе",
  };
  const stats: Record<string, ReactNode> = {};
  for (const id of Object.keys(labels) as Metric[]) {
    stats[id] = (
      <button className="stat" disabled={edit} onClick={() => open(id)}>
        <span className="line">
          {labels[id]}
          <ArrowUpRight size={15} />
        </span>
        <b
          key={t[id]}
          className={id === "profit" && t.profit < 0 ? "text-red-700" : ""}
        >
          {money(t[id])}
        </b>
        <small>{notes[id]}</small>
      </button>
    );
  }
  const drill = (k: string) => {
    select(k);
    nav("log");
    requestAnimationFrame(() =>
      document.getElementById("log")?.scrollIntoView(),
    );
  };
  const blocks = {
    trend: (
      <Trend report={report} demo={tourStep === null && dataset === "demo"} />
    ),
    distribution: <Mix report={report} />,
    products: <Compare sales={sales} by="sku" select={drill} />,
    channels: <Compare sales={sales} by="market" select={drill} />,
    rates: <Rates sales={sales} />,
    expensesBreakdown: <Mix report={report} flat />,
  };
  const valid =
    displayFilter.from &&
    displayFilter.to &&
    displayFilter.from <= displayFilter.to;
  const close = () => open(null);
  return (
    <>
      <nav>
        <a className="brand" href="#top" onClick={() => nav("top")}>
          <svg viewBox="0 0 34 32" width="32" height="32">
            <path
              fill="#73e0c3"
              d="M1 3h31l-6 7H1zm0 10h22l-6 7H1zm0 10h13l-6 7H1z"
            />
            <path d="M31 13v16H18z" fill="#fff" />
          </svg>
          EXPIM
        </a>
        <div className="navlinks">
          {[LayoutGrid, ChartColumn, Box, ArrowRightLeft].map((Icon, i) => {
            const id = ["top", "compare", "stock", "log"][i];
            return (
              <a
                key={id}
                href={"#" + id}
                aria-current={active === id ? "location" : undefined}
                onClick={() => nav(id)}
              >
                <Icon size={17} />
                {["Обзор", "Сравнение", "Склад", "Операции"][i]}
              </a>
            );
          })}
        </div>
        <div className="nav-bottom">
          <button className="mcp-btn" onClick={() => open("mcp")}>
            <Plug size={15} />
            MCP для ИИ
          </button>
          <button
            disabled={busy}
            className="reset"
            onClick={() => open("reset")}
          >
            Сбросить демо
          </button>
        </div>
        <span className="caption">Управленческий учёт</span>
      </nav>
      <main id="top" className={loading ? "opacity-75 transition-opacity" : ""}>
        <header className="line">
          <div className="mr-auto">
            <small>
              {date(visibleFrom)} — {date(visibleTo)}
            </small>
            <h1>Финансы и склад</h1>
          </div>
          {!edit && (
            <Tour
              step={tourStep}
              setStep={setTourStep}
              rows={tourRows}
              entry={tourEntry}
              apply={setTourEntry}
              result={tourPreview}
            />
          )}
          {!edit && (
            <button
              disabled={!valid}
              onClick={() => {
                editing(true);
                notify("");
              }}
            >
              <SlidersHorizontal size={16} />
              Настроить вид
            </button>
          )}
          <button
            disabled={busy}
            data-tour="new-operation"
            className="primary"
            onClick={() => open("new")}
          >
            <Plus size={16} />
            Новая операция
          </button>
        </header>
        <div className="filters" inert={tourStep !== null}>
          <div className="dates">
            <input
              aria-label="Начало периода"
              type="date"
              value={displayFilter.from}
              onChange={(e) => filter({ from: e.target.value })}
            />
            –
            <input
              aria-label="Конец периода"
              type="date"
              value={displayFilter.to}
              onChange={(e) => filter({ to: e.target.value })}
            />
          </div>
          <select
            aria-label="Товар"
            value={displayFilter.sku}
            onChange={(e) => filter({ sku: e.target.value })}
          >
            <option value="">Все товары</option>
            <option value="А">Товар А</option>
            <option value="Б">Товар Б</option>
          </select>
          <select
            aria-label="Площадка"
            value={displayFilter.market}
            onChange={(e) => filter({ market: e.target.value })}
          >
            <option value="">Все площадки</option>
            <option>Ozon</option>
            <option>WB</option>
          </select>
          <button className="link" onClick={() => reset(rows)}>
            Снять фильтры
          </button>
          <div className="sets">
            {(["task", "demo"] as Dataset[]).map((d) => (
              <button
                key={d}
                disabled={saving}
                aria-pressed={(tourStep === null ? dataset : "task") === d}
                onClick={() => {
                  if (d !== dataset) {
                    setLoading(true);
                    choose(d);
                    history.replaceState(null, "", "?data=" + d);
                  }
                }}
              >
                {d === "task" ? "Из задания" : "Синтетические · 3 мес."}
              </button>
            ))}
          </div>
        </div>
        {edit && (
          <div className="line bg-blue-50 p-3 sticky top-0 z-10 shadow-sm rounded-lg">
            <span className="mr-auto">
              Перетащите карточку за ручку или используйте стрелки
            </span>
            <button onClick={() => layout(base)}>По умолчанию</button>
            <button onClick={cancel}>Отмена</button>
            <button
              className="primary"
              onClick={() => {
                try {
                  localStorage.setItem(orderKey, JSON.stringify(order));
                  editing(false);
                  notify("Порядок сохранён в этом браузере");
                } catch {
                  notify(
                    "Не удалось сохранить порядок. Разрешите локальное хранение в браузере.",
                  );
                }
              }}
            >
              Сохранить
            </button>
          </div>
        )}
        {notice && (
          <p role="status" className="bg-teal-50 p-3 text-teal-900">
            {notice}
          </p>
        )}
        {!valid ? (
          <p>Укажите начало и конец периода в хронологическом порядке.</p>
        ) : (
          <>
            <Grid
              tiles={stats}
              kind="stats"
              ids={order.stats}
              change={(stats) => layout({ ...order, stats })}
              edit={edit}
            />
            <Grid
              tiles={blocks}
              kind="blocks"
              ids={order.blocks}
              change={(blocks) => layout({ ...order, blocks })}
              edit={edit}
            />
            <section
              id="stock"
              className="tile grid grid-cols-2 md:grid-cols-4 gap-4"
            >
              <div>
                <h2>Общий склад</h2>
                <small>На {date(visibleTo)} · по закупке</small>
              </div>
              {["А", "Б"]
                .filter((k) => !displayFilter.sku || k === displayFilter.sku)
                .map((k) => {
                  const batch = lots.filter((r) => r.sku === k);
                  return (
                    <div key={k}>
                      Товар {k} · {sum(batch, "qty")} шт.
                      <b className="block text-xl">
                        {money(batch.reduce((s, r) => s + r.qty * r.price, 0))}
                      </b>
                    </div>
                  );
                })}
              <div>
                Всего<b className="block text-xl">{money(t.stock)}</b>
              </div>
            </section>
            <Journal
              key={focus + dataset + (tourStep === null ? "work" : "tour")}
              rows={report.journal}
              tourStep={tourStep}
              focus={tourStep === null ? focus : ""}
              clear={() => select("")}
            />
          </>
        )}
        <footer>
          {import.meta.env.PROD &&
            "В публичном демо данные временные и могут сброситься при перезапуске сервиса. "}
          Общий склад · без налогов и общехозяйственных расходов
        </footer>
      </main>
      {popup === "new" ? (
        <Operation
          day={rows.at(-1)!.day}
          rows={rows}
          save={save}
          close={close}
        />
      ) : popup === "mcp" ? (
        <McpDialog close={close} />
      ) : popup === "reset" ? (
        <Modal title="Сбросить демо?" close={close}>
          <p>Добавленные операции текущего набора будут удалены.</p>
          <div className="flex justify-end gap-3 mt-4">
            <button onClick={close}>Отмена</button>
            <button
              className="primary"
              onClick={() => {
                close();
                save("reset").catch((e) => notify(e.message));
              }}
            >
              Сбросить
            </button>
          </div>
        </Modal>
      ) : popup ? (
        <Drawer id={popup} report={report} close={close} />
      ) : null}
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
