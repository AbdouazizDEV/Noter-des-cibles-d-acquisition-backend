import { RegistryUnavailableError } from '../domain/registry-unavailable.error';

export const REGISTRY_TIMEOUT_MS = 2000;

export function withRegistryTimeout<T>(work: Promise<T>, timeoutMs = REGISTRY_TIMEOUT_MS): Promise<T> {
  return new Promise((resolve, reject) => {
    let settled = false;
    const timer = setTimeout(() => {
      if (settled) {
        return;
      }
      settled = true;
      reject(new RegistryUnavailableError("Le registre n'a pas répondu à temps."));
    }, timeoutMs);

    work.then(
      (value) => {
        if (settled) {
          return;
        }
        settled = true;
        clearTimeout(timer);
        resolve(value);
      },
      (error: unknown) => {
        if (settled) {
          return;
        }
        settled = true;
        clearTimeout(timer);
        reject(error);
      },
    );
  });
}
