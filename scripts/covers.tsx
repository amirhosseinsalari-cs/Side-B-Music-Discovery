import { mkdirSync, writeFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { Cover } from "../apps/web/art";
import { fixtures } from "../apps/api/catalog";
const dir = "apps/web/public/covers/";
mkdirSync(dir, { recursive: true });
for (const t of fixtures)
  writeFileSync(
    dir + t.providerTrackId + ".svg",
    renderToStaticMarkup(<Cover id={t.id} title={t.title} />),
  );
