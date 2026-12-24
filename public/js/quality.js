// เลือกความละเอียดภาพจากเวลาที่การ์ดจอใช้วาดหนึ่งภาพ (มิลลิวินาที)
export const BUDGET = 15;
export function pickRatio(ratio, ms) {
  if (!(ms > BUDGET)) return ratio;
  const floor = Math.min(ratio, ms > 60 ? 1 : 1.25); // เครื่องไม่มีการ์ดจอยอมลงถึง 1 เท่า นอกนั้นไม่ให้ตัวหนังสือแตก
  return Math.max(floor, Math.round(ratio * Math.sqrt(BUDGET / ms) * 20) / 20);
}
