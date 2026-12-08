// Runs the game engine in a Web Worker and lets any number of "clients"
// (the local player, plus friends connected over PeerJS) connect to it.

let worker: Worker | null = null;
const listeners = new Map<string, (event: string, args: any[]) => void>(); // clientId -> onMessage

function getWorker(): Worker {
  if (!worker) {
    worker = new Worker(new URL('./engine.worker.ts', import.meta.url), { type: 'module' });
    worker.onmessage = (e: MessageEvent) => {
      const { clientId, event, args } = e.data;
      listeners.get(clientId)?.(event, args);
    };
  }
  return worker;
}

export interface EngineConnection {
  send(event: string, ...args: any[]): void;
  close(): void;
}

/**
 * Connect a client to the engine.
 * onMessage(event, args) receives everything the engine sends this client.
 */
export function connectClient(clientId: string, onMessage: (event: string, args: any[]) => void): EngineConnection {
  const engine = getWorker();
  listeners.set(clientId, onMessage);
  engine.postMessage({ type: 'connect', clientId });
  return {
    send(event, ...args) {
      engine.postMessage({ type: 'event', clientId, event, args });
    },
    close() {
      engine.postMessage({ type: 'disconnect', clientId });
      listeners.delete(clientId);
    },
  };
}
