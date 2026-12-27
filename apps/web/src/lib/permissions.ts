import type { Role } from './types'
export const permissions: Record<string, Role[]> = {
  '/users': ['SYSTEM_ADMIN'],
  '/settings': ['SYSTEM_ADMIN'],
  '/reports': ['SYSTEM_ADMIN', 'CONTENT_MANAGER', 'RESEARCHER', 'SCIENTIFIC_REVIEWER'],
  '/review-queue': ['SCIENTIFIC_REVIEWER', 'HEALTH_SPECIALIST', 'CONTENT_MANAGER', 'SYSTEM_ADMIN'],
  '/publishing': ['CONTENT_MANAGER', 'SYSTEM_ADMIN'],
  '/items/new': ['CONTENT_MANAGER', 'RESEARCHER'],
}
export function canEnter(path: string, role: Role) {
  if (/^\/items\/[^/]+\/edit\/?$/.test(path)) return permissions['/items/new'].includes(role)
  return Object.entries(permissions).every(
    ([key, roles]) => !(path === key || path.startsWith(key + '/')) || roles.includes(role),
  )
}
export const demoAccounts = ['admin', 'manager', 'researcher', 'reviewer', 'specialist'] as const
