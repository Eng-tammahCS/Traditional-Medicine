import { applyDecorators, PreconditionFailedException } from '@nestjs/common';
import { ApiHeader, ApiResponse } from '@nestjs/swagger';

export const VersionedWrite = () => applyDecorators(
  ApiHeader({
    name: 'If-Match', required: false,
    description: 'رقم نسخة المادة أو وقت تحديث المصدر بصيغة ISO، بين علامتي اقتباس مزدوجتين.',
  }),
  ApiResponse({ status: 412, description: 'تغيّر السجل منذ فتحه. يلزم الاطلاع على النسخة الأخيرة.' }),
);

// Compare only after checking access and locking the row in the same write transaction.
export function requireUnchanged(header: string | undefined, version: number | Date) {
  if (header === undefined) return;
  const value = typeof version === 'number' ? version : version.toISOString();
  if (header !== '"' + value + '"') {
    throw new PreconditionFailedException('تغيّر السجل منذ فتحه. أعد فتحه لمراجعة النسخة الأخيرة قبل المتابعة.');
  }
}
