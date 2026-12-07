import React from 'react';
import { render, screen, within } from '@testing-library/react';

import { LayersStoreDebugTree } from './LayersStoreDebugTree';

const layersTree = [
  {
    group: 'Groupe',
    exclusive: true,
    layers: [
      { id: 1, label: 'Une', layers: ['a'], fetched: true },
      { id: 2, label: 'Deux', layers: ['b'] },
    ],
  },
  { id: 3, label: 'Trois', layers: ['c'], fetched: true },
];

const context = overrides => ({
  layers: { 1: { active: true, opacity: 0.5, table: true }, 2: {}, 3: { active: false } },
  searchIds: {},
  story: null,
  details: { nodeId: '1', featureId: 'f1', highlightColor: 'red' },
  tableSelection: { layerId: null, ids: [] },
  hover: {},
  gapsByNode: { 3: ['store → carte c visibility : attendu "none" / carte "visible"'] },
  mapVisibility: {
    1: { visible: true, outOfZoom: false },
    3: { visible: true, outOfZoom: true, minzoom: 9 },
  },
  ...overrides,
});

describe('LayersStoreDebugTree', () => {
  it('renders groups and layers in tree order', () => {
    render(<LayersStoreDebugTree layersTree={layersTree} context={context()} />);
    const text = screen.getByTestId('layers-store-debug-tree').textContent;
    expect(text.indexOf('Groupe')).toBeLessThan(text.indexOf('Une'));
    expect(text.indexOf('Deux')).toBeLessThan(text.indexOf('Trois'));
    expect(text).toContain('1/2');
  });

  it('shows switch, load state, options and gaps per layer', () => {
    render(<LayersStoreDebugTree layersTree={layersTree} context={context()} />);
    const one = screen.getByTestId('debug-node-1');
    expect(within(one).queryByRole('checkbox')).toBeNull();
    expect(within(one).getByTitle('données de la couche chargées')).toBeTruthy();
    expect(within(one).getByTitle('opacité').textContent).toBe('50%');
    expect(within(one).getByTitle('vue tabulaire ouverte')).toBeTruthy();
    expect(within(one).getByTitle(/mini-fiche ouverte/)).toBeTruthy();
    expect(within(one).getByTitle('aucun écart')).toBeTruthy();

    const two = screen.getByTestId('debug-node-2');
    expect(within(two).getByTitle('données de la couche pas encore chargées')).toBeTruthy();

    const three = screen.getByTestId('debug-node-3');
    expect(within(three).getByRole('checkbox').checked).toBe(false);
    expect(within(three).getByTitle(/store → carte c visibility/).textContent).toBe('1');
    expect(within(three).getByTitle(/hors de sa plage de zoom \(dès z9\)/)).toBeTruthy();
  });

  it('shows exclusive groups with a group switch and radio children', () => {
    render(<LayersStoreDebugTree layersTree={layersTree} context={context()} />);
    expect(screen.getByTitle(/groupe exclusif/)).toBeTruthy();
    const groupRow = screen.getByTitle(/groupe exclusif/).parentElement;
    expect(within(groupRow).getByRole('checkbox').checked).toBe(true);
    expect(screen.getAllByRole('checkbox')).toHaveLength(2);
  });

  it('marks groups by variable and shows the variables of each layer', () => {
    const tree = [{
      group: 'Par variable',
      exclusive: true,
      byVariable: true,
      layers: [{ id: 2, label: 'Occitanie (icon)', layers: ['x'], variables: { niveau: 'pays' } }],
    }];
    render(<LayersStoreDebugTree layersTree={tree} context={context({ layers: { 2: { active: false } } })} />);
    expect(screen.getByTitle(/groupe par variable/)).toBeTruthy();
    expect(screen.getByTestId('debug-node-2').textContent).toContain('Occitanie (icon) (pays)');
    expect(screen.getByRole('checkbox').checked).toBe(false);
  });
});
