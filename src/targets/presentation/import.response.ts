import { ApiProperty } from '@nestjs/swagger';

export class ImportedTargetResponse {
  @ApiProperty({ example: 2 })
  line!: number;

  @ApiProperty({ example: '111111111' })
  siren!: string;

  @ApiProperty({ example: 'Alpha Logiciels' })
  name!: string;

  @ApiProperty()
  targetId!: string;

  @ApiProperty({ nullable: true, example: '100.00' })
  score!: string | null;

  @ApiProperty({ example: '100.00' })
  completeness!: string;
}

export class RejectedTargetRowResponse {
  @ApiProperty({ example: 3 })
  line!: number;

  @ApiProperty({ example: '222222222' })
  siren!: string;

  @ApiProperty({ example: "Cette ligne n'appartient pas à votre entité." })
  reason!: string;
}

export class ImportResponse {
  @ApiProperty({ type: [ImportedTargetResponse] })
  imported!: ImportedTargetResponse[];

  @ApiProperty({ type: [RejectedTargetRowResponse] })
  rejected!: RejectedTargetRowResponse[];
}
