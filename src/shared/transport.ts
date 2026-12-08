// The small slice of socket.io that the game engine actually uses. The engine only talks to these
// interfaces, so it can run behind a real socket.io server (Node), or inside a browser tab
// (see src/client/net/) where friends connect over PeerJS.

export interface GameSocket {
  id: string;
  on(event: string, handler: (...args: any[]) => void): unknown;
  emit(event: string, ...args: any[]): unknown;
  join(room: string): unknown;
}

export interface GameIO {
  sockets: {
    in(room: string): { emit(event: string, ...args: any[]): unknown };
  };
}

/** What the browser UI needs from a connection: socket.io-client's Socket, or a PeerJS/worker stand-in. */
export interface ClientSocket {
  on(event: string, handler: (...args: any[]) => void): unknown;
  emit(event: string, ...args: any[]): unknown;
}
