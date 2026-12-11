import { ApiProperty } from '@nestjs/swagger';

export class RegistryCompanyResponse {
  @ApiProperty({ example: '222222222' })
  siren!: string;

  @ApiProperty({ example: 12, description: "Effectif fourni par le registre." })
  effectif!: number;

  @ApiProperty({ example: 50000, description: 'Résultat net fourni par le registre.' })
  resultat_net!: number;
}
