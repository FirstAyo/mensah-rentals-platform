import { describe, expect, it } from 'vitest';

import { publicMediaUrl } from './environment';

describe('public media URL', () => {
  it('accepts only public media paths', () => {
    expect(publicMediaUrl('/media/products/chair.webp')).toMatch(
      /\/media\/products\/chair\.webp$/,
    );
    expect(() => publicMediaUrl('/internal/original.jpg')).toThrow(
      'unsafe public media path',
    );
    expect(() => publicMediaUrl('https://attacker.example/image.jpg')).toThrow(
      'unsafe public media path',
    );
  });
});
