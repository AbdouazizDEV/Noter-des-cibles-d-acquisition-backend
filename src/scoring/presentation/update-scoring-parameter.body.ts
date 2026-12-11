import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsBoolean, IsObject, IsOptional, IsString } from 'class-validator';

export class UpdateScoringParameterBody {
  @ApiPropertyOptional({ example: '40', description: 'Poids positif ou nul. La somme des poids actifs doit rester strictement positive.' })
  @IsOptional()
  @Transform(({ value }: { value: unknown }) => (value === undefined || value === null ? value : String(value)))
  @IsString()
  weight?: string;

  @ApiPropertyOptional({ example: true })
  @IsOptional()
  @IsBoolean()
  active?: boolean;

  @ApiPropertyOptional({
    example: { type: 'BETWEEN_INCLUSIVE', min: '500000', max: '2000000' },
    description: 'BETWEEN_INCLUSIVE, STARTS_WITH_ANY, EQUALS ou GREATER_THAN.',
  })
  @IsOptional()
  @IsObject()
  rule?: Record<string, unknown>;
}
