import React from 'react';
import { render } from '@testing-library/react';

import MarkerLayer from './MarkerLayer';

const rendered = [];
const sync = { cleanup: vi.fn() };

vi.mock('react-map-gl/maplibre', () => ({
  Layer: props => {
    rendered.push(props);
    return null;
  },
}));

vi.mock('./CustomMarkers/customMarker', () => ({
  syncCustomMarkers: vi.fn(() => sync.cleanup),
}));

const layer = { id: 'p', type: 'piechart', source: 's', paint: {} };

describe('MarkerLayer', () => {
  it('renders the circle layer the markers follow and syncs the markers until unmounted', async () => {
    const { syncCustomMarkers } = await import('./CustomMarkers/customMarker');
    const map = {};
    const { unmount } = render(<MarkerLayer map={map} layer={layer} beforeId="next" />);

    expect(rendered.at(-1)).toMatchObject({ id: 'p', type: 'circle', source: 's', beforeId: 'next' });
    expect(syncCustomMarkers).toHaveBeenCalledWith(layer, map);

    unmount();
    expect(sync.cleanup).toHaveBeenCalled();
  });
});
