import { InvalidInputError, UnauthenticatedError } from '../../core/domain/domain-error';
import { CurrentUser } from '../domain/current-user';
import { UserRepository } from '../domain/user.repository';

export class AuthenticateUser {
  constructor(private readonly users: UserRepository) {}

  async execute(token: string): Promise<CurrentUser> {
    const normalized = token.trim();
    if (normalized === '') {
      throw new InvalidInputError('Le jeton est obligatoire.');
    }
    const user = await this.users.findByToken(normalized);
    if (user === null) {
      throw new UnauthenticatedError('Jeton inconnu.');
    }
    return user;
  }
}
