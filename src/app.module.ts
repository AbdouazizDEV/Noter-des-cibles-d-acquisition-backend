import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { PresentationModule } from './core/presentation/presentation.module';

@Module({
  imports: [ConfigModule.forRoot({ isGlobal: true }), PresentationModule],
})
export class AppModule {}
