const megabyte = 1024 * 1024
const defaultLimit = 15 * megabyte

export function attachmentLimitLabel(limit = defaultLimit) {
  return (limit / megabyte).toLocaleString('ar-EG') + ' ميغابايت'
}

// Read just the bytes checked by Nest before creating a draft or reference.
// The API always revalidates the received file independently.
export async function validateAttachment(file: File, limit = defaultLimit) {
  if (!file.size || file.size > limit)
    throw new Error('اختر ملفًا غير فارغ لا يتجاوز ' + attachmentLimitLabel(limit) + '.')
  const name = file.name.trim()
  if (!name || name.length > 255 || /[\x00-\x1f\x7f/\x5c:\u202a-\u202e\u2066-\u2069]/.test(name))
    throw new Error('غيّر اسم الملف وتجنّب الرموز الخاصة، ثم أعد اختياره.')

  const start = new Uint8Array(await file.slice(0, 16).arrayBuffer())
  const end = new Uint8Array(await file.slice(-1024).arrayBuffer())
  const begins = (...bytes: number[]) => bytes.every((value, i) => start[i] === value)
  const ends = (...bytes: number[]) => bytes.every((value, i) => end[end.length - bytes.length + i] === value)
  if (file.type === 'image/jpeg' && /\.jpe?g$/i.test(name) && file.size > 10 &&
      begins(255, 216, 255) && ends(255, 217)) return
  if (file.type === 'image/png' && /\.png$/i.test(name) && file.size > 45 &&
      begins(137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13, 73, 72, 68, 82) &&
      ends(0, 0, 0, 0, 73, 69, 78, 68, 174, 66, 96, 130)) return
  if (file.type === 'application/pdf' && /\.pdf$/i.test(name) &&
      /^%PDF-(1\.[0-7]|2\.0)\s/.test(String.fromCharCode(...start)) &&
      /%%EOF\s*$/.test(String.fromCharCode(...end))) return
  throw new Error('تحقّق من اكتمال الملف وامتداده. الصيغ المتاحة هي PDF وJPEG وPNG.')
}
