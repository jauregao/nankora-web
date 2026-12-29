import { tooBig } from './showcase-page';

describe('fotos da vitrine', () => {
  it('diz qual arquivo passou de 5 MB', () => {
    const file = (name: string, megas: number) => ({ name, size: megas * 1024 * 1024 }) as File;
    expect(tooBig([file('a.jpg', 5), file('foto-04.jpg', 11)])).toEqual([
      'foto-04.jpg tem 11 MB. O limite é 5 MB.',
    ]);
  });
});
