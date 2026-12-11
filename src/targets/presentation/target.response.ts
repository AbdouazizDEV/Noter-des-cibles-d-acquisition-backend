import { ApiProperty } from '@nestjs/swagger';
import { DataOrigin, RetrievalStatus } from '../../scoring/domain/scoring.types';
import { FieldValue, Target } from '../domain/target';

export class FieldResponse {
  @ApiProperty({ nullable: true, example: '1200000' })
  value!: string | null;

  @ApiProperty({ nullable: true, enum: ['CSV', 'REGISTRY'], example: 'CSV' })
  origin!: DataOrigin | null;

  @ApiProperty({ nullable: true, example: '2026-01-15T00:00:00.000Z' })
  obtainedAt!: string | null;

  @ApiProperty({ enum: ['PRESENT', 'MISSING', 'UNAVAILABLE'], example: 'PRESENT' })
  retrievalStatus!: RetrievalStatus;
}

export class TargetSummaryResponse {
  @ApiProperty()
  id!: string;

  @ApiProperty({ example: '111111111' })
  siren!: string;

  @ApiProperty({ example: 'Alpha Logiciels' })
  name!: string;

  @ApiProperty({ nullable: true, example: '100.00' })
  latestScore!: string | null;

  @ApiProperty({ nullable: true, example: '100.00' })
  latestCompleteness!: string | null;

  @ApiProperty({ nullable: true, example: '2026-02-01T00:00:00.000Z' })
  latestCalculatedAt!: string | null;

  @ApiProperty({
    example: false,
    description:
      "Vrai lorsqu'un champ fourni par le registre est vide et indisponible. Le score est alors incomplet pour cette raison.",
  })
  registryUnavailable!: boolean;
}

export class TargetFieldsResponse {
  @ApiProperty({ type: FieldResponse })
  revenue!: FieldResponse;

  @ApiProperty({ type: FieldResponse })
  employeeCount!: FieldResponse;

  @ApiProperty({ type: FieldResponse })
  nafCode!: FieldResponse;

  @ApiProperty({ type: FieldResponse })
  region!: FieldResponse;

  @ApiProperty({ type: FieldResponse })
  netIncome!: FieldResponse;
}

export class TargetDetailResponse extends TargetSummaryResponse {
  @ApiProperty({ type: TargetFieldsResponse })
  fields!: TargetFieldsResponse;
}

export class TargetPageResponse {
  @ApiProperty({ type: [TargetSummaryResponse] })
  items!: TargetSummaryResponse[];

  @ApiProperty({ example: 1 })
  total!: number;

  @ApiProperty({ example: 1 })
  page!: number;

  @ApiProperty({ example: 20 })
  limit!: number;
}

export function toTargetSummary(target: Target): TargetSummaryResponse {
  return {
    id: target.id,
    siren: target.siren,
    name: target.name,
    latestScore: target.latestScore,
    latestCompleteness: target.latestCompleteness,
    latestCalculatedAt: toIso(target.latestCalculatedAt),
    registryUnavailable: isRegistryUnavailable(target),
  };
}

function isRegistryUnavailable(target: Target): boolean {
  return isEmptyUnavailable(target.employeeCount) || isEmptyUnavailable(target.netIncome);
}

function isEmptyUnavailable(field: FieldValue): boolean {
  return (field.value === null || field.value.trim() === '') && field.retrievalStatus === 'UNAVAILABLE';
}

export function toTargetDetail(target: Target): TargetDetailResponse {
  return {
    ...toTargetSummary(target),
    fields: {
      revenue: toField(target.revenue),
      employeeCount: toField(target.employeeCount),
      nafCode: toField(target.nafCode),
      region: toField(target.region),
      netIncome: toField(target.netIncome),
    },
  };
}

function toField(field: FieldValue): FieldResponse {
  return {
    value: field.value,
    origin: field.origin,
    obtainedAt: toIso(field.obtainedAt),
    retrievalStatus: field.retrievalStatus,
  };
}

function toIso(value: Date | null): string | null {
  return value === null ? null : value.toISOString();
}

export const targetSummaryExample: TargetSummaryResponse = {
  id: '4c0b6b0e-1b1a-4c1a-9c1a-6d0b6b0e1b1a',
  siren: '111111111',
  name: 'Alpha Logiciels',
  latestScore: '100.00',
  latestCompleteness: '100.00',
  latestCalculatedAt: '2026-02-01T00:00:00.000Z',
  registryUnavailable: false,
};
