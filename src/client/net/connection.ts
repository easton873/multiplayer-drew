// The game's connection, with the small socket.io-style interface the UI uses:
//   socket.on(event, handler)   socket.emit(event, ...args)
//
// Three ways to run, chosen by the page URL:
//   (default)     'host'    the engine runs in this page (engine.worker.ts); friends can join over PeerJS
//   ?join=<id>    'guest'   join a friend's game over PeerJS (guest.ts)
//   ?server       'server'  talk to a Node server over socket.io (npm start)

import type { ClientSocket } from '../../shared/transport';
import { connectClient } from './engine-host';
import { createGuestSocket } from './guest';
import { Role, setNetworkState } from './network-state';
import { isValidHostId } from './protocol';

const LOCAL_CLIENT_ID = 'local';

function createLocalSocket(): ClientSocket {
  const handlers = new Map<string, (...args: any[]) => void>();
  const connection = connectClient(LOCAL_CLIENT_ID, (event, args) => handlers.get(event)?.(...args));
  return {
    on(event, handler) { handlers.set(event, handler); },
    emit(event, ...args) { connection.send(event, ...args); },
  };
}

/** socket.io-client is only downloaded in ?server mode; until it loads, handlers and messages are queued. */
function createServerSocket(): ClientSocket {
  const handlers: Array<[string, (...args: any[]) => void]> = [];
  const outbox: Array<[string, any[]]> = [];
  let real: { on: ClientSocket['on']; emit: ClientSocket['emit'] } | null = null;

  import('socket.io-client').then(({ io }) => {
    real = io();
    for (const [event, handler] of handlers) real.on(event, handler);
    for (const [event, args] of outbox.splice(0)) real.emit(event, ...args);
  }).catch(() => {
    setNetworkState({ status: 'unavailable', message: "Couldn't load socket.io - is the Node server running?" });
  });

  return {
    on(event, handler) { if (real) real.on(event, handler); else handlers.push([event, handler]); },
    emit(event, ...args) { if (real) real.emit(event, ...args); else outbox.push([event, args]); },
  };
}

const params = new URLSearchParams(location.search);
const joinId = params.get('join');

export const role: Role = params.has('server') ? 'server'
  : isValidHostId(joinId) ? 'guest'
  : 'host';

setNetworkState({ role, hostId: role === 'guest' ? joinId : null });
if (role === 'server') setNetworkState({ status: 'ready' });
if (role === 'host' && params.has('join')) {
  setNetworkState({ message: "That invite link looks broken, so you're playing solo." });
}

export function createSocket(): ClientSocket {
  return role === 'server' ? createServerSocket()
    : role === 'guest' ? createGuestSocket(joinId as string)
    : createLocalSocket();
}
