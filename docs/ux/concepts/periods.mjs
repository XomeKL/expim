const ms = 86400000;
export const shiftDay = (day, n) =>
  new Date(Date.parse(day) + n * ms).toISOString().slice(0, 10);
export function demo() {
  const data = [];
  for (let i = 0; i < 92; i++) {
    const day = shiftDay("2026-10-01", i);
    for (const [j, sku] of ["А", "Б"].entries()) {
      const cost = j ? 640 : 945;
      if (i % 7 === 0)
        data.push({
          day,
          sku,
          market: "",
          qty: 70,
          price: cost + (i % 5) * 15,
          fee: 0,
          shipping: 0,
          ads: 0,
        });
      if ((i + j) % 9 === 4) continue;
      const qty = 2 + ((i * 37 + i * i * 3 + j * 13) % 6) + (i > 60 ? 2 : 0);
      const price = (j ? 1180 : 1620) + (i % 4) * 30;
      const market = (i + j) % 3 ? "Ozon" : "WB";
      data.push({
        day,
        sku,
        qty,
        price,
        market,
        fee: Math.round(qty * price * (market === "WB" ? 0.13 : 0.1)),
        shipping: qty * 58,
        ads: qty * (45 + ((i * 29) % 80)),
      });
    }
  }
  return data;
}
export function series(rows, start, end, field, cumulative, min, max) {
  const n = 1 + Math.round((Date.parse(end) - Date.parse(start)) / ms);
  if (n < 1 || n > 366) return null;
  const before = shiftDay(start, -n);
  const totals = new Map();
  for (const r of rows)
    if (r.market) totals.set(r.day, (totals.get(r.day) || 0) + r[field]);
  function range(first) {
    let total = 0;
    return Array.from({ length: n }, (_, i) => {
      const value = totals.get(shiftDay(first, i)) || 0;
      total += value;
      return cumulative ? total : value;
    });
  }
  return {
    before,
    current: range(start),
    previous: before >= min && end <= max ? range(before) : null,
  };
}
