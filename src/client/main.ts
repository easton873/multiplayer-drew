import { emitEraUpgrade, emitJoinRoom, emitReconnect, emitStartGme } from '../shared/routes';
import { ScreenManager } from './screen/manager';
import { ClientReceiver } from '../shared/client';
import { FrontendClientHandler } from './handler';
import { createSocket, role } from './net/connection';
import { initInvite } from './net/invite';

// Where the game runs depends on the URL: see net/connection.ts
const socket = createSocket();
initInvite();
if (role === 'host') {
    // Let friends join this tab's game over PeerJS (loaded on demand, so solo play works offline).
    import('./net/host').then(({ startHosting }) => startHosting());
}
const manager : ScreenManager = new ScreenManager(socket);
const clientHandler : ClientReceiver = new FrontendClientHandler(socket, manager);

socket.on('connect', () => {
    // Hosts own the game, and it disappears when their tab closes, so there is nothing to rejoin.
    const token = sessionStorage.getItem("reconnectToken");
    if (token && role !== 'host') {
        emitReconnect(socket, token);
    }
});

manager.joinScreen.joinButton.onclick = joinRoom;
manager.waitingScreen.startButton.onclick = startGame;
manager.gameScreen.upgradeButton.onclick = attemptUpgradeEra;

function joinRoom(): void {
  emitJoinRoom(socket, manager.joinScreen.nameInput.value, manager.joinScreen.colorSelect.value);
}

function startGame(): void {
  emitStartGme(socket);
}

// socket.on(GAME_INSTANCE_KEY, drawGame);
// socket.on(UPDGRADE_SUCCESS_KEY, upgradeEra);

function attemptUpgradeEra(): void {
  emitEraUpgrade(socket);
}
