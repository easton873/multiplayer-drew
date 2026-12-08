// The invite link on the waiting screen, the connection note on the join screen,
// and what a guest sees when the host leaves.

import { inviteLink } from './protocol';
import { networkState, NetworkState, subscribeNetwork } from './network-state';

const byId = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;

const inviteDiv = byId<HTMLDivElement>('inviteDiv');
const linkInput = byId<HTMLInputElement>('inviteLinkInput');
const copyButton = byId<HTMLButtonElement>('copyLinkButton');
const inviteStatus = byId<HTMLSpanElement>('inviteStatus');
const joinButton = byId<HTMLButtonElement>('joinButton');
const connectionNote = byId<HTMLParagraphElement>('connectionNote');
const soloLink = byId<HTMLAnchorElement>('soloLink');
const disconnectedScreen = byId<HTMLDivElement>('disconnectedScreen');
const disconnectedMessage = byId<HTMLParagraphElement>('disconnectedMessage');

/** The link that brings a friend into this game, or null if there isn't one yet. */
function currentInviteLink(): string | null {
  if (networkState.role === 'server') return location.origin + location.pathname;
  if (networkState.role === 'host' && networkState.hostId) return inviteLink(networkState.hostId);
  return null;
}

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch (e) {
    linkInput.select();
    try { return document.execCommand('copy'); } catch (err) { return false; }
  }
}

function renderInvite(state: NetworkState): void {
  const link = currentInviteLink();
  inviteDiv.classList.toggle('hidden', state.role === 'guest');
  linkInput.value = link ?? '';
  copyButton.disabled = link === null;
  copyButton.textContent = link !== null ? 'Copy invite link'
    : state.status === 'unavailable' ? 'Invites unavailable'
    : 'Setting up invite...';

  let status = '';
  if (state.role === 'host') {
    if (state.status === 'unavailable') status = state.message;
    else if (state.status === 'ready') {
      status = state.guests === 0 ? 'Send the link to play with friends'
        : state.guests === 1 ? '1 friend connected' : state.guests + ' friends connected';
    }
  } else if (state.role === 'server') {
    status = 'Friends on your network can open this address';
  }
  inviteStatus.textContent = status;
}

function renderJoin(state: NetworkState): void {
  let note = '';
  let canJoin = true;
  let showSolo = false;

  if (state.role === 'guest') {
    if (state.status === 'connecting') { note = 'Connecting to your friend...'; canJoin = false; }
    else if (state.status === 'connected') { note = "Connected to your friend's game"; }
    else if (state.status === 'failed' || state.status === 'full') { note = state.message; canJoin = false; showSolo = true; }
  } else if (state.status === 'unavailable' && state.role === 'server') {
    note = state.message;
    canJoin = false;
  } else if (state.role === 'host' && state.status === 'idle') {
    note = state.message;
  }

  joinButton.disabled = !canJoin;
  connectionNote.textContent = note;
  connectionNote.classList.toggle('hidden', note === '');
  soloLink.classList.toggle('hidden', !showSolo);
}

function renderDisconnected(state: NetworkState): void {
  if (state.role === 'guest' && state.status === 'closed') {
    disconnectedMessage.textContent = state.message;
    disconnectedScreen.classList.remove('hidden');
  }
}

export function initInvite(): void {
  soloLink.href = location.pathname;
  byId<HTMLButtonElement>('disconnectedButton').onclick = () => { location.href = location.pathname; };
  linkInput.onfocus = () => linkInput.select();
  copyButton.onclick = async () => {
    const link = currentInviteLink();
    if (!link) return;
    const ok = await copyText(link);
    copyButton.textContent = ok ? 'Copied!' : 'Copy failed - select the link above';
    setTimeout(() => renderInvite(networkState), 1500);
  };
  subscribeNetwork((state) => {
    renderInvite(state);
    renderJoin(state);
    renderDisconnected(state);
  });
}
