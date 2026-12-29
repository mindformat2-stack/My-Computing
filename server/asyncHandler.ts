import type { Express, NextFunction, Request, RequestHandler, Response } from 'express';

export type AsyncRouteHandler = (
  req: Request,
  res: Response,
  next: NextFunction
) => Promise<unknown> | unknown;

/**
 * Wraps an async Express route handler so rejected promises are forwarded
 * cleanly to Express's error-handling middleware instead of crashing or hanging.
 */
export function asyncHandler(fn: AsyncRouteHandler): RequestHandler {
  return (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = fn(req, res, next);
      if (result && typeof (result as Promise<unknown>).catch === 'function') {
        (result as Promise<unknown>).catch(next);
      }
    } catch (err) {
      next(err);
    }
  };
}

/**
 * Wraps Express HTTP verb registration methods on `app` so every async route
 * handler automatically forwards unhandled rejections to `globalApiErrorHandler`.
 */
export function installAsyncRouteProtection(app: Express): void {
  const methods = ['get', 'post', 'put', 'patch', 'delete'] as const;
  for (const method of methods) {
    const original = app[method].bind(app) as (...args: unknown[]) => Express;
    (app as unknown as Record<string, (...args: unknown[]) => unknown>)[method] = function (
      ...args: unknown[]
    ) {
      // Preserve Express app.get('setting') getter calls
      if (method === 'get' && args.length === 1) {
        return original(...args);
      }
      const wrappedArgs = args.map((arg, idx) => {
        if (idx === 0) return arg; // Route path / pattern
        if (typeof arg === 'function' && arg.length <= 3) {
          return asyncHandler(arg as AsyncRouteHandler);
        }
        return arg;
      });
      return original(...wrappedArgs);
    };
  }
}

/**
 * Global JSON error-handling middleware for Express API routes.
 * Keeps stack traces and internal paths out of client responses.
 */
export function globalApiErrorHandler(
  err: unknown,
  req: Request,
  res: Response,
  next: NextFunction
): void {
  if (res.headersSent) {
    next(err);
    return;
  }

  const errObj = err as { status?: number; statusCode?: number; type?: string; message?: string } | null;

  // Handle malformed JSON body or oversized payload from express.json()
  if (errObj?.type === 'entity.parse.failed') {
    res.status(400).json({
      ok: false,
      error: 'Invalid JSON in request body.',
    });
    return;
  }
  if (errObj?.type === 'entity.too.large') {
    res.status(413).json({
      ok: false,
      error: 'Request payload exceeds the maximum allowed size.',
    });
    return;
  }

  const statusCode =
    typeof errObj?.statusCode === 'number' && errObj.statusCode >= 400 && errObj.statusCode < 600
      ? errObj.statusCode
      : typeof errObj?.status === 'number' && errObj.status >= 400 && errObj.status < 600
        ? errObj.status
        : 500;

  if (statusCode >= 500) {
    console.error(`[API Error] ${req.method} ${req.path}:`, err instanceof Error ? err.message : err);
  }

  if (req.path.startsWith('/api/')) {
    res.status(statusCode).json({
      ok: false,
      error:
        statusCode < 500 && typeof errObj?.message === 'string' && errObj.message.trim()
          ? errObj.message.trim().slice(0, 240)
          : 'An unexpected server error occurred. Please try again.',
    });
    return;
  }

  res.status(statusCode).send(statusCode >= 500 ? 'Internal Server Error' : 'Bad Request');
}
