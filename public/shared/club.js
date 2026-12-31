// Cosmetic only. Never use TableClub display data as proof of identity.
export function cleanPortrait(value) {
  if (Number.isInteger(value) && value >= 0 && value < 8) return value;
  if (typeof value === 'string' && value.length <= 3200 && /^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+={0,2}$/.test(value)) return value;
  return null;
}
