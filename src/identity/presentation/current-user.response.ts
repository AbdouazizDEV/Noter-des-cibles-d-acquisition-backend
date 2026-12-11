import { ApiProperty } from '@nestjs/swagger';
import { CurrentUser } from '../domain/current-user';

export class EntityResponse {
  @ApiProperty({ example: '8d0b6b0e-1b1a-4c1a-9c1a-6d0b6b0e1b1a' })
  id!: string;

  @ApiProperty({ example: 'HORUS' })
  code!: string;

  @ApiProperty({ example: 'Horus' })
  name!: string;
}

export class CurrentUserResponse {
  @ApiProperty({ example: '5c0b6b0e-1b1a-4c1a-9c1a-6d0b6b0e1b1a' })
  id!: string;

  @ApiProperty({ example: 'Analyste Horus' })
  displayName!: string;

  @ApiProperty({ type: EntityResponse })
  entity!: EntityResponse;
}

export function toCurrentUserResponse(user: CurrentUser): CurrentUserResponse {
  return {
    id: user.id,
    displayName: user.displayName,
    entity: {
      id: user.entityId,
      code: user.entityCode,
      name: user.entityName,
    },
  };
}
