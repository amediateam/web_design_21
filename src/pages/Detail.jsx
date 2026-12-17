import React from 'react';
import {Link,useParams} from 'react-router-dom';
import {categories,industries} from '../data/catalog.js';
import {slugify} from '../utils/slugify.js';
import {useDocumentTitle} from '../hooks/useDocumentTitle.js';
export default function Detail({kind}){const {slug}=useParams();const name=(kind==='industries'?industries:categories).find(n=>slugify(n)===slug);useDocumentTitle(name||'Not found');return <section><Link to={kind==='industries'?'/for':'/categories'}>← Back</Link><h1>{name||'Category not found'}</h1>{name&&<><p>Creative directions for {name.toLowerCase()} products.</p><p>Original preset data and upload behavior are not yet recovered.</p><Link className="button" to="/library">Browse library</Link></>}</section>}
