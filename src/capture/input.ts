import ipaddr from 'ipaddr.js';

export class CaptureError extends Error {
  constructor(
    readonly code: string,
    readonly status: number
  ) {
    super(code);
  }
}

export function publicAddress(address: string): boolean {
  if (!ipaddr.isValid(address) || address.includes('%')) return false;
  const parsed = ipaddr.parse(address);
  if (parsed.range() !== 'unicast') return false;
  if (parsed.kind() === 'ipv4') return true;
  return (parsed as ipaddr.IPv6).match(ipaddr.IPv6.parse('2000::'), 3);
}

export const modes = ['auto', 'readme', 'overview', 'viewport', 'full'] as const;
export type Mode = (typeof modes)[number];
export const themes = ['light', 'dark'] as const;
export type Theme = (typeof themes)[number];

export function targetUrl(value: unknown): URL {
  if (typeof value !== 'string' || value.length > 2048) throw new CaptureError('invalid_url', 400);
  let url: URL;
  try {
    url = new URL(value.trim());
  } catch {
    throw new CaptureError('invalid_url', 400);
  }
  if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password || url.port) {
    throw new CaptureError('invalid_url', 400);
  }
  const host = url.hostname.replace(/^\[|\]$/g, '');
  if (ipaddr.isValid(host) ? !publicAddress(host) : !host.includes('.') || host.endsWith('.')) {
    throw new CaptureError('blocked_target', 422);
  }
  url.hash = '';
  return url;
}

export function repositoryUrl(url: URL): URL | null {
  if (!['github.com', 'www.github.com'].includes(url.hostname)) return null;
  const [, owner = '', slug] = url.pathname.split('/');
  const repo = slug?.replace(/\.git$/i, '');
  if (
    !/^[a-z0-9](?:[a-z0-9-]{0,38})$/i.test(owner ?? '') ||
    !/^[a-z0-9_.-]{1,100}$/i.test(repo ?? '') ||
    repo === '.' ||
    repo === '..' ||
    [
      'about',
      'apps',
      'collections',
      'contact',
      'customer-stories',
      'enterprise',
      'events',
      'explore',
      'features',
      'login',
      'marketplace',
      'new',
      'notifications',
      'orgs',
      'pricing',
      'search',
      'security',
      'settings',
      'site',
      'sponsors',
      'topics',
      'trending',
      'users',
    ].includes(owner.toLowerCase())
  ) {
    return null;
  }
  return new URL('https://github.com/' + owner + '/' + repo);
}
