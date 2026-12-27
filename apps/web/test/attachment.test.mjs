import test from 'node:test'
import assert from 'node:assert/strict'
import { attachmentLimitLabel, validateAttachment } from '../src/lib/attachment.ts'

const pdf = new File(['%PDF-1.7\n', 'وثيقة', '\n%%EOF\n'], 'وثيقة.pdf', { type: 'application/pdf' })
const png = new File([Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aTKsAAAAASUVORK5CYII=',
  'base64',
)], 'مرجع.PNG', { type: 'image/png' })
const jpeg = new File([Buffer.from('ffd8ffe000104a46494600010100ffd9', 'hex')], 'مصدر.jpeg', { type: 'image/jpeg' })

test('Live preflight respects the current server limit, including the boundary', async () => {
  await validateAttachment(pdf, pdf.size)
  await assert.rejects(validateAttachment(pdf, pdf.size - 1), /يتجاوز/)
  assert.match(attachmentLimitLabel(2 * 1024 * 1024), /٢/)
})

test('Reject truncated or mislabeled uploads before creating a live record', async () => {
  for (const file of [pdf, png, jpeg]) {
    await validateAttachment(file)
    const { type, name } = file
    await assert.rejects(validateAttachment(new File([file.slice(0, -4)], name, { type })), /اكتمال/)
    await assert.rejects(validateAttachment(new File([file], name + '.txt', { type })), /اكتمال/)
    await assert.rejects(validateAttachment(new File([file], name, { type: 'text/plain' })), /اكتمال/)
    await assert.rejects(validateAttachment(new File([file], '../' + name, { type })), /اسم الملف/)
  }
})
