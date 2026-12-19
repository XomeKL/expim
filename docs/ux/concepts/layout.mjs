import { move, readOrder } from "./order.mjs";
const key = "expim.layout.v1";
const defaults = {
  stats: ["revenue", "cost", "charges", "profit", "value"],
  blocks: [
    "trend",
    "distribution",
    "products",
    "channels",
    "rates",
    "expenses",
  ],
};
let saved = readOrder(localStorage.getItem(key), defaults),
  order = structuredClone(saved),
  editing = false;
const el = (id) => document.getElementById(id);
const group = (name) => document.querySelector('[data-group="' + name + '"]');
function notify(text) {
  el("live").textContent = text;
}
function mode(on) {
  editing = on;
  document.body.classList.toggle("editing", on);
  el("editbar").hidden = !on;
  el("layout").hidden = on;
  if (!on) order = structuredClone(saved);
  paint();
  el(on ? "cancel" : "layout").focus({ preventScroll: true });
}
export function setup() {
  document.querySelector(".chooser").hidden = true;
  el("create").insertAdjacentHTML(
    "beforebegin",
    '<button id="layout"><svg width="16" height="16" viewBox="0 0 16 16" stroke="currentColor" fill="none" stroke-width="1.5"><path d="M1 5h4m4 0h6M1 11h7m4 0h3"/><circle cx="7" cy="5" r="2"/><circle cx="10" cy="11" r="2"/></svg>Настроить</button>',
  );
  el("filters").insertAdjacentHTML(
    "afterend",
    `<div id="editbar" hidden><span>Перетаскивайте карточки за ручку или используйте стрелки</span><button id="initial">По умолчанию</button><button id="cancel">Отмена</button><button id="apply" class="primary">Сохранить</button></div><div id="live" role="status"></div>`,
  );
  el("layout").onclick = () => {
    if (group("stats")) {
      notify("");
      mode(true);
    } else notify("Сначала исправьте период");
  };
  el("initial").onclick = () => {
    order = structuredClone(defaults);
    paint();
    notify("Исходный порядок. Для применения нажмите «Сохранить».");
  };
  el("cancel").onclick = () => {
    mode(false);
    notify("");
  };
  el("apply").onclick = () => {
    try {
      localStorage.setItem(key, JSON.stringify(order));
    } catch {
      notify("Не удалось сохранить порядок в браузере");
      return;
    }
    saved = structuredClone(order);
    mode(false);
    notify("Порядок сохранён в этом браузере");
  };
  document.addEventListener("keydown", (e) => {
    if (editing && e.key === "Escape" && !el("modal").open)
      el("cancel").click();
  });
  document
    .querySelector("nav")
    .insertAdjacentHTML(
      "beforeend",
      '<small class="version">EXPIM &nbsp; / &nbsp; Демо</small>',
    );
}
export function arrange() {
  const out = el("out");
  const strip = out.querySelector(".strip");
  strip.dataset.group = "stats";
  const blocks = document.createElement("div");
  blocks.id = "compare";
  blocks.dataset.group = "blocks";
  for (const row of out.querySelectorAll(".hero,.pair")) {
    blocks.append(...row.children);
    row.remove();
  }
  strip.after(blocks);
  for (const name in defaults) {
    Array.from(group(name).children).forEach((node, i) => {
      node.dataset.tile = defaults[name][i];
      const label = node.querySelector("h2,span").textContent;
      const tools = document.createElement("div");
      tools.className = "tools";
      tools.innerHTML = `<span class="handle" title="Перетащить">⠿</span><button aria-label="${label} раньше">←</button><button aria-label="${label} позже">→</button>`;
      node.prepend(tools);
      tools.querySelectorAll("button").forEach(
        (btn, j) =>
          (btn.onclick = () => {
            const index = order[name].indexOf(node.dataset.tile);
            shift(name, index, index + (j ? 1 : -1));
            (btn.disabled
              ? tools.querySelector("button:not(:disabled)")
              : btn
            ).focus({ preventScroll: true });
          }),
      );
      tools.firstChild.onpointerdown = (e) => drag(e, node, name);
    });
  }
  paint();
}
function paint() {
  for (const name in order) {
    const grid = group(name);
    if (!grid) continue;
    order[name].forEach((id, i) => {
      const node = grid.querySelector('[data-tile="' + id + '"]');
      grid.append(node);
      const buttons = node.querySelectorAll(".tools button");
      buttons[0].disabled = i === 0;
      buttons[1].disabled = i === order[name].length - 1;
    });
  }
}
function shift(name, from, to) {
  order[name] = move(order[name], from, to);
  paint();
  notify("Карточка перемещена на позицию " + (to + 1));
}
function drag(e, node, name) {
  if (!editing || e.button !== 0) return;
  const handle = e.currentTarget;
  handle.setPointerCapture(e.pointerId);
  node.classList.add("lifting");
  const preview = document.body.classList.contains("detail")
    ? node.cloneNode(true)
    : null;
  function follow(ev) {
    if (!preview) return;
    const width = preview.getBoundingClientRect().width;
    preview.style.left =
      Math.max(0, Math.min(innerWidth - width, ev.clientX + 16)) + "px";
    preview.style.top =
      Math.max(0, Math.min(innerHeight - 100, ev.clientY + 16)) + "px";
  }
  if (preview) {
    preview.removeAttribute("data-tile");
    preview.querySelectorAll("[id]").forEach((x) => x.removeAttribute("id"));
    preview.className = "dragcopy";
    preview.inert = true;
    preview.setAttribute("aria-hidden", "true");
    preview.style.width =
      Math.min(node.offsetWidth, 320, innerWidth - 24) + "px";
    document.body.append(preview);
    follow(e);
  }
  let target;
  const cancel = (event) => {
    if (event.key === "Escape") clear();
  };
  document.addEventListener("keydown", cancel);
  const clear = () => {
    document.removeEventListener("keydown", cancel);
    preview?.remove();
    target?.classList.remove("landing");
    node.classList.remove("lifting");
    handle.onpointermove =
      handle.onpointerup =
      handle.onpointercancel =
      handle.onlostpointercapture =
        null;
  };
  handle.onpointermove = (ev) => {
    follow(ev);
    target?.classList.remove("landing");
    const hit = document
      .elementFromPoint(ev.clientX, ev.clientY)
      ?.closest("[data-tile]");
    target = hit?.parentElement === group(name) && hit !== node ? hit : null;
    target?.classList.add("landing");
  };
  handle.onpointerup = () => {
    clear();
    if (editing && target)
      shift(
        name,
        order[name].indexOf(node.dataset.tile),
        order[name].indexOf(target.dataset.tile),
      );
  };
  handle.onpointercancel = handle.onlostpointercapture = clear;
}
