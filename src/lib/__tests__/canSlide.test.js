import { canSlide } from '../canSlide';

describe('canSlide (D7b, MO2 gap 19)', () => {
  it('is true on the server (no Element), so server and browser draw the same', () => {
    expect(canSlide(undefined)).toBe(true);
  });
  it('is true where elements can report their animations', () => {
    function El() {}
    El.prototype.getAnimations = () => [];
    expect(canSlide(El)).toBe(true);
  });
  it('is false in a DOM without the Web Animations API', () => {
    function El() {}
    expect(canSlide(El)).toBe(false);
  });
});
