'use strict';
const DataBrewSEO = (function seoModule(){
 const SITE='https://databrew.co.kr/';
 const esc=s=>String(s??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
 const decode=s=>String(s).replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos|nbsp);/gi,(m,k)=>{if(k[0]==='#'){let n=k[1].toLowerCase()==='x'?parseInt(k.slice(2),16):Number(k.slice(1));return n>0&&n<=0x10ffff?String.fromCodePoint(n):m;}return ({amp:'&',lt:'<',gt:'>',quot:'"',apos:"'",nbsp:' '})[k.toLowerCase()]||m;});
 const plain=s=>decode(String(s).replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi,'').replace(/<\/(?:p|li|h[1-6]|tr|figcaption|blockquote|div)>|<br\s*\/?>/gi,'\n').replace(/<\/t[dh]>/gi,' · ').replace(/<[^>]+>/g,'')).trim();
 const date=s=>/^\d{4}-\d{2}-\d{2}$/.test(s||'')&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s?s:'';
 const rows=list=>list.filter(a=>a&&/^articles\/[\w-]+\/$/.test(a.url||'')&&a.title&&date(a.date)).sort((a,b)=>b.date.localeCompare(a.date)||a.url.localeCompare(b.url));
 function body(html){const m=/<div\b[^>]*class=["'][^"']*\bart-body\b[^"']*["'][^>]*>/i.exec(html);if(!m)throw Error('article body missing');const start=m.index+m[0].length,re=/<\/?div\b[^>]*>/gi;re.lastIndex=start;let depth=1,t;while((t=re.exec(html))){depth+=t[0][1]==='/'?-1:1;if(!depth)return html.slice(start,t.index);}throw Error('unclosed article body');}
 const policies={
  'about':'ABOUT', 'author':'운영자 소개', 'editorial-policy':'편집 원칙', 'data-methodology':'데이터 방법론',
  'ai-policy':'AI 활용', 'corrections':'정정', 'contact':'문의'
 };
 const footerLinks = {
  about:'ABOUT', 'editorial-policy':'편집 원칙', contact:'문의', privacy:'개인정보처리방침'
};
function footer(html){
  const nav='<nav data-databrew-policies aria-label="운영 정보" style="display:flex;align-items:baseline;flex-wrap:wrap;gap:4px 8px;font-size:13px;line-height:1.7">'+
    Object.entries(footerLinks).map(([slug,label])=>'<a style="color:var(--ink,inherit);white-space:nowrap" href="/'+slug+'/">'+label+'</a>').join('<span aria-hidden="true">·</span>')+'</nav>';
  if(/<nav data-databrew-policies\b/.test(html))return html.replace(/<nav data-databrew-policies\b[^>]*>[\s\S]*?<\/nav>/,nav);
  return html.replace(/<\/footer>/i,nav+'</footer>');
}
function validate(a){
  const check=(ok,msg)=>{if(!ok)throw Error((a.id||'기사')+' · '+msg);};
  check(/^[\w-]+$/.test(a.id)&&a.url==='articles/'+a.id+'/','잘못된 기사 경로');
  check(date(a.date)&&(!a.updated||date(a.updated)&&a.updated>=a.date),'최초 발행일 또는 수정일 오류');
  check(a.title?.trim()&&a.summary?.trim()&&a.outlet?.trim(),'제목·설명·작성자를 확인하세요.');
  const image=a.representative;
  check(image && /^(?:articles\/[\w-]+|shots)\/[\w-]+\.(png|jpe?g|webp)$/i.test(image.path)
    && (image.path.startsWith(a.url)||image.path.startsWith('shots/')),'대표 이미지 경로를 확인하세요.');
  check(['original','licensed'].includes(image.rights)&&image.credit?.trim()&&image.source?.trim()&&image.alt?.trim(),
    '이미지 출처·권리·대체 설명을 확인하세요.');
  check(Number.isInteger(image.width)&&Number.isInteger(image.height)&&image.width>=1200&&image.width*9===image.height*16,
    '대표 이미지 원본은 너비 1200px 이상, 16:9가 필요합니다.');
 }
 function articleMeta(a){
  validate(a);
  const url=SITE+a.url,img=a.representative,author=a.author||a.outlet;
  const schema={
   '@context':'https://schema.org','@type':'Article',headline:a.title,description:a.summary,inLanguage:'ko-KR',
   mainEntityOfPage:{'@type':'WebPage','@id':url},url,datePublished:a.date,dateModified:a.updated||a.date,
   author:{'@type':a.authorType||'Person',name:author,...(['프로딴짓러','김원 기자'].includes(author)?{url:SITE+'author/'}:{})},
   publisher:{'@type':'Organization',name:'databrew',url:SITE},
   image:{'@type':'ImageObject',url:SITE+img.path,width:img.width,height:img.height,caption:img.alt,creditText:img.credit}
  };
  const tags={
   description:a.summary,author,'og:type':'article','og:site_name':'databrew','og:title':a.title,'og:description':a.summary,
   'og:url':url,'og:image':SITE+img.path,'og:image:width':img.width,'og:image:height':img.height,'og:image:alt':img.alt,
   'twitter:card':'summary_large_image','twitter:title':a.title,'twitter:description':a.summary,'twitter:image':SITE+img.path,
   'twitter:image:alt':img.alt,'article:published_time':a.date,'article:modified_time':schema.dateModified
  };
  return ['<title>'+esc(a.title)+' — databrew</title>','<link rel="canonical" href="'+url+'">',
   ...Object.entries(tags).map(([key,v])=>'<meta '+(/^(og|article):/.test(key)?'property':'name')+'="'+key+'" content="'+esc(v)+'">'),
   '<script type="application/ld+json" id="databrew-article-schema">'+JSON.stringify(schema).replace(/</g,'\\u003c')+'</script>'
  ].join('\n')+'\n';
 }
 function notes(a){
  const img=a.representative;
  return '<details data-databrew-source style="font-size:14px;line-height:1.7;margin:24px 0"><summary style="cursor:pointer">출처와 제작 정보</summary>'+
   '<p>최초 발행 '+a.date+(a.updated&&a.updated!==a.date?' · 수정 '+a.updated:'')+' · '+esc(a.author||a.outlet)+' · 발행 databrew</p>'+
   '<p>'+esc(a.sourceNote||'통계와 인용은 본문에 적힌 자료와 시점을 기준으로 합니다. 연결 서비스의 최신 값은 기사와 다를 수 있습니다.')+'</p>'+
   '<p>AI 활용 · '+esc(a.aiNote||'글 작성 과정의 AI 사용 여부는 기록이 없습니다.')+'</p>'+
   '<p><a href="/'+img.path+'">대표 이미지</a> · '+esc(img.credit)+' · '+esc(img.source)+
   (img.path===a.url+'preview.png'?' · 기사에서 비교할 값을 AI가 추출하고 코드로 그렸습니다.':'')+'</p></details>';
 }
 function largePreview(h){
 const tags=[...h.matchAll(/<meta\b[^>]*>/gi)].filter(m=>/\bname\s*=\s*["']robots["']/i.test(m[0]));
 if(tags.length>1)throw Error("multiple robots tags");
 if(tags.length===1){let t=tags[0][0];const m=t.match(/\bcontent\s*=\s*(["'])(.*?)\1/i);if(!m)throw Error("robots content missing");let dirs=m[2].split(",").map(x=>x.trim()).filter(Boolean);if(dirs.some(x=>/(?:^|\s)(?:noindex|none)(?:$|\s)/i.test(x)))return h;dirs=dirs.filter(x=>!/^max-image-preview\s*:/i.test(x));dirs.push("max-image-preview:large");return h.replace(t,t.replace(m[0],`content="${dirs.join(", ")}"`));}
 return h.replace(/<meta property="article:published_time"|<\/head>/i,m=>'<meta name="robots" content="max-image-preview:large">\n'+m);
}
 function enrich(a,html){
  const tags=articleMeta(a);
  if(!plain(body(html)))throw Error('empty article '+a.id);
  const h=largePreview(html).replace(/<head\b[^>]*>[\s\S]*?<\/head>/i,head=>head
    .replace(/<title\b[^>]*>[\s\S]*?<\/title>\s*/i,'')
    .replace(/<link\b[^>]*\brel=["']canonical["'][^>]*>\s*/gi,'')
    .replace(/<meta\b[^>]*\b(?:name|property)=["'](?:description|author|og:(?:type|site_name|title|description|url|image(?::\w+)?)|twitter:(?:title|description|card|image(?::\w+)?)|article:(?:published|modified)_time)["'][^>]*>\s*/gi,'')
    .replace(/<script type="application\/ld\+json" id="databrew-article-schema">[\s\S]*?<\/script>\s*/g,'')
    .replace(/<\/head>/i,()=>tags+'</head>'));
  return footer(h.replace(/<details data-databrew-source\b[^>]*>[\s\S]*?<\/details>/g,'').replace(/<\/main>/i,()=>notes(a)+'</main>'));
 }
 function feed(list,htmls){const items=rows(list).filter(a=>a.outlet!=='중앙일보').slice(0,50).map(a=>{let content=plain(body(htmls[a.url]||'')).replace(/[ \t]+$/gm,'');if(!content)throw Error('empty article '+a.url);const u=SITE+a.url;return '    <item><title>'+esc(a.title)+'</title><link>'+u+'</link><guid isPermaLink="true">'+u+'</guid><pubDate>'+new Date(a.date+'T00:00:00+09:00').toUTCString()+'</pubDate><description>'+esc(content)+'</description></item>';});return '<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">\n  <channel><title>databrew STORIES</title><link>'+SITE+'stories/</link><description>독립 데이터저널리즘 분석과 이야기</description><language>ko</language><atom:link href="'+SITE+'rss.xml" rel="self" type="application/rss+xml"/>\n'+items.join('\n')+'\n  </channel>\n</rss>\n';}
 function sitemap(list,old){
  const namespace='http://www.google.com/schemas/sitemap-image/1.1';
  // Replace only local story entries. Keep unrelated service and policy URLs intact.
  let clean=old.replace(/[ \t]*<url>(?:(?!<\/url>)[\s\S])*?<\/url>[ \t]*(?:\r?\n)?/g,entry=>
    /<loc>\s*https:\/\/databrew\.co\.kr\/articles\/[^<]*<\/loc>/.test(entry)?'':entry);
  clean=clean.replace(/[ \t]+(?=<\/urlset>)/g,'');
  if(!/<urlset\b[^>]*>/.test(clean)||!clean.includes('</urlset>'))throw Error('invalid sitemap');
  clean=clean.replace(/<urlset\b[^>]*>/,tag=>{
    if(/\bxmlns:image\s*=/.test(tag)){
      if(!tag.includes(namespace))throw Error('unexpected image sitemap namespace');
      return tag;
    }
    return tag.slice(0,-1)+' xmlns:image="'+namespace+'">';
  });
  const sections=['stories','now',...Object.keys(policies)].map(s=>SITE+s+'/')
    .filter(url=>!clean.includes('<loc>'+url+'</loc>')).map(url=>'  <url><loc>'+url+'</loc></url>\n').join('');
  const seen=new Set();
  const entries=rows(list).map(a=>{
    validate(a);
    if(seen.has(a.url))throw Error('duplicate article URL '+a.url);
    seen.add(a.url);
    return '  <url><loc>'+SITE+a.url+'</loc><lastmod>'+(date(a.updated)||a.date)+'</lastmod>'+
      '<image:image><image:loc>'+SITE+a.representative.path+'</image:loc></image:image></url>\n';
  }).join('');
  return clean.replace('</urlset>',()=>sections+entries+'</urlset>');
 }
 function storyCollection(html,items){
  const description='databrew가 경제·사회·스포츠 데이터를 직접 분석한 기사와 원자료를 모았습니다.';
  const schema={'@context':'https://schema.org','@type':'CollectionPage',url:SITE+'stories/',
    name:'STORIES — databrew',description,inLanguage:'ko-KR',
    publisher:{'@type':'Organization',name:'databrew',url:SITE},
    mainEntity:{'@type':'ItemList',numberOfItems:items.length,
      itemListElement:items.map((a,i)=>({'@type':'ListItem',position:i+1,name:a.title,
        url:a.url.startsWith('articles/')?SITE+a.url:a.url}))}};
  const meta='<meta name="description" content="'+esc(description)+'">\n'+
    '<meta property="og:description" content="'+esc(description)+'">\n'+
    '<script type="application/ld+json" id="databrew-stories-schema">'+JSON.stringify(schema).replace(/</g,'\\u003c')+'</script>\n';
  return html.replace(/<head\b[^>]*>[\s\S]*?<\/head>/i,head=>head
    .replace(/<meta\b[^>]*\b(?:name|property)=["'](?:description|og:description)["'][^>]*>\s*/gi,'')
    .replace(/<script type="application\/ld\+json" id="databrew-stories-schema">[\s\S]*?<\/script>\s*/g,'')
    .replace(/<\/head>/i,()=>meta+'</head>'));
 }
 const rssLink='<link rel="alternate" type="application/rss+xml" title="databrew STORIES" href="'+SITE+'rss.xml">';
 function archive(list,html){
   // Preserve explicit label placement from the edited archive. Take the text
   // from the registry and escape it again instead of copying HTML.
   const tbody=html.match(/<tbody id="bdBody">[\s\S]*?<\/tbody>/)?.[0]||"";
   const labeled=new Set(Array.from(tbody.matchAll(/<a href="([^"]+)">[^<]*<\/a><span class="bd-chip bd-label">/g), match=>match[1]));
   const href=a=>esc(/^articles\//.test(a.url)?'../'+a.url:a.url);
   const showLabel=a=>a.tag&&((!a.project&&!a.tagAuto)||labeled.has(href(a)));
   const items=list.filter(a=>a&&a.title&&(/^articles\/[\w-]+\/$/.test(a.url||'')||/^https?:\/\/\S+$/.test(a.url||''))).sort((a,b)=>String(b.date||'').localeCompare(String(a.date||'')));const markup=items.map((a,i)=>'<tr><td class="bd-n">'+(items.length-i)+'</td><td class="bd-t"><a href="'+href(a)+'">'+esc(a.title)+'</a>'+(showLabel(a)?'<span class="bd-chip bd-label">'+esc(a.tag)+'</span>':'')+'<p class="bd-m">'+esc(a.date||'')+'</p></td><td class="bd-svc">'+esc(a.project||'')+'</td><td class="bd-d">'+esc(a.date||'')+'</td><td class="bd-v"></td></tr>').join('\n');if(!/<tbody id="bdBody">[\s\S]*?<\/tbody>/.test(html))throw Error('archive template missing');html=html.replace(/<tbody id="bdBody">[\s\S]*?<\/tbody>/,()=>'<tbody id="bdBody">\n'+markup+'\n</tbody>').replace(/(<b id="arCount">)\d+(<\/b>)/,(_,a,b)=>a+items.length+b).replace(".catch(function () { msg(EN ? 'Could not load the stories.' : '기사를 불러오지 못했습니다.'); });",".catch(function () { if (!body.querySelector('a')) msg(EN ? 'Could not load the stories.' : '기사를 불러오지 못했습니다.'); });");html=footer(largePreview(html.replace(/databrew STORIES/gi,'databrew STORIES')));return storyCollection(html.includes(rssLink)?html:html.replace('</head>',rssLink+'\n</head>'),items);}
 return {body,plain,validate,policies,footerLinks,footer,largePreview,rows,feed,sitemap,archive,enrich,articleMeta,rssLink};
})();
if (typeof module !== 'undefined') module.exports = DataBrewSEO;
