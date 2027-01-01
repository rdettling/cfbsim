import { describe, expect, it } from 'vitest';
import { resolvePunt } from './punts';

describe('punts', () => {
  it('samples a repeatable net gain and lengthens it with a stronger punter', () => {
    const strong = resolvePunt(1, 20, 95);
    expect(strong).toEqual(resolvePunt(1, 20, 95));
    expect(strong.nextFieldPosition).toBeLessThan(resolvePunt(1, 20, 50).nextFieldPosition);
    expect(strong.nextFieldPosition).not.toBe(resolvePunt(2, 20, 95).nextFieldPosition);
  });

  it('can pin an opponent or produce a touchback from the same short field', () => {
    expect(resolvePunt(1, 55, 75)).toMatchObject({ nextFieldPosition: 6, touchback: false });
    expect(resolvePunt(2, 55, 75)).toMatchObject({ nextFieldPosition: 20, touchback: true });
  });
});
