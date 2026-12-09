import React from 'react';

import context from '../context';

const { Provider } = context;

export class ViewProvider extends React.Component {
  state = {};

  componentWillUnmount () {
    this.isUnmount = true;
  }

  setMap = map => !this.isUnmount && this.setState({ map });

  setMapState = mapState => {
    const { onViewStateUpdate } = this.props;
    onViewStateUpdate({ map: mapState });
  };

  searchQuery = query => {
    const { onViewStateUpdate } = this.props;
    onViewStateUpdate({ query });
  };

  setVisibleBoundingBox = bbox => !this.isUnmount && this.setState({ bbox });

  render () {
    const {
      children,
      layersTreeState,
      setLayerState,
      view: {
        state: {
          query,
          map: mapState,
        } = {},
      },
    } = this.props;
    const { map, mapIsResizing, bbox } = this.state;
    const {
      setMap,
      setMapState,
      setVisibleBoundingBox,
      searchQuery,
    } = this;
    const value = {
      layersTreeState,
      setLayerState,
      query,
      map,
      mapState,
      setMap,
      setMapState,
      mapIsResizing,
      searchQuery,
      setVisibleBoundingBox,
      visibleBoundingBox: bbox,
    };
    return (
      <Provider value={value}>
        {children}
      </Provider>
    );
  }
}

export default ViewProvider;
