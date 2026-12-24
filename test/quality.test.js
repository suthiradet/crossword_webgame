import test from 'node:test'; import assert from 'node:assert/strict'; import { pickRatio } from '../public/js/quality.js';
test('เครื่องที่วาดทันได้ภาพคมเต็มเสมอ แม้เบราว์เซอร์ล็อก 30 ภาพ/วินาที', () => { assert.equal(pickRatio(2, 8.7), 2); assert.equal(pickRatio(1, 3), 1); });
test('เครื่องที่วาดไม่ทันลดตามจริง และไม่ต่ำจนตัวหนังสือแตก', () => { assert.equal(pickRatio(2, 25), 1.55); assert.equal(pickRatio(2, 50), 1.25); assert.equal(pickRatio(2, 300), 1); assert.equal(pickRatio(1, 300), 1); });
