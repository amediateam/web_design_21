import React from 'react';
import {Link} from 'react-router-dom';
import {useDocumentTitle} from '../hooks/useDocumentTitle.js';
export default function Pricing(){useDocumentTitle('Pricing');return <section><h1>Plans</h1><div className="grid">{[['Starter',35,2000],['Pro',99,5000]].map(([name,price,credits])=><article className="tile plan" key={name}><h2>{name}</h2><strong>${price}/mo</strong><p>{credits.toLocaleString('en-US')} monthly credits</p><Link to="/signup">View local preview</Link></article>)}</div><p>Observed public plan snapshot; checkout disabled.</p></section>}
