import { INestApplication, ValidationPipe } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import cookieParser from 'cookie-parser';
import type { NextFunction, Request, Response } from 'express';
import { SESSION_COOKIE } from '../auth/session';
import { ApiErrorFilter, validationError } from './errors';

export function configureApplication(app: INestApplication) {
  app.setGlobalPrefix(process.env.API_PREFIX ?? 'api/v1');
  app.enableCors({ origin: process.env.CORS_ORIGIN, credentials: true });
  app.use(cookieParser());
  app.use((_req: Request, res: Response, next: NextFunction) => {
    res.removeHeader('X-Powered-By');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'no-store');
    next();
  });
  app.useGlobalFilters(new ApiErrorFilter());
  app.useGlobalPipes(new ValidationPipe({
    transform: true, whitelist: true, forbidNonWhitelisted: true, forbidUnknownValues: true,
    validationError: { target: false, value: false }, exceptionFactory: validationError,
  }));
  const config = new DocumentBuilder()
    .setTitle('منصة الطب الأصيل')
    .setDescription('واجهات التوثيق والمراجعة والنشر. مسارات الزائر تعرض المنشور فقط.')
    .setVersion('1.0')
    .addBearerAuth()
    .addCookieAuth(SESSION_COOKIE, { type: 'apiKey', in: 'cookie' }, 'cookieAuth')
    .build();
  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('api/docs', app, document, { swaggerOptions: { persistAuthorization: false } });
  return document;
}
