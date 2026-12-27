// Preview is an explicit, separate build. A failed API call must never enable demo data.
export const LIVE = process.env.NEXT_PUBLIC_DATA_MODE !== 'demo'
