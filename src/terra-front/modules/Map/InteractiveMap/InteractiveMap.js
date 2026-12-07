/* eslint-disable react/sort-comp */
import centroid from '@turf/centroid';
import classnames from 'classnames';
import debounce from 'lodash.debounce';
import mapBoxGl from 'maplibre-gl';
import PropTypes from 'prop-types';
import React from 'react';
import ReactDOM from 'react-dom';
import { Box } from '@mui/material';
import { v4 as uuid } from 'uuid';
import { connectState } from '../../State/context';
import MapComponent, { DEFAULT_CONTROLS } from '../Map';
import { getClusteredFeatures } from '../services/cluster';
import { fitZoom, setInteractions } from '../services/mapUtils';

import Legend from './components/Legend';
import groupLegendsByLayer from './components/Legend/groupLegends';
import Tooltip from './components/Tooltip';
import './styles.scss';

export const INTERACTION_FLY_TO = 'flyTo';
export const INTERACTION_FIT_ZOOM = 'fitZoom';
export const INTERACTION_ZOOM = 'zoom';
export const INTERACTION_DISPLAY_TOOLTIP = 'displayTooltip';
export const INTERACTION_HIGHLIGHT = 'highlight';
export const INTERACTION_FN = 'function';


const generateTooltipContainer = ({ fetchProperties, properties, template, content, history }) => {
  const container = document.createElement('div');
  ReactDOM.render(
    <Tooltip
      fetch={fetchProperties}
      properties={properties}
      template={template}
      content={content}
      history={history}
    />,
    container,
  );
  return container;
};

/**
 * Determine if provided event target is from Map
 *
 * @param {Object} target Event target
 * @param {Object} map MapboxGL map instance
 * @returns {boolean}
 */
const isOverMap = (target, map) => {
  const mapCanvas = map.getCanvasContainer();

  // Event is directly from map <canvas />
  if (target === mapCanvas) return true;

  const mapContainer = map.getContainer();
  const isPointerOverContainer = mapContainer.contains(target);

  // Event is not from any DOM element of Map
  if (!isPointerOverContainer) return false;

  // Event IS from an element of Map

  const mapControlGroups = mapContainer.querySelectorAll('.maplibregl-ctrl-group');
  const isPointerOverControl = [...mapControlGroups].some(element => element.contains(target));

  // Event is from a Map control button (so, no directly from Map)
  if (isPointerOverControl) return false;

  return true;
};

const getUniqueLegends = legends => {
  const uniques = [];
  legends.forEach(
    legend =>
      uniques.find(
        ({ title, items }) =>
          title === legend.title &&
          items.length === legend.items.length &&
          items.every((item, index) => item.label === legend.items[index].label),
      ) || uniques.push(legend),
  );
  return uniques;
};

export const DEFAULT_INTERACTIVE_MAP_CONTROLS = [...DEFAULT_CONTROLS];

export class InteractiveMap extends React.Component {
  static propTypes = {
    backgroundStyle: PropTypes.oneOfType([
      PropTypes.arrayOf(PropTypes.objectOf(PropTypes.string)),
      PropTypes.string,
      PropTypes.arrayOf(
        PropTypes.shape({
          id: PropTypes.number,
          url: PropTypes.string,
          label: PropTypes.string,
        }),
      ),
    ]),
    declarationMarker: PropTypes.shape({
      lng: PropTypes.number.isRequired,
      lat: PropTypes.number.isRequired,
    }),
    interactions: PropTypes.arrayOf(
      PropTypes.shape({
        id: PropTypes.string.isRequired,
        trigger: PropTypes.oneOf(['click', 'mouseover']),
        interaction: PropTypes.oneOf([
          INTERACTION_FIT_ZOOM,
          INTERACTION_DISPLAY_TOOLTIP,
          INTERACTION_ZOOM,
          INTERACTION_FLY_TO,
          INTERACTION_HIGHLIGHT,
          INTERACTION_FN,
        ]),
        constraints: PropTypes.arrayOf(
          PropTypes.shape({
            minZoom: PropTypes.number,
            maxZoom: PropTypes.number,
            // withLayers takes a list of layers ids which should exists and be visible,
            // or with "!layerId", should not
            withLayers: PropTypes.arrayOf(PropTypes.string),
            // Pass if the feature is a cluster of features
            isCluster: PropTypes.bool,
          }),
        ),
        // for INTERACTION_DISPLAY_TOOLTIP
        template: PropTypes.string,
        content: PropTypes.string,
        unique: PropTypes.bool, // Tooltip should be unique in screen
        fixed: PropTypes.bool, // Tooltip should be anchored on feature centroid
        fetchProperties: PropTypes.shape({
          // URL where to fetch properties. Url should take a {{id}} placeholder
          // Ex : /api/something/{{id}}
          url: PropTypes.string.isRequired,
          // name of the feature's property which will fit the "id" placeholder
          id: PropTypes.string.isRequired,
        }),
        // for INTERACTION_FN
        fn: PropTypes.func,
      }),
    ),
    legends: PropTypes.arrayOf(PropTypes.shape({})),
    hideLegends: PropTypes.bool,
    onInit: PropTypes.func,
    onStyleChange: PropTypes.func,
    onHighlightChange: PropTypes.func,
    onBasemapChange: PropTypes.func,
  };

  static defaultProps = {
    backgroundStyle: { version: 8, sources: {}, layers: [] },
    interactions: [],
    legends: [],
    hideLegends: false,
    onInit() {},
    onStyleChange() {},
    onHighlightChange() {},
    onBasemapChange: null,
  };

  interactionsEnable = true;

  popups = new Map();

  declarationMarker = null;

  hideTooltip = debounce(({ layerId }) => {
    if (!this.popups.has(layerId)) {
      return;
    }
    const { popup } = this.popups.get(layerId);
    popup.remove();
    this.popups.delete(layerId);
  }, 100);

  constructor(props) {
    super(props);
    const { backgroundStyle = [] } = props;
    const backgroundArray = Array.isArray(backgroundStyle) ? backgroundStyle : [backgroundStyle];
    const urlBasemap = backgroundArray.find(
      ({ id }) => id === Number(new URLSearchParams(window.location.hash).get('basemap')),
    );

    let selectedBackgroundStyle = backgroundArray[0];

    if (urlBasemap) {
      selectedBackgroundStyle = urlBasemap.url;
    } else if (backgroundArray[0]?.url) {
      selectedBackgroundStyle = backgroundArray[0].url;
    }

    this.state = {
      selectedBackgroundStyle,
      legends: [],
    };
  }

  componentDidMount() {
    const { onInit } = this.props;
    onInit(this);
    this.syncControls();

    this.mouseMoveListener = ({ target }) => {
      if (!this.map) return;

      this.isPointerOverMap = isOverMap(target, this.map);
      if (this.isPointerOverMap) return;

      /**
       * If event is NOT from map then pointer is moving ouside of the map :
       *   - delete all popups that were triggered through mousemove
       */
      this.popups.forEach(({ type, popup }, k) => {
        if (type !== 'mousemove') return;
        popup.remove();
        this.popups.delete(k);
      });
    };

    /**
     * Listen to mouse events on full page body
     */
    document.body.addEventListener('mousemove', this.mouseMoveListener);
  }

  componentDidUpdate({
    interactions: prevInteractions,
    legends: prevLegends,
    controls: prevControls,
    backgroundStyle: prevBackgroundStyle,
    declarationMarker: prevDeclarationMarker,
  }) {
    const { interactions, legends, controls, backgroundStyle, declarationMarker } = this.props;

    if (interactions !== prevInteractions) {
      this.setInteractions(prevInteractions);
    }

    if (JSON.stringify(legends) !== JSON.stringify(prevLegends)) {
      this.addUuidToLegends();
    }

    if (controls !== prevControls || backgroundStyle !== prevBackgroundStyle) {
      this.syncControls();
    }

    if (JSON.stringify(declarationMarker) !== JSON.stringify(prevDeclarationMarker)) {
      this.updateDeclarationMarker();
    }
  }

  componentWillUnmount() {
    document.body.removeEventListener('mousemove', this.mouseMoveListener);
    this.map?.off('styledata', this.rebindInteractionsOnNewLayers);
    if (this.declarationMarker) {
      this.declarationMarker.remove();
    }
  }

  onMapInit = map => {
    const { onMapInit = () => {} } = this.props;
    onMapInit(map, this);
    // map is the only link between the outside and this component.
    // eslint-disable-next-line no-param-reassign
    map.triggerInteraction = ({ interaction, feature }) =>
      this.triggerInteraction({
        map,
        event: {},
        feature,
        layerId: feature.layer.id,
        interaction,
        eventType: interaction.trigger || 'click',
      });
  };

  onMapLoaded = map => {
    const { onMapLoaded = () => {} } = this.props;
    this.map = map;
    this.setInteractions();
    this.layersSignature = this.getLayersSignature();
    map.on('styledata', this.rebindInteractionsOnNewLayers);
    this.updateDeclarationMarker();
    onMapLoaded(map);
  };

  getLayersSignature = () => {
    const { map } = this;
    if (!map?.getStyle) return '';
    return (map.getStyle()?.layers || []).map(({ id }) => id).join(',');
  };

  rebindInteractionsOnNewLayers = () => {
    const signature = this.getLayersSignature();
    if (signature === this.layersSignature) return;
    this.layersSignature = signature;

    const { interactions } = this.props;
    if (interactions?.length) this.setInteractions(interactions);
  };

  onBackgroundChange = selectedBackgroundStyle => {
    const { backgroundStyle = [], onBasemapChange } = this.props;
    const backgroundArray = Array.isArray(backgroundStyle) ? backgroundStyle : [backgroundStyle];
    const selectedBasemap = backgroundArray.find(({ url }) => url === selectedBackgroundStyle);

    if (selectedBasemap && onBasemapChange) {
      onBasemapChange(selectedBasemap.id);
    } else if (selectedBasemap) {
      const url = new URL(window.location);
      const searchParams = new URLSearchParams(url.hash.substring(1));
      searchParams.set('basemap', selectedBasemap.id);
      url.hash = searchParams;
      window.history.pushState({}, null, url);
    }

    this.setState({ selectedBackgroundStyle });
  };

  getOriginalTarget = ({ originalEvent }) =>
    originalEvent.relatedTarget || originalEvent.explicitOriginalTarget;

  async setInteractions(prevInteractions) {
    const { map } = this;

    if (!map) return;

    const interactionList = this.interactionList || [];
    const { interactions } = this.props;

    if (prevInteractions?.length && interactionList.length) {
      interactionList.forEach(interaction => {
        if (interaction.layerId) {
          map.off(interaction.eventType, interaction.layerId, interaction.listener);
          return;
        }
        map.off(interaction.eventType, interaction.listener);
      });
      this.interactionList = [];
      // Since the handleMove event listener has also been removed
      // the cursor often gets stuck on the `pointer`
      const canvas = map.getCanvas?.();
      if (canvas?.style) {
        canvas.style.cursor = '';
      }
    }
    if (interactions?.length) {
      const nextInteractionList = setInteractions({
        map,
        interactions,
        callback: config => this.triggerInteraction(config),
      });
      this.interactionList = nextInteractionList;
    }
  }

  setInteractionsEnable = isEnable => {
    this.interactionsEnable = isEnable;
  };

  addUuidToLegends = () => {
    const { legends } = this.props;
    const uuidLegends = legends.map(legend => ({ ...legend, renderUuid: uuid() }));
    this.setState({
      legends: uuidLegends,
    });
  };

  /**
   * Display tooltip for the given feature
   *
   * @param {string} layerId - ID of the layer containing the feature
   * @param {feature} feature - The feature to display tooltip on
   * @param {Object} event - The event displaying the tooltip
   * @param {float[]} event.lngLat - The coordinates where the tooltip will be displayed
   * @param {string} event.type - The event type (e.g. 'click' or 'mouseover')
   * @param {boolean} unique - Tooltip should be unique in screen
   * @param {boolean} fixed - Tooltip should be anchored on feature centroid
   * @param {Object} [element] - HTML element for the container of this tooltip.
      Optional, if not set, an element will be created based on fetchProperties, template,
      content, and history.
   * @param {string} [template] - Nunjucks-style template, see <Template>
   * @param {string} [content] - Tooltip content if no template given
   * @param {Object} [fetchProperties] - Tooltip template fetch properties
   * @param {Object} clusteredFeatures - All the features in the cluster
   * @param {Object} popupOptions - Mapbox popup options
   *   (className, maxWidth, etc) see Mapbox doc for full options list
   *
   * @see modules/Template
   * @see ./components/Tooltip
   */
  displayTooltip = ({
    layerId,
    feature,
    feature: { properties } = {},
    event: { lngLat, type },
    template,
    content,
    unique,
    fixed,
    fetchProperties = {},
    clusteredFeatures,
    element,
    ...popupOptions
  }) => {
    const { history } = this.props;
    const { map, isPointerOverMap } = this;

    if (isPointerOverMap === false) return;
    if (!global.matchMedia('(hover: hover)').matches) return;

    const zoom = map.getZoom();
    const container =
      element ||
      generateTooltipContainer({
        fetchProperties,
        properties: { ...properties, clusteredFeatures, zoom },
        template,
        content,
        history,
      });

    const lnglat = !fixed ? [lngLat.lng, lngLat.lat] : centroid(feature).geometry.coordinates;

    if (this.popups.has(layerId)) {
      if (this.popups.get(layerId).content === container.innerHTML) {
        this.popups.get(layerId).popup.setLngLat(lnglat);
        return;
      }
    }

    if (unique) {
      this.popups.forEach(({ popup }) => popup.remove());
      this.popups.clear();
    }
    const popup = new mapBoxGl.Popup(popupOptions);
    popup.once('close', () => this.popups.delete(layerId));
    this.popups.set(layerId, { popup, content: container.innerHTML, type });
    popup.setLngLat(lnglat);
    popup.setDOMContent(container);
    popup.addTo(map);
    const { _content: popupContent } = popup;

    if (type === 'click') {
      return;
    }

    const onMouseLeave = () => {
      popup.remove();
      popupContent.removeEventListener('mouseleave', onMouseLeave);
    };
    popupContent.addEventListener('mouseleave', onMouseLeave);
  };

  updateDeclarationMarker = () => {
    const { declarationMarker } = this.props;
    const { map } = this;

    if (!map) return;

    if (this.declarationMarker) {
      this.declarationMarker.remove();
      this.declarationMarker = null;
    }

    if (declarationMarker && declarationMarker.lng && declarationMarker.lat) {
      this.declarationMarker = new mapBoxGl.Marker()
        .setLngLat([declarationMarker.lng, declarationMarker.lat])
        .addTo(map);
    }
  };

  flyTo(feature, targetZoom = 12) {
    const { map } = this;
    const minZoom = map.getMinZoom() + 1;
    map.flyTo({
      center: centroid(feature).geometry.coordinates,
      zoom: minZoom > targetZoom ? minZoom : targetZoom,
    });
    map.fire('updateMap');
  }

  zoom(feature, step = 1) {
    const { map } = this;
    map.flyTo({
      center: centroid(feature).geometry.coordinates,
      zoom: map.getZoom() + step,
    });
    map.fire('updateMap');
  }

  async triggerInteraction({ map, event, feature = {}, layerId, interaction, eventType }) {
    if (!this.interactionsEnable) {
      return;
    }

    const {
      id,
      interaction: interactionType,
      fn,
      trigger = 'click',
      fixed,
      constraints,
      highlightColor,
      unique,
      highlight,
      zoomConfig,
      targetZoom,
      step,
      ...config
    } = interaction;
    if (
      (trigger === 'mouseover' && !['mousemove', 'mouseleave'].includes(eventType)) ||
      (trigger !== 'mouseover' && trigger !== eventType)
    ) {
      return;
    }

    const { properties: { _id: featureId, cluster } = {} } = feature;
    const clusteredFeatures = await getClusteredFeatures(map, feature);

    switch (interactionType) {
      case INTERACTION_DISPLAY_TOOLTIP:
        if (eventType === 'mouseleave') {
          const { popup = {} } = this.popups.get(layerId) || {};
          const { _content: popupContent } = popup;
          if (!fixed || this.getOriginalTarget(event) !== popupContent) {
            this.hideTooltip({ layerId });
          }
          return;
        }

        !cluster &&
          this.displayTooltip({
            layerId,
            feature,
            event,
            unique: ['mouseover', 'mousemove'].includes(trigger),
            fixed,
            clusteredFeatures,
            ...config,
          });
        break;
      case INTERACTION_FIT_ZOOM:
        fitZoom({ feature, map, zoomConfig });
        break;
      case INTERACTION_FLY_TO:
        this.flyTo(feature, targetZoom);
        break;
      case INTERACTION_ZOOM:
        this.zoom(feature, step);
        break;
      case INTERACTION_HIGHLIGHT: {
        this.props.onHighlightChange({
          layerId,
          featureId,
          remove: eventType === 'mouseleave',
          unique: unique || eventType === 'mousemove',
          highlightColor,
        });
        break;
      }
      case INTERACTION_FN:
        fn({
          map,
          event,
          layerId,
          feature,
          instance: this,
          clusteredFeatures,
        });
        break;
      default:
    }
  }

  syncControls() {
    const { controls = DEFAULT_INTERACTIVE_MAP_CONTROLS } = this.props;
    this.setState({ controls });
  }

  render() {
    const {
      layersTree,
      style,
      interactions,
      backgroundStyle,
      onInit,
      onStyleChange,
      history,
      children,
      translate,
      hideLegends,
      ...mapProps
    } = this.props;

    const { selectedBackgroundStyle, legends, controls } = this.state;
    const { onMapInit, onMapLoaded } = this;

    return (
      <Box
        className="interactive-map"
        sx={{
          ...style,
          '&.visualizer__print': {
            display: 'flex',
            flexDirection: 'column',
          },
        }}
      >
        <div className="print-header">
          <div className="print-header__image" />
          <div className="print-header__title" />
        </div>
        <MapComponent
          {...mapProps}
          backgroundStyle={selectedBackgroundStyle}
          onInit={onInit}
          onMapInit={onMapInit}
          onMapLoaded={onMapLoaded}
          onBackgroundChange={onStyleChange}
          controls={controls}
          setInteractionsEnable={this.setInteractionsEnable}
          translate={translate}
        />
        {!!legends.length && (
          <div className="interactive-map__legends">
            <div
              className={classnames('interactive-map__legends-inner', {
                'interactive-map__legends-inner--hidden': hideLegends,
              })}
            >
              {groupLegendsByLayer(getUniqueLegends(legends)).map(group => (
                <div className="tf-legend-group" key={group.key}>
                  {group.legends.map(legend => (
                    <Legend
                      key={`${legend.renderUuid}`}
                      history={history}
                      translate={translate}
                      {...legend}
                    />
                  ))}
                </div>
              ))}
            </div>
          </div>
        )}
        {children}
      </Box>
    );
  }
}

export default connectState('initialState', 'forceFitBounds')(InteractiveMap);
