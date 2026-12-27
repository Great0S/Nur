// The Worker's entry: TanStack Start's default handler. Keep this file as
// `main` in wrangler.jsonc.
import { createStartHandler, defaultStreamHandler } from "@tanstack/react-start/server";

export default { fetch: createStartHandler(defaultStreamHandler) };
