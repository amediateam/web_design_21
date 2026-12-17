import React from 'react';
import {features} from '../../data/catalog.js';
// TODO: inferred from build — observed ProductFeaturesGrid chunk name, not recovered internals.
export default function ProductFeaturesGrid(){return <section><h2>Creative workflow</h2><div className="grid">{features.map(f=><article className="tile" key={f}>{f}</article>)}</div></section>}
