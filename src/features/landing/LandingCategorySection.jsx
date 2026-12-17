import React from 'react';
import CategoryGrid from '../../components/CategoryGrid.jsx';
import {categories} from '../../data/catalog.js';
// TODO: inferred from build — neutral component boundary, V1 preview markup preserved.
export default function LandingCategorySection(){return <section><h2>Explore by category</h2><CategoryGrid items={categories} base="/categories"/></section>}
