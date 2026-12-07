import { hashToState, roundTripGaps, stateToHash } from './urlState';

const widgetA = { component: 'synthesis', title: 'A' };
const widgetB = { component: 'synthesis', title: 'B' };

const nodes = [
  { id: 6, label: 'Occitanie Circles', layers: ['cdce0a5ee50c52e9bf713d662db6d132'] },
  { id: 14, label: 'Diagramme', layers: ['9d96719bbb6c3fe7ef3041aa4577dd52', 'c8b819d7ef655f2c207a9cad4a28b682'], widgets: [widgetA, widgetB] },
  {
    id: 16,
    label: 'Communes RG',
    layers: ['6010002524bcbf8bb08f0a8e45bde5ee'],
    filters: { form: [{ property: 'COMM_NAME', type: 'single' }, { property: 'POP', type: 'range' }, { property: 'TYPE', type: 'many' }] },
  },
  { id: 19, label: 'Grid', layers: ['f4395e283e5b129b2051d51f7a90c660'] },
];

const state = {
  layers: {
    6: { active: false, opacity: 1 },
    14: { active: true, opacity: 0.3, widgets: [widgetB] },
    16: { active: true, opacity: 1, table: true, filters: { COMM_NAME: 'Saint-Jean; d:Arc', POP: [10, 200], TYPE: ['a', 'b|c'], EMPTY: '' } },
    19: { active: false, opacity: 0.5 },
  },
  story: null,
  details: { nodeId: '16', featureId: 'FR-31555', highlightColor: 'red' },
};

describe('stateToHash', () => {
  it('writes business ids with each layer options attached to it', () => {
    const hash = stateToHash(state, nodes, { map: '5.49/46.443/2.213', basemap: 2 });
    expect(hash).toBe(
      '#map=5.49/46.443/2.213&basemap=2&layers=14:o30:w1,'
      + '16:t:f(COMM_NAME=Saint-Jean%3B%20d%3AArc;POP=10|200;TYPE=a|b%7Cc):d(FR-31555)',
    );
  });

  it('escapes parentheses and separators inside values', () => {
    const hash = stateToHash({ layers: { 16: { active: true, filters: { COMM_NAME: 'a(b),c:d' } } } }, nodes);
    expect(hash).toBe('#layers=16:f(COMM_NAME=a%28b%29%2Cc%3Ad)');
    expect(hashToState(hash, nodes).layers[16].filters).toEqual({ COMM_NAME: 'a(b),c:d' });
  });

  it('returns an empty string for an empty state', () => {
    expect(stateToHash({ layers: {} }, nodes)).toBe('');
  });
});

describe('hashToState', () => {
  it('reads back what stateToHash wrote', () => {
    const parsed = hashToState(stateToHash(state, nodes, { map: '5/1/2' }), nodes);
    expect(parsed.layers[14]).toEqual({ active: true, opacity: 0.3, widgets: [widgetB] });
    expect(parsed.layers[16]).toEqual({
      active: true,
      table: true,
      filters: { COMM_NAME: 'Saint-Jean; d:Arc', POP: [10, 200], TYPE: ['a', 'b|c'] },
    });
    expect(parsed.details).toEqual({ nodeId: '16', featureId: 'FR-31555' });
    expect(parsed.passthrough).toEqual({ map: '5/1/2' });
    expect(parsed.legacy).toEqual([]);
    expect(parsed.unknown).toEqual([]);
  });

  it('accepts legacy urls with mapbox layer ids', () => {
    const parsed = hashToState(
      '#layers=9d96719bbb6c3fe7ef3041aa4577dd52,6010002524bcbf8bb08f0a8e45bde5ee&table=6010002524bcbf8bb08f0a8e45bde5ee&map=5.49/46.443/2.213',
      nodes,
    );
    expect(parsed.layers).toEqual({ 14: { active: true }, 16: { active: true, table: true } });
    expect(parsed.legacy).toHaveLength(3);
    expect(parsed.passthrough.map).toBe('5.49/46.443/2.213');
  });

  it('matches any mapbox layer of a node and mixes both formats', () => {
    const parsed = hashToState('#layers=c8b819d7ef655f2c207a9cad4a28b682,19', nodes);
    expect(Object.keys(parsed.layers).toSorted()).toEqual(['14', '19']);
  });

  it('reports unknown ids without failing', () => {
    const parsed = hashToState('#layers=999,deadbeef&tree=false', nodes);
    expect(parsed.layers).toEqual({});
    expect(parsed.unknown).toEqual(['999', 'deadbeef']);
    expect(parsed.passthrough).toEqual({ tree: 'false' });
  });

  it('reads the story step', () => {
    expect(hashToState('#story=2', nodes).story).toEqual({ step: 2 });
  });
});

describe('roundTripGaps', () => {
  it('finds no gap when the url carries the whole intent', () => {
    expect(roundTripGaps(state, nodes)).toEqual([]);
  });

  it('reports a filter the url loses', () => {
    const withObjectFilter = { layers: { 16: { active: true, filters: { COMM_NAME: { nested: true } } } } };
    expect(roundTripGaps(withObjectFilter, nodes).map(({ field }) => field)).toEqual(['filters']);
  });
});
