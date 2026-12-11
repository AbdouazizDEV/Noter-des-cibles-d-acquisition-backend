import { ApiProperty } from '@nestjs/swagger';
import { EvaluatedCriterion, ScoreResult } from '../../scoring/domain/scoring.types';
import { CalculationRecord } from '../domain/calculation';

export class EvaluatedCriterionResponse {
  @ApiProperty({ example: 'REVENUE' })
  criterion!: string;

  @ApiProperty({ nullable: true, example: '1200000' })
  value!: string | null;

  @ApiProperty({ enum: ['MATCH', 'NO_MATCH', 'UNKNOWN', 'UNAVAILABLE'], example: 'MATCH' })
  status!: string;

  @ApiProperty({ example: '30' })
  weight!: string;

  @ApiProperty({ nullable: true, example: 'CSV' })
  origin!: string | null;

  @ApiProperty({ nullable: true, example: '2026-01-15T00:00:00.000Z' })
  sourceDate!: string | null;
}

export class ScoreResultResponse {
  @ApiProperty({ nullable: true, example: '58.33' })
  score!: string | null;

  @ApiProperty({ example: '60.00' })
  completeness!: string;

  @ApiProperty({ example: '100' })
  totalWeight!: string;

  @ApiProperty({ example: '60' })
  knownWeight!: string;

  @ApiProperty({ example: '40' })
  unknownWeight!: string;

  @ApiProperty({ example: '0' })
  unavailableWeight!: string;

  @ApiProperty({ example: '35' })
  matchedWeight!: string;

  @ApiProperty({ example: true })
  calculable!: boolean;

  @ApiProperty({ nullable: true, example: null })
  reason!: string | null;

  @ApiProperty({ type: [EvaluatedCriterionResponse] })
  evaluatedCriteria!: EvaluatedCriterionResponse[];
}

export class CalculationResponse extends ScoreResultResponse {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  targetId!: string;

  @ApiProperty({ example: 1 })
  parametersVersion!: number;

  @ApiProperty({ example: '2026-02-01T00:00:00.000Z' })
  calculatedAt!: string;
}

export class ReplayResponse {
  @ApiProperty({ type: CalculationResponse })
  calculation!: CalculationResponse;

  @ApiProperty({ type: ScoreResultResponse })
  replayed!: ScoreResultResponse;
}

export function toCalculationResponse(calculation: CalculationRecord): CalculationResponse {
  return {
    id: calculation.id,
    targetId: calculation.targetId,
    parametersVersion: calculation.parametersVersion,
    calculatedAt: calculation.calculatedAt.toISOString(),
    score: calculation.score,
    completeness: calculation.completeness,
    totalWeight: calculation.totalWeight,
    knownWeight: calculation.knownWeight,
    unknownWeight: calculation.unknownWeight,
    unavailableWeight: calculation.unavailableWeight,
    matchedWeight: calculation.matchedWeight,
    calculable: calculation.calculable,
    reason: calculation.reason,
    evaluatedCriteria: calculation.criteriaSnapshot.map(toCriterionResponse),
  };
}

export function toScoreResponse(result: ScoreResult): ScoreResultResponse {
  return {
    score: result.score,
    completeness: result.completeness,
    totalWeight: result.totalWeight,
    knownWeight: result.knownWeight,
    unknownWeight: result.unknownWeight,
    unavailableWeight: result.unavailableWeight,
    matchedWeight: result.matchedWeight,
    calculable: result.calculable,
    reason: result.reason,
    evaluatedCriteria: result.evaluatedCriteria.map(toCriterionResponse),
  };
}

function toCriterionResponse(criterion: EvaluatedCriterion): EvaluatedCriterionResponse {
  return {
    criterion: criterion.criterion,
    value: criterion.value,
    status: criterion.status,
    weight: criterion.weight,
    origin: criterion.origin,
    sourceDate: criterion.sourceDate === null ? null : criterion.sourceDate.toISOString(),
  };
}
