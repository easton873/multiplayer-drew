import assert from 'assert';
import { isValidHostId, randomPeerId, GUEST_EVENTS, HOST_EVENTS, PEER_ID_PREFIX } from '../src/client/net/protocol.js';

describe('PeerJS protocol', () => {
    it('random host ids are valid and unique', () => {
        const a = randomPeerId();
        assert.ok(isValidHostId(a));
        assert.notStrictEqual(a, randomPeerId());
    });

    it('rejects malformed host ids', () => {
        assert.ok(!isValidHostId(null));
        assert.ok(!isValidHostId('hello'));
        assert.ok(!isValidHostId(PEER_ID_PREFIX + 'xyz'));
        assert.ok(!isValidHostId(randomPeerId() + '<script>'));
        assert.ok(!isValidHostId(randomPeerId('multiplayerdrew-guest-')));
    });

    it('guests can send game routes but not impersonate the server', () => {
        assert.ok(GUEST_EVENTS.has('join'));
        assert.ok(GUEST_EVENTS.has('spawn'));
        assert.ok(!GUEST_EVENTS.has('gameInstance'));
        assert.ok(!GUEST_EVENTS.has('disconnect'));
    });

    it('hosts can send game state and the full notice', () => {
        assert.ok(HOST_EVENTS.has('gameInstance'));
        assert.ok(HOST_EVENTS.has('full'));
        assert.ok(!HOST_EVENTS.has('spawn'));
    });
});
