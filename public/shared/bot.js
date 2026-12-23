// ให้บอทเล่นหนึ่งตา
import { chooseMove } from './engine.js';

export function botAct(g, i, level, dicts) {
  if (g.view(i).can && g.last.words.some(w => !dicts.full.has(w)) && Math.random() < [0, .35, .75, 1][level]) return g.challenge(i).ev;
  if (g.final) return g.accept(i).ev;
  const m = chooseMove(g.board, g.players[i].rack, g.bag.length, level, dicts);
  const res = m.type === 'play' ? g.play(i, m.tiles) : m.type === 'exchange' ? g.exchange(i, m.letters) : g.pass(i);
  return (res.ok ? res : g.pass(i)).ev;
}
