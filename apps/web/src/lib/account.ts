import { z } from 'zod'

// Account forms must accept the same email addresses as the preview sign-in form.
const emailAddress = z.email().max(254)

export function identityProblem(fullName: string, email: string) {
  const visible = fullName.replace(/[\s\p{C}\p{M}ـ]/gu, '')
  if (Array.from(visible).length < 2 || Array.from(fullName).length > 120)
    return { field: 'fullName', message: 'أدخل اسمًا من حرفين إلى ١٢٠ حرفًا.' }
  if (!emailAddress.safeParse(email).success)
    return { field: 'email', message: 'أدخل بريدًا إلكترونيًا صحيحًا.' }
}
