import { Prisma } from '@prisma/client';
import { guardWrite } from '../../core/infrastructure/database/prisma-error';
import { PrismaService } from '../../core/infrastructure/database/prisma.service';
import { CurrentUser, NewUser } from '../domain/current-user';
import { UserRepository } from '../domain/user.repository';

type UserDb = PrismaService | Prisma.TransactionClient;

const userWithEntity = {
  entity: true,
} satisfies Prisma.UserInclude;

type UserWithEntity = Prisma.UserGetPayload<{ include: typeof userWithEntity }>;

export class PrismaUserRepository extends UserRepository {
  constructor(private readonly db: UserDb) {
    super();
  }

  async findByToken(token: string): Promise<CurrentUser | null> {
    const row = await this.db.user.findUnique({
      where: { token },
      include: userWithEntity,
    });
    return row === null ? null : toCurrentUser(row);
  }

  async create(user: NewUser): Promise<CurrentUser> {
    const row = await guardWrite(() =>
      this.db.user.create({
        data: {
          entityId: user.entityId,
          token: user.token,
          displayName: user.displayName,
        },
        include: userWithEntity,
      }),
    );
    return toCurrentUser(row);
  }
}

function toCurrentUser(row: UserWithEntity): CurrentUser {
  return {
    id: row.id,
    displayName: row.displayName,
    entityId: row.entityId,
    entityCode: row.entity.code,
    entityName: row.entity.name,
  };
}
