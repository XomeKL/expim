import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { CirclePlay, MousePointer2 } from "lucide-react";
import { Operation } from "./Panels";
import {
  money,
  seed,
  type Entry,
  type Row,
  type previewOperation,
} from "./model";

const steps = [
  {
    target: '[data-tour="profit"]',
    title: "Прибыль за период",
    text: "Из выручки 6 900 ₽ после стоимости товаров и расходов площадок остаётся 1 610 ₽.",
  },
  {
    target: '[data-tour="journal"]',
    title: "От прибыли к закупочным партиям",
    text: "Продажа Ozon от 5 декабря раскрыта в журнале. FIFO означает, что сначала списываются самые ранние партии.",
  },
  {
    target: '[data-tour="new-operation"]',
    title: "Нашлась старая накладная",
    text: "Проверьте накладную и нажмите «Пересчитать в демо». Можно изменить данные операции.",
  },
  {
    target: '[data-tour="journal"]',
    title: "Продажи пересчитаны",
    text: "В журнале показан результат операции. Исходный журнал при этом не меняется.",
  },
  {
    target: '[data-tour="profit"]',
    title: "Результат пересчёта",
    text: "Сравните показатели до и после добавления операции.",
  },
];
export function Tour({
  step,
  setStep,
  rows,
  entry,
  apply,
  result,
}: {
  step: number | null;
  setStep: (n: number | null) => void;
  rows: Row[];
  entry: Entry;
  apply: (entry: Entry) => void;
  result: ReturnType<typeof previewOperation>;
}) {
  const [hint, setHint] = useState(() => {
    try {
      return !localStorage.getItem("tour-seen");
    } catch {
      return false;
    }
  });
  const [rect, setRect] = useState<DOMRect | null>(null);
  const button = useRef<HTMLButtonElement>(null),
    panel = useRef<HTMLDivElement>(null),
    startY = useRef(0);
  useEffect(() => {
    if (!hint) return;
    try {
      localStorage.setItem("tour-seen", "1");
    } catch {}
    const t = setTimeout(() => setHint(false), 6000);
    return () => clearTimeout(t);
  }, [hint]);
  useLayoutEffect(() => {
    if (step === null) return;
    panel.current?.focus({ preventScroll: true });
    const target = document.querySelector<HTMLElement>(steps[step].target);
    target?.scrollIntoView({
      block: "center",
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "instant"
        : "smooth",
    });
    const update = () => setRect(target?.getBoundingClientRect() ?? null);
    update();
    window.addEventListener("scroll", update, true);
    window.addEventListener("resize", update);
    const observer = new ResizeObserver(update);
    if (target) observer.observe(target);
    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", update, true);
      window.removeEventListener("resize", update);
    };
  }, [step]);
  useEffect(() => {
    if (step === null) return;
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        finish();
      }
      if (e.key === "Tab" && panel.current) {
        const items = Array.from(
          panel.current.querySelectorAll<HTMLElement>(
            "button:not(:disabled), input:not(:disabled), select:not(:disabled)",
          ),
        );
        if (!items.length) return;
        const i = items.indexOf(document.activeElement as HTMLElement);
        if (e.shiftKey && i <= 0) {
          e.preventDefault();
          items.at(-1)?.focus();
        } else if (!e.shiftKey && i === items.length - 1) {
          e.preventDefault();
          items[0].focus();
        }
      }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [step]);
  function finish() {
    setStep(null);
    requestAnimationFrame(() => {
      window.scrollTo({ top: startY.current, behavior: "instant" });
      button.current?.focus({ preventScroll: true });
    });
  }
  function start() {
    startY.current = window.scrollY;
    setHint(false);
    setStep(0);
    requestAnimationFrame(() => panel.current?.focus());
  }
  return (
    <>
      <button
        ref={button}
        className={hint ? "tour-hint" : "text-brand"}
        onClick={start}
      >
        <CirclePlay size={16} />
        Деморежим{hint && " · 5 шагов"}
      </button>
      {step !== null && (
        <>
          <div className="tour-shade" aria-hidden="true" />
          {rect && (
            <div
              className="tour-cutout"
              aria-hidden="true"
              style={{
                top: rect.top - 5,
                left: rect.left - 5,
                width: rect.width + 10,
                height: rect.height + 10,
              }}
            />
          )}
          {rect && (
            <span
              className="tour-pointer"
              aria-hidden="true"
              style={{
                left: Math.max(
                  12,
                  Math.min(window.innerWidth - 36, rect.right - 20),
                ),
                top: Math.max(
                  12,
                  Math.min(window.innerHeight - 36, rect.top + 15),
                ),
              }}
            >
              <MousePointer2 size={26} fill="white" />
            </span>
          )}
          <div
            className="tour-guide"
            role="dialog"
            aria-modal="true"
            aria-label="Деморежим"
            tabIndex={-1}
            ref={panel}
          >
            <small>
              Шаг {step + 1} из {steps.length} · копия задания
            </small>
            <h2>{steps[step].title}</h2>
            <p>{steps[step].text}</p>
            {step === 2 && (
              <Operation
                day={entry.day}
                rows={rows}
                initial={entry}
                embedded
                close={() => {}}
                save={async (value) => {
                  apply(value);
                  setStep(3);
                }}
              />
            )}
            {step === 3 && result.changes.length === 0 && (
              <p>Себестоимость существующих продаж не изменилась.</p>
            )}
            {step === 3 &&
              result.changes.map((c) => (
                <p key={c.id}>
                  {c.market} · себестоимость {money(c.beforeCost)} →{" "}
                  {money(c.afterCost)}
                </p>
              ))}
            {step === 4 && (
              <p>
                Прибыль {money(result.before.totals.profit)} →{" "}
                {money(result.after.totals.profit)} · запасы{" "}
                {money(result.before.totals.stock)} →{" "}
                {money(result.after.totals.stock)}
              </p>
            )}
            <div className="tour-actions">
              <button onClick={finish}>Выйти</button>
              {step > 0 && (
                <button onClick={() => setStep(step - 1)}>Назад</button>
              )}
              {step === 4 && (
                <button
                  onClick={() => {
                    apply({
                      ...seed[0],
                      day: "2026-12-02",
                      qty: 2,
                      price: 700,
                    });
                    setStep(0);
                  }}
                >
                  Заново
                </button>
              )}
              {step === 2 && (
                <button className="primary" type="submit" form="tour-operation">
                  Пересчитать в демо
                </button>
              )}
              {step !== 2 && (
                <button
                  className="primary"
                  onClick={() => (step === 4 ? finish() : setStep(step + 1))}
                >
                  {step === 4 ? "Завершить" : "Далее"}
                </button>
              )}
            </div>
          </div>
        </>
      )}
    </>
  );
}
