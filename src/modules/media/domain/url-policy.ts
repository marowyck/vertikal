import ipaddr from 'ipaddr.js';

/** Only globally routable addresses. Everything else (private, loopback, link-local, metadata...) is refused. */
export function isPublicAddress(address: string): boolean {
  if (!ipaddr.isValid(address)) return false;
  // Unwraps ::ffff:10.0.0.1 into 10.0.0.1 before classifying.
  const ip = ipaddr.process(address);
  if (ip.range() !== 'unicast') return false;
  // Global unicast IPv6 is 2000::/3; tunnels that can embed IPv4 have their own ranges and fail above.
  return ip.kind() === 'ipv4' || (ip.toByteArray()[0]! & 0xe0) === 0x20;
}

export interface UrlRules {
  httpsOnly?: boolean;
}

export class UrlPolicy {
  readonly #internalHosts: ReadonlySet<string>;

  /** `internalHosts` are exact host:port pairs, accepted only outside production. */
  constructor(internalHosts: readonly string[] = []) {
    this.#internalHosts = new Set(internalHosts);
  }

  isAllowedInternal(url: URL): boolean {
    return this.#internalHosts.has(`${url.hostname}:${url.port || (url.protocol === 'https:' ? 443 : 80)}`);
  }

  /** What can be told from the text alone. Names are checked again after DNS resolution. */
  violation(value: string | URL, { httpsOnly = false }: UrlRules = {}): string | undefined {
    if (!URL.canParse(value)) return 'Must be a valid URL';
    const url = new URL(value);
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return 'Must use http or https';
    if (url.username || url.password) return 'Must not contain credentials';
    if (this.isAllowedInternal(url)) return undefined;
    if (httpsOnly && url.protocol !== 'https:') return 'Must use https';
    if (url.port) return 'Must use the default port';
    // The URL parser already turned forms like 2130706433 or 0x7f.1 into dotted notation.
    const host = url.hostname.replace(/^\[|\]$/g, '').replace(/\.$/, '');
    const isInternalName = host === 'localhost' || /\.(localhost|local|internal)$/.test(host) || !/[.:]/.test(host);
    if (isInternalName || (ipaddr.isValid(host) && !isPublicAddress(host))) return 'Address is not allowed';
    return undefined;
  }
}
