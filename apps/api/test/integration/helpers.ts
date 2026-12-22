/**
 * Shared helpers for the integration tests. They call the services
 * internally (no provider) with an admin user, so no JWT is needed.
 */
import type { Application } from "../../src/declarations";

export function adminParams(email = "admin@example.com") {
  return { user: { email, permissions: ["admin"] } } as any;
}

export async function createMessage(
  app: Application,
  data: { text: string; messagePassword: string; to?: string },
  email = "admin@example.com",
): Promise<any> {
  return app.service("message").create({ ...data } as any, adminParams(email));
}

/** Gets a message. With `password` the text is decrypted, without it the stored text is returned. */
export async function getMessage(
  app: Application,
  id: string,
  password?: string,
  email = "admin@example.com",
): Promise<any> {
  const params = adminParams(email);
  if (password !== undefined) {
    params.headers = { key: password };
  }
  return app.service("message").get(id, params);
}
