import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { X } from "lucide-react";
import {
  money,
  date,
  sum,
  previewOperation,
  labels,
  type Metric,
  type Entry,
  type Report,
  type Row,
} from "./model";
export function Modal({
  title,
  close,
  children,
  side = false,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
  side?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const backdrop = useRef(false);
  useLayoutEffect(() => {
    const node = ref.current!;
    const trigger = document.activeElement;
    node.showModal();
    return () => {
      node.close();
      if (trigger instanceof HTMLElement)
        trigger.focus({ preventScroll: true });
    };
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      className={side ? "drawer" : ""}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onPointerDown={(e) => (backdrop.current = e.target === e.currentTarget)}
      onClick={(e) => {
        if (backdrop.current && e.target === e.currentTarget) close();
      }}
    >
      <div className="p-6 min-h-full">
        <div className="line mb-5">
          <h2>{title}</h2>
          <button aria-label="Закрыть" onClick={close}>
            <X size={18} />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
export function Breakdown({ r }: { r: Row }) {
  return (
    <div className="bg-slate-50 p-4 leading-7 rounded-lg">
      №{r.id} · {r.qty} × {money(r.price)} = {money(r.amount)}
      {r.market && (
        <>
          <p>FIFO · сначала ранние партии</p>
          {r.parts?.map((p) => (
            <p key={p.id}>
              Партия №{p.id} от {date(p.day)} · {p.used} × {money(p.price)} ={" "}
              {money(p.used * p.price)}
            </p>
          ))}
          <p>
            Комиссия {money(r.fee)} · логистика {money(r.shipping)} · реклама{" "}
            {money(r.ads)}
          </p>
          <strong>
            Прибыль {money(r.amount)} − {money(r.cost!)} − {money(r.expenses)} ={" "}
            {money(r.profit!)}
          </strong>
        </>
      )}
    </div>
  );
}
export function Drawer({
  id,
  report,
  close,
}: {
  id: Metric;
  report: Report;
  close: () => void;
}) {
  const { sales, lots, totals: t, f } = report;
  const lines: [string, number][] =
    id === "expenses"
      ? [
          ["Комиссия", sum(sales, "fee")],
          ["Логистика", sum(sales, "shipping")],
          ["Реклама", sum(sales, "ads")],
        ]
      : [
          ["Выручка", t.amount],
          ["Себестоимость", -t.cost],
          ["Расходы", -t.expenses],
          ["Прибыль", t.profit],
        ];
  return (
    <Modal title={labels[id]} close={close} side>
      <small>
        {id === "stock" ? "Общий склад на " : date(f.from) + " — "}
        {date(f.to)}
      </small>
      <p className="text-3xl my-4 font-semibold">{money(t[id])}</p>
      {id === "stock" ? (
        <>
          <h2>Открытые партии</h2>
          {lots.map((r) => (
            <p className="line py-3" key={r.id}>
              {date(r.day)} · {r.sku} · {r.qty} × {money(r.price)}{" "}
              <b>{money(r.qty * r.price)}</b>
            </p>
          ))}
        </>
      ) : (
        <>
          {lines.map(([s, n]) => (
            <p className="line py-3 border-b border-slate-200" key={s}>
              {s}
              <b>{money(n)}</b>
            </p>
          ))}
          <h2 className="my-4">Продажи · {sales.length}</h2>
          {sales
            .slice()
            .reverse()
            .map((r) => (
              <details key={r.id}>
                <summary>
                  {date(r.day)} · {r.market} · {r.sku} · {money(r[id]!)}
                </summary>
                <Breakdown r={r} />
              </details>
            ))}
        </>
      )}
    </Modal>
  );
}
export function McpDialog({ close }: { close: () => void }) {
  const [copied, setCopied] = useState(false);
  const [tab, setTab] = useState<"json" | "toml">("json");
  const jsonConfig = JSON.stringify(
    {
      mcpServers: {
        expim: {
          command: "node",
          args: ["/ПУТЬ_К_РЕПО/expim/mcp.mjs"],
        },
      },
    },
    null,
    2,
  );
  const tomlConfig = [
    "[mcp_servers.expim]",
    'command = "node"',
    'args = ["/ПУТЬ_К_РЕПО/expim/mcp.mjs"]',
  ].join("\n");
  const config = tab === "json" ? jsonConfig : tomlConfig;
  const tools: [string, string][] = [
    ["get_report", "Сводка: выручка, FIFO, расходы, прибыль, остатки"],
    ["list_operations", "Журнал с фильтрами и пагинацией"],
    ["explain_sale", "Расшифровка продажи до партий и расходов"],
    ["preview_operation", "Предпросмотр эффекта без записи в БД"],
  ];
  async function copy() {
    try {
      await navigator.clipboard.writeText(config);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {}
  }
  return (
    <Modal title="MCP для ИИ-ассистентов" close={close}>
      <p className="mb-3 leading-relaxed">
        Локальный <b>read-only</b> stdio-сервер из репозитория (на этом домене
        <code> /mcp </code> не опубликован). Запись операций через ИИ отключена.
      </p>
      <div className="bg-slate-50 rounded-lg p-3 mb-4 text-[12px] space-y-1.5">
        {tools.map(([name, desc]) => (
          <div key={name} className="flex gap-2 items-baseline">
            <code className="font-semibold text-brand shrink-0">{name}</code>
            <span className="text-slate-600">— {desc}</span>
          </div>
        ))}
      </div>
      <div className="line mb-2">
        <div className="sets ml-0">
          <button
            type="button"
            aria-pressed={tab === "json"}
            onClick={() => (setTab("json"), setCopied(false))}
          >
            JSON · Cursor / Claude
          </button>
          <button
            type="button"
            aria-pressed={tab === "toml"}
            onClick={() => (setTab("toml"), setCopied(false))}
          >
            TOML · Codex CLI
          </button>
        </div>
        <button type="button" className="link text-[12px]" onClick={copy}>
          {copied ? "Скопировано" : "Копировать"}
        </button>
      </div>
      <pre className="bg-slate-900 text-slate-100 rounded-lg p-3 text-[12px] overflow-x-auto leading-relaxed">
        {config}
      </pre>
      <small className="block mt-3 leading-relaxed">
        Для чтения файла SQLite добавьте{" "}
        <code>&quot;--database&quot;, &quot;/путь/к/react-task.sqlite&quot;</code>
        . Удалённый HTTP/SSE-доступ с авторизацией — отдельный этап.
      </small>
    </Modal>
  );
}
export function Operation({
  day,
  rows,
  save,
  close,
  initial,
  embedded = false,
}: {
  day: string;
  rows: Row[];
  initial?: Entry;
  embedded?: boolean;
  save: (item: Entry) => Promise<void>;
  close: () => void;
}) {
  const [form, set] = useState<Entry>(
    initial ?? {
      day,
      sku: "А",
      qty: 1,
      market: "",
      price: 0,
      shipping: 0,
      fee: 0,
      ads: 0,
    },
  );
  const [error, setError] = useState("");
  const [busy, wait] = useState(false);
  const [priceEntered, setPriceEntered] = useState(!!initial);
  let preview: ReturnType<typeof previewOperation> | null = null;
  let previewError = "";
  try {
    if (!priceEntered) throw Error("Укажите цену, чтобы увидеть расчёт");
    preview = previewOperation(rows, form);
  } catch (e) {
    previewError = (e as Error).message;
  }
  const fields = {
    qty: "Количество, шт.",
    price: "Цена за шт., ₽",
    fee: "Комиссия, ₽",
    shipping: "Логистика, ₽",
    ads: "Реклама, ₽",
  };
  const content = (
    <form
      id={embedded ? "tour-operation" : undefined}
      onSubmit={async (e) => {
        e.preventDefault();
        if (!preview || busy) return;
        wait(true);
        try {
          await save(form);
          if (!embedded) close();
        } catch (err) {
          setError((err as Error).message);
          wait(false);
        }
      }}
    >
      <div className="grid grid-cols-2 gap-3">
        <label>
          Операция
          <select
            value={form.market}
            onChange={(e) =>
              set({
                ...form,
                market: e.target.value,
                ...(!e.target.value ? { fee: 0, shipping: 0, ads: 0 } : {}),
              })
            }
          >
            <option value="">Поступление</option>
            <option value="Ozon">Продажа · Ozon</option>
            <option value="WB">Продажа · WB</option>
          </select>
        </label>
        <label>
          Дата
          <input
            type="date"
            required
            value={form.day}
            onChange={(e) => set({ ...form, day: e.target.value })}
          />
        </label>
        <label>
          Товар
          <select
            value={form.sku}
            onChange={(e) => set({ ...form, sku: e.target.value })}
          >
            <option>А</option>
            <option>Б</option>
          </select>
        </label>
        {(Object.keys(fields) as (keyof typeof fields)[]).map(
          (k) =>
            (form.market || k === "qty" || k === "price") && (
              <label key={k}>
                {fields[k]}
                <input
                  type="number"
                  required
                  min={k === "qty" ? 1 : 0}
                  max={k === "qty" ? 100000 : 10000000}
                  value={k === "price" && !priceEntered ? "" : form[k]}
                  onChange={(e) => (
                    k === "price" && setPriceEntered(e.target.value !== ""),
                    set({ ...form, [k]: Number(e.target.value) })
                  )}
                />
              </label>
            ),
        )}
      </div>
      <p className="my-4 bg-slate-50 p-3">
        {form.market ? "Выручка" : "Сумма закупки"}{" "}
        {money(form.price * form.qty)}{" "}
        {form.market &&
          "· расходы " + money(form.shipping + form.fee + form.ads)}
      </p>
      <section className="bg-blue-50 rounded-lg p-3 my-3" aria-live="polite">
        <b>Предварительный расчёт · весь журнал</b>
        {preview ? (
          <>
            <p>
              Прибыль {money(preview.before.totals.profit)} →{" "}
              {money(preview.after.totals.profit)}
            </p>
            <p>
              В запасах {money(preview.before.totals.stock)} →{" "}
              {money(preview.after.totals.stock)}
            </p>
            {preview.changes.map((c) => (
              <p key={c.id}>
                {date(c.day)} · {c.market} · себестоимость {money(c.beforeCost)}{" "}
                → {money(c.afterCost)}
              </p>
            ))}
            {!preview.changes.length && (
              <p>Себестоимость существующих продаж не меняется.</p>
            )}
          </>
        ) : (
          <p>{previewError}</p>
        )}
      </section>
      <small>
        После записи пересчитаются последующие продажи и откроется весь период.
      </small>
      {error && (
        <p role="alert" className="text-red-700">
          {error}
        </p>
      )}
      {!embedded && (
        <button disabled={busy || !preview} className="primary mt-4">
          Сохранить и пересчитать
        </button>
      )}
    </form>
  );
  return embedded ? (
    content
  ) : (
    <Modal title="Новая операция" close={close}>
      {content}
    </Modal>
  );
}
