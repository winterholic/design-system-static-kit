// Public information architecture. Route identity stays stable for shared URLs and Core handoffs.
export const SITE_NAME = 'Static Kit';
export const GITHUB_URL = 'https://github.com/winterholic/design-system-static-kit';
export type NavItem = {href: string; label: string; secondary?: boolean; aliases?: readonly string[]};
export const NAV_ITEMS: readonly NavItem[] = [
  {href: '/explore', label: 'Exhibition'},
  {href: '/materials', label: 'Library', aliases: ['/components']},
  {href: '/studio', label: 'Studio'},
  {href: '/docs', label: 'Developers', secondary: true},
];
export function isActive(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(href + '/');
}
export function isNavActive(pathname: string, item: NavItem): boolean {
  return isActive(pathname, item.href) || (item.aliases ?? []).some(href => isActive(pathname, href));
}
