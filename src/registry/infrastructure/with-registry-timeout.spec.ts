import { RegistryUnavailableError } from '../domain/registry-unavailable.error';
import { withRegistryTimeout } from './with-registry-timeout';

describe('withRegistryTimeout', () => {
  it('laisse passer une réponse et transforme un silence en indisponibilité', async () => {
    await expect(withRegistryTimeout(Promise.resolve('ok'), 50)).resolves.toBe('ok');
    await expect(withRegistryTimeout(new Promise(() => undefined), 20)).rejects.toBeInstanceOf(RegistryUnavailableError);
  });
});
