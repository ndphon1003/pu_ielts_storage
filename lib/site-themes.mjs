export const SITE_THEMES = [
 {id:'basic',name:'Basic',description:'Clean blue and white for everyday practice.',primary:'#2563eb',accent:'#64748b',background:'#f6f8fc',soft:'#edf4ff',ink:'#1c3152',symbol:'book'},
 {id:'christmas',name:'Christmas',description:'A storybook winter night with festive burgundy, evergreen and gold.',primary:'#8f2439',accent:'#cda55b',background:'#f8f1e6',soft:'#f1e6d3',ink:'#173b35',symbol:'tree'},
 {id:'halloween',name:'Halloween',description:'Pumpkin orange, plum and a soft autumn background.',primary:'#a64a13',accent:'#704193',background:'#faf5ed',soft:'#fcebd9',ink:'#3c2a36',symbol:'pumpkin'},
];
export const validTheme=id=>SITE_THEMES.some(theme=>theme.id===id);
