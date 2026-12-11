import { ApiProperty } from '@nestjs/swagger';
import { CalculationResponse } from '../../calculations/presentation/calculation.response';
import { TargetDetailResponse } from './target.response';

export class EnrichResponse {
  @ApiProperty({ description: 'false lorsque l\'effectif et le résultat net sont déjà renseignés : le registre n\'est pas appelé.' })
  registryCalled!: boolean;

  @ApiProperty({ type: [String], example: ['netIncome'] })
  filled!: string[];

  @ApiProperty({ type: [String], example: [] })
  unavailable!: string[];

  @ApiProperty({ type: TargetDetailResponse })
  target!: TargetDetailResponse;

  @ApiProperty({ type: CalculationResponse, nullable: true })
  calculation!: CalculationResponse | null;
}
