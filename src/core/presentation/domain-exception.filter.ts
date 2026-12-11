import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus } from '@nestjs/common';
import { Response } from 'express';
import {
  InvalidInputError,
  NotFoundError,
  UnauthenticatedError,
} from '../domain/domain-error';
import { DuplicateRecordError, PersistenceError } from '../domain/persistence-error';
import { RegistryUnavailableError } from '../../registry/domain/registry-unavailable.error';
import { ScoringError } from '../../scoring/domain/scoring-error';

@Catch()
export class DomainExceptionFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost): void {
    const response = host.switchToHttp().getResponse<Response>();
    if (exception instanceof HttpException) {
      const body = exception.getResponse();
      response.status(exception.getStatus()).json(typeof body === 'string' ? { message: body } : body);
      return;
    }

    const mapped = mapException(exception);
    response.status(mapped.status).json({ message: mapped.message });
  }
}

function mapException(exception: unknown): { status: number; message: string } {
  if (exception instanceof NotFoundError) {
    return { status: HttpStatus.NOT_FOUND, message: exception.message };
  }
  if (exception instanceof UnauthenticatedError) {
    return { status: HttpStatus.UNAUTHORIZED, message: exception.message };
  }
  if (exception instanceof RegistryUnavailableError) {
    return { status: HttpStatus.SERVICE_UNAVAILABLE, message: exception.message };
  }
  if (exception instanceof InvalidInputError || exception instanceof ScoringError) {
    return { status: HttpStatus.BAD_REQUEST, message: exception.message };
  }
  if (exception instanceof DuplicateRecordError) {
    return { status: HttpStatus.CONFLICT, message: exception.message };
  }
  if (exception instanceof PersistenceError) {
    return { status: HttpStatus.BAD_REQUEST, message: exception.message };
  }
  return { status: HttpStatus.INTERNAL_SERVER_ERROR, message: 'Une erreur interne est survenue.' };
}
