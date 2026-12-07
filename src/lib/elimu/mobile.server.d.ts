export function handleMobilePublic(
  request: Request,
  path: string,
  method: string,
  body: Record<string, unknown>,
  query: URLSearchParams,
  env: unknown,
  helpers: unknown,
): Promise<Response | null>;

export function handleIntegrationKeys(
  path: string,
  method: string,
  body: Record<string, unknown>,
  env: unknown,
  access: unknown,
  helpers: unknown,
): Promise<Response | null>;
