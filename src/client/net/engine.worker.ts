// The game engine, running in a Web Worker (so it keeps ticking when the host's tab is in the background).
// It is the same GameRoom / ClientHandler the Node server uses. Each "client" is the local player or a
// friend connected over PeerJS (see host.ts); the main thread relays their messages to and from here.

import { ClientHandler } from '../../server/game/client_handler.js';
import { GameRoom } from '../../server/game/game_room.js';
import type { GameIO, GameSocket } from '../../shared/transport.js';

type Handler = (...args: any[]) => void;

class EngineSocket implements GameSocket {
  private handlers = new Map<string, Handler[]>();
  readonly rooms = new Set<string>();

  constructor(readonly id: string) {}

  on(event: string, handler: Handler): this {
    const list = this.handlers.get(event) ?? [];
    list.push(handler);
    this.handlers.set(event, list);
    return this;
  }

  emit(event: string, ...args: any[]): boolean {
    postMessage({ clientId: this.id, event, args });
    return true;
  }

  join(room: string): void {
    this.rooms.add(room);
  }

  /** An event arriving from the client. */
  receive(event: string, args: any[]): void {
    for (const handler of this.handlers.get(event) ?? []) {
      try {
        handler(...args);
      } catch (e) {
        console.error('Error handling "' + event + '":', e);
      }
    }
  }
}

const room = new GameRoom();
const sockets = new Map<string, EngineSocket>();
const playerClients = new Map<string, GameSocket>();

const io: GameIO = {
  sockets: {
    in: (roomName: string) => ({
      emit: (event: string, ...args: any[]) => {
        for (const socket of sockets.values()) {
          if (socket.rooms.has(roomName)) socket.emit(event, ...args);
        }
      },
    }),
  },
};

self.onmessage = (e: MessageEvent) => {
  const { type, clientId, event, args } = e.data;
  if (type === 'connect') {
    if (sockets.has(clientId)) return;
    const socket = new EngineSocket(clientId);
    sockets.set(clientId, socket);
    new ClientHandler(socket, io, room, playerClients);
  } else if (type === 'event') {
    sockets.get(clientId)?.receive(event, args);
  } else if (type === 'disconnect') {
    const socket = sockets.get(clientId);
    if (!socket) return;
    socket.receive('disconnect', []);
    sockets.delete(clientId);
    playerClients.delete(clientId);
  }
};
