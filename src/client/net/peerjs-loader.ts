// Loads PeerJS on demand, so solo play works without it (and offline).
// The exact version is pinned and verified with Subresource Integrity.

const SRC = 'https://cdn.jsdelivr.net/npm/peerjs@1.5.4/dist/peerjs.min.js';
const INTEGRITY = 'sha384-nlUQ8ZqCbvStErob+biJNzSgltf6urV3VGqhfIfzhmg9RXmpeRm76ELw0pYnKlTR';

let loading: Promise<any> | null = null;

export function loadPeerJS(): Promise<any> {
  const w = window as any;
  if (w.Peer) return Promise.resolve(w.Peer);
  if (!loading) {
    loading = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = SRC;
      script.integrity = INTEGRITY;
      script.crossOrigin = 'anonymous';
      script.onload = () => (w.Peer ? resolve(w.Peer) : reject(new Error('PeerJS did not initialize')));
      script.onerror = () => {
        loading = null; // allow a retry
        reject(new Error("Couldn't load PeerJS"));
      };
      document.head.append(script);
    });
  }
  return loading;
}
