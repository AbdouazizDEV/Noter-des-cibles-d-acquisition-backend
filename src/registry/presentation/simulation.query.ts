import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional } from 'class-validator';

export class SimulationQuery {
  @ApiPropertyOptional({
    enum: ['true', 'false'],
    description: 'true simule une panne du registre, sans réessayer.',
  })
  @IsOptional()
  @IsIn(['true', 'false'])
  fail?: 'true' | 'false';
}
