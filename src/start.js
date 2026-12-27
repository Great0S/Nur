import { isNotFound, isRedirect } from "@tanstack/react-router";
import { createMiddleware, createStart } from "@tanstack/react-start";

// Control flow, not failures: TanStack turns these into redirects, not-found
// pages and the thrown response, so they are never logged as errors.
const isControlFlow = (error) => error instanceof Response || isRedirect(error) || isNotFound(error);

// Local server-side error logging only: errors go to the Worker's console
// (visible via `wrangler tail` / the Cloudflare dashboard) and the original
// error/response is passed through unchanged.
const logError = (label, error) => {
  console.error(`[${label}]`, error);
};

// A server function's error, logged before TanStack serializes it for the caller.
const errorLoggingFunctionMiddleware = createMiddleware({ type: "function" }).server(
  async ({ next, serverFnMeta }) => {
    try {
      return await next();
    } catch (error) {
      if (!isControlFlow(error)) logError(`serverFn:${serverFnMeta?.name ?? serverFnMeta?.id ?? "unknown"}`, error);
      throw error;
    }
  },
);

// An error that escapes a server route, another middleware or page rendering,
// and any 5xx response of those. Server function errors are logged by the
// function middleware above; other errors escaping one (unknown function id)
// are TanStack's and the request middleware logs them.
const errorLoggingRequestMiddleware = createMiddleware({ type: "request" }).server(
  async ({ next, request, handlerType }) => {
    let result;
    try {
      result = await next();
    } catch (error) {
      if (handlerType !== "serverFn" && !isControlFlow(error)) logError("request", error);
      throw error;
    }
    const status = result?.response?.status;
    if (handlerType !== "serverFn" && status >= 500) {
      logError("request", new Error(`${request.method} ${new URL(request.url).pathname} responded ${status}`));
    }
    return result;
  },
);

export const startInstance = createStart(() => ({
  requestMiddleware: [errorLoggingRequestMiddleware],
  functionMiddleware: [errorLoggingFunctionMiddleware],
}));
