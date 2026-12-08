// Shared constants and helpers for hosting and joining over PeerJS.

import { CLIENT_EVENTS } from '../../shared/client.js';
import { ROUTE_EVENTS } from '../../shared/routes.js';

export const PEER_ID_PREFIX = 'multiplayerdrew-v1-';
export const MAX_GUESTS = 7;

// Messages are JSON text: { e: eventName, a: [args...] }. Only these events are accepted in each direction.
export const GUEST_EVENTS = new Set<string>(ROUTE_EVENTS);
export const HOST_EVENTS = new Set<string>([...CLIENT_EVENTS, 'full']);

export const MAX_GUEST_MESSAGE_CHARS = 200_000;
export const MAX_HOST_MESSAGE_BYTES = 20_000_000;

/** 128 bits of randomness as 32 hex characters, e.g. multiplayerdrew-v1-3f9a... */
export function randomPeerId(prefix = PEER_ID_PREFIX): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return prefix + Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

const HOST_ID_PATTERN = new RegExp('^' + PEER_ID_PREFIX + '[0-9a-f]{32}$');

export function isValidHostId(id: unknown): id is string {
  return typeof id === 'string' && HOST_ID_PATTERN.test(id);
}

/** The shareable link for a host, e.g. https://multiplayerdrew.eastongibson.com/?join=multiplayerdrew-v1-... */
export function inviteLink(hostId: string): string {
  const url = new URL(location.href);
  url.search = '';
  url.hash = '';
  url.searchParams.set('join', hostId);
  return url.toString();
}
