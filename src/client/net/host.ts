// Host side of multiplayer: lets friends join this tab's game over PeerJS (WebRTC).
//
// Each friend that connects becomes a client of the same engine the local player uses (engine-host.ts).
// Everything a friend sends is untrusted: it is size-checked, parsed defensively, limited to the known
// event names and rate-limited here.

import { FRAME_EVENTS } from '../../shared/client';
import { encodeFrame } from './compress';
import { connectClient, EngineConnection } from './engine-host';
import { setNetworkState } from './network-state';
import { loadPeerJS } from './peerjs-loader';
import { GUEST_EVENTS, MAX_GUESTS, MAX_GUEST_MESSAGE_CHARS, randomPeerId } from './protocol';

const MAX_MALFORMED_MESSAGES = 50;
const MAX_MESSAGES_PER_SECOND = 400;
const MAX_BUFFERED_BYTES = 1_000_000; // skip game frames for a guest that can't keep up

interface Guest {
  conn: any;
  clientId: string;
  engine: EngineConnection | null;
  queue: Promise<void>; // keeps messages to this guest in order
  closed: boolean;
  malformed: number;
  windowStart: number;
  windowCount: number;
}

let started = false;
let guestCounter = 0;
const guests = new Map<string, Guest>();

// ---------- starting ----------

export async function startHosting(): Promise<void> {
  if (started) return;
  started = true;
  setNetworkState({ status: 'connecting', message: '' });

  let Peer;
  try {
    Peer = await loadPeerJS();
  } catch (e) {
    setNetworkState({ status: 'unavailable', message: 'Invite links need an internet connection.' });
    return;
  }

  // A fresh random id every time: the invite link changes on each page load.
  openPeer(Peer, randomPeerId());
}

function openPeer(Peer: any, id: string): void {
  const peer = new Peer(id);
  let opened = false;

  peer.on('open', () => {
    opened = true;
    setNetworkState({ status: 'ready', hostId: id, message: '' });
  });

  peer.on('connection', onConnection);

  peer.on('disconnected', () => {
    // Lost the introduction server. Friends already connected stay connected;
    // reconnect so new friends can still join.
    if (peer.destroyed) return;
    setNetworkState({ status: 'connecting' });
    setTimeout(() => {
      try { peer.reconnect(); } catch (e) { /* peer was destroyed */ }
    }, 2000);
  });

  peer.on('error', (err: any) => {
    if (!opened) {
      setNetworkState({ status: 'unavailable', message: "Couldn't reach the invite service." });
    } else {
      console.warn('PeerJS:', err.type);
    }
  });

  window.addEventListener('pagehide', () => peer.destroy());
}

// ---------- friends connecting ----------

function onConnection(conn: any): void {
  if (guests.size >= MAX_GUESTS) {
    conn.on('open', () => {
      conn.send(JSON.stringify({ e: 'full', a: [] }));
      setTimeout(() => conn.close(), 300);
    });
    return;
  }

  const guest: Guest = {
    conn,
    clientId: 'guest-' + (++guestCounter),
    engine: null,
    queue: Promise.resolve(),
    closed: false,
    malformed: 0,
    windowStart: 0,
    windowCount: 0,
  };

  conn.on('open', () => {
    // We only speak raw text/gzip frames; refuse anything else.
    if (conn.serialization !== 'raw') {
      conn.close();
      return;
    }
    guest.engine = connectClient(guest.clientId, (event, args) => deliver(guest, event, args));
    guests.set(guest.clientId, guest);
    setNetworkState({ guests: guests.size });
  });
  conn.on('data', (data: unknown) => onGuestData(guest, data));
  conn.on('close', () => dropGuest(guest));
  conn.on('error', () => dropGuest(guest));
}

function dropGuest(guest: Guest): void {
  if (guest.closed) return;
  guest.closed = true;
  if (guest.engine) guest.engine.close();
  guests.delete(guest.clientId);
  try { guest.conn.close(); } catch (e) { /* already closed */ }
  setNetworkState({ guests: guests.size });
}

// ---------- guest -> host ----------

function onGuestData(guest: Guest, data: unknown): void {
  if (guest.closed || !guest.engine) return;

  const now = Date.now();
  if (now - guest.windowStart >= 1000) {
    guest.windowStart = now;
    guest.windowCount = 0;
  }
  if (++guest.windowCount > MAX_MESSAGES_PER_SECOND) {
    dropGuest(guest); // flooding
    return;
  }

  let message: any = null;
  if (typeof data === 'string' && data.length <= MAX_GUEST_MESSAGE_CHARS) {
    try { message = JSON.parse(data); } catch (e) { message = null; }
  }
  const wellFormed = message !== null && typeof message === 'object' &&
    typeof message.e === 'string' && GUEST_EVENTS.has(message.e) &&
    Array.isArray(message.a) && message.a.length <= 5;

  if (!wellFormed) {
    if (++guest.malformed > MAX_MALFORMED_MESSAGES) dropGuest(guest);
    return;
  }
  guest.engine.send(message.e, ...message.a);
}

// ---------- host -> guest ----------

function backedUp(conn: any): boolean {
  return !!conn.dataChannel && conn.dataChannel.bufferedAmount > MAX_BUFFERED_BYTES;
}

function deliver(guest: Guest, event: string, args: any[]): void {
  const text = JSON.stringify({ e: event, a: args });
  const isFrame = FRAME_EVENTS.includes(event);
  guest.queue = guest.queue
    .then(() => encodeFrame(text))
    .then((data) => {
      if (guest.closed) return;
      if (isFrame && backedUp(guest.conn)) return; // slow guest: skip stale frames
      guest.conn.send(data);
    })
    .catch(() => { /* the connection is going away */ });
}
