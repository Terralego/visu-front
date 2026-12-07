import React from 'react';
import PropTypes from 'prop-types';
import { connectState } from '../../../State/context';
import { TYPE_RANGE } from '../../../Forms/Filters';

import context from './context';
import {
  initLayersStateAction,
  layerToLoad,
} from '../../services/layersTreeUtils';

const { Provider } = context;

export class LayersTreeProvider extends React.Component {
  static propTypes = {
    layersTreeState: PropTypes.instanceOf(Map),
    onLayerStatesChange: PropTypes.func,
    onInitLayersState: PropTypes.func,
    getLayerState: PropTypes.func,
    /** Initial state */
    initialState: PropTypes.shape({
      layers: PropTypes.oneOfType([PropTypes.string, PropTypes.array]), // Active layer id(s)
      table: PropTypes.string, // Layer if table is active
    }),
    /**
     * Function called when a filter property of single or many type need to fetch values
     * Takes `layer` and `property` as parameters
     * @return String[]
     * */
    fetchPropertyValues: PropTypes.func,
    /**
     * Function called when a filter property of range type need to fetch min and max
     * Takes `layer` and `property` as parameters
     * @return {{}} Object of form {min: Number, max: Number}
     * */
    fetchPropertyRange: PropTypes.func,
    translate: PropTypes.func,
    onLoadLayerData: PropTypes.func,
    buildInitialState: PropTypes.func,
  };

  static defaultProps = {
    layersTreeState: new Map(),
    onLayerStatesChange () {},
    onInitLayersState () {},
    getLayerState: undefined,
    initialState: {},
    fetchPropertyValues () {},
    fetchPropertyRange () {},
    translate: undefined,
    onLoadLayerData: null,
    buildInitialState: initLayersStateAction,
  };

  state = { revision: 0 };

  componentDidMount () {
    this.initLayersState();
  }

  componentDidUpdate ({ layersTree: prevLayersTree }) {
    const { layersTree } = this.props;
    if (layersTree !== prevLayersTree) {
      this.initLayersState();
    }
  }

  componentWillUnmount () {
    this.isUnmount = true;
  }

  setLayerState = ({ layer, state: newState, reset }) => {
    const { onLoadLayerData, onLayerStatesChange } = this.props;

    const target = layerToLoad(layer);
    const changes = [{ layer, state: newState, reset }];

    if (newState.active && target && !target.fetched && onLoadLayerData) {
      onLayerStatesChange([...changes, { layer: target, state: { loading: true } }]);
      onLoadLayerData(target).then(() => {
        if (this.isUnmount) return;
        onLayerStatesChange([{ layer: target, state: { loading: false } }]);
      });
      return;
    }

    onLayerStatesChange(changes);
  };

  getLayerState = ({ layer }) => {
    const { getLayerState, layersTreeState } = this.props;
    if (getLayerState) return getLayerState({ layer });
    return layersTreeState.get(layer) || {};
  };

  refresh = () => {
    if (this.isUnmount) return;
    this.setState(({ revision }) => ({ revision: revision + 1 }));
  };

  layersTreeStateOf = (layersTreeState, revision) => {
    if (!this.cached || this.cached.source !== layersTreeState || this.cached.revision !== revision) {
      this.cached = { source: layersTreeState, revision, value: new Map(layersTreeState) };
    }
    return this.cached.value;
  };

  /**
   * Fetch values for each properties. Allow filter to be populated.
   */
  fetchPropertiesValues = async (layer, properties, baseQuery) => {
    const { fetchPropertyValues, fetchPropertyRange } = this.props;
    properties.forEach(property => {
      // We need to keep a static reference to this object because it serve as
      // key in layersTreeState
      // eslint-disable-next-line no-param-reassign
      property.loading = true;
      if (property.type) {
        // eslint-disable-next-line no-param-reassign
        property.values = [];
      }
    });
    this.refresh();

    const responses = await Promise.all(properties.map(property =>
      (property.type === TYPE_RANGE
        ? fetchPropertyRange(layer, property, baseQuery)
        : fetchPropertyValues(layer, property, baseQuery))));

    properties.forEach((property, index) => {
      const { type } = property;
      /* eslint-disable no-param-reassign */
      delete property.loading;
      if (type === TYPE_RANGE) {
        const { min = 0, max = 100 } = responses[index] || {};
        property.min = min;
        property.max = max;
      } else {
        property.values = [...(responses[index] || [])];
      }
      /* eslint-enable no-param-reassign */
    });

    this.refresh();
  };

  searchTokens = new Map();

  /**
   * Replace the values of a single property with the ones matching a query.
   * Unlike fetchPropertiesValues it keeps the current values displayed, so the
   * autocomplete does not flicker nor close while typing.
   */
  searchPropertyValues = async (layer, property, baseQuery, query) => {
    const { fetchPropertyValues } = this.props;
    const token = (this.searchTokens.get(property) || 0) + 1;
    this.searchTokens.set(property, token);

    const values = await fetchPropertyValues(layer, property, baseQuery, query);

    if (this.isUnmount || this.searchTokens.get(property) !== token) return;

    // eslint-disable-next-line no-param-reassign
    property.values = [...(values || [])];
    // eslint-disable-next-line no-param-reassign
    property.searched = true;

    this.refresh();
  };

  initLayersState = () => {
    const { layersTree, initialState, buildInitialState, onInitLayersState } = this.props;
    if (!layersTree) return;
    onInitLayersState(buildInitialState(layersTree, initialState));
  };

  render () {
    const {
      children,
      layersTree,
      map,
      translate,
      layersExtent,
      isDetailsVisible,
      onLoadLayerData,
    } = this.props;
    const { revision } = this.state;
    const layersTreeState = this.layersTreeStateOf(this.props.layersTreeState, revision);
    const {
      initLayersState, setLayerState, getLayerState,
      fetchPropertiesValues, searchPropertyValues,
    } = this;
    const value = {
      map,
      layersTree,
      layersTreeState,
      initLayersState,
      setLayerState,
      getLayerState,
      fetchPropertiesValues,
      searchPropertyValues,
      translate,
      layersExtent,
      isDetailsVisible,
      onLoadLayerData,
    };
    return (
      <Provider value={value}>
        {children}
      </Provider>
    );
  }
}

export default connectState('initialState')(LayersTreeProvider);
