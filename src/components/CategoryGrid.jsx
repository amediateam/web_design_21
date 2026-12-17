import React from 'react';
import {Link} from 'react-router-dom';
import {slugify} from '../utils/slugify.js';
export default function CategoryGrid({items,base}){return <div className="grid">{items.map(name=><Link className="tile" key={name} to={base+'/'+slugify(name)}>{name}<span aria-hidden="true">↗</span></Link>)}</div>}
