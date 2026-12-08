// Guest side: joins a friend's game over PeerJS and looks like a socket to the UI
// (socket.on / socket.emit), same as the local and Node-server transports.
//
// The host is not fully trusted either: only known event names are accepted,
// frames have a size cap, and the UI renders everything as text.

import type { ClientSocket } from '../../shared/transport';
import { decodeFrame } from './compress';
import { setNetworkState } from './network-state';
import { loadPeerJS } from './peerjs-loader';
import { HOST_EVENTS, randomPeerId } from './protocol';

const CONNECT_TIMEOUT_MS = 20_000;
const MAX_QUEUED_BEFORE_OPEN = 20;

export function createGuestSocket(hostId: string): ClientSocket {
  const handlers = new Map<string, (...args: any[]) => void>();
  const outbox: string[] = [];
  let conn: any = null;
  let connected = false;
  let settled = false; // connected, failed or full: stop the timeout from firing
  let incoming: Promise<void> = Promise.resolve(); // keeps decoded messages in order

  setNetworkState({ status: 'connecting', message: '' });

  const fail = (message: string): void => {
    if (settled) return;
    settled = true;
    setNetworkState({ status: 'failed', message });
  };

  const timeout = setTimeout(() => fail("Couldn't reach the host. Is the game still open?"), CONNECT_TIMEOUT_MS);

  function dispatch(message: any): void {
    if (!message || typeof message.e !== 'string' || !HOST_EVENTS.has(message.e) || !Array.isArray(message.a)) return;
    if (message.e === 'full') {
      settled = true;
      clearTimeout(timeout);
      setNetworkState({ status: 'full', message: 'That game is full.' });
      return;
    }
    handlers.get(message.e)?.(...message.a);
  }

  function onData(data: unknown): void {
    incoming = incoming
      .then(() => decodeFrame(data))
      .then((text) => dispatch(JSON.parse(text)))
      .catch(() => { /* ignore a bad frame */ });
  }

  function wire(connection: any): void {
    connection.on('open', () => {
      connected = true;
      settled = true;
      clearTimeout(timeout);
      setNetworkState({ status: 'connected', message: '' });
      handlers.get('connect')?.();
      for (const text of outbox.splice(0)) connection.send(text);
    });
    connection.on('data', onData);
    const closed = (): void => {
      if (connected) {
        connected = false;
        setNetworkState({ status: 'closed', message: 'The host left the game.' });
      } else {
        fail("Couldn't connect to the host.");
      }
    };
    connection.on('close', closed);
    connection.on('error', closed);
  }

  loadPeerJS().then((Peer) => {
    const peer = new Peer(randomPeerId('multiplayerdrew-guest-'));
    peer.on('open', () => {
      conn = peer.connect(hostId, { reliable: true, serialization: 'raw' });
      wire(conn);
    });
    peer.on('error', (err: any) => {
      if (err.type === 'peer-unavailable') {
        fail("Couldn't find that game. The host may have closed it.");
      } else if (!connected) {
        fail("Couldn't connect to the host (" + err.type + ").");
      }
    });
    window.addEventListener('pagehide', () => peer.destroy());
  }).catch(() => fail('Joining needs an internet connection.'));

  return {
    on(event, handler) { handlers.set(event, handler); },
    emit(event, ...args) {
      const text = JSON.stringify({ e: event, a: args });
      if (connected) conn.send(text);
      else if (outbox.length < MAX_QUEUED_BEFORE_OPEN) outbox.push(text);
    },
  };
}
