// Artifact build only: maps the automatic JSX runtime onto the React UMD global,
// so the bundle can use React from cdnjs instead of shipping its own copy.
import React from 'react';

type Props = Record<string, unknown> | null;

export const Fragment = React.Fragment;

export function jsx(type: React.ElementType, props: Props, key?: React.Key) {
  return React.createElement(type, key === undefined ? props : { ...props, key });
}

export const jsxs = jsx;
