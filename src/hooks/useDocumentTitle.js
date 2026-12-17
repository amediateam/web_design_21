import {useEffect} from 'react';
// TODO: inferred from build
export function useDocumentTitle(title){useEffect(()=>{document.title=title+' — recovery preview';},[title]);}
