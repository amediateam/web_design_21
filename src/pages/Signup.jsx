import React from 'react';
import {Link} from 'react-router-dom';
import {useDocumentTitle} from '../hooks/useDocumentTitle.js';
export default function Signup(){useDocumentTitle('Signup');return <section><h1>Account setup</h1><p role="status">Authentication is unavailable in this local recovery preview. No credentials are collected.</p><Link to="/">Return home</Link></section>}
