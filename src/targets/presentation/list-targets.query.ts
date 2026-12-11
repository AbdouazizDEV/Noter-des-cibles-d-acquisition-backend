import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, Max, Min } from 'class-validator';
import { SortDirection, TargetSortField } from '../domain/target.repository';

export class ListTargetsQueryDto {
  @ApiPropertyOptional({ example: 1, default: 1 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number;

  @ApiPropertyOptional({ example: 20, default: 20, maximum: 100 })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number;

  @ApiPropertyOptional({ enum: ['score', 'completeness', 'name', 'createdAt'], default: 'score' })
  @IsOptional()
  @IsIn(['score', 'completeness', 'name', 'createdAt'])
  sort?: TargetSortField;

  @ApiPropertyOptional({ enum: ['asc', 'desc'], default: 'desc' })
  @IsOptional()
  @IsIn(['asc', 'desc'])
  direction?: SortDirection;

  @ApiPropertyOptional({ example: 'Alpha', description: 'Recherche sur le nom ou le SIREN.' })
  @IsOptional()
  @IsString()
  search?: string;
}
