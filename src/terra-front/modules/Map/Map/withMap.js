import React from 'react';
import PropTypes from 'prop-types';
import maplibregl from 'maplibre-gl';
import * as ReactMaplibre from 'react-map-gl/maplibre';
import { addMapDebug } from '../helpers/mapDebug';

import 'maplibre-gl/dist/maplibre-gl.css';

const { Map: ReactMap } = ReactMaplibre;

const MAP_STYLE = { height: '100%' };

export const hasMapHash = hash => {
  if (!hash) return false;
  const hashParts = global.location.hash.replace(/^#/, '').split('&');
  return hash === true ? !!hashParts[0] : hashParts.some(part => part.split('=')[0] === hash);
};

export const initialViewStateOf = ({ center, zoom, fitBounds, forceFitBounds, hash }) => {
  const { lng, lat } = center ? maplibregl.LngLat.convert(center) : {};
  const viewState = { zoom, ...(center && { longitude: lng, latitude: lat }) };
  if (!fitBounds?.coordinates || (!forceFitBounds && hasMapHash(hash))) return viewState;
  const { coordinates, ...fitBoundsOptions } = fitBounds;
  return { ...viewState, bounds: coordinates, fitBoundsOptions };
};

export const withMap = WrappedComponent => {
  class WithMap extends React.Component {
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
      onMapInit: PropTypes.func,
      onMapLoaded: PropTypes.func,
      onMapUpdate: PropTypes.func,
      locale: PropTypes.shape({}),
    };

    static defaultProps = {
      zoom: 9,
      fitBounds: null,
      onMapInit () {},
      onMapLoaded () {},
      onMapUpdate () {},
      locale: {},
    };

    state = {
      map: null,
    };

    constructor (props) {
      super(props);
      this.initialStyle = props.backgroundStyle;
      this.initialViewState = initialViewStateOf(props);
      this.canvasContextAttributes = {
        preserveDrawingBuffer: navigator.userAgent.toLowerCase().indexOf('firefox') > -1,
      };
    }

    componentWillUnmount () {
      this.isUnmount = true;
    }

    get map () {
      const { map } = this.state;
      return map;
    }

    onMapRef = mapRef => {
      const map = mapRef?.getMap();
      if (!map || map === this.rawMap) return;
      this.rawMap = map;

      const { onMapInit, onMapLoaded } = this.props;
      const loaded = () => {
        if (this.isUnmount) return;
        this.setState({ map });
        onMapLoaded(map);
      };

      if (map.style?._loaded) loaded();
      else map.once('style.load', loaded);

      addMapDebug(map);
      onMapInit(map);
    };

    render () {
      const { className, maxZoom, minZoom, maxBounds, hash, locale, ...props } = this.props;
      const { map } = this.state;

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
          >
            {map && <WrappedComponent map={map} {...props} maxZoom={maxZoom} minZoom={minZoom} />}
          </ReactMap>
        </div>
      );
    }
  }
  const name = WrappedComponent.displayName || WrappedComponent.name;
  WithMap.displayName = `withMap(${name})`;

  return WithMap;
};

export default withMap;
