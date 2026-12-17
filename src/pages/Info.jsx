import React from 'react';
import {useDocumentTitle} from '../hooks/useDocumentTitle.js';
const entries={about:['About','A recovery preview of a product-focused creative workflow.'],terms:['Terms','Original legal text is not reproduced. See the production terms for reference.'],privacy:['Privacy','No account collection or production integration is enabled in this preview.'],missing:['Not found','This route is not in the recovered public inventory.']};
export default function Info({kind}){const [title,body]=entries[kind];useDocumentTitle(title);return <section><h1>{title}</h1><p>{body}</p>{['terms','privacy'].includes(kind)&&<a href={'https://snew.ai/'+kind}>Original reference</a>}</section>}
