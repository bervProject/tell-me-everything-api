const MAX_BADGE = 99;

export function formatBadge(count: number): string {
  if (count <= 0) return '';
  if (count > MAX_BADGE) return `${MAX_BADGE}+`;
  return String(count);
}

export function bellLabel(count: number): string {
  return `Notifications, ${count} unread`;
}
