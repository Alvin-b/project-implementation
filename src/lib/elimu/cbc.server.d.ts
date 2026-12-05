export function handleParentPublic(
  path: string,
  method: string,
  body: Record<string, unknown>,
  query: URLSearchParams,
  env: unknown,
  helpers: unknown,
): Promise<unknown>;

export function handleCbc(
  path: string,
  method: string,
  body: Record<string, unknown>,
  query: URLSearchParams,
  env: unknown,
  access: unknown,
  author: string,
  helpers: unknown,
): Promise<unknown>;

export function parentLinkExpiresAt(createdAt: string): Date | null;
