import { Request } from 'express';
import { CurrentUser } from '../../identity/domain/current-user';

export interface AuthenticatedRequest extends Request {
  user: CurrentUser;
}
