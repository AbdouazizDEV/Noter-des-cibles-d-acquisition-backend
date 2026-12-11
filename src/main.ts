import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { configureApp, logSwaggerUrl, setupSwagger } from './configure-app';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule);
  configureApp(app);
  setupSwagger(app);
  const port = process.env.PORT ?? 3000;
  await app.listen(port);
  logSwaggerUrl(port);
}

void bootstrap();
