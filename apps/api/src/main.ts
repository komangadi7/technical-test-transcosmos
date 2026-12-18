import { Logger, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { AppModule } from './app.module';
import { ACCESS_TOKEN_COOKIE } from './common/utils/cookies';

/**
 * Entry point API.
 * Guard (throttler, JWT, roles) dan HttpExceptionFilter didaftarkan lewat APP_GUARD/APP_FILTER
 * di AppModule agar konsisten juga saat e2e test membuat app dari AppModule.
 */
async function bootstrap(): Promise<void> {
  const app = await NestFactory.create(AppModule);
  const config = app.get(ConfigService);

  app.setGlobalPrefix('api');

  // CSP dimatikan agar Swagger UI (inline script) tetap jalan; header helmet lain tetap aktif.
  app.use(helmet({ contentSecurityPolicy: false }));
  app.use(cookieParser());

  const corsOrigins = config
    .get<string>('CORS_ORIGIN', 'http://localhost:3000')
    .split(',')
    .map((origin) => origin.trim())
    .filter((origin) => origin.length > 0);
  app.enableCors({ origin: corsOrigins, credentials: true });
  app.enableShutdownHooks();

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: { enableImplicitConversion: true },
    }),
  );

  const swaggerConfig = new DocumentBuilder()
    .setTitle('Task Platform API')
    .setDescription(
      'REST API technical test: autentikasi cookie httpOnly, RBAC, task workflow, komentar, dan event tracking (PostgreSQL + MongoDB).',
    )
    .setVersion('1.0')
    .addCookieAuth(ACCESS_TOKEN_COOKIE, { type: 'apiKey', in: 'cookie' })
    .addBearerAuth()
    .build();
  const document = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup('api/docs', app, document, {
    swaggerOptions: { persistAuthorization: true },
  });

  const port = config.get<number>('PORT', 4000);
  await app.listen(port);
  Logger.log(`API siap di http://localhost:${port}/api — Swagger: http://localhost:${port}/api/docs`, 'Bootstrap');
}

void bootstrap();
