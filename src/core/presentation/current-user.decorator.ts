import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { CurrentUser } from '../../identity/domain/current-user';
import { AuthenticatedRequest } from './authenticated-request';

export const CurrentUserParam = createParamDecorator(
  (_data: unknown, context: ExecutionContext): CurrentUser => {
    return context.switchToHttp().getRequest<AuthenticatedRequest>().user;
  },
);
