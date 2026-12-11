import { INestApplication, Logger, ValidationPipe } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { DomainExceptionFilter } from './core/presentation/domain-exception.filter';

export const USER_TOKEN_SECURITY = 'user-token';

export function configureApp(app: INestApplication): void {
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  app.useGlobalFilters(new DomainExceptionFilter());
}

export function setupSwagger(app: INestApplication): void {
  const config = new DocumentBuilder()
    .setTitle("Notation des cibles d'acquisition")
    .setDescription(
      "API de gestion, d'enrichissement et de notation des entreprises candidates à une acquisition. " +
        "L'utilisateur est identifié par l'en-tête X-USER-TOKEN. Son entité est résolue côté serveur : " +
        "une cible d'une autre entité répond 404.",
    )
    .setVersion('1.0')
    .addTag('Identité')
    .addTag('Cibles')
    .addTag('Notation')
    .addTag('Calculs')
    .addTag('Registre')
    .addApiKey(
      {
        type: 'apiKey',
        name: 'X-USER-TOKEN',
        in: 'header',
        description: "Jeton fixe de l'utilisateur.",
      },
      USER_TOKEN_SECURITY,
    )
    .build();

  SwaggerModule.setup('api/docs', app, SwaggerModule.createDocument(app, config));
}

export function logSwaggerUrl(port: string | number): void {
  Logger.log(`Documentation Swagger : http://localhost:${port}/api/docs`, 'Bootstrap');
}
