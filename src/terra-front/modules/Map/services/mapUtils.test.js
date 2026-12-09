import {
  getRelatedLayers,
  getOpacityProperty,
  getInteractionsOnEvent,
  interactionHandlers,
  checkContraints,
  fitZoom,
  PREV_STATE,
} from './mapUtils';

vi.mock('lodash.debounce', () => ({ default: vi.fn(fn => (...args) => fn(...args)) }));

const getStyle = vi.fn(() => ({
  layers: [{
    id: 'foo',
    type: 'fill',
    paint: {
      'fill-opacity': 1,
    },
  }, {
    id: 'layer-0',
    type: 'fill',
    paint: {
      'fill-opacity': 1,
    },
  }, {
    id: 'layer-unclustered-0',
    type: 'fill',
    paint: {
      'fill-opacity': 1,
    },
  }, {
    id: 'layer-count-0',
    type: 'fill',
    paint: {
      'fill-opacity': 1,
    },
  }, {
    id: 'bar',
  }],
}));

vi.useFakeTimers();

vi.mock('moize', () => ({
  default: ({ serializer }) => fn => (...args) => {
    serializer(...args);
    return fn(...args);
  },
}));

it('should get all layers related to main one', () => {
  const map = {
    getStyle,
  };

  expect(getRelatedLayers(map, 'foo')).toEqual([{
    id: 'foo',
    type: 'fill',
    paint: {
      'fill-opacity': 1,
    },
  }]);
  expect(getRelatedLayers(map, 'bar')).toEqual([{
    id: 'bar',
  }]);

  expect(getRelatedLayers(map, 'layer')).toEqual([{
    id: 'layer-0',
    type: 'fill',
    paint: {
      'fill-opacity': 1,
    },
  }, {
    id: 'layer-unclustered-0',
    type: 'fill',
    paint: {
      'fill-opacity': 1,
    },
  }, {
    id: 'layer-count-0',
    type: 'fill',
    paint: {
      'fill-opacity': 1,
    },
  }]);
});

it('should get opacity property', () => {
  expect(getOpacityProperty('background')).toBe('background-opacity');
  expect(getOpacityProperty('fill')).toBe('fill-opacity');
  expect(getOpacityProperty('line')).toBe('line-opacity');
  expect(getOpacityProperty('symbol')).toBe('icon-opacity');
  expect(getOpacityProperty('raster')).toBe('raster-opacity');
  expect(getOpacityProperty('circle')).toBe('circle-opacity');
  expect(getOpacityProperty('fill-extrusion')).toBe('fill-extrusion-opacity');
  expect(getOpacityProperty('heatmap')).toBe('heatmap-opacity');
  expect(getOpacityProperty('foo')).toBe(null);
});

it('should get interaction on event', () => {
  const interactions = [{
    id: 'foo',
  }, {
    id: 'bar',
    trigger: 'mouseover',
  }, {
    id: 'foobar',
    trigger: 'click',
  }];
  const map = {
    getStyle,
    getLayoutProperty: vi.fn(() => 'visible'),
    queryRenderedFeatures: vi.fn(() => [{
      layer: {
        id: 'foo',
      },
    }, {
      layer: {
        id: 'bar',
      },
    }, {
      layer: {
        id: 'foobar',
      },
    }]),
  };
  const eventType = 'click';
  const point = [1, 2];
  const interaction = getInteractionsOnEvent({ eventType, map, point, interactions });

  expect(map.queryRenderedFeatures).toHaveBeenCalledWith(point);
  expect(interaction).toEqual({
    interactions: [interactions[0]],
    feature: {
      layer: {
        id: 'foo',
      },
    },
    layerId: 'foo',
  });
});

it('should get interaction on mouseover event', () => {
  const interactions = [{
    id: 'foo',
    trigger: 'click',
  }, {
    id: 'bar',
    trigger: 'mouseover',
  }, {
    id: 'foobar',
  }];
  const map = {
    getStyle,
    getLayoutProperty: vi.fn(() => 'visible'),
    queryRenderedFeatures: vi.fn(() => [{
      layer: {
        id: 'foo',
      },
    }, {
      layer: {
        id: 'bar',
      },
    }, {
      layer: {
        id: 'foobar',
      },
    }]),
  };
  const eventType = 'mousemove';
  const point = [1, 2];
  const interaction = getInteractionsOnEvent({ eventType, map, point, interactions });

  expect(map.queryRenderedFeatures).toHaveBeenCalledWith(point);
  expect(interaction).toEqual({
    interactions: [interactions[1]],
    feature: {
      layer: {
        id: 'bar',
      },
    },
    layerId: 'bar',
  });
});

it('should get no interaction on event', () => {
  const interactions = [{
    id: 'foo',
    trigger: 'click',
  }, {
    id: 'bar',
    trigger: 'click',
  }];
  const map = {
    getStyle,
    getLayoutProperty: vi.fn(() => 'visible'),
    queryRenderedFeatures: vi.fn(() => [{
      layer: {
        id: 'foo',
      },
    }, {
      layer: {
        id: 'bar',
      },
    }]),
  };
  const eventType = 'mousover';
  const point = [1, 2];
  const interaction = getInteractionsOnEvent({ eventType, map, point, interactions });

  expect(map.queryRenderedFeatures).toHaveBeenCalledWith(point);
  expect(interaction).toBe(false);
});


describe('interactionHandlers', () => {
  const canvas = { style: {} };
  const map = {
    getStyle,
    getLayoutProperty: vi.fn(() => 'visible'),
    getCanvas: () => canvas,
    queryRenderedFeatures: vi.fn(() => []),
  };
  const fooFeature = { layer: { id: 'foo' } };

  beforeEach(() => {
    map.queryRenderedFeatures.mockReturnValue([]);
    canvas.style.cursor = '';
    delete PREV_STATE.features;
  });

  it('returns no handler without a map', () => {
    expect(interactionHandlers({ map: null, interactions: [{ id: 'foo' }] })).toEqual({});
  });

  it('maps each trigger to its react-map-gl prop', () => {
    const handlers = interactionHandlers({
      map,
      interactions: [
        { id: 'foo', interaction: 'a' },
        { id: 'foo', interaction: 'b', trigger: 'mousedown' },
        { id: 'foo', interaction: 'c', trigger: 'unknown' },
      ],
      callback: () => {},
    });
    expect(Object.keys(handlers).toSorted()).toEqual(['onClick', 'onMouseDown', 'onMouseMove', 'onMouseOut']);
  });

  it('calls back for a click on a matching feature', () => {
    const interactions = [{ id: 'foo', interaction: 'doSomething' }];
    const callback = vi.fn();
    const event = { point: [1, 2], type: 'click' };
    map.queryRenderedFeatures.mockReturnValue([fooFeature, { layer: { id: 'bar' } }]);

    interactionHandlers({ map, interactions, callback }).onClick(event);

    expect(callback).toHaveBeenCalledWith({
      event,
      map,
      layerId: 'foo',
      feature: fooFeature,
      interaction: interactions[0],
      eventType: 'click',
    });
  });

  it('does not call back when nothing matches', () => {
    const callback = vi.fn();
    interactionHandlers({ map, interactions: [{ id: 'foo', interaction: 'x' }], callback })
      .onClick({ point: [1, 2], type: 'click' });
    expect(callback).not.toHaveBeenCalled();
  });

  it('calls back on mouseover then mouseleave when the pointer leaves the layer', () => {
    const interactions = [{ id: 'foo', interaction: 'doSomething', trigger: 'mouseover' }];
    const callback = vi.fn();
    const handlers = interactionHandlers({ map, interactions, callback });
    const move = { point: [1, 2], type: 'mousemove' };

    map.queryRenderedFeatures.mockReturnValue([fooFeature]);
    handlers.onMouseMove(move);
    expect(callback).toHaveBeenCalledTimes(1);
    expect(callback).toHaveBeenCalledWith({
      event: move,
      map,
      layerId: 'foo',
      feature: fooFeature,
      interaction: interactions[0],
      eventType: 'mousemove',
    });
    callback.mockClear();

    handlers.onMouseMove(move);
    expect(callback.mock.calls.map(([{ eventType }]) => eventType)).toEqual(['mousemove']);
    callback.mockClear();

    map.queryRenderedFeatures.mockReturnValue([]);
    handlers.onMouseMove(move);
    expect(callback).toHaveBeenCalledTimes(1);
    expect(callback).toHaveBeenCalledWith({
      event: move,
      map,
      layerId: 'foo',
      feature: fooFeature,
      interaction: interactions[0],
      eventType: 'mouseleave',
    });
  });

  it('calls back mouseleave when the pointer leaves the map', () => {
    const interactions = [{ id: 'foo', interaction: 'doSomething', trigger: 'mouseover' }];
    const callback = vi.fn();
    const handlers = interactionHandlers({ map, interactions, callback });
    map.queryRenderedFeatures.mockReturnValue([fooFeature]);
    handlers.onMouseMove({ point: [1, 2], type: 'mousemove' });
    callback.mockClear();

    const out = { type: 'mouseout' };
    handlers.onMouseOut(out);
    expect(callback).toHaveBeenCalledWith(expect.objectContaining({ event: out, layerId: 'foo', eventType: 'mouseleave' }));
    callback.mockClear();

    handlers.onMouseOut(out);
    expect(callback).not.toHaveBeenCalled();
  });

  it('displays a pointer cursor over click zones', () => {
    const handlers = interactionHandlers({ map, interactions: [{ id: 'foo', interaction: 'x' }], callback: () => {} });

    map.queryRenderedFeatures.mockReturnValue([fooFeature]);
    handlers.onMouseMove({ point: [1, 2], type: 'mousemove' });
    expect(canvas.style.cursor).toBe('pointer');

    map.queryRenderedFeatures.mockReturnValue([]);
    handlers.onMouseMove({ point: [1, 2], type: 'mousemove' });
    expect(canvas.style.cursor).toBe('');
  });
});

it('should check contraints', () => {
  expect(checkContraints({
    map: {
      getZoom: () => 2,
      getStyle,
    },
  })).toBe(true);

  expect(checkContraints({
    map: {
      getZoom: () => 2,
      getStyle,
    },
    constraints: [],
  })).toBe(true);

  expect(checkContraints({
    map: {
      getZoom: () => 2,
      getStyle,
    },
    constraints: [{ minZoom: 1, maxZoom: 2 }],
  })).toBe(true);

  expect(checkContraints({
    map: {
      getZoom: () => 2,
      getStyle,
    },
    constraints: [{ minZoom: 1, maxZoom: 3 }],
  })).toBe(true);
  expect(checkContraints({
    map: {
      getZoom: () => 3,
      getStyle,
    },
    constraints: [{ minZoom: 1, maxZoom: 2 }],
  })).toBe(false);
  expect(checkContraints({
    map: {
      getZoom: () => 3,
      getStyle,
    },
    constraints: [{ minZoom: 4, maxZoom: 5 }],
  })).toBe(false);

  expect(checkContraints({
    map: {
      getZoom: () => 2,
      getStyle,
      getLayoutProperty: () => 'visible',
    },
    constraints: [{ withLayers: ['foo-bar*34"/fgù%'] }],
  })).toBe(false);

  expect(checkContraints({
    map: {
      getZoom: () => 2,
      getStyle,
      getLayoutProperty: () => 'none',
    },
    constraints: [{ withLayers: ['foo'] }],
  })).toBe(false);

  expect(checkContraints({
    map: {
      getZoom: () => 2,
      getStyle,
      getLayoutProperty: () => 'visible',
    },
    constraints: [{ withLayers: ['bar', 'not-present'] }],
  })).toBe(false);

  expect(checkContraints({
    map: {
      getZoom: () => 2,
      getStyle,
      getLayoutProperty: layerId => (layerId === 'foo' ? 'visible' : 'none'),
    },
    constraints: [{ withLayers: ['foo', '!bar'] }],
  })).toBe(true);

  expect(checkContraints({
    map: {
      getZoom: () => 2,
      getStyle,
      getLayoutProperty: layerId => (layerId === 'foo' ? 'visible' : 'none'),
    },
    constraints: [{ minZoom: 1, maxZoom: 3, withLayers: ['foo', '!bar'] }],
  })).toBe(true);

  expect(checkContraints({
    map: {
      getZoom: () => 2,
      getStyle,
      getLayoutProperty: layerId => (layerId === 'foo' ? 'visible' : 'none'),
    },
    constraints: [{ minZoom: 1, maxZoom: 3, withLayers: ['foo', '!bar'] }],
  })).toBe(true);

  expect(checkContraints({
    map: {
      getZoom: () => 2,
      getStyle,
    },
    constraints: [{ isCluster: true }],
    feature: {
      properties: {
        cluster: true,
      },
    },
  })).toBe(true);

  expect(checkContraints({
    map: {
      getZoom: () => 2,
      getStyle,
    },
    constraints: [{ isCluster: false }],
    feature: {
      properties: {
        cluster: true,
      },
    },
  })).toBe(false);

  expect(checkContraints({
    map: {
      getZoom: () => 2,
      getStyle,
      getLayoutProperty: layerId => (layerId === 'bar' ? 'visible' : 'none'),
    },
    constraints: [{ isCluster: true, withLayers: ['bar', '!foo'] }],
    feature: {
      properties: {
        cluster: true,
      },
    },
  })).toBe(true);

  expect(checkContraints({
    map: {
      getZoom: () => 2,
      getStyle,
      getLayoutProperty: layerId => (layerId === 'bar' ? 'visible' : 'none'),
    },
    constraints: [
      { isCluster: true, withLayers: ['bar', '!foo'] },
      { isCluster: false, withLayers: ['!bar', 'foo'] },
    ],
    feature: {
      properties: {
        cluster: true,
      },
    },
  })).toBe(true);

  expect(checkContraints({
    map: {
      getZoom: () => 2,
      getStyle,
      getLayoutProperty: layerId => (layerId === 'bar' ? 'visible' : 'none'),
    },
    constraints: [
      { isCluster: false, withLayers: ['bar', '!foo'] },
      { isCluster: false, withLayers: ['!bar', 'foo'] },
    ],
    feature: {
      properties: {
        cluster: true,
      },
    },
  })).toBe(false);
});

it('should get interactions responding to constraints', () => {
  const map = {
    getStyle,
    getLayoutProperty: vi.fn(() => 'visible'),
    getZoom: () => 3,
    queryRenderedFeatures: () => [{
      layer: {
        id: 'foo',
      },
    }],
  };
  const interactions = [{
    id: 'foo',
    interaction: 'foo',
    constraints: [{
      minZoom: 1,
      maxZoom: 2,
    }],
  }, {
    id: 'foo',
    interaction: 'foo',
    constraints: [{
      minZoom: 2,
      maxZoom: 3,
    }],
  }];
  const interaction = getInteractionsOnEvent({ eventType: 'click', map, points: [], interactions });
  expect(interaction.interactions).toEqual([interactions[1]]);
});

it('should get multiple interactions', () => {
  const map = {
    getStyle,
    getLayoutProperty: vi.fn(() => 'visible'),
    getZoom: () => 3,
    queryRenderedFeatures: () => [{
      layer: {
        id: 'foo',
      },
    }],
  };
  const interactions = [{
    id: 'foo',
    interaction: 'foo',
  }, {
    id: 'foo',
    interaction: 'foo',
  }];
  const interaction = getInteractionsOnEvent({ eventType: 'click', map, points: [], interactions });
  expect(interaction.interactions).toEqual(interactions);
});

it('should call fitBounds', () => {
  const map = { fitBounds: vi.fn() };

  const feature = {
    type: 'Feature',
    geometry: {
      type: 'Polygon',
      coordinates: [
        [
          [
            -33.83789062499999,
            60.37042901631508,
          ],
          [
            -39.814453125,
            55.825973254619015,
          ],
        ],
      ],
    },
  };
  fitZoom({ feature, map });
  expect(map.fitBounds).toHaveBeenCalled();
  map.fitBounds.mockClear();

  fitZoom({ feature: [feature], map });
  expect(map.fitBounds).toHaveBeenCalled();
});
