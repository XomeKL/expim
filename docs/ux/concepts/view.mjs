import { seed, calculate } from "./model.mjs";
import { demo } from "./periods.mjs";
import { mount, decorate } from "./detail.mjs";
const params = new URLSearchParams(location.search);
const pro = params.get("v") === "detail";
const extended = pro && params.get("data") !== "task";
const initial = extended ? demo() : seed;
const key = pro
  ? "expim.detail." + (extended ? "demo" : "task")
  : "expim.concepts.1";
import { setup, arrange } from "./layout.mjs";
const variant = new URLSearchParams(location.search).get("v");
const studio = pro || !variant || variant === "studio";
const v = studio
  ? "plus"
  : ["a", "b", "c", "plus"].includes(variant)
    ? variant
    : "a";
const plus = v === "plus";
document.body.className = plus ? "c plus" : v;
if (studio) {
  document.body.classList.add("studio");
  setup();
}
const path = [
  "M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z",
  "M3 20V10h4v10z M10 20V4h4v16z M17 20v-7h4v7z",
  "M3 7l9-5 9 5v10l-9 5-9-5z M3 7l9 5 9-5 M12 12v10",
  "M3 7h17m-5-5 5 5-5 5 M21 17H4l5 5m-5-5 5-5",
];
const $ = (id) => document.getElementById(id),
  money = (n) => n.toLocaleString("ru-RU") + " ₽",
  pct = (n, d) =>
    d
      ? ((100 * n) / d).toLocaleString("ru-RU", {
          maximumFractionDigits: 2,
        }) + "%"
      : "—",
  date = (s) => s.split("-").reverse().join(".");
const sum = (a, k) => a.reduce((s, r) => s + r[k], 0);
let rows = [];
const title = {
  a: "Финансовый обзор",
  b: "Обзор продаж",
  c: "Управленческий отчёт",
  plus: "Финансы и склад",
}[v];
document.title = "EXPIM · " + title;
$("title").textContent = title;
document
  .querySelector('[href="?v=' + v + '"]')
  .setAttribute("aria-current", "page");
$("navlinks").innerHTML = ["Обзор", "Сравнение", "Склад", "Операции"]
  .map(
    (s, i) =>
      `<a href="#${["top", "compare", "stock", "log"][i]}"><svg viewBox="0 0 24 24"><path d="${path[i]}"/></svg>${s}</a>`,
  )
  .join("");
const highlight = () =>
  document
    .querySelectorAll("#navlinks a")
    .forEach((a) =>
      a.classList.toggle("active", a.hash === (location.hash || "#top")),
    );
window.addEventListener("hashchange", highlight);
highlight();
const ids = ["start", "end", "goods", "market"];
let items,
  focus = "",
  metric = "profit";
function restore() {
  const state = JSON.parse(localStorage.getItem(key) || "{}");
  items = state.items || initial;
  rows = calculate(items);
  ids.forEach(
    (id, i) =>
      ($(id).value =
        state.filters?.[i] ??
        [extended ? "2026-12-02" : rows[0].day, rows.at(-1).day, "", ""][i]),
  );
  draw();
}
function persist() {
  localStorage.setItem(
    key,
    JSON.stringify({ items, filters: ids.map((id) => $(id).value) }),
  );
}
function card(label, value, note) {
  return `<div class="kpi"><span>${label}</span><b>${value}</b><small>${note}</small></div>`;
}
function graph(sales) {
  const days = [...new Set(sales.map((r) => r.day))];
  if (!days.length) return "<p>Нет продаж за период</p>";
  let acc = 0;
  const values = days.map(
    (day) =>
      (acc += sum(
        sales.filter((r) => r.day === day),
        metric,
      )),
  );
  const low = Math.min(0, ...values),
    high = Math.max(1, ...values);
  const x = (i) => 36 + (514 * (i + 1)) / days.length,
    y = (n) => 137 - (109 * (n - low)) / (high - low);
  const line =
    `M36 ${y(0)} ` + values.map((n, i) => `L${x(i)} ${y(n)}`).join(" ");
  return `<svg class="graph" viewBox="0 0 600 170" role="img" aria-label="Сумма нарастающим итогом"><defs><linearGradient id="tint" x2="0" y2="1"><stop stop-color="#6554fa" stop-opacity=".24"/><stop offset="1" stop-color="#6554fa" stop-opacity="0"/></linearGradient></defs>
 ${[28, 64, 100, 137].map((p) => `<path d="M36 ${p}h530" stroke="#dedfee" stroke-dasharray="4 4"/>`).join("")}
 <path d="${line} L550 ${y(0)} Z" fill="url(#tint)"/><path d="${line}" stroke="#5946eb" fill="none" stroke-width="3"/>
 ${values.map((n, i) => `<circle cx="${x(i)}" cy="${y(n)}" r="5" stroke="#5946eb" stroke-width="3" fill="white"><title>${date(days[i])} · ${money(n)}</title></circle>${i % Math.ceil(days.length / 5) === 0 ? `<text x="${x(i)}" y="${y(n) - 13}">${money(n)}</text><text x="${x(i)}" y="160" fill="#676980">${date(days[i]).slice(0, 5)}</text>` : ""}`).join("")}</svg>`;
}
function compare(list, k, heading) {
  const keys = [...new Set(list.map((r) => r[k]))];
  return `<section><h2>${heading}</h2><div class="scroll"><table><thead><tr><th>${k === "sku" ? "Товар" : "Канал"}</th><th>Выручка</th><th>Расходы</th><th>Прибыль</th><th>${k === "sku" ? "Маржа" : "% затрат"}</th></tr></thead><tbody>${keys
    .map((name) => {
      const a = list.filter((r) => r[k] === name),
        rev = sum(a, "amount"),
        p = sum(a, "profit"),
        e = sum(a, "expenses");
      return `<tr><th><button data-focus="${name}">${k === "sku" ? "Товар " : ""}${name} ↘</button></th><td>${money(rev)}</td><td>${money(e)}</td><td><strong>${money(p)}</strong></td><td>${pct(k === "sku" ? p : e, rev)}</td></tr>`;
    })
    .join(
      "",
    )}</tbody></table></div>${keys.length ? "" : "<p>Нет продаж</p>"}</section>`;
}
function draw() {
  const from = $("start").value,
    to = $("end").value,
    m = $("market").value,
    g = $("goods").value;
  if (from && to && from > to) {
    $("out").textContent = "Начало периода позже окончания.";
    return;
  }
  const history = rows.filter(
    (r) => (!to || r.day <= to) && (!g || r.sku === g),
  );
  const journal = history.filter(
    (r) => r.day >= from && (!m || r.market === m),
  );
  const sales = journal.filter((r) => r.market);
  const rev = sum(sales, "amount"),
    cost = sum(sales, "cost"),
    exp = sum(sales, "expenses"),
    profit = rev - cost - exp;
  const stock = ["А", "Б"]
    .filter((k) => !g || k === g)
    .map((k) => {
      const a = history.filter((r) => r.sku === k),
        incoming = a.filter((r) => !r.market),
        sold = a.filter((r) => r.market);
      return {
        k,
        qty: sum(incoming, "qty") - sum(sold, "qty"),
        value: sum(incoming, "amount") - sum(sold, "cost"),
      };
    });
  const until = to || rows.at(-1).day;
  $("range").textContent =
    (from ? date(from) : "С начала учёта") + " — " + date(until);
  const value = sum(stock, "value");
  const total = card(
    "Прибыль",
    money(profit),
    "Маржинальность " + pct(profit, rev),
  );
  const revenue = card(
    "Выручка",
    money(rev),
    sum(sales, "qty") + " шт. продано",
  );
  const fees = card(
    "Расходы площадок",
    money(exp),
    pct(exp, rev) + " от выручки",
  );
  const costCard = card("Себестоимость", money(cost), "Метод FIFO");
  const balance = card(
    "В запасах",
    money(value),
    sum(stock, "qty") + " шт. на складе",
  );
  const detail = (parts, base) =>
    parts
      .map(
        ([name, n, color]) =>
          `<div class="part"><i style="background:${color}"></i><span>${name}</span><b>${money(n)}</b><small>${pct(n, base)}</small></div>`,
      )
      .join("");
  const distribution = [
    ["Себестоимость", cost, "#216551"],
    ["Расходы", exp, "#dc9e53"],
    ["Прибыль", profit, "#b3d675"],
  ];
  if (v === "b")
    distribution.forEach(
      (p, i) => (p[2] = ["#5946eb", "#f0925f", "#52bcb3"][i]),
    );
  if (plus)
    distribution.forEach(
      (p, i) => (p[2] = ["#2667ab", "#e6a544", "#008776"][i]),
    );
  const split = [
    ["Комиссия", sum(sales, "fee"), "#2768c0"],
    ["Логистика", sum(sales, "shipping"), "#00a496"],
    ["Реклама", sum(sales, "ads"), "#e5a545"],
  ];
  const comparison = `<div id="compare" class="pair">${compare(sales, "sku", "Прибыль по товарам")}${compare(sales, "market", "Расходы площадок")}</div>`;
  const inventory = `<section id="stock"><div><h2>Общий склад</h2><small>На ${date(until)} · по закупке</small></div>${stock.map((s) => `<div>Товар ${s.k} · ${s.qty} шт.<b>${money(s.value)}</b></div>`).join("")}<div>Всего<b>${money(value)}</b></div></section>`;
  const log = journal.filter(
    (r) => !focus || (r.market && [r.sku, r.market].includes(focus)),
  );
  const journalView = `<section id="log"><div class="line"><h2>Операции <small>${log.length}</small></h2>${focus ? `<button id="clear">Продажи · ${focus} ×</button>` : "<small>Откройте строку для расчёта</small>"}</div>
 ${
   log
     .slice()
     .reverse()
     .map(
       (
         r,
       ) => `<details><summary><span>${date(r.day)}</span><span class="tag ${r.market}">${r.market || "Приход"}</span><span>Товар ${r.sku}</span><span>${r.qty} шт.</span><span>${money(r.amount)}</span><strong>${r.market ? "Прибыль " + money(r.profit) : "—"}</strong></summary>
 <article>${r.market ? "Продажа" : "Приход"} №${r.id} · ${r.qty} × ${money(r.price)} = ${money(r.amount)}
 ${r.market ? `<br><b>FIFO · сначала самые ранние партии</b>${r.parts.map((p) => `<br>Партия №${p.id} от ${date(p.day)} · ${p.used} × ${money(p.price)}`).join("")}<br>Комиссия ${money(r.fee)} · логистика ${money(r.shipping)} · реклама ${money(r.ads)}<br><b>Прибыль = ${money(r.amount)} − ${money(r.cost)} − ${money(r.expenses)} = ${money(r.profit)}</b>` : ""}</article></details>`,
     )
     .join("") || "<p>Нет операций</p>"
 }</section>`;
  const ring =
    rev && profit >= 0
      ? `<div class="ring" style="background:conic-gradient(${distribution[0][2]} 0 ${(100 * cost) / rev}%,${distribution[1][2]} 0 ${(100 * (cost + exp)) / rev}%,${distribution[2][2]} 0)"><div><small>Выручка</small><b>${money(rev)}</b></div></div>`
      : "";
  const a = `<div class="hero"><section class="forest">${total}<div class="rule"></div><div class="line">Выручка <b>${money(rev)}</b></div><div class="line">Себестоимость и расходы <b>${money(cost + exp)}</b></div></section><section><h2>Распределение выручки</h2><div class="mix">${ring}<div>${detail(distribution, rev)}</div></div></section></div>`;
  const chart = `<section><div class="line"><h2>Накоплено по дням продаж</h2><select id="metric" aria-label="Показатель"><option value="profit">Прибыль</option><option value="amount">Выручка</option></select></div>${graph(sales)}</section>`;
  const b = `<section class="strip">${total + revenue + fees + balance}</section><div class="hero">${chart}<section><h2>Распределение выручки</h2><div class="bar">${profit >= 0 ? distribution.map(([, n, c]) => `<i style="flex:${n};background:${c}"></i>`).join("") : ""}</div>${detail(distribution, rev)}</section></div>`;
  const strip = `<section class="strip">${revenue + costCard + fees + total + balance}</section>`;
  const costs = `<div class="hero"><section><h2>Доля расходов в выручке</h2>${[
    "Ozon",
    "WB",
  ]
    .map((k) => {
      const a = sales.filter((r) => r.market === k),
        e = sum(a, "expenses"),
        r = sum(a, "amount");
      return `<div class="meter"><b>${k}</b><div><i style="width:${r ? Math.min(100, (100 * e) / r) : 0}%"></i></div><b>${pct(e, r)}</b></div>`;
    })
    .join(
      "",
    )}</section><section><h2>Состав расходов · ${money(exp)}</h2>${detail(split, exp)}</section></div>`;
  const c = strip + costs;
  const charts = `<div class="hero charts">${chart}<section><h2>Распределение выручки</h2><div class="mix">${ring}<div>${detail(distribution, rev)}</div></div></section></div>`;
  $("out").innerHTML =
    (plus ? strip + charts + comparison + costs : { a, b, c }[v] + comparison) +
    inventory +
    journalView;
  if (plus) {
    for (const table of document.querySelectorAll("#compare table")) {
      const cells = Array.from(table.querySelectorAll("tbody td:nth-child(4)"));
      const amounts = cells.map((cell) =>
        Number(cell.textContent.replace(/[^0-9-]/g, "")),
      );
      const scale = Math.max(1, ...amounts.map(Math.abs));
      cells.forEach((cell, i) => {
        cell.style.setProperty(
          "--amount",
          (Math.abs(amounts[i]) / scale) * 100 + "%",
        );
        cell.className = amounts[i] < 0 ? "loss" : "gain";
      });
    }
  }
  if (studio) arrange();
  if (pro)
    decorate({
      rows,
      stock,
      log,
      sales,
      from: from || rows[0].day,
      to: until,
      g,
      m,
      metric,
      money,
      date,
      sum,
      extended,
    });
  if ($("metric")) {
    $("metric").value = metric;
    $("metric").onchange = (e) => {
      metric = e.target.value;
      draw();
      $("metric").focus({ preventScroll: true });
    };
  }
  document.querySelectorAll("[data-focus]").forEach(
    (btn) =>
      (btn.onclick = () => {
        focus = btn.dataset.focus;
        draw();
        $("log").querySelector("details").open = true;
        $("log").scrollIntoView();
        $("clear").focus({ preventScroll: true });
      }),
  );
  if ($("clear"))
    $("clear").onclick = () => {
      focus = "";
      draw();
    };
}
async function load(url, data) {
  const next = url === "/reset" ? initial : [...items, data];
  const result = calculate(next);
  items = next;
  const changed = result.filter(
    (r) =>
      r.market && rows.some((old) => old.id === r.id && old.cost !== r.cost),
  );
  const delta =
    sum(
      result.filter((r) => r.market),
      "profit",
    ) -
    sum(
      rows.filter((r) => r.market),
      "profit",
    );
  $("notice").innerHTML =
    data && url === "/api"
      ? `<section style="background:#e2f5cf"><strong>Операция сохранена · изменение прибыли за всё время: ${delta > 0 ? "+" : ""}${money(delta)}</strong>${changed.map((r) => `<div class="item">${date(r.day)} · ${r.market} · продажа №${r.id} · себестоимость ${money(rows.find((old) => old.id === r.id).cost)} → ${money(r.cost)}</div>`).join("")}</section>`
      : "";
  rows = result;
  $("goods").value = $("market").value = "";
  $("all").click();
}
$("kind").onchange = () =>
  document.querySelectorAll(".sale").forEach((l) => {
    l.hidden = !$("kind").value;
    l.firstElementChild.disabled = l.hidden;
  });
$("create").onclick = () => {
  $("form").reset();
  $("kind").onchange();
  $("form").elements.day.value = rows.at(-1).day;
  $("form").dispatchEvent(new Event("input"));
  $("err").textContent = "";
  $("modal").showModal();
};
$("closeForm").onclick = () => $("modal").close();
$("form").onsubmit = async (e) => {
  e.preventDefault();
  const data = Object.fromEntries(new FormData(e.target));
  for (const key of ["qty", "price", "fee", "shipping", "ads"])
    data[key] = Number(data[key] || 0);
  $("save").disabled = true;
  try {
    await load("/api", data);
    $("modal").close();
  } catch (e) {
    $("err").textContent = e.message;
  } finally {
    $("save").disabled = false;
  }
};
$("reset").onclick = () => {
  if (confirm("Сбросить операции текущего набора до исходных данных?"))
    load("/reset", {}).catch((e) => alert(e.message));
};
$("filters").onchange = () => {
  focus = "";
  persist();
  draw();
};
$("all").onclick = () => {
  focus = "";
  ids.forEach(
    (id, i) => ($(id).value = [rows[0].day, rows.at(-1).day, "", ""][i]),
  );
  persist();
  draw();
};
window.onstorage = (e) => {
  if (e.key === key) {
    focus = "";
    $("notice").textContent = "";
    restore();
  }
};
if (pro) mount(extended, money);
restore();
