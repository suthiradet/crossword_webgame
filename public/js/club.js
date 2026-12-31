import { cleanPortrait } from '../shared/club.js';
import { avatar } from './characters.js';
const faces = ['🐱','🐶','🦊','🐼','🐸','🐰','🐯','🐻'];
export function displayFace(character, value) {
  const pic = cleanPortrait(value);
  if (pic === null) return avatar(character);
  return typeof pic === 'number' ? `<span class="av clubFace">${faces[pic]}</span>` : `<img class="av clubFace" alt="" src="${pic}">`;
}
export function getClubProfile(ready) {
  const origin = 'https://suthiradet.github.io';
  const opener = window.opener;
  if (!opener || location.hash !== '#tableclub') return;
  history.replaceState(null, '', location.pathname + location.search);
  function stop() {
    window.removeEventListener('message', receive);
    window.opener = null;
  }
  function receive(e) {
    if (e.origin !== origin || e.source !== opener || e.data?.type !== 'tableclub:profile') return;
    stop();
    const {name, portrait} = e.data;
    if (typeof name === 'string' && name.length <= 16) ready(name, cleanPortrait(portrait));
  }
  window.addEventListener('message', receive);
  opener.postMessage({type:'crossword:ready'}, origin);
  setTimeout(stop, 15000);
}
