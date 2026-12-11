import { CurrentUser, NewUser } from './current-user';

export abstract class UserRepository {
  abstract findByToken(token: string): Promise<CurrentUser | null>;
  abstract create(user: NewUser): Promise<CurrentUser>;
}
