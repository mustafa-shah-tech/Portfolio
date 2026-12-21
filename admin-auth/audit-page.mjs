import { escapeHtml } from './projects.mjs';

export function auditPage(rows){
  const table=rows.map(row=>{
    const date=new Date(row.created*1000).toISOString();
    return '<tr data-audit-row><td>'+escapeHtml(row.action)+'</td><td>'+Number(row.status)+'</td><td><time datetime="'+date+'">'+date+'</time></td></tr>';
  }).join('');
  return '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>Security audit</title><style>'+
    '.audit-filters{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,9rem),1fr));gap:.7rem;padding:.9rem}.audit-filters label{min-width:0;display:grid;gap:.4rem}.audit-filters :is(input,select){width:100%;min-width:0}.audit-footer{display:flex;gap:.65rem;align-items:center;flex-wrap:wrap;margin-top:.8rem}</style><main>'+
    '<h1>Security audit</h1><p class="admin-muted">Latest 100 recorded owner events.</p>'+
    '<div class="admin-card audit-filters"><label>Search events<input type="search" id="audit-search"></label><label>Outcome<select id="audit-outcome" aria-label="Outcome"><option value="">All outcomes</option><option value="success">Accepted</option><option value="error">Failed or rejected</option></select></label>'+
    '<label>From UTC<input type="date" id="audit-from"></label><label>Through UTC<input type="date" id="audit-through"></label></div>'+
    '<table><thead><tr><th scope="col">Action</th><th scope="col">HTTP status</th><th scope="col">UTC time</th></tr></thead><tbody>'+table+'</tbody></table>'+
    '<div class="audit-footer"><button type="button" id="audit-prev" disabled>Previous</button><button type="button" id="audit-next" disabled>Next</button><button type="button" id="audit-export" disabled>Export filtered CSV</button><p id="audit-count" role="status"></p></div>'+
    '</main><script src="/admin/audit.js" defer></script></html>';
}

export const auditScript=String.raw`
(() => {
  const q=id=>document.getElementById('audit-'+id);
  const rows=Array.from(document.querySelectorAll('[data-audit-row]'),element=>({
    element,action:element.cells[0].textContent,status:Number(element.cells[1].textContent),
    time:element.querySelector('time').dateTime,
  }));
  let page=0,filtered=[];
  function render(){
    const search=q('search').value.trim().toLowerCase();
    const outcome=q('outcome').value;
    const from=q('from').value,through=q('through').value;
    filtered=rows.filter(({action,status,time})=>{
      const day=time.slice(0,10);
      return (!search||action.toLowerCase().includes(search)||String(status).includes(search))&&
        (!outcome||(outcome==='error'?status>=400:status<400))&&(!from||day>=from)&&(!through||day<=through);
    });
    const pages=Math.ceil(filtered.length/20);
    page=Math.max(0,Math.min(page,pages-1));
    const visible=new Set(filtered.slice(page*20,page*20+20));
    for(const row of rows)row.element.hidden=!visible.has(row);
    q('prev').disabled=page===0;q('next').disabled=page+1>=pages;
    q('export').disabled=!filtered.length;
    q('count').textContent=pages?filtered.length+' matches · Page '+(page+1)+' of '+pages:'No events match these filters.';
  }
  for(const id of ['search','outcome','from','through'])q(id).addEventListener('input',()=>{page=0;render();});
  q('prev').onclick=()=>{page--;render();};q('next').onclick=()=>{page++;render();};
  q('export').onclick=()=>{
    const csv=['action,http_status,time_utc',...filtered.map(row=>[
      /^[a-z0-9:-]+$/.test(row.action)?row.action:'unknown',row.status,row.time,
    ].join(','))].join('\n')+'\n';
    const url=URL.createObjectURL(new Blob([csv],{type:'text/csv'}));
    const link=document.createElement('a');link.href=url;link.download='portfolio-audit.csv';link.click();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
  };
  render();
})();
`;
