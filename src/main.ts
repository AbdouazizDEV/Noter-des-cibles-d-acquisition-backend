import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule);
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  const config = new DocumentBuilder()
    .setTitle("Notation des cibles d'acquisition")
    .setDescription(
      "API de gestion, d'enrichissement et de notation des entreprises candidates à une acquisition.",
    )
    .setVersion('1.0')
    .addApiKey(
      { type: 'apiKey', name: 'X-USER-TOKEN', in: 'header' },
      'user-token',
    )
    .build();

  SwaggerModule.setup('api/docs', app, SwaggerModule.createDocument(app, config));

  await app.listen(process.env.PORT ?? 3000);
}

void bootstrap();
