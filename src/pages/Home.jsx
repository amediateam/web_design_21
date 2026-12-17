import React from 'react';
import Faq from '../components/Faq.jsx';
import LandingHeading from '../features/landing/LandingHeading.jsx';
import ProductFeaturesGrid from '../features/landing/ProductFeaturesGrid.jsx';
import LandingCategorySection from '../features/landing/LandingCategorySection.jsx';
import {useDocumentTitle} from '../hooks/useDocumentTitle.js';
// TODO: inferred from build — V1 preview markup, split using observed chunk roles; original component code not recovered.
export default function Home(){useDocumentTitle('Home');return <><LandingHeading/><ProductFeaturesGrid/><LandingCategorySection/><Faq/></>}
