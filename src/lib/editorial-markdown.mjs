const escape=value=>String(value).replace(/[&<>"']/g,character=>({
  '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;',
})[character]);

export function formatEditorialMarkdown(article,body){
  const rows=['title','description','date','category','tags'].map(key=>key+': '+JSON.stringify(article[key]));
  if(article.project)rows.push('project:','  label: '+JSON.stringify(article.project.label),'  path: '+JSON.stringify(article.project.path));
  return '---\n'+rows.join('\n')+'\n---\n'+body;
}

function inline(value,imagePath){
  let result='',cursor=0;
  for(const match of value.matchAll(/`([^`\n]+)`|(!?)\[([^\]\n]+)\]\(([^)\s]+)\)/g)){
    result+=escape(value.slice(cursor,match.index));
    if(match[1])result+='<code>'+escape(match[1])+'</code>';
    else if(match[2]){
      const id=/^\/api\/media\/([a-f0-9]{64})$/.exec(match[4])?.[1];
      const path=id&&imagePath(id);
      result+=path?'<img loading="lazy" src="'+escape(path)+'" alt="'+escape(match[3])+'">':escape(match[0]);
    }else{
      let href='';
      try{
        const url=new URL(match[4]);
        if(url.protocol==='https:'&&!url.username&&!url.password)href=url.href;
      }catch{}
      result+=href?'<a href="'+escape(href)+'" rel="noopener noreferrer">'+escape(match[3])+'</a>':escape(match[0]);
    }
    cursor=match.index+match[0].length;
  }
  return result+escape(value.slice(cursor));
}

/** @param {string} source @param {(id: string) => string | undefined} [imagePath] */
export function renderEditorialMarkdown(source,imagePath=()=>undefined){
  const html=[],headings=[];
  let paragraph=[],code=null;
  const flush=()=>{
    if(paragraph.length)html.push('<p>'+inline(paragraph.join(' '),imagePath)+'</p>');
    paragraph=[];
  };
  for(const line of source.split('\n')){
    if(/^```/.test(line)){
      if(code){html.push('<pre><code>'+escape(code.join('\n'))+'</code></pre>');code=null;}
      else{flush();code=[];}
    }else if(code)code.push(line);
    else{
      const heading=/^(#{1,6}) (.+)$/.exec(line);
      if(heading){
        flush();
        const depth=Math.min(6,Math.max(2,heading[1].length));
        const slug='article-section-'+(headings.length+1);
        headings.push({depth,slug,text:heading[2]});
        html.push('<h'+depth+' id="'+slug+'">'+inline(heading[2],imagePath)+'</h'+depth+'>');
      }else if(!line.trim())flush();
      else paragraph.push(line);
    }
  }
  if(code)html.push('<pre><code>'+escape(code.join('\n'))+'</code></pre>');
  flush();
  return {html:html.join(''),headings};
}
