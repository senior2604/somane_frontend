export const parsePagerInput = (input, { total, pageSize }) => {
  const value = String(input || '').trim();
  const range = value.match(/^(\d+)\s*-\s*(\d+)$/);
  if (range) {
    const start = Number(range[1]);
    const end = Number(range[2]);
    if (
      start < 1 || end < start || end > total
      || end - start + 1 !== pageSize
      || (start - 1) % pageSize !== 0
    ) return null;
    return Math.floor((start - 1) / pageSize) + 1;
  }
  if (!/^\d+$/.test(value)) return null;
  const row = Number(value);
  if (row < 1 || row > total) return null;
  return Math.floor((row - 1) / pageSize) + 1;
};
