import React from 'react';
import {categories,industries} from '../data/catalog.js';
import CategoryGrid from '../components/CategoryGrid.jsx';
import {useDocumentTitle} from '../hooks/useDocumentTitle.js';
export default function Catalog({kind}){const title={industries:'Industries',categories:'Categories',library:'Creative library'}[kind];useDocumentTitle(title);return <section><h1>{title}</h1><CategoryGrid items={kind==='industries'?industries:categories} base={kind==='industries'?'/for':'/categories'}/></section>}
