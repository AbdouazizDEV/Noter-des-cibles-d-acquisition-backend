import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { UnauthenticatedError } from '../domain/domain-error';
import { AuthenticateUser } from '../../identity/application/authenticate-user';
import { AuthenticatedRequest } from './authenticated-request';
import { IS_PUBLIC_KEY } from './public.decorator';

@Injectable()
export class UserTokenGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly authenticateUser: AuthenticateUser,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) {
      return true;
    }

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const header = request.headers['x-user-token'];
    const token = Array.isArray(header) ? header[0] : header;
    if (token === undefined || token.trim() === '') {
      throw new UnauthenticatedError('Le jeton est obligatoire.');
    }
    request.user = await this.authenticateUser.execute(token);
    return true;
  }
}
