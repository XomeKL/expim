import { useState, useEffect, useLayoutEffect } from "react";
import { CirclePlay, ArrowRight } from "lucide-react";
import { Modal, Breakdown } from "./Panels";
import { seed, previewOperation, money, date } from "./model";

const receipt = { ...seed[0], day: "2026-12-02", qty: 2, price: 700 };
const steps = [
  [
    "Сколько осталось от продаж?",
    "Из выручки вычитаем стоимость проданных товаров и расходы площадок. Разберём одну продажу.",
  ],
  [
    "Как списали товар А?",
    "По правилу FIFO первым уходит товар из самой ранней закупки. Для этой продажи понадобились две партии.",
  ],
  [
    "Нашлась старая накладная",
    "Добавим поступление задним числом. Новая партия попадёт между закупками 1 и 3 декабря.",
  ],
  [
    "Какие продажи изменились?",
    "Две единицы из новой партии заменили более дорогие. Каждая строка показывает себестоимость до и после пересчёта.",
  ],
  [
    "Почему прибыль выросла?",
    "Выручка прежняя. Себестоимость продаж снизилась, а более дорогие товары остались на складе.",
  ],
];
function Walkthrough({ close }: { close: () => void }) {
  const [step, set] = useState(0);
  const [{ before, after, changes }] = useState(() =>
    previewOperation(
      seed.map((r, i) => ({ ...r, id: i + 1 })),
      receipt,
    ),
  );
  const a = before.totals,
    b = after.totals;
  const sale = before.sales[0];
  const last = step === steps.length - 1;
  useLayoutEffect(() => {
    const y = window.scrollY,
      old = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = old;
      window.scrollTo({ top: y, behavior: "instant" });
    };
  }, []);
  return (
    <Modal title="Деморежим" close={close}>
      <div className="text-xs text-slate-600">
        Шаг {step + 1} из {steps.length} · Копия задания без записи
      </div>
      <div className="flex gap-1 mt-2 mb-5" aria-hidden>
        {steps.map(([name], i) => (
          <span
            key={name}
            className={
              "h-1 rounded-full flex-1 " +
              (i <= step ? "bg-brand" : "bg-slate-200")
            }
          />
        ))}
      </div>
      <div aria-live="polite" aria-atomic="true">
        <h2>{steps[step][0]}</h2>
        <div className="tour-stage">
          {step === 0 && (
            <>
              <div>
                Выручка <b>{money(a.amount)}</b>
              </div>
              <div>
                Себестоимость <b>−{money(a.cost)}</b>
              </div>
              <div>
                Расходы площадок <b>−{money(a.expenses)}</b>
              </div>
              <div className="text-positive text-lg">
                Прибыль <b>{money(a.profit)}</b>
              </div>
            </>
          )}
          {step === 1 && (
            <section>
              <b>
                {sale.market} · {date(sale.day)} · Товар {sale.sku}
              </b>
              <Breakdown r={sale} />
            </section>
          )}
          {step === 2 && (
            <section className="grid grid-cols-2 gap-3">
              {Object.entries({
                "Дата прихода": date(receipt.day),
                Товар: receipt.sku,
                Количество: receipt.qty + " шт.",
                "Цена за штуку": money(receipt.price),
              }).map(([label, value]) => (
                <label key={label}>
                  {label}
                  <input
                    className="w-full mt-1"
                    readOnly
                    tabIndex={-1}
                    value={value}
                  />
                </label>
              ))}
            </section>
          )}
          {step === 3 &&
            changes.map((c) => (
              <div key={c.id}>
                <span>
                  {c.market} · {date(c.day)}
                  <br />
                  {money(c.beforeCost)} → {money(c.afterCost)}
                </span>
                <b className="text-positive">+{money(c.delta)}</b>
              </div>
            ))}
          {last && (
            <>
              <div className="text-positive text-xl">
                Прибыль <b>+{money(b.profit - a.profit)}</b>
              </div>
              {(["profit", "stock", "amount"] as const).map((field, i) => (
                <div key={field}>
                  {["Прибыль", "В запасах", "Выручка"][i]}
                  <b>
                    {money(a[field])} → {money(b[field])}
                  </b>
                </div>
              ))}
            </>
          )}
        </div>
        <p className="leading-relaxed">{steps[step][1]}</p>
      </div>
      <div className="line mt-5">
        <button className="link mr-auto" onClick={close}>
          Выйти
        </button>
        {step > 0 && <button onClick={() => set(step - 1)}>Назад</button>}
        {last && <button onClick={() => set(0)}>Заново</button>}
        <button
          className="primary"
          onClick={() => (last ? close() : set(step + 1))}
        >
          {last ? "Завершить" : step === 2 ? "Пересчитать в демо" : "Далее"}
          {!last && <ArrowRight size={15} />}
        </button>
      </div>
    </Modal>
  );
}
export function Tour() {
  const [open, show] = useState(false);
  const [hint, hinting] = useState(() => {
    try {
      return !localStorage.getItem("tour-seen");
    } catch {
      return false;
    }
  });
  useEffect(() => {
    if (!hint) return;
    try {
      localStorage.setItem("tour-seen", "1");
    } catch {}
    const timer = setTimeout(() => hinting(false), 6000);
    return () => clearTimeout(timer);
  }, [hint]);
  return (
    <>
      <button
        className={hint ? "tour-hint" : "text-brand"}
        onClick={() => {
          hinting(false);
          show(true);
        }}
      >
        <CirclePlay size={16} />
        Деморежим{hint && " · 5 шагов"}
      </button>
      {open && <Walkthrough close={() => show(false)} />}
    </>
  );
}
