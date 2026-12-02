// Lets tests import src/lib/*.ts files whose own imports omit the extension (`import { query } from "./db"`), as
// the Next build allows: a relative specifier that doesn't resolve is retried with ".ts". Node strips the types.
import { registerHooks } from "node:module";

registerHooks({
  resolve(specifier, context, nextResolve) {
    try {
      return nextResolve(specifier, context);
    } catch (e) {
      if (e?.code !== "ERR_MODULE_NOT_FOUND" || !specifier.startsWith(".") || /\.[cm]?[jt]sx?$/.test(specifier)) throw e;
      return nextResolve(`${specifier}.ts`, context);
    }
  },
});
