// Store short-lived, project-scoped access tokens only for this browser tab.
export function getProjectAccessToken(slug: string): string {
  try { return sessionStorage.getItem('project_access:' + slug) || ''; } catch { return ''; }
}
export function storeProjectAccessToken(slug: string, token: string): void {
  try { sessionStorage.setItem('project_access:' + slug, token); } catch { /* Browser storage is unavailable. */ }
}
