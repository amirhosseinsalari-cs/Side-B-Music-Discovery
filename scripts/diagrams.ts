import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { instance } from "@viz-js/viz";
import sequences from "../docs/diagrams/sequences.json";
const dir = "docs/diagrams/";
const viz = await instance();
const sql = readdirSync("db/migrations")
  .filter((x) => x.endsWith(".sql"))
  .sort()
  .map((x) => readFileSync("db/migrations/" + x, "utf8"))
  .join("\n");
const entities = Array.from(
  sql.matchAll(/create table (\w+) \(([\s\S]+?)\n\);/g),
);
const graph = [
  "digraph ER {",
  'rankdir=LR; node [shape=record,style=filled,fillcolor="#f4f4e9"]',
];
for (const [, name, body] of entities) {
  const additions = Array.from(
    sql.matchAll(/alter table (\w+) add column ([^;]+);/g),
  )
    .filter(([, table]) => table === name)
    .map(([, , column]) => column);
  const parts = [body, ...additions]
    .join(",")
    .split(/,(?![^()]*\))/)
    .map((s) => s.trim());
  const fields = parts
    .filter((p) =>
      /^\w+ (uuid|text|int|bigint|smallint|date|timestamptz|boolean|jsonb)\b/.test(
        p,
      ),
    )
    .map(
      (p) =>
        p.split(" ").slice(0, 2).join(" ") +
        (p.includes("primary key")
          ? " PK"
          : p.includes(" references")
            ? " FK"
            : "") +
        (p.includes(" unique") ? " UQ" : ""),
    );
  const keys = parts
    .filter((p) => /^(primary key|unique\()/.test(p))
    .map((p) => p.split(" deferrable")[0]);
  graph.push(
    `${name} [label="{${name}|${[...fields, ...keys].join("\\l")}\\l}"]`,
  );
  for (const line of parts) {
    const target = line.match(/references (\w+)/)?.[1];
    if (target)
      graph.push(
        `${name} -> ${target} [label="${line.startsWith("foreign") ? line.split(" references")[0] : line.split(" ")[0]}"]`,
      );
  }
}
graph.push("}");
writeFileSync(dir + "er.dot", graph.join("\n"));
for (const file of ["er", "use-case", "classes"]) {
  const output = viz.renderString(readFileSync(dir + file + ".dot", "utf8"), {
    format: "svg",
    graphAttributes: {
      bgcolor: "#fffdf7",
      pad: "0.4",
      nodesep: "0.42",
      ranksep: "1.2",
      fontname: "Arial",
    },
    nodeAttributes: { fontname: "Arial", color: "#25473c" },
    edgeAttributes: { fontname: "Arial", fontsize: "10", color: "#52746c" },
  });
  writeFileSync(dir + file + ".svg", output);
}
for (const [name, pair] of Object.entries(sequences)) {
  const [actors, steps] = pair as [string[], [number, number, string][]];
  const width = actors.length * 270,
    height = 125 + steps.length * 72,
    x = (i: number) => 135 + i * 270;
  const out = [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" font-family="Arial" text-anchor="middle" font-size="15" fill="#173b33"><defs><marker id="end" markerWidth="9" markerHeight="8" refX="8" refY="4" orient="auto"><path d="M0 0L8 4L0 8Z"/></marker></defs><rect width="100%" height="100%" fill="#fffdf7"/>`,
  ];
  actors.forEach((actor, i) =>
    out.push(
      `<rect x="${x(i) - 92}" y="18" width="184" height="44" fill="#e6efdf" rx="8"/><text font-weight="bold" x="${x(i)}" y="46">${actor}</text><path d="M${x(i)} 62V${height - 18}" stroke="#86a49a" stroke-dasharray="6 5"/>`,
    ),
  );
  steps.forEach(([a, b, label], i) => {
    const y = 124 + i * 72;
    const d = a === b ? "h60v20h-60" : "H" + x(b);
    const pos = Math.max(205, Math.min(width - 205, (x(a) + x(b)) / 2));
    const color = label.startsWith("[") ? "#ac4020" : "#193831";
    out.push(
      `<path d="M${x(a)} ${y}${d}" fill="none" stroke="${color}" stroke-width="1.5" marker-end="url(#end)"/><text x="${pos}" y="${y - 12}" fill="${color}" stroke="#fffdf7" stroke-width="5" paint-order="stroke">${i + 1}. ${label}</text>`,
    );
  });
  writeFileSync(dir + name + ".svg", out.join("\n") + "</svg>");
}
console.log("Exported 8 diagrams for", entities.length, "domain tables");
