import { useState, type ReactNode } from "react";
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  useSensor,
  useSensors,
  pointerWithin,
} from "@dnd-kit/core";
import {
  SortableContext,
  useSortable,
  rectSortingStrategy,
  arrayMove,
} from "@dnd-kit/sortable";

import { ArrowLeft, ArrowRight, GripVertical } from "lucide-react";
export const base = {
  stats: ["amount", "cost", "expenses", "profit", "stock"],
  blocks: [
    "trend",
    "distribution",
    "products",
    "channels",
    "rates",
    "expensesBreakdown",
  ],
};
export const orderKey = "expim.react.layout.v1";
export function restore() {
  try {
    const data = JSON.parse(localStorage.getItem(orderKey) || "null");
    if (
      (Object.keys(base) as (keyof typeof base)[]).every(
        (k) =>
          Array.isArray(data[k]) &&
          base[k].length === data[k].length &&
          base[k].every((id) => data[k].includes(id)),
      )
    )
      return data as typeof base;
  } catch {}
  return base;
}
type Tiles = Record<string, ReactNode>;
const names: Record<string, string> = {
  amount: "Выручка",
  cost: "Себестоимость",
  expenses: "Расходы",
  profit: "Прибыль",
  stock: "Запасы",
  trend: "Динамика",
  distribution: "Распределение",
  products: "Товары",
  channels: "Площадки",
  rates: "Доля расходов",
  expensesBreakdown: "Состав расходов",
};
function Tile({
  id,
  children,
  edit,
  index,
  size,
  move,
}: {
  id: string;
  children: ReactNode;
  edit: boolean;
  index: number;
  size: number;
  move: (a: number, b: number) => void;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    isDragging,
    isOver,
  } = useSortable({ id, disabled: !edit });
  return (
    <section
      ref={setNodeRef}
      data-tour={id}
      className={
        "tile " +
        id +
        (isDragging ? " faded" : "") +
        (isOver && !isDragging ? " target" : "")
      }
    >
      {edit && (
        <div className="tile-tools flex items-center gap-1 mb-3">
          <button
            className="touch-none cursor-grab mr-auto"
            ref={setActivatorNodeRef}
            {...attributes}
            {...listeners}
            aria-label={"Перетащить " + names[id]}
          >
            <GripVertical size={17} />
          </button>
          {[-1, 1].map((n) => (
            <button
              key={n}
              aria-label={names[id] + (n < 0 ? " раньше" : " позже")}
              disabled={index + n < 0 || index + n >= size}
              onClick={() => move(index, index + n)}
            >
              {n < 0 ? <ArrowLeft size={16} /> : <ArrowRight size={16} />}
            </button>
          ))}
        </div>
      )}
      {children}
    </section>
  );
}
export function Grid({
  tiles,
  edit,
  ids,
  change,
  kind,
}: {
  tiles: Tiles;
  edit: boolean;
  ids: string[];
  change: (ids: string[]) => void;
  kind: keyof typeof base;
}) {
  const [active, setActive] = useState("");
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
  );
  const move = (a: number, b: number) => change(arrayMove(ids, a, b));
  return (
    <DndContext
      sensors={sensors}
      collisionDetection={pointerWithin}
      onDragStart={(e) => setActive(String(e.active.id))}
      onDragCancel={() => setActive("")}
      onDragEnd={({ active, over }) => {
        setActive("");
        if (over && active.id !== over.id)
          move(ids.indexOf(String(active.id)), ids.indexOf(String(over.id)));
      }}
    >
      <SortableContext items={ids} strategy={rectSortingStrategy}>
        <div className={kind} id={kind === "blocks" ? "compare" : undefined}>
          {ids.map((id, i) => (
            <Tile
              key={id}
              id={id}
              index={i}
              size={ids.length}
              edit={edit}
              move={move}
            >
              {tiles[id]}
            </Tile>
          ))}
        </div>
      </SortableContext>
      <DragOverlay dropAnimation={null}>
        {active ? (
          <div
            inert
            className={
              "tile shadow-xl outline-2 outline-blue-500 pointer-events-none opacity-85 scale-95 " +
              active
            }
          >
            <strong>{names[active]}</strong>
            <div className="max-h-36 overflow-hidden">{tiles[active]}</div>
          </div>
        ) : null}
      </DragOverlay>
    </DndContext>
  );
}
