import { readFile, readdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { canonicalOrigin } from "./locales.mjs";

const destinations = new Map(
  ["api-key-security", "free-llm-api", "llm-api-rate-limit-429"].map(slug => [
    "/guides/" + slug + "/",
    "https://persiantoolbox.ir/blog/" + slug,
  ]),
);

function directLink(href, base) {
  const url = new URL(href, base);
  if (url.origin !== canonicalOrigin) return href;
  const destination = destinations.get(url.pathname.replace(/\/?$/, "/"));
  return destination ? destination + url.search + url.hash : href;
}

export async function updateGuideLinks(destination) {
  const files = await readdir(destination, { recursive: true });
  for (const file of files.filter(name => name.endsWith(".html"))) {
    const base = new URL(file.split(path.sep).join("/"), canonicalOrigin + "/");
    if (destinations.has(base.pathname.replace(/index\.html$/, ""))) continue;
    const filename = path.join(destination, file);
    const original = await readFile(filename, "utf8");
    const updated = original.replace(/(<(?:a|link)\b[^>]*?\shref=")([^"]+)"/gi,
      (_, prefix, href) => prefix + directLink(href, base) + '"');
    if (updated !== original) await writeFile(filename, updated);
  }

  for (const name of ["sitemap.xml", "llms.txt"]) {
    const filename = path.join(destination, name);
    let text = await readFile(filename, "utf8");
    if (name === "sitemap.xml") {
      text = text.replace(/^ *<url>[\s\S]*?<\/url>\r?\n?/gm, entry => {
        const loc = entry.match(/<loc>([^<]+)<\/loc>/)?.[1];
        return loc && directLink(loc, canonicalOrigin) !== loc ? "" : entry;
      });
    }
    for (const [source, target] of destinations) {
      text = text.replaceAll(canonicalOrigin + source, target);
    }
    await writeFile(filename, text);
  }
}
