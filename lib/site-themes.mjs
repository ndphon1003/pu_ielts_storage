export const SITE_THEMES = [
 {id:'basic',name:'Basic',description:'Clean blue and white for everyday practice.',primary:'#2563eb',accent:'#64748b',background:'#f6f8fc',soft:'#edf4ff',ink:'#1c3152',symbol:'book'},
 {id:'christmas',name:'Christmas',description:'Evergreen, cranberry red and warm winter cream.',primary:'#166044',accent:'#ac3040',background:'#f7f6ef',soft:'#e7f1e8',ink:'#223c30',symbol:'tree'},
 {id:'halloween',name:'Halloween',description:'Pumpkin orange, plum and a soft autumn background.',primary:'#a64a13',accent:'#704193',background:'#faf5ed',soft:'#fcebd9',ink:'#3c2a36',symbol:'pumpkin'},
];
export const validTheme=id=>SITE_THEMES.some(theme=>theme.id===id);
