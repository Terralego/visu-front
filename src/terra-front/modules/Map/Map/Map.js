import React from 'react';
import mapBoxGl from 'maplibre-gl';
import PropTypes from 'prop-types';
import 'maplibre-gl/dist/maplibre-gl.css';
import MapboxDraw from '@mapbox/mapbox-gl-draw/dist/mapbox-gl-draw';

import { LAYER_TYPES_ORDER } from '../services/mapUtils';

import CustomStyleLayers from './CustomStyleLayers';
import { carryDrawLayers, firstSymbolId } from './customLayers';

import MeasureControl from './components/MeasureControl';

import translateMock from '../../../utils/translate';

import './Map.scss';

export const CONTROLS_TOP_LEFT = 'top-left';
export const CONTROLS_TOP_RIGHT = 'top-right';
export const CONTROLS_BOTTOM_LEFT = 'bottom-left';
export const CONTROLS_BOTTOM_RIGHT = 'bottom-right';

export const CONTROL_ATTRIBUTION = 'AttributionControl';
export const CONTROL_SCALE = 'ScaleControl';
export const CONTROL_MEASURE = 'MeasureControl';

export const ADVANCED_TYPES = ['pie-chart'];

export const DEFAULT_CONTROLS = [{
  control: CONTROL_ATTRIBUTION,
  position: CONTROLS_BOTTOM_RIGHT,
}, {
  control: CONTROL_SCALE,
  position: CONTROLS_BOTTOM_LEFT,
}];

const defaultTranslate = translateMock();

export class MapComponent extends React.Component {
  static propTypes = {
    // Mapbox general config
    maxZoom: PropTypes.number,
    minZoom: PropTypes.number,
    maxBounds: PropTypes.oneOfType([
      PropTypes.arrayOf(PropTypes.array),
      PropTypes.bool,
    ]),
    rotate: PropTypes.bool,
    controls: PropTypes.arrayOf(PropTypes.shape({
      position: PropTypes.oneOf([
        CONTROLS_BOTTOM_LEFT,
        CONTROLS_BOTTOM_RIGHT,
        CONTROLS_TOP_LEFT,
        CONTROLS_TOP_RIGHT,
      ]).isRequired,
      control: PropTypes.oneOfType([
        PropTypes.oneOf([
          CONTROL_ATTRIBUTION,
          CONTROL_SCALE,
          CONTROL_MEASURE,
        ]),
        PropTypes.shape({
          onAdd: PropTypes.func,
          onRemove: PropTypes.func,
        }),
      ]).isRequired,
    })),

    // Action to fly out to coordinates
    flyTo: PropTypes.shape({
      center: PropTypes.arrayOf(PropTypes.number),
      zoom: PropTypes.number,
      speed: PropTypes.oneOfType([PropTypes.number, PropTypes.bool]),
      curve: PropTypes.oneOfType([PropTypes.number, PropTypes.bool]),
      easing: PropTypes.func,
    }),

    customStyle: PropTypes.shape({
      sources: PropTypes.arrayOf(PropTypes.shape({
        id: PropTypes.string.isRequired,
        type: PropTypes.oneOf(['vector']).isRequired,
        url: PropTypes.string,
        tiles: PropTypes.arrayOf(PropTypes.string),
      })),
      layers: PropTypes.arrayOf(PropTypes.shape({
        id: PropTypes.string.isRequired,
        source: PropTypes.oneOfType([PropTypes.string, PropTypes.object]),
        'source-layer': PropTypes.string,
        type: PropTypes.oneOf([...LAYER_TYPES_ORDER, 'piechart']).isRequired,
        paint: PropTypes.object,
        layout: PropTypes.shape({
          visibility: PropTypes.oneOf(['visible', 'none']),
        }),
        cluster: PropTypes.shape({
          radius: PropTypes.oneOfType([
            PropTypes.number,
            PropTypes.arrayOf(PropTypes.shape({
              value: PropTypes.number,
              maxzoom: PropTypes.number,
            })),
          ]),
          steps: PropTypes.arrayOf(PropTypes.number),
          size: PropTypes.arrayOf(PropTypes.number),
          colors: PropTypes.arrayOf(PropTypes.string),
          font: PropTypes.shape({
            color: PropTypes.string,
          }),
          border: PropTypes.number,
        }),
        advanced_style: PropTypes.object,
      })),
    }),
    onBackgroundChange: PropTypes.func,
    renderLayers: PropTypes.func,
    translate: PropTypes.func,
  };

  static defaultProps = {
    maxZoom: 20,
    minZoom: 0,
    maxBounds: false,
    rotate: false,
    flyTo: {},
    customStyle: {},
    onBackgroundChange () {},
    renderLayers: props => <CustomStyleLayers {...props} />,
    controls: DEFAULT_CONTROLS,
    translate: defaultTranslate,
  };

  controls = [];

  constructor (props) {
    super(props);
    this.state = { anchorId: firstSymbolId(props.map.getStyle().layers), styleVersion: 0 };
  }

  componentDidMount () {
    this.initMapProperties();
  }

  componentDidUpdate (prevProps) {
    this.updateMapProperties(prevProps);
  }

  componentWillUnmount () {
    const { map } = this.props;
    if (map._removed) return;
    this.controls.forEach(control => map.removeControl(control));
  }

  // TODO : move to WidgetMap
  updateFlyTo = (prevFlyToConfig, flyToConfig) => {
    if (prevFlyToConfig !== flyToConfig) {
      const { map: { flyTo } } = this.props;
      flyTo(flyToConfig);
    }
  };

  updateMapProperties = prevProps => {
    const {
      map,
      backgroundStyle,
      controls,
      rotate,
      flyTo,
    } = this.props;

    this.updateFlyTo(prevProps.flyTo, flyTo);

    if (prevProps.backgroundStyle !== backgroundStyle) {
      map.once('style.load', () => this.backgroundChanged(backgroundStyle));
      map.setStyle(backgroundStyle, { diff: false, transformStyle: this.prepareStyle });
    }

    if (controls !== prevProps.controls) {
      this.resetControls();
    }

    if (rotate !== prevProps.rotate) {
      this.toggleRotate();
    }
  }

  initMapProperties () {
    this.resetControls();

    this.toggleRotate();
  }

  prepareStyle = (previous, next) => {
    this.setState({ anchorId: firstSymbolId(next.layers) });
    return carryDrawLayers(previous, next);
  };

  backgroundChanged (backgroundStyle) {
    const { map, onBackgroundChange } = this.props;
    this.setState(({ styleVersion }) => ({ styleVersion: styleVersion + 1 }));
    onBackgroundChange(backgroundStyle, map);
  }

  toggleRotate () {
    const { map, rotate } = this.props;
    if (rotate) {
      map.touchZoomRotate.enableRotation();
    } else {
      map.touchZoomRotate.disableRotation();
    }
  }

  resetControls () {
    const { controls, map, translate } = this.props;

    // Remove all previous controls
    this.controls.forEach(control => map.removeControl(control));
    this.controls = [];

    // Add new controls
    controls.forEach(({ position, control, ...params }) => {
      switch (control) {
        case CONTROL_MEASURE: {
          const controlInstance = new MeasureControl();
          this.controls.push(controlInstance);

          // Make sure only one instance of MapboxDraw, to avoid conflict
          if (!this.draw) {
            const drawSettings = {
              keybindings: false,
              boxSelect: false,
              displayControlsDefault: false,
            };

            const { drawStyles = [] } = params;
            if (drawStyles.length > 1) {
              drawSettings.styles = drawStyles;
            }
            this.draw = new MapboxDraw(drawSettings);
            // Enable mapbox draw without adding control
            this.draw.onAdd(map);
          }

          map.addControl(controlInstance, position);
          map.on('draw.modechange', () => controlInstance.renderContainer(this.draw, translate));
          map.once('draw.render', () => controlInstance.renderContainer(this.draw, translate));
          map.on('draw.update', () => controlInstance.renderContainer(this.draw, translate));
          break;
        }
        default: {
          const controlInstance = typeof control === 'string'
            ? new mapBoxGl[control]({ ...params })
            : control;
          const { disabled } = params;
          this.controls.push(controlInstance);
          map.addControl(controlInstance, position);

          const { _container: container } = controlInstance;

          if (disabled && container) {
            container.classList.add('maplibregl-ctrl--disabled');
          }
        }
      }
    });
  }

  render () {
    const { map, customStyle, renderLayers, onClusterUpdate, onMapUpdate } = this.props;
    const { anchorId, styleVersion } = this.state;

    return renderLayers({ map, customStyle, anchorId, styleVersion, onClusterUpdate, onMapUpdate });
  }
}

export default MapComponent;
