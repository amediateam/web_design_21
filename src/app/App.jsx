import React,{lazy,Suspense} from 'react';
import {Routes,Route} from 'react-router-dom';
import Layout from '../components/Layout.jsx';
const Home=lazy(()=>import('../pages/Home.jsx'));
const Catalog=lazy(()=>import('../pages/Catalog.jsx'));
const Detail=lazy(()=>import('../pages/Detail.jsx'));
const Pricing=lazy(()=>import('../pages/Pricing.jsx'));
const Info=lazy(()=>import('../pages/Info.jsx'));
const Signup=lazy(()=>import('../pages/Signup.jsx'));
export default function App(){return <Layout><Suspense fallback={<p role="status">Loading preview…</p>}><Routes><Route path="/" element={<Home/>}/><Route path="/for" element={<Catalog kind="industries"/>}/><Route path="/for/:slug" element={<Detail kind="industries"/>}/><Route path="/categories" element={<Catalog kind="categories"/>}/><Route path="/categories/:slug" element={<Detail kind="categories"/>}/><Route path="/library" element={<Catalog kind="library"/>}/><Route path="/pricing" element={<Pricing/>}/><Route path="/about" element={<Info kind="about"/>}/><Route path="/terms" element={<Info kind="terms"/>}/><Route path="/privacy" element={<Info kind="privacy"/>}/><Route path="/signup" element={<Signup/>}/><Route path="*" element={<Info kind="missing"/>}/></Routes></Suspense></Layout>}
