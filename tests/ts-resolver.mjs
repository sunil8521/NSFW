import { register } from "node:module";
import { pathToFileURL } from "node:url";

const rootDir = process.cwd();

const hookCode = `
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const rootDir = ${JSON.stringify(rootDir)};

export async function resolve(specifier, context, nextResolve) {
  if (specifier.startsWith("@/")) {
    const abs = path.join(rootDir, specifier.slice(2));
    for (const candidate of [abs + ".ts", abs + ".tsx", path.join(abs, "index.ts"), abs]) {
      if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
        return nextResolve(pathToFileURL(candidate).href, context);
      }
    }
  }

  if ((specifier.startsWith("./") || specifier.startsWith("../")) && context.parentURL?.startsWith("file://")) {
    const parentDir = path.dirname(fileURLToPath(context.parentURL));
    const abs = path.resolve(parentDir, specifier);
    for (const candidate of [abs + ".ts", abs + ".tsx", path.join(abs, "index.ts")]) {
      if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
        return nextResolve(pathToFileURL(candidate).href, context);
      }
    }
  }

  return nextResolve(specifier, context);
}
`;

register(`data:text/javascript;base64,${Buffer.from(hookCode).toString("base64")}`, pathToFileURL("./"));
