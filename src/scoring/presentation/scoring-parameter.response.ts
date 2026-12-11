import { ApiProperty } from '@nestjs/swagger';
import { ScoringParameter } from '../domain/scoring-parameter';
import { ComparisonRule } from '../domain/scoring.types';

export class ScoringParameterResponse {
  @ApiProperty()
  id!: string;

  @ApiProperty({ example: 'REVENUE' })
  criterion!: string;

  @ApiProperty({ example: '30' })
  weight!: string;

  @ApiProperty({ example: true })
  active!: boolean;

  @ApiProperty({ example: { type: 'BETWEEN_INCLUSIVE', min: '500000', max: '2000000' } })
  rule!: ComparisonRule;

  @ApiProperty({ example: 1 })
  configVersion!: number;

  @ApiProperty({ example: '2026-01-15T00:00:00.000Z' })
  updatedAt!: string;
}

export function toScoringParameterResponse(parameter: ScoringParameter): ScoringParameterResponse {
  return {
    id: parameter.id,
    criterion: parameter.criterion,
    weight: parameter.weight,
    active: parameter.active,
    rule: parameter.rule,
    configVersion: parameter.configVersion,
    updatedAt: parameter.updatedAt.toISOString(),
  };
}
