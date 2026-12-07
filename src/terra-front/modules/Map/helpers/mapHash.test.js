import { hasMapHash, restoreMapHash } from './mapHash';

const goTo = url => window.history.replaceState(null, '', url);
const current = () => `${window.location.pathname}${window.location.hash}`;

describe('hasMapHash', () => {
  it('finds a named map hash', () => {
    goTo('/view/vue#layers=1&map=6/45/2');
    expect(hasMapHash('map')).toBe(true);
    expect(hasMapHash('other')).toBe(false);
    expect(hasMapHash(undefined)).toBe(false);
  });
});

describe('restoreMapHash', () => {
  const saved = { pathname: '/view/vue', hash: '#map=6/45/5.3&layers=13,16' };

  it('puts back the position removed by MapLibre on the same view', () => {
    goTo('/view/vue#layers=13,16');
    restoreMapHash('map', saved);
    expect(current()).toBe('/view/vue#map=6/45/5.3&layers=13,16');
  });

  it('restores the position when the hash is empty', () => {
    goTo('/view/vue');
    restoreMapHash('map', saved);
    expect(current()).toBe('/view/vue#map=6/45/5.3');
  });

  it('leaves another view untouched', () => {
    goTo('/view/story#story=0');
    restoreMapHash('map', saved);
    expect(current()).toBe('/view/story#story=0');
  });

  it('keeps a position already in the URL', () => {
    goTo('/view/vue#map=8/43/1&layers=13');
    restoreMapHash('map', saved);
    expect(current()).toBe('/view/vue#map=8/43/1&layers=13');
  });

  it('does nothing without a saved position or a hash name', () => {
    goTo('/view/vue#layers=13');
    restoreMapHash('map', { pathname: '/view/vue', hash: '#layers=13' });
    restoreMapHash(true, saved);
    restoreMapHash('map', undefined);
    expect(current()).toBe('/view/vue#layers=13');
  });
});
