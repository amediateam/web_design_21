import React from 'react';
import {Link,NavLink} from 'react-router-dom';
import {nav} from '../app/routes.js';
export default function Layout({children}){return <><header><Link className="wordmark" to="/">Creative studio</Link><nav aria-label="Primary">{nav.map(([path,label])=><NavLink key={path} to={path}>{label}</NavLink>)}</nav><Link className="button" to="/signup">Get started</Link></header><aside className="notice">Local recovery preview · not the original production service</aside><main>{children}</main><footer><Link to="/terms">Terms</Link><Link to="/privacy">Privacy</Link><Link to="/about">About</Link></footer></>}
