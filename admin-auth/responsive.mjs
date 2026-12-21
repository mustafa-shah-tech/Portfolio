import { designCss } from './design.mjs';

// Shared CSS for server-rendered admin pages; no script or external dependency.
export const responsiveCss=`
*,*::before,*::after{box-sizing:border-box}
html{max-width:100%;-webkit-text-size-adjust:100%;text-size-adjust:100%}
body,main,section,article,form,fieldset,div{min-width:0}
main{max-width:100%}
h1,h2,h3,p,label,li,a,td,th,pre{overflow-wrap:anywhere}
input,select,textarea,button{max-width:100%;font:inherit}
input:not([type=checkbox]):not([type=radio]),select,button{min-height:44px}
textarea{max-width:100%;resize:vertical}
button{white-space:normal;cursor:pointer}
pre{max-width:100%;white-space:pre-wrap;overflow-wrap:anywhere}
img,svg,video,canvas,iframe{max-width:100%}
img,video{height:auto}
table{max-width:100%;width:100%;table-layout:fixed}
td,th{overflow-wrap:anywhere}
a:focus-visible,button:focus-visible,input:focus-visible,select:focus-visible,textarea:focus-visible{outline:3px solid currentColor;outline-offset:3px}
@media(max-width:600px){
 body{padding:clamp(.75rem,4vw,1rem)}
 h1{font-size:clamp(1.45rem,6vw,2rem)}
 main{width:100%}
 input:not([type=checkbox]):not([type=radio]),select,textarea,button{font-size:16px}
 input[type=file]{display:block;width:100%;min-width:0;margin:.5rem 0}
 input[type=file]::file-selector-button{max-width:100%;font:inherit;min-height:32px}
 textarea{width:100%}
 button{min-width:44px}
 table{font-size:.85rem}
 td,th{padding:.35rem}
}
${designCss}
@media(prefers-reduced-motion:reduce){
 *,*::before,*::after{animation-duration:.01ms!important;animation-iteration-count:1!important;transition:none!important;scroll-behavior:auto!important}
}
@media(forced-colors:active){
 a:focus-visible,button:focus-visible,input:focus-visible,textarea:focus-visible,select:focus-visible{outline:3px solid Highlight!important}
 input,textarea,select,button{border:1px solid ButtonText}
}

`;
export function responsiveHtml(html){
 // All admin pages are trusted server-rendered templates with their own inline style.
 const end=html.indexOf('</style>');
 return end<0?html:html.slice(0,end)+responsiveCss+html.slice(end);
}
