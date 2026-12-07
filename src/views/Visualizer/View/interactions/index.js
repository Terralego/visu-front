import React from 'react';
import ReactDOM from 'react-dom';

import ClusterList from './ClusterList';


export const generateClusterList = props => {
  const tooltipContainer = document.createElement('div');

  ReactDOM.render(
    <ClusterList
      {...props}
    />,
    tooltipContainer,
  );

  return tooltipContainer;
};

export default { generateClusterList };
