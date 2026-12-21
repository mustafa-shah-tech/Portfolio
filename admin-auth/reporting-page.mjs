export function reportingPage(){
  return '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>Analytics</title><style>'+
    '.report-controls{display:flex;align-items:end;gap:.6rem;flex-wrap:wrap}.report-controls label{display:grid;gap:.3rem}.report-panel{margin-block:1rem}.report-panel h2{margin-top:0}.report-chart{display:grid;gap:.65rem}.report-chart div{display:grid;grid-template-columns:minmax(6rem,1fr) 3fr;gap:.5rem}.report-chart progress{width:100%;height:.85rem}.report-table{font-variant-numeric:tabular-nums}</style><main>'+
    '<h1>Analytics</h1><div class="report-controls"><label>Date range<select id="report-days"><option value="7">7 completed days</option><option value="14">14 completed days</option><option value="30">30 completed days</option></select></label>'+
    '<button type="button" id="report-refresh">Refresh</button><button type="button" id="report-export" disabled>Export traffic CSV</button></div>'+
    '<p id="report-status" role="status">Loading analytics…</p><section class="admin-card report-panel"><h2>Website traffic</h2><div id="report-traffic"></div></section>'+
    '<section class="admin-card report-panel"><h2>Portfolio repository</h2><div id="report-repo"></div></section>'+
    '<section class="admin-card report-panel"><h2>Repository language bytes</h2><div id="report-languages"></div></section>'+
    '<section class="admin-card report-panel"><h2>Search performance</h2><div id="report-search"></div></section>'+
    '</main><script src="/admin/reporting.js" defer></script></html>';
}

export const reportingScript=String.raw`
(() => {
  const q=id=>document.getElementById('report-'+id);
  const node=(tag,text)=>Object.assign(document.createElement(tag),{textContent:text});
  let report,selection=0;
  const number=new Intl.NumberFormat();
  function table(headers,rows){
    const result=node('table','');result.className='report-table';
    const heading=result.createTHead().insertRow();
    for(const text of headers){
      const cell=node('th',text);cell.scope='col';heading.append(cell);
    }
    const body=result.createTBody();
    for(const row of rows){const tr=body.insertRow();for(const text of row)tr.insertCell().textContent=text;}
    return result;
  }
  function message(target,text){q(target).replaceChildren(node('p',text));}
  function render(data){
    const {repository,languages,website,search}=data;
    if(search.state==='available'){
      const percent=new Intl.NumberFormat(undefined,{style:'percent',maximumFractionDigits:2});
      const total=(rows,metric)=>rows.length?number.format(rows.reduce((sum,row)=>sum+row[metric],0)):'No records';
      q('search').replaceChildren(node('p',search.source+' · Final web-search data · Pacific time'),
        table(['Metric','Current','Previous'],[
          ['Clicks',total(search.current,'clicks'),total(search.previous,'clicks')],
          ['Impressions',total(search.current,'impressions'),total(search.previous,'impressions')],
        ]),node('p','Current period '+search.currentStart+' to '+search.endDate),
        table(['Day','Clicks','Impressions','CTR','Average position'],search.current.map(row=>[
          row.date,number.format(row.clicks),number.format(row.impressions),percent.format(row.ctr),number.format(row.position),
        ])));
    }else message('search',search.state==='unconfigured'?'Requires an authorized Search Console property connection.':
      search.state==='empty'?'Google returned no finalized records for either period.':'Search Console data is unavailable.');
    if(repository.state==='available')q('repo').replaceChildren(table(['Metric','Count'],[
      ['Stars',number.format(repository.stars)],['Forks',number.format(repository.forks)],['Subscribers',number.format(repository.watchers)],
    ]));
    else message('repo','GitHub repository metrics are unavailable.');
    if(languages.state==='available'){
      const chart=node('div','');chart.className='report-chart';
      const total=languages.items.reduce((sum,item)=>sum+item.bytes,0);
      for(const {language,bytes} of languages.items){
        const line=node('div',''),bar=node('progress','');
        bar.max=total||1;bar.value=bytes;bar.setAttribute('aria-label',language+' · '+number.format(bytes)+' bytes');
        line.append(node('span',language),bar);chart.append(line);
      }
      q('languages').replaceChildren(chart,table(['Language','Bytes'],languages.items.map(item=>[item.language,number.format(item.bytes)])));
    }else message('languages',languages.state==='empty'?'GitHub reported no languages.':'GitHub language data is unavailable.');
    q('export').disabled=website.state!=='available';
    if(website.state!=='available'){
      message('traffic',website.state==='unconfigured'?'Requires a Cloudflare Web Analytics connection.':
        website.state==='empty'?'Cloudflare returned no records for either period.':'Cloudflare traffic data is unavailable.');
      return;
    }
    const total=(rows,metric)=>rows.length?number.format(rows.reduce((sum,item)=>sum+item[metric],0)):'No records';
    q('traffic').replaceChildren(
      node('p',website.source+' · '+website.from+' to '+website.until+' UTC · Previous '+website.previousFrom+' to '+website.previousUntil+' UTC'),
      table(['Metric','Current','Previous'],[
        ['Page views',total(website.current,'pageViews'),total(website.previous,'pageViews')],
        ['Visits',total(website.current,'visits'),total(website.previous,'visits')],
      ]),
      node('p','Cloudflare reports page views and visits as distinct measurements.'),
      table(['Day UTC','Page views','Visits'],website.current.map(item=>[item.date,number.format(item.pageViews),number.format(item.visits)])),
    );
  }
  async function refresh(){
    const current=++selection;
    q('refresh').disabled=q('export').disabled=true;
    q('status').textContent='Loading analytics…';
    try{
      const r=await fetch('/api/reporting?days='+q('days').value);
      if(!r.ok)throw Error('Unavailable');
      const data=await r.json();
      if(selection!==current)return;
      report=data;render(data);q('status').textContent='Retrieved '+new Date(data.checkedAt).toLocaleString()+'.';
    }catch{if(current===selection)q('status').textContent='Analytics could not be refreshed.';}
    finally{if(current===selection)q('refresh').disabled=false;}
  }
  q('days').onchange=refresh;q('refresh').onclick=refresh;
  q('export').onclick=()=>{
    const traffic=report?.website;
    if(traffic?.state!=='available')return;
    const csv=['period,date_utc,page_views,visits',...['current','previous'].flatMap(period=>traffic[period].map(row=>
      [period,row.date,row.pageViews,row.visits].join(',')))].join('\n')+'\n';
    const url=URL.createObjectURL(new Blob([csv],{type:'text/csv'}));
    const a=node('a','');a.href=url;a.download='portfolio-traffic.csv';a.click();
    setTimeout(()=>URL.revokeObjectURL(url),1000);
  };
  refresh();
})();
`;
