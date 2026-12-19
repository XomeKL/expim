import { series, shiftDay } from "./periods.mjs";
const $ = (id) => document.getElementById(id);
let cumulative = true,
  showPrevious = true,
  oldValues = {};
export function mount(extended, money) {
  document.body.classList.add("detail");
  const brand = document.querySelector(".brand");
  brand.innerHTML =
    '<svg viewBox="0 0 34 32" width="32" height="32" aria-hidden="true"><path fill="#73e0c3" d="M1 3h31l-6 7H1zm0 10h22l-6 7H1zm0 10h13l-6 7H1z"/><path d="M31 13v16H18z" fill="#fff"/></svg>EXPIM';
  document.querySelector(".version").textContent = "Управленческий учёт";
  $("filters").insertAdjacentHTML(
    "beforebegin",
    `<div id="datasets"><span>Данные</span><a href="?v=detail&data=task" ${extended ? "" : 'aria-current="page"'}>Из задания</a><a href="?v=detail" ${extended ? 'aria-current="page"' : ""}>Синтетические · 3 мес.</a></div>`,
  );
  $("filters").prepend($("datasets"));
  $("form")
    .querySelector(".fields")
    .insertAdjacentHTML("afterend", '<output id="subtotal"></output>');
  const update = () => {
    const f = $("form").elements;
    const sale = f.market.value;
    const amount = Number(f.qty.value) * Number(f.price.value);
    const fees = ["fee", "shipping", "ads"].reduce(
      (s, k) => s + Number(f[k].value),
      0,
    );
    $("subtotal").textContent =
      (sale ? "Выручка " : "Сумма закупки ") +
      money(amount) +
      (sale ? " · расходы " + money(fees) : "");
  };
  $("form").addEventListener("input", update);
  $("kind").addEventListener("change", update);
  document.body.insertAdjacentHTML(
    "beforeend",
    '<dialog id="drawer" aria-labelledby="drTitle"><div class="line"><h2 id="drTitle"></h2><button id="drClose">Закрыть</button></div><div id="drBody"></div></dialog>',
  );
  $("drClose").onclick = () => $("drawer").close();
}
function plot(ctx) {
  const { rows, g, m, metric, from, to, extended, date, money } = ctx;
  const box = document.querySelector('[data-tile="trend"]');
  const matching = rows.filter(
    (r) => r.market && (!g || r.sku === g) && (!m || r.market === m),
  );
  const data = series(
    matching,
    from,
    to,
    metric,
    cumulative,
    extended ? "2026-10-01" : "2026-12-01",
    extended ? "2026-12-31" : "2026-12-07",
  );
  box.querySelector(".graph, p, .plot")?.remove();
  box.querySelector("h2").textContent = cumulative
    ? "Накоплено по дням"
    : "По дням продаж";
  if (!data) {
    box.insertAdjacentHTML(
      "beforeend",
      "<p>Для графика выберите период до 366 дней.</p>",
    );
    return;
  }
  const { current, previous, before } = data;
  const prev = showPrevious && previous;
  const values = current.concat(prev || []);
  const lo = Math.min(0, ...values),
    hi = Math.max(1, ...values);
  const x = (i) =>
    current.length === 1 ? 290 : 44 + (i * 488) / (current.length - 1);
  const y = (n) => 144 - ((n - lo) * 120) / (hi - lo);
  const points = (a) => a.map((n, i) => x(i) + "," + y(n)).join(" ");
  const path = (a) => "M" + points(a);
  const label = (n) =>
    Math.abs(n) >= 1000
      ? (n / 1000).toLocaleString("ru-RU", { maximumFractionDigits: 1 }) + "к"
      : Math.round(n);
  const indices = [
    ...new Set(
      [0, 0.25, 0.5, 0.75, 1].map((t) => Math.round(t * (current.length - 1))),
    ),
  ];
  box.insertAdjacentHTML(
    "beforeend",
    `<div class="plot">
 <div class="plotbar"><button id="mode" title="Переключить способ расчёта">${cumulative ? "По дням" : "Нарастающим итогом"} ⇄</button>
 ${previous ? `<label><input id="versus" type="checkbox" ${showPrevious ? "checked" : ""}> ${date(before).slice(0, 5)} – ${date(shiftDay(from, -1)).slice(0, 5)} · пунктир</label>` : "<small>Нет полного периода для сравнения</small>"}</div>
 <div class="canvas"><svg viewBox="0 0 564 175" role="img" aria-label="Динамика показателя в рублях">
 <defs><linearGradient id="wash" x2="0" y2="1"><stop stop-color="#3173cb" stop-opacity=".16"/><stop offset="1" stop-color="#3173cb" stop-opacity="0"/></linearGradient></defs>
 ${[0, 0.5, 1].map((t) => `<text x="0" y="${148 - 120 * t}">${label(lo + (hi - lo) * t)}</text><path d="M44 ${144 - 120 * t}H532" stroke="#dce4ec" stroke-dasharray="3 4"/>`).join("")}
 ${indices.map((i) => `<text text-anchor="middle" x="${x(i)}" y="169">${date(shiftDay(from, i)).slice(0, 5)}</text>`).join("")}
 <path fill="url(#wash)" d="${path(current)} L${x(current.length - 1)},${y(0)} L${x(0)},${y(0)}Z"/>
 ${prev ? `<polyline stroke="#8397ae" stroke-width="2" fill="none" stroke-dasharray="6 5" points="${points(prev)}"/>` : ""}
 <polyline stroke="#205fb7" stroke-width="3" stroke-linejoin="round" fill="none" points="${points(current)}"/>
 <line id="guide" stroke="#8ba9c9" y1="15" y2="145"/><circle id="point" r="5" stroke="white" stroke-width="2" fill="#205fb7"/>
 </svg><input aria-label="День графика" type="range" min="0" max="${current.length - 1}" value="${current.length - 1}" id="cursor"></div>
 <div id="tip"></div></div>`,
  );
  const show = (i) => {
    $("point").setAttribute("cx", x(i));
    $("point").setAttribute("cy", y(current[i]));
    for (const name of ["x1", "x2"]) $("guide").setAttribute(name, x(i));
    $("cursor").value = i;
    $("tip").innerHTML =
      `<b>${date(shiftDay(from, i)).slice(0, 5)} · ${money(current[i])}</b> ${prev ? `<span>${date(shiftDay(before, i)).slice(0, 5)} · ${money(prev[i])}</span><b>Δ ${current[i] > prev[i] ? "+" : ""}${money(current[i] - prev[i])}</b>` : ""}`;
    $("cursor").setAttribute("aria-valuetext", $("tip").textContent);
  };
  show(current.length - 1);
  $("cursor").oninput = (e) => show(+e.target.value);
  $("cursor").onpointermove = (e) => {
    if (e.pointerType === "mouse")
      show(
        Math.round(
          Math.min(1, Math.max(0, e.offsetX / e.target.clientWidth)) *
            (current.length - 1),
        ),
      );
  };
  $("cursor").onpointerleave = () => {
    if (document.activeElement !== $("cursor")) show(current.length - 1);
  };
  $("mode").onclick = () => {
    cumulative = !cumulative;
    plot(ctx);
    $("mode").focus({ preventScroll: true });
  };
  if ($("versus"))
    $("versus").onchange = (e) => {
      showPrevious = e.target.checked;
      plot(ctx);
      $("versus").focus({ preventScroll: true });
    };
}
function journal({ log, date }) {
  const section = $("log");
  const count = section.querySelector("h2 small");
  const list = Array.from(section.querySelectorAll("details")).map(
    (node, i) => ({ node, r: log[log.length - 1 - i] }),
  );
  if (!list.length) return;
  list.forEach(({ node, r }) =>
    node
      .querySelector("summary span")
      .insertAdjacentHTML("beforeend", `<small>№${r.id}</small>`),
  );
  section.firstElementChild.insertAdjacentHTML(
    "afterend",
    `<div id="searchbar"><input id="query" type="search" aria-label="Поиск операций" placeholder="Дата, товар, площадка или №"><select id="type" aria-label="Тип операции"><option value="">Все операции</option><option value="sale">Продажи</option><option value="buy">Поступления</option></select><select id="sort" aria-label="Порядок"><option value="new">Сначала новые</option><option value="old">Сначала старые</option><option value="amount">Сначала крупные</option></select></div><p id="empty" hidden>Ничего не найдено. Измените запрос или тип операции.</p>`,
  );
  function filter() {
    const q = $("query").value.toLowerCase().trim(),
      kind = $("type").value;
    let n = 0;
    for (const { node, r } of [...list].sort(({ r: a }, { r: b }) =>
      $("sort").value === "amount"
        ? b.amount - a.amount
        : ($("sort").value === "old" ? 1 : -1) *
          (a.day.localeCompare(b.day) || a.id - b.id),
    )) {
      const label =
        `№${r.id} ${date(r.day)} товар ${r.sku} ${r.market || "поступление"}`.toLowerCase();
      node.hidden = !(
        label.includes(q) &&
        (!kind || (kind === "sale") === !!r.market)
      );
      if (!node.hidden) n++;
      section.append(node);
    }
    $("empty").hidden = !!n;
    count.textContent = n;
  }
  $("searchbar").oninput = filter;
  filter();
}
export function decorate(ctx) {
  const { sales, stock, money, sum, date, from, to, rows, g } = ctx;
  plot(ctx);
  journal(ctx);
  const distribution = document.querySelector('[data-tile="distribution"]');
  const mix = distribution.querySelector(".mix");
  const expense = sum(sales, "expenses");
  if (expense > 0) {
    const original = mix.innerHTML;
    const parts = [
      ["Комиссия", sum(sales, "fee"), "#2768c0"],
      ["Логистика", sum(sales, "shipping"), "#00a496"],
      ["Реклама", sum(sales, "ads"), "#e5a545"],
    ];
    const fee = (100 * parts[0][1]) / expense,
      shipping = (100 * parts[1][1]) / expense;
    const toggle = document.createElement("button");
    toggle.id = "ringSwitch";
    toggle.textContent = "Разобрать расходы →";
    let split = false;
    toggle.onclick = () => {
      split = !split;
      distribution.querySelector("h2").textContent = split
        ? "Расходы площадок"
        : "Распределение выручки";
      toggle.textContent = split ? "← К выручке" : "Разобрать расходы →";
      mix.innerHTML = split
        ? `<div class="ring" style="background:conic-gradient(#2768c0 0 ${fee}%,#00a496 0 ${fee + shipping}%,#e5a545 0)"><div><small>Расходы</small><b>${money(expense)}</b></div></div><div>${parts.map(([k, n, c]) => `<div class="part"><i style="background:${c}"></i><span>${k}</span><b>${money(n)}</b><small>${((100 * n) / expense).toLocaleString("ru-RU", { maximumFractionDigits: 2 })}%</small></div>`).join("")}</div>`
        : original;
    };
    distribution.append(toggle);
  }
  const name = {
    profit: "Прибыль",
    cost: "Себестоимость",
    revenue: "Выручка",
    charges: "Расходы площадок",
    value: "Стоимость запасов",
  };
  const line = (label, n) =>
    `<div class="sumline"><span>${label}</span><b>${money(n)}</b></div>`;
  for (const tile of document.querySelectorAll(".kpi")) {
    const id = tile.dataset.tile;
    const val = tile.querySelector("b");
    if (id === "profit" && sum(sales, "profit") < 0)
      tile.classList.add("negative");
    if (oldValues[id] && oldValues[id] !== val.textContent)
      val.classList.add("changed");
    oldValues[id] = val.textContent;
    const button = document.createElement("button");
    button.className = "explain";
    button.setAttribute("aria-label", "Разобрать · " + name[id]);
    button.innerHTML = "↗";
    tile.append(button);
    button.onclick = () => {
      $("drTitle").textContent = name[id];
      const summary =
        id === "value"
          ? stock
              .map((r) =>
                line("Товар " + r.k + " · " + r.qty + " шт.", r.value),
              )
              .join("")
          : id === "charges"
            ? ["fee", "shipping", "ads"]
                .map((k, i) =>
                  line(["Комиссия", "Логистика", "Реклама"][i], sum(sales, k)),
                )
                .join("")
            : line("Выручка", sum(sales, "amount")) +
              line("Себестоимость", -sum(sales, "cost")) +
              line("Расходы", -sum(sales, "expenses")) +
              line("Прибыль", sum(sales, "profit"));
      const used = new Map();
      const history = rows.filter((r) => r.day <= to && (!g || r.sku === g));
      for (const r of history)
        for (const p of r.parts || [])
          used.set(p.id, (used.get(p.id) || 0) + p.used);
      const explainStock = history
        .filter((r) => !r.market && r.qty > (used.get(r.id) || 0))
        .map((r) =>
          line(
            date(r.day) +
              " · " +
              r.sku +
              " · " +
              (r.qty - (used.get(r.id) || 0)) +
              " × " +
              money(r.price),
            (r.qty - (used.get(r.id) || 0)) * r.price,
          ),
        )
        .join("");
      $("drBody").innerHTML =
        `<small>${id === "value" ? "Общий склад на " : date(from) + " — "}${date(to)}</small><div class="big">${val.textContent}</div>${summary}<h3>${id === "value" ? "Открытые партии" : "Продажи · " + sales.length}</h3>${
          id === "value"
            ? explainStock
            : sales
                .slice()
                .reverse()
                .map(
                  (r) =>
                    `<details><summary>${date(r.day)} · ${r.market} · ${r.sku} · ${money(r[{ revenue: "amount", charges: "expenses" }[id] || id])}</summary><article>${r.qty} × ${money(r.price)}<br>Списание FIFO<br>${r.parts.map((p) => date(p.day) + " · " + p.used + " × " + money(p.price)).join("<br>")}<br>Комиссия ${money(r.fee)} · логистика ${money(r.shipping)} · реклама ${money(r.ads)}<br>Прибыль ${money(r.profit)}</article></details>`,
                )
                .join("")
        }`;
      $("drawer").showModal();
      $("drawer").scrollTop = 0;
    };
  }
}
