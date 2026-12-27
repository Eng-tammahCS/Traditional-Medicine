import { ArgumentsHost, BadRequestException, Catch, ExceptionFilter, HttpException, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { ValidationError } from 'class-validator';
import type { Response } from 'express';

const messages: Record<number, string> = {
  400: 'بيانات الطلب غير صالحة.', 401: 'يلزم تسجيل الدخول.',
  403: 'لا تملك الصلاحية المطلوبة.', 404: 'العنصر المطلوب غير موجود.',
  409: 'تعارضت العملية مع بيانات مسجلة. أعد تحميل البيانات وحاول مجددًا.',
  413: 'حجم الطلب أكبر من الحد المسموح.', 415: 'نوع الملف غير مسموح به.',
  429: 'تجاوزت عدد المحاولات المسموح بها.', 500: 'تعذر إتمام العملية.',
  503: 'الخدمة غير متاحة حاليًا.',
};

export function validationError(errors: ValidationError[]) {
  return new BadRequestException({
    message: messages[400],
    fields: errors.map(({ property, constraints }) => ({
      field: property,
      message: constraints?.whitelistValidation ? 'هذا الحقل غير مسموح به.' : 'تحقق من قيمة الحقل ونوعه.',
    })),
  });
}

@Catch()
export class ApiErrorFilter implements ExceptionFilter {
  catch(error: unknown, host: ArgumentsHost) {
    const response = host.switchToHttp().getResponse<Response>();
    if (response.headersSent) return response.end();
    let status = 500;
    let message: string | undefined;
    let fields: unknown;
    if (error instanceof HttpException) {
      status = error.getStatus();
      const detail = error.getResponse();
      if (typeof detail === 'object' && 'fields' in detail) fields = detail.fields;
      if (status < 500 && /[\u0600-\u06FF]/.test(error.message)) message = error.message;
    } else if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === 'P2025') status = 404;
      if (['P2002', 'P2003', 'P2034'].includes(error.code)) status = 409;
      // Serializable conflicts can also come from the explicit SELECT ... FOR UPDATE.
      if (error.code === 'P2010' && ['40001', '40P01'].includes(String(error.meta?.code))) status = 409;
      if (['P2000', 'P2004', 'P2023'].includes(error.code)) status = 400;
      if (error.code === 'P2024') status = 503;
    }
    if (status >= 500) {
      const kind = error instanceof Error ? error.name : 'UnknownError';
      Logger.error({ kind, status, code: error instanceof Prisma.PrismaClientKnownRequestError ? error.code : undefined }, 'API');
    }
    response.status(status).json({ statusCode: status, message: message || messages[status] || messages[500], fields });
  }
}
