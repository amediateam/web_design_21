import React from 'react';
import {Link} from 'react-router-dom';
import CategoryGrid from '../components/CategoryGrid.jsx';
import Faq from '../components/Faq.jsx';
import {categories,features} from '../data/catalog.js';
import {useDocumentTitle} from '../hooks/useDocumentTitle.js';
export default function Home(){useDocumentTitle('Home');return <><section className="hero"><p className="eyebrow">E-commerce creative workflow</p><h1>Build your next product campaign.</h1><p>Organize creative directions, product imagery and campaign assets.</p><Link className="button" to="/library">Explore styles</Link></section><section><h2>Creative workflow</h2><div className="grid">{features.map(f=><article className="tile" key={f}>{f}</article>)}</div></section><section><h2>Explore by category</h2><CategoryGrid items={categories} base="/categories"/></section><Faq/></>}
