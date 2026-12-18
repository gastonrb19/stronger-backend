import { todayIn } from './dates.js';

describe('todayIn', () => {
  it('usa la fecha local, no la UTC', () => {
    // 02:00 UTC del 18 de diciembre = 23:00 del 17 en Santiago (verano, UTC−3).
    const instant = new Date('2026-12-18T02:00:00Z');
    expect(todayIn('America/Santiago', instant)).toBe('2026-12-17');
    expect(todayIn('UTC', instant)).toBe('2026-12-18');
  });
});
