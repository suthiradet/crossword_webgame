// ให้บอทเล่นหนึ่งตา   คืน null ถ้าระหว่างคิดเกมเปลี่ยนไปแล้ว (มีคนออก จบเกม หรือเริ่มคิดรอบใหม่)
import { choosing, soon } from './engine.js';

export async function botAct(g, i, level, dicts, alive = () => true) {
  if (g.view(i).can && g.last.words.some(w => !dicts.full.has(w)) && Math.random() < [0, .35, .75, 1][level]) return g.challenge(i).ev;
  if (g.final) return g.accept(i).ev;
  const at = g.log.length, m = await soon(choosing(g.board, g.players[i].rack, g.bag.length, level, dicts));
  if (!alive() || g.over || g.turn !== i || g.log.length !== at) return null;
  const res = m.type === 'play' ? g.play(i, m.tiles) : m.type === 'exchange' ? g.exchange(i, m.letters) : g.pass(i);
  return (res.ok ? res : g.pass(i)).ev;
}
