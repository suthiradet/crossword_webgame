// ตัวเลือกของห้อง ใช้ตรวจค่าจากผู้เล่นทั้งสองฝั่ง
export const CHATS = ['สวัสดี!', 'คำสวยมาก', 'ขอคิดแป๊บนะ', 'เกือบไปแล้ว', 'เก่งจัง', 'อีกตานะ', 'โอ๊ย เบี้ยแย่มาก', 'ขอบคุณที่เล่นด้วยกัน'];
export const BOT_NAMES = ['ลาเต้', 'มอคค่า', 'เอสเย็น', 'โกโก้', 'ชาไทย', 'คาปู']; // ลำดับตรงกับตัวละคร 0-5
export const cleanChar = c => Number.isInteger(c) && c >= 0 && c < BOT_NAMES.length ? c : 0;
export const TEAMS = ['ทีมส้ม', 'ทีมเขียว'];
export const LEVELS = ['', 'ง่าย', 'กลาง', 'เก่ง'];
export const cleanName = s => String(s ?? '').replace(/[\u0000-\u001f\u007f\u200b-\u200f\u2028-\u202e<>]/g, '').trim().slice(0, 16) || 'ผู้เล่น';
export function cleanOpts(o = {}) {
  const pick = (v, list, d) => list.includes(v) ? v : d;
  return { mode: pick(o?.mode, ['auto', 'challenge'], 'auto'), clock: pick(o?.clock, [0, 600, 900, 1320], 900), hints: pick(o?.hints, [0, 3, 5, 99], 3), team: o?.team === true };
}
