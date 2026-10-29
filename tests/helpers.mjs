import { osloDate } from "../base44/shared/pricePolicy.js";

// Kontrollert valutakursrad: NOK per 100 SEK med kursdato i dag (Europe/Oslo).
// Testene skal aldri avhenge av hvilken dato de kjøres på, og en kurs uten
// kursdato gir aldri omregning.
export function rateRow(rate = 100) {
  return {
    currency: "SEK",
    rate,
    rate_date: osloDate(),
    source: "norges-bank",
  };
}

export function offerCard({
  name = "Testost",
  description = "Testmerke, 900 g",
  price = 59.95,
  badge = "",
  suffix = "",
} = {}) {
  const [integer, cents] = Number(price).toFixed(2).split(".");
  return `<article><div>${badge}</div><div><h3>${name}</h3><p>${description}</p><div><span class="text-[4.375rem]">${integer}</span><div><div><span>${cents}</span><span>/SEK</span></div><span>${suffix}</span></div></div></div></article>`;
}
export function page(cards = [offerCard()], date = "25. oktober 2026") {
  return `<main><p>Tilbudene gjelder t.o.m. søndag ${date}</p>${cards.join("")}</main>`;
}
function matches(row, query) {
  return Object.entries(query || {}).every(([key, value]) => {
    if (key === "$or") return value.some((branch) => matches(row, branch));
    if (value && typeof value === "object" && "$in" in value)
      return value.$in.includes(row[key]);
    return row[key] === value;
  });
}
export function memoryClient(initial = {}, pageSize = Infinity) {
  const data = structuredClone(initial);
  let sequence = 0;
  const entities = new Proxy(
    {},
    {
      get(_, entity) {
        data[entity] ||= [];
        return {
          async filter(query, options = {}) {
            let rows = data[entity].filter((row) => matches(row, query));
            if (options.sort) {
              const field = options.sort.replace(/^-/, "");
              const direction = options.sort.startsWith("-") ? -1 : 1;
              rows.sort(
                (a, b) =>
                  String(a[field]).localeCompare(String(b[field])) * direction,
              );
            }
            const start = Number(options.cursor || 0),
              limit = Math.min(options.limit || 100, pageSize);
            return {
              items: structuredClone(rows.slice(start, start + limit)),
              next_cursor:
                start + limit < rows.length ? String(start + limit) : null,
            };
          },
          async list(options) {
            return this.filter({}, options);
          },
          async create(record) {
            const row = { ...record, id: `memory-${++sequence}` };
            data[entity].push(row);
            return structuredClone(row);
          },
          async bulkCreate(records) {
            const rows = [];
            for (const record of records) rows.push(await this.create(record));
            return rows;
          },
          async update(id, patch) {
            const row = data[entity].find((item) => item.id === id);
            Object.assign(row, patch);
            return structuredClone(row);
          },
          async updateMany(query, update) {
            for (const row of data[entity])
              if (matches(row, query)) Object.assign(row, update.$set || {});
          },
          async bulkUpdate(records) {
            for (const { id, ...patch } of records)
              await this.update(id, patch);
          },
          async upsert(records, { key }) {
            const keys = Array.isArray(key) ? key : [key];
            const result = { created: 0, updated: 0, records: [] };
            for (const record of records) {
              const existing = data[entity].find((row) =>
                keys.every((field) => row[field] === record[field]),
              );
              if (existing) {
                Object.assign(existing, record);
                result.updated++;
                result.records.push(structuredClone(existing));
              } else {
                result.records.push(await this.create(record));
                result.created++;
              }
            }
            return result;
          },
        };
      },
    },
  );
  return { entities, data };
}