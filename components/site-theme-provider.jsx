'use client';
import {createContext,useContext,useEffect,useRef,useState,useCallback} from 'react';
import {request,teacherRequest} from '../lib/client-api.mjs';
import {DEFAULT_THEME,validTheme,resolveTheme} from '../lib/site-themes.mjs';
const ThemeContext=createContext(null);
export const useSiteTheme=()=>useContext(ThemeContext);
export default function SiteThemeProvider({children}){
 const [theme,setTheme]=useState(DEFAULT_THEME),[loaded,setLoaded]=useState(false),[error,setError]=useState('');
 const seq=useRef(0),saving=useRef(false);
 const apply=useCallback(id=>{
  if(!validTheme(id))return;
  document.documentElement.dataset.siteTheme=id;
  document.documentElement.dataset.themeLayout=resolveTheme(id).layout;
  delete document.documentElement.dataset.themePending;
  try{localStorage.setItem('ielts-site-theme',id);}catch{}
  setTheme(id);
 },[]);
 const refresh=useCallback(async()=>{
  if(saving.current)return;
  const version=++seq.current;
  try{
   const result=await request('/settings/theme',{signal:AbortSignal.timeout(8000)});
   if(version!==seq.current||saving.current)return;
   if(!validTheme(result.theme))throw new Error('Unsupported website theme');
   apply(result.theme);setError('');setLoaded(true);
  }catch{
   if(version===seq.current&&!saving.current){delete document.documentElement.dataset.themePending;setError('Could not load the website theme.');setLoaded(true);}
  }
 },[apply]);
 useEffect(()=>{
  const cached=document.documentElement.dataset.siteTheme;
  if(validTheme(cached))setTheme(cached);
  void refresh();
  const focus=()=>{if(document.visibilityState==='visible')void refresh();};
  const timer=setInterval(focus,30000);
  window.addEventListener('focus',focus);document.addEventListener('visibilitychange',focus);
  return()=>{++seq.current;clearInterval(timer);window.removeEventListener('focus',focus);document.removeEventListener('visibilitychange',focus);};
 },[refresh]);
 const saveTheme=async id=>{
  if(!validTheme(id)||saving.current)return false;
  saving.current=true;++seq.current;
  try{const result=await teacherRequest('/settings/theme',{method:'PUT',body:{theme:id}});apply(result.theme);setError('');return true;}
  finally{saving.current=false;}
 };
 return <ThemeContext.Provider value={{theme,loaded,error,refresh,saveTheme}}>{children}</ThemeContext.Provider>;
}
