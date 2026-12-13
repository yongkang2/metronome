/** Shared rendering rules for strum slots (↓ ↑ × ·) in the lane and the list. */
export function slotClass(stroke: string): string {
  if (stroke === 'D') return ' down';
  if (stroke === 'U') return ' up';
  if (stroke === 'X') return ' chuck';
  return '';
}

export function slotGlyph(stroke: string): string {
  if (stroke === 'D') return '↓';
  if (stroke === 'U') return '↑';
  if (stroke === 'X') return '×';
  return '·';
}