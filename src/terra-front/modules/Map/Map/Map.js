import React from 'react';
import maplibregl from 'maplibre-gl';
import PropTypes from 'prop-types';
import * as ReactMaplibre from 'react-map-gl/maplibre';
import 'maplibre-gl/dist/maplibre-gl.css';

import { addMapDebug } from '../helpers/mapDebug';
import { hasMapHash, restoreMapHash } from '../helpers/mapHash';
import { GLYPHS_PROTOCOL, isRoutedGlyphsUrl, loadGlyphs, routedGlyphsUrl, withRoutedGlyphs } from '../helpers/glyphs';
import { firstSymbolId } from './customLayers';

import './Map.scss';

const { Map: ReactMap, AttributionControl, ScaleControl } = ReactMaplibre;

maplibregl.addProtocol(GLYPHS_PROTOCOL, loadGlyphs);

const MAP_STYLE = { height: '100%' };

export const MapContext = React.createContext({ map: null, anchorId: undefined });

export const initialViewStateOf = ({ center, zoom, fitBounds, forceFitBounds, hash }) => {
  const { lng, lat } = center ? maplibregl.LngLat.convert(center) : {};
  const viewState = { zoom, ...(center && { longitude: lng, latitude: lat }) };
  if (!fitBounds?.coordinates || (!forceFitBounds && hasMapHash(hash))) return viewState;
  const { coordinates, ...fitBoundsOptions } = fitBounds;
  return { ...viewState, bounds: coordinates, fitBoundsOptions };
};

export class MapComponent extends React.Component {
  static propTypes = {
    backgroundStyle: PropTypes.oneOfType([
      PropTypes.string,
      PropTypes.shape({}),
    ]).isRequired,
    zoom: PropTypes.number,
    fitBounds: PropTypes.shape({
      coordinates: PropTypes.arrayOf(
        PropTypes.array,
      ),
      padding: PropTypes.shape({
        top: PropTypes.number,
        bottom: PropTypes.number,
        left: PropTypes.number,
        right: PropTypes.number,
      }),
      offset: PropTypes.arrayOf(
        PropTypes.number,
      ),
    }),
    maxZoom: PropTypes.number,
    minZoom: PropTypes.number,
    maxBounds: PropTypes.oneOfType([
      PropTypes.arrayOf(PropTypes.array),
      PropTypes.bool,
    ]),
    rotate: PropTypes.bool,
    flyTo: PropTypes.shape({
      center: PropTypes.arrayOf(PropTypes.number),
      zoom: PropTypes.number,
      speed: PropTypes.oneOfType([PropTypes.number, PropTypes.bool]),
      curve: PropTypes.oneOfType([PropTypes.number, PropTypes.bool]),
      easing: PropTypes.func,
    }),
    hash: PropTypes.oneOfType([PropTypes.string, PropTypes.bool]),
    locale: PropTypes.shape({}),
    className: PropTypes.string,
    mapLayers: PropTypes.node,
    interactionHandlers: PropTypes.objectOf(PropTypes.func),
    onMapInit: PropTypes.func,
    onMapLoaded: PropTypes.func,
    onBackgroundChange: PropTypes.func,
  };

  static defaultProps = {
    zoom: 9,
    fitBounds: null,
    maxZoom: undefined,
    minZoom: undefined,
    maxBounds: false,
    rotate: false,
    flyTo: {},
    hash: undefined,
    locale: {},
    className: '',
    mapLayers: null,
    interactionHandlers: {},
    onMapInit () {},
    onMapLoaded () {},
    onBackgroundChange () {},
  };

  state = {
    context: { map: null, anchorId: undefined },
  };

  constructor (props) {
    super(props);
    this.initialStyle = props.backgroundStyle;
    this.initialViewState = initialViewStateOf(props);
    this.canvasContextAttributes = {
      preserveDrawingBuffer: navigator.userAgent.toLowerCase().indexOf('firefox') > -1,
    };
  }

  componentDidUpdate (prevProps) {
    const { map } = this.state.context;
    if (!map) return;

    const { backgroundStyle, rotate, flyTo } = this.props;

    if (prevProps.flyTo !== flyTo) {
      map.flyTo(flyTo);
    }

    if (prevProps.backgroundStyle !== backgroundStyle) {
      map.once('style.load', () => this.backgroundChanged(backgroundStyle));
      map.setStyle(backgroundStyle, { diff: false, transformStyle: this.prepareStyle });
    }

    if (rotate !== prevProps.rotate) {
      this.toggleRotate();
    }
  }

  componentWillUnmount () {
    this.isUnmount = true;
    this.unmountLocation = { pathname: global.location.pathname, hash: global.location.hash };
  }

  onMapRef = mapRef => {
    const map = mapRef?.getMap();
    if (!map || map === this.rawMap) return;
    this.rawMap = map;

    const { onMapInit, onMapLoaded } = this.props;
    const loaded = () => {
      if (this.isUnmount) return;
      const style = map.getStyle();
      if (!isRoutedGlyphsUrl(style.glyphs)) map.setGlyphs(routedGlyphsUrl(style));
      this.setState({ context: { map, anchorId: firstSymbolId(map.getStyle().layers) } });
      this.toggleRotate(map);
      onMapLoaded(map);
    };

    map.once('remove', () => restoreMapHash(this.props.hash, this.unmountLocation));

    if (map.style?._loaded) loaded();
    else map.once('style.load', loaded);

    addMapDebug(map);
    onMapInit(map);
  };

  prepareStyle = (_previous, next) => {
    this.nextAnchorId = firstSymbolId(next.layers);
    return withRoutedGlyphs(next);
  };

  backgroundChanged (backgroundStyle) {
    const { onBackgroundChange } = this.props;
    const { map } = this.state.context;
    this.setState({ context: { map, anchorId: this.nextAnchorId } });
    onBackgroundChange(backgroundStyle, map);
  }

  toggleRotate (map = this.state.context.map) {
    const { rotate } = this.props;
    if (rotate) {
      map.touchZoomRotate.enableRotation();
    } else {
      map.touchZoomRotate.disableRotation();
    }
  }

  render () {
    const { className, maxZoom, minZoom, maxBounds, hash, locale, mapLayers, interactionHandlers } = this.props;
    const { context } = this.state;

    return (
      <div className={`tf-map ${className}`}>
        <ReactMap
          ref={this.onMapRef}
          mapLib={maplibregl}
          mapStyle={this.initialStyle}
          initialViewState={this.initialViewState}
          maxZoom={maxZoom}
          minZoom={minZoom}
          maxBounds={maxBounds || undefined}
          hash={hash}
          locale={locale}
          attributionControl={false}
          canvasContextAttributes={this.canvasContextAttributes}
          style={MAP_STYLE}
          {...interactionHandlers}
        >
          {context.map && (
            <MapContext.Provider value={context}>
              <AttributionControl position="bottom-right" />
              <ScaleControl position="bottom-left" />
              {mapLayers}
            </MapContext.Provider>
          )}
        </ReactMap>
      </div>
    );
  }
}

export default MapComponent;
