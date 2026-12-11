import { ArgumentsHost, BadRequestException, HttpStatus } from '@nestjs/common';
import { RegistryUnavailableError } from '../../registry/domain/registry-unavailable.error';
import { NotFoundError, UnauthenticatedError } from '../domain/domain-error';
import { DomainExceptionFilter } from './domain-exception.filter';

describe('DomainExceptionFilter', () => {
  const filter = new DomainExceptionFilter();

  it('traduit une cible absente en 404, un jeton inconnu en 401 et une panne du registre en 503', () => {
    const notFound = capture(new NotFoundError('Cible introuvable.'));
    const unauthorized = capture(new UnauthenticatedError('Jeton inconnu.'));

    expect(notFound).toEqual({ status: HttpStatus.NOT_FOUND, body: { message: 'Cible introuvable.' } });
    expect(unauthorized).toEqual({ status: HttpStatus.UNAUTHORIZED, body: { message: 'Jeton inconnu.' } });
    expect(capture(new RegistryUnavailableError('Le registre est indisponible.'))).toEqual({
      status: HttpStatus.SERVICE_UNAVAILABLE,
      body: { message: 'Le registre est indisponible.' },
    });
  });

  it('laisse passer une erreur de validation HTTP', () => {
    const result = capture(new BadRequestException('Pagination invalide.'));
    expect(result.status).toBe(HttpStatus.BAD_REQUEST);
    expect(result.body).toMatchObject({ message: 'Pagination invalide.' });
  });

  function capture(exception: unknown): { status: number; body: unknown } {
    let statusCode = 0;
    let payload: unknown;
    const host = {
      switchToHttp: () => ({
        getResponse: () => ({
          status: (code: number) => {
            statusCode = code;
            return { json: (body: unknown) => { payload = body; } };
          },
        }),
      }),
    } as unknown as ArgumentsHost;
    filter.catch(exception, host);
    return { status: statusCode, body: payload };
  }
});
