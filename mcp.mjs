import { McpServer } from "@modelcontextprotocol/server";
import { serveStdio } from "@modelcontextprotocol/server/stdio";
import { DatabaseSync } from "node:sqlite";
import { createHash } from "node:crypto";
import * as z from "zod/v4";
import {
  calculate,
  seed,
  summarize,
  previewOperation,
  sum,
} from "./shared/finance.ts";

const args = process.argv.slice(2);
if (
  args.length &&
  (args.length !== 2 ||
    args[0] !== "--database" ||
    !args[1] ||
    args[1] === ":memory:")
) {
  console.error(
    "Использование: node mcp.mjs [--database ПУТЬ_К_СУЩЕСТВУЮЩЕЙ_SQLITE]",
  );
  process.exit(2);
}
const db = args.length ? new DatabaseSync(args[1], { readOnly: true }) : null;
const read = () =>
  calculate(
    db
      ? db.prepare("SELECT * FROM events").all()
      : seed.map((r, i) => ({ ...r, id: i + 1 })),
  );
const version = (rows) =>
  createHash("sha256").update(JSON.stringify(rows)).digest("hex");
const result = (data) => ({
  content: [{ type: "text", text: JSON.stringify(data) }],
  structuredContent: data,
});
const safe = (fn) => async (input) => {
  try {
    return result(fn(input));
  } catch (e) {
    return {
      isError: true,
      content: [
        {
          type: "text",
          text: e instanceof Error ? e.message : "Ошибка расчёта",
        },
      ],
    };
  }
};
const date = z.iso.date().describe("Дата YYYY-MM-DD");
const filterFields = {
  from: date.optional(),
  to: date.optional(),
  sku: z.enum(["А", "Б"]).optional(),
  market: z.enum(["Ozon", "WB"]).optional(),
};
const filter = (p) => {
  const f = {
    from: p.from ?? "0001-01-01",
    to: p.to ?? "9999-12-31",
    sku: p.sku ?? "",
    market: p.market ?? "",
  };
  if (f.from > f.to) throw Error("Начало периода позже окончания");
  return f;
};
const rubles = z.number().int().min(0).max(1e7);
const operation = z.strictObject({
  type: z
    .enum(["receipt", "sale"])
    .optional()
    .describe(
      "receipt — поступление, sale — продажа. По умолчанию определяется площадкой.",
    ),
  day: date,
  sku: z.enum(["А", "Б"]).describe("Товар, кириллица"),
  qty: z.number().int().min(1).max(100000).describe("Количество в штуках"),
  price: rubles.describe("Цена одной единицы в рублях"),
  market: z
    .enum(["", "Ozon", "WB"])
    .default("")
    .describe("Для продажи обязательна площадка, для поступления пропустите"),
  fee: rubles.default(0).describe("Комиссия за всю продажу, ₽"),
  shipping: rubles.default(0).describe("Логистика за всю продажу, ₽"),
  ads: rubles.default(0).describe("Реклама за всю продажу, ₽"),
});
const readonly = {
  readOnlyHint: true,
  destructiveHint: false,
  openWorldHint: false,
};
function createServer() {
  const server = new McpServer({ name: "expim-finance", version: "1.0.0" });
  server.registerTool(
    "get_report",
    {
      description:
        "Финансовый отчёт за период. Склад общий для площадок, на конец периода.",
      inputSchema: z.object(filterFields).strict(),
      annotations: readonly,
    },
    safe((p) => {
      const rows = read(),
        r = summarize(rows, filter(p));
      return {
        version: version(rows),
        filter: r.f,
        totals: r.totals,
        expenses: {
          fee: sum(r.sales, "fee"),
          shipping: sum(r.sales, "shipping"),
          ads: sum(r.sales, "ads"),
        },
        lots: r.lots,
        salesCount: r.sales.length,
      };
    }),
  );
  server.registerTool(
    "list_operations",
    {
      description:
        "Операции журнала по фильтрам и страницам. offset начинается с 0.",
      inputSchema: z
        .object({
          ...filterFields,
          offset: z.number().int().min(0).default(0),
          limit: z.number().int().min(1).max(100).default(25),
        })
        .strict(),
      annotations: readonly,
    },
    safe((p) => {
      const rows = read(),
        r = summarize(rows, filter(p));
      return {
        version: version(rows),
        filter: r.f,
        total: r.journal.length,
        offset: p.offset,
        limit: p.limit,
        operations: r.journal.slice(p.offset, p.offset + p.limit),
      };
    }),
  );
  server.registerTool(
    "explain_sale",
    {
      description:
        "Расшифровать продажу по ID, включая FIFO-партии, расходы и прибыль.",
      inputSchema: z.object({ id: z.number().int().positive() }).strict(),
      annotations: readonly,
    },
    safe(({ id }) => {
      const rows = read(),
        sale = rows.find((r) => r.id === id && r.market);
      if (!sale) throw Error("Продажа не найдена");
      return { version: version(rows), sale };
    }),
  );
  server.registerTool(
    "preview_operation",
    {
      description:
        'Рассчитать последствия поступления или продажи для всего журнала без сохранения. Пример поступления: {"operation":{"type":"receipt","day":"2026-12-02","sku":"А","qty":2,"price":700}}',
      inputSchema: z.object({ operation }).strict(),
      annotations: readonly,
    },
    safe(({ operation: { type, ...operation } }) => {
      if (type && (type === "sale") !== Boolean(operation.market))
        throw Error("Укажите площадку только для продажи");
      const rows = read(),
        p = previewOperation(rows, operation);
      return {
        version: version(rows),
        before: { totals: p.before.totals },
        after: { totals: p.after.totals },
        changes: p.changes,
      };
    }),
  );
  return server;
}
await serveStdio(createServer);
