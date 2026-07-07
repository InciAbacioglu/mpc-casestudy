import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  // Gelen tüm verileri DTO'lara göre otomatik doğrula
  app.useGlobalPipes(
    new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true }),
  );

  // Frontend'in (farklı port) API'ye erişebilmesi için
  app.enableCors();

  await app.listen(process.env.PORT ?? 3000);
}
bootstrap();
