/* ChatGPT File Prepper — client-only file preparation */
(function(){
"use strict";
const $=id=>document.getElementById(id);
const state={files:[],selected:new Set(),outputs:[],archiveDownloads:[],busy:false,toastTimer:null,lastModel:"auto",outputProfileKey:null};
const providerProfiles={
 chatgpt:{name:"ChatGPT",plans:[["free","Free"],["go","Go"],["plus","Plus"],["pro","Pro"],["business","Business"],["enterprise","Enterprise"],["edu","Edu"]],targets:{free:16000,go:24000,plus:40000,pro:64000,business:64000,enterprise:64000,edu:64000},files:{free:100,go:100,plus:100,pro:100,business:100,enterprise:100,edu:100},archiveMB:500,fileMB:512,imageMB:20,spreadsheetMB:50,docs:"https://help.openai.com/en/articles/8555545-uploading-files-audio-and-videos-to-chatgpt",note:"OpenAI documents up to 512 MB per file, with separate limits for images and spreadsheets. Free uploads have a lower rate allowance. Batch size here is a packaging recommendation, not a per-message guarantee."},
 claude:{name:"Claude",plans:[["free","Free"],["pro","Pro"],["max","Max"],["ultra","Ultra"],["team","Team"],["enterprise","Enterprise"]],targets:{free:24000,pro:96000,max:120000,ultra:120000,team:96000,enterprise:96000},files:{free:100,pro:100,max:100,ultra:100,team:100,enterprise:100},archiveMB:490,fileMB:500,projectMB:30,docs:"https://support.claude.com/en/articles/8241126-upload-files-to-claude",note:"Claude chat uploads allow up to 20 files per chat and 500 MB per file. Project knowledge files have a separate 30 MB per-file limit. This preset leaves a little room below the chat file-count ceiling."},
 gemini:{name:"Google Gemini",plans:[["free","Without an AI plan"],["ai_plus","Google AI Plus"],["ai_pro","Google AI Pro"],["ai_ultra","Google AI Ultra"],["workspace","Work / school account"]],targets:{free:18000,ai_plus:72000,ai_pro:550000,ai_ultra:550000,workspace:18000},files:{free:100,ai_plus:100,ai_pro:100,ai_ultra:100,workspace:100},archiveMB:95,fileMB:100,videoMB:2048,docs:"https://support.google.com/gemini/answer/14903178",note:"Gemini documents up to 10 files per prompt, 100 MB for most files, 2 GB for video, and 100 MB ZIP files that cannot contain audio or video. Consumer context windows are 32K without an AI plan, 128K with AI Plus, and 1M with AI Pro/Ultra; work or school limits can differ."},
 copilot:{name:"Microsoft Copilot",plans:[["free","Free"],["pro","Copilot Pro"],["m365","Microsoft 365"],["work","Work / school"]],targets:{free:24000,pro:48000,m365:48000,work:48000},files:{free:100,pro:100,m365:100,work:100},archiveMB:100,fileMB:0,docs:"https://learn.microsoft.com/copilot/faq",note:"Microsoft documents file analysis in Copilot Chat, but limits can depend on the experience and tenant. The file grouping and size targets here are cautious organizer settings, not published Copilot caps."},
 perplexity:{name:"Perplexity",plans:[["free","Free"],["pro","Pro"],["max","Max"],["enterprise","Enterprise"]],targets:{free:24000,pro:48000,max:64000,enterprise:64000},files:{free:100,pro:100,max:100,enterprise:100},archiveMB:100,fileMB:0,docs:"",note:"Perplexity limits vary by product and account. This is a conservative packaging preset only; check the upload interface for current limits."},
 other:{name:"Other / custom",plans:[["standard","Standard"],["custom","Custom"]],targets:{standard:32000,custom:32000},files:{standard:100,custom:100},archiveMB:100,fileMB:0,docs:"",note:"Generic packaging preset. Adjust the token target and batch size to match the model and upload interface you are actually using."}
};
const MB=1048576;
function profileNow(){return providerProfiles[$("providerProfile").value]||providerProfiles.other;}
function optionMarkup(items,selected){return items.map(x=>'<option value="'+esc(x[0])+'"'+(x[0]===selected?" selected":"")+'>'+esc(x[1])+'</option>').join("");}
function setOptions(select,items,preferred){const current=preferred||select.value;select.innerHTML=optionMarkup(items,current);if(!items.some(x=>x[0]===current))select.value=items[0][0];}
function selectedPlan(){return $("planProfile").value;}
function targetTokens(){return Math.max(1000,Math.min(1000000,Number($("contextTarget").value)||32000));}
function smartTextLimitBytes(){const chosen=(Number($("textLimit").value)||10)*MB;const budget=Math.floor(targetTokens()*3.6*.62);return Math.max(8192,Math.min(chosen,budget));}
function profileKey(){return [$("providerProfile").value,$("planProfile").value,$("contextTarget").value,$("archiveLimit").value,$("claudeMode").value].join("|");}
function lockPrepSettings(locked){["providerProfile","planProfile","contextTarget","archiveLimit","claudeMode","bundleImages","bundleText","extractDocs","videoFrames","keepOriginals","includeManifest","sheetColumns","tileSize","sheetFormat","imageLimit","textLimit","videoFrameCount"].forEach(id=>{if($(id))$(id).disabled=locked;});}
function archiveCap(){return Math.max(1,Math.min(512,Number($("archiveLimit").value)||profileNow().archiveMB))*MB;}
function formatTokens(n){return n>=1000000?(n/1000000).toFixed(n%1000000?1:0)+"M":Math.round(n/1000)+"K";}
function saveProfilePreferences(){try{localStorage.setItem("cfp-profile",JSON.stringify({version:3,provider:$("providerProfile").value,plan:$("planProfile").value,archiveLimit:$("archiveLimit").value,contextTarget:$("contextTarget").value,claudeMode:$("claudeMode").value}));}catch(e){}}
function updateProfileUI(resetControls){
 const p=profileNow(),plan=p.plans.find(x=>x[0]===selectedPlan())||p.plans[0];
 const suggested=p.targets[plan[0]]||32000;
 if(resetControls){$("archiveLimit").value=String(p.archiveMB);$("contextTarget").value=suggested;}
 $("profileHint").innerHTML=esc(p.note)+(p.docs?' <a href="'+esc(p.docs)+'" target="_blank" rel="noopener">Official file guidance ↗</a>':"");
 $("modelHint").textContent="Text bundles are sized from the selected platform and plan, leaving room for your prompt. This is an estimate, not a live account-limit check.";
 $("claudeModeField").hidden=p.name!=="Claude";
 $("smartRecommendationTitle").textContent=p.name+" · "+plan[1];
 $("smartRecommendationText").textContent="Recommended: about "+formatTokens(targetTokens())+" tokens of text per bundle, one ZIP by default, and "+Number($("archiveLimit").value||p.archiveMB)+" MB ZIP batches. Limits are estimates or provider-specific guidance, not a live account check.";
 saveProfilePreferences();renderOutputs();
}
function updateProvider(){
 const p=profileNow(),prior=selectedPlan();
 setOptions($("planProfile"),p.plans,p.plans.some(x=>x[0]===prior)?prior:p.plans[0][0]);
 updateProfileUI(true);
}
function updatePlan(){updateProfileUI(true);}
function providerFileWarning(item){
 const p=profileNow(),plan=selectedPlan(),e=ext(item.name),size=item.file.size;
 if(p.name==="ChatGPT"&&item.kind==="image"&&size>20*MB)return "over ChatGPT's documented 20 MB image limit";
 if(p.name==="ChatGPT"&&["xlsx","xls","ods","csv"].includes(e)&&size>50*MB)return "over the approximate 50 MB spreadsheet limit";
 if(p.name==="Claude"&&$("claudeMode").value==="project"&&size>30*MB)return "over Claude's 30 MB per-file Project knowledge limit";
 if(p.name==="Claude"&&$("claudeMode").value==="chat"&&size>500*MB)return "over Claude's 500 MB per-file chat limit";
 if(p.name==="Gemini"&&item.kind==="video"&&size>2048*MB)return "over Gemini's documented 2 GB video limit";
 if(p.name==="Gemini"&&item.kind!=="video"&&size>100*MB)return "over Gemini's documented 100 MB per-file limit";
 if(p.name==="ChatGPT"&&size>512*MB)return "over ChatGPT's documented 512 MB per-file limit";
 return "";
}

const sets={
 image:new Set(["png","jpg","jpeg","gif","webp","bmp","avif","svg","tif","tiff","ico"]),
 video:new Set(["mp4","webm","mov","m4v","mkv","avi","mpg","mpeg","3gp","ogv"]),
 audio:new Set(["wav","mp3","ogg","oga","flac","aac","m4a","opus","aiff","aif","mid","midi"]),
 model:new Set(["stl","obj","glb","gltf","ply","3mf"]),
 archive:new Set(["zip","epub","rar","7z","tar","gz"]),
 text:new Set(("txt md markdown json jsonc jsonl xml html htm css scss js mjs cjs ts tsx jsx vue svelte py pyw java c h cpp hpp cs go rs php rb swift kt kts dart lua r rmd jl scala clj ex exs hs erl sql graphql gql sh bash zsh fish bat cmd ps1 ps2 yaml yml toml ini cfg conf log tex rst srt vtt ics env gitignore dockerfile makefile csv tsv").split(" ")),
 docs:new Set(["pdf","docx","doc","xlsx","xls","ods","odt","rtf","ppt","pptx","odp"])
};
const scriptPromises=new Map();
function ext(name){const s=String(name||"").split(".");return s.length>1?s.pop().toLowerCase():"";}
function kind(file){const e=ext(file.name),m=(file.type||"").toLowerCase();if(sets.image.has(e)||m.startsWith("image/"))return "image";if(sets.video.has(e)||m.startsWith("video/"))return "video";if(sets.audio.has(e)||m.startsWith("audio/"))return "audio";if(sets.model.has(e))return "model";if(sets.archive.has(e))return "archive";if(sets.docs.has(e)||m==="application/pdf")return "document";if(sets.text.has(e)||m.startsWith("text/")||m.includes("json")||m.includes("javascript")||m.includes("xml"))return "text";return "other";}
function labelKind(k){return ({image:"Image",video:"Video",audio:"Audio",model:"3D model",archive:"Archive",document:"Document",text:"Text / code",other:"Other"})[k]||"File";}
function iconKind(k){return ({image:"▧",video:"▶",audio:"♫",model:"◈",archive:"▣",document:"▤",text:"⌘",other:"◇"})[k]||"◇";}
function bytes(n){if(!n)return "0 B";const u=["B","KB","MB","GB","TB"];let i=0;while(n>=1024&&i<u.length-1){n/=1024;i++;}return n.toFixed(i?1:0)+" "+u[i];}
function esc(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
function toast(message){const t=$("toast");t.textContent=message;t.classList.add("show");clearTimeout(state.toastTimer);state.toastTimer=setTimeout(()=>t.classList.remove("show"),2800);}
function addFiles(list){let added=0;for(const file of Array.from(list||[])){if(!file||!file.name)continue;const path=file.webkitRelativePath||file.name;const exists=state.files.some(x=>x.path===path&&x.file.size===file.size&&x.file.lastModified===file.file.lastModified);if(exists)continue;const id="f"+Math.random().toString(36).slice(2)+Date.now().toString(36);const item={id,file,path,name:file.name,kind:kind(file)};state.files.push(item);state.selected.add(id);added++;}if(added){clearArchiveDownloads();state.outputs=[];state.outputProfileKey=null;}renderLibrary();renderOutputs();if(added)toast("Added "+added+" file"+(added===1?"":"s")+" to your library.");}
function renderLibrary(){const total=state.files.reduce((n,x)=>n+x.file.size,0),count=state.files.length;$("libraryStatus").textContent=count?count+" file"+(count===1?"":"s")+" added · tap Add files to add more":"Choose files or drop them here. You can add more at any time.";$("librarySize").textContent=count?bytes(total)+" total":"Nothing selected yet";$("fileHeading").textContent=count?"Files ready":"Add your files";$("clearLibrary").hidden=!count;updateSummary();}
function selectedFiles(){return state.files.filter(x=>state.selected.has(x.id));}
function updateSummary(){const chosen=selectedFiles(),images=chosen.filter(x=>x.kind==="image").length,text=chosen.filter(x=>x.kind==="text").length,videos=chosen.filter(x=>x.kind==="video").length,docs=chosen.filter(x=>x.kind==="document").length;$("imageCountHint").textContent=images+" image"+(images===1?"":"s");$("textCountHint").textContent=text+" text/code file"+(text===1?"":"s");$("videoCountHint").textContent=videos+" video"+(videos===1?"":"s");$("prepareSelection").textContent=chosen.length+" file"+(chosen.length===1?"":"s")+" ready";$("prepareEstimate").textContent=chosen.length?images+" images · "+text+" text/code · "+docs+" documents · "+videos+" videos":"Add files to get started.";$("runPrep").disabled=!chosen.length||state.busy;}
function checkSelectedFiles(items){const zero=items.filter(x=>x.file.size===0).map(x=>x.name),oversize=items.filter(x=>providerFileWarning(x)).map(x=>x.name+" — "+providerFileWarning(x));const duplicates=new Map();items.forEach(x=>{const key=x.file.size+"|"+x.file.lastModified+"|"+x.name.toLowerCase();duplicates.set(key,(duplicates.get(key)||0)+1);});const possible=[...duplicates.values()].filter(n=>n>1).length;return {zero,oversize,possible};}
function setProgress(percent,message){$("progressWrap").classList.add("show");$("progressBar").style.width=Math.max(0,Math.min(100,percent))+"%";$("progressPercent").textContent=Math.round(percent)+"%";$("progressStatus").textContent=message;}
function addOutput(name,blob,sourceCount,description,kindName){let clean=name.replace(/[\\/:*?"<>|]+/g,"-");const base=clean.replace(/(\.[^.]+)$/,""),extension=(clean.match(/(\.[^.]+)$/)||[])[1]||"";let next=clean,index=2;while(state.outputs.some(x=>x.name.toLowerCase()===next.toLowerCase())){next=base+"-"+index+extension;index++;}state.outputs.push({id:"o"+state.outputs.length+"-"+Date.now(),name:next,blob,sourceCount:sourceCount||1,description:description||"",kind:kindName||"file"});}
function archiveEligibleOutputs(){
 const omitted=profileNow().name==="Google Gemini"?state.outputs.filter(x=>x.kind==="video"||x.kind==="audio"):[];
 return {eligible:state.outputs.filter(x=>!omitted.includes(x)),omitted};
}
function renderOutputs(){
 const wrap=$("prepOutputs"),panel=document.querySelector(".output-panel");
 wrap.innerHTML="";
 const ready=state.outputs.length>0;
 if(panel)panel.hidden=!ready;
 const {eligible,omitted}=archiveEligibleOutputs();
 const total=eligible.reduce((n,x)=>n+x.blob.size,0);
 const archiveCount=state.archiveDownloads.filter(x=>x.name.endsWith(".zip")).length;
 $("outputStats").innerHTML="<span><b>"+(archiveCount||"Preparing")+"</b> ZIP file"+(archiveCount===1?"":"s")+"</span><span><b>"+eligible.length+"</b> bundled items</span><span><b>"+bytes(total)+"</b> before ZIP packaging</span>";
 const changed=!!state.outputProfileKey&&state.outputProfileKey!==profileKey();
 $("outputSummary").textContent=ready?(changed?"Destination settings changed. Re-bundle to apply the new upload limits.":state.archiveDownloads.length?"Your bundle is ready. Tap Save ZIP to download it.":"Preparing your ZIP bundle…"):"Your finished bundle will appear here.";
 $("clearOutputs").disabled=!ready;
 if(!ready){wrap.innerHTML='<div class="empty-outputs"><div class="empty-output-mark">✧</div><b>Nothing bundled yet</b><span>Add files, then press Bundle.</span></div>';renderDownloadLinks();return;}
 const card=document.createElement("section");card.className="batch-card bundle-ready-card";
 const head=document.createElement("div");head.className="batch-head";
 const title=document.createElement("div");title.className="batch-title";
 const images=eligible.filter(x=>x.kind==="image").length,texts=eligible.filter(x=>x.kind==="text").length,others=eligible.length-images-texts;
 const descriptions=[];
 if(images)descriptions.push(images+" combined image sheet"+(images===1?"":"s"));
 if(texts)descriptions.push(texts+" context bundle"+(texts===1?"":"s"));
 if(others)descriptions.push(others+" other file"+(others===1?"":"s"));
 title.innerHTML="<b>One AI handoff bundle</b><small>"+(descriptions.join(" · ")||"Prepared files")+" · "+bytes(total)+" before ZIP packaging</small>";
 head.appendChild(title);
 const detail=document.createElement("div");detail.className="bundle-ready-detail";
 detail.textContent="Images are combined into contact sheets. Text, code and extracted documents are merged. Successfully bundled originals are not duplicated."+(omitted.length?" Gemini cannot include audio/video inside ZIPs, so "+omitted.length+" media file(s) have separate save links.":"");
 card.append(head,detail);wrap.appendChild(card);
 renderDownloadLinks();
}
function makeButton(label,cls,fn){const b=document.createElement("button");b.type="button";b.className="button "+cls;b.textContent=label;b.addEventListener("click",fn);return b;}
function clearArchiveDownloads(){
 state.archiveDownloads.forEach(item=>{if(item.url)URL.revokeObjectURL(item.url);});
 state.archiveDownloads=[];
 const wrap=$("downloadLinks");if(wrap){wrap.innerHTML="";wrap.hidden=true;}
}
function renderDownloadLinks(){
 const wrap=$("downloadLinks");if(!wrap)return;
 wrap.innerHTML="";
 state.archiveDownloads.forEach(item=>{
  const link=document.createElement("a");
  link.className="button primary download-link";
  link.href=item.url;link.download=item.name;link.textContent=item.label;
  link.setAttribute("aria-label","Save "+item.name);
  wrap.appendChild(link);
 });
 wrap.hidden=!state.archiveDownloads.length;
}
function downloadBlob(blob,name){const url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download=name||"prepared-file";document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);}
async function loadScript(url){if(scriptPromises.has(url))return scriptPromises.get(url);const p=new Promise((resolve,reject)=>{const s=document.createElement("script");s.src=url;s.async=true;s.onload=resolve;s.onerror=()=>{scriptPromises.delete(url);reject(new Error("Could not load an optional processing library. Check your connection and try again."));};document.head.appendChild(s);});scriptPromises.set(url,p);return p;}
function canvasBlob(canvas,mime,quality){return new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(new Error("The browser could not encode this image.")),mime,quality));}
async function decodeImage(file){if("createImageBitmap" in window){const bitmap=await createImageBitmap(file);return {source:bitmap,width:bitmap.width,height:bitmap.height,close:()=>bitmap.close&&bitmap.close()};}const url=URL.createObjectURL(file);try{const image=new Image();await new Promise((resolve,reject)=>{image.onload=resolve;image.onerror=()=>reject(new Error("The browser cannot read "+file.name));image.src=url;});return {source:image,width:image.naturalWidth,height:image.naturalHeight,close:()=>URL.revokeObjectURL(url)};}catch(e){URL.revokeObjectURL(url);throw e;}}
function imageSettings(){return {cols:Number($("sheetColumns").value)||2,tile:Number($("tileSize").value)||1200,limit:(Number($("imageLimit").value)||19)*1048576,mime:$("sheetFormat").value==="jpeg"?"image/jpeg":"image/png"};}
async function makeContactSheets(items){const opt=imageSettings(),decoded=[];const failed=new Set(),failedNames=[];for(let i=0;i<items.length;i++){try{decoded.push({item:items[i],image:await decodeImage(items[i].file)});}catch(e){failed.add(items[i].id);failedNames.push(items[i].name);}setProgress(8+12*(i+1)/Math.max(1,items.length),"Reading images · "+(i+1)+" of "+items.length);}let seq=1;async function drawGroup(group,scale){const cols=Math.min(opt.cols,group.length),pad=24,gap=20,label=40,tile=Math.max(320,Math.floor(opt.tile*scale)),rows=Math.ceil(group.length/cols),cellW=tile,cellH=tile+label,width=pad*2+cols*cellW+(cols-1)*gap,height=pad*2+rows*cellH+(rows-1)*gap;if(width*height>20000000){if(group.length>1){const mid=Math.ceil(group.length/2);await drawGroup(group.slice(0,mid),scale);await drawGroup(group.slice(mid),scale);return;}if(scale>.3){await drawGroup(group,scale*.72);return;}throw new Error("One image is too large for a safe contact sheet.");}const canvas=document.createElement("canvas");canvas.width=width;canvas.height=height;const ctx=canvas.getContext("2d",{alpha:false});if(!ctx)throw new Error("Canvas is unavailable in this browser.");ctx.fillStyle="#edf0f3";ctx.fillRect(0,0,width,height);for(let i=0;i<group.length;i++){const x=pad+(i%cols)*(cellW+gap),y=pad+Math.floor(i/cols)*(cellH+gap),im=group[i].image,k=Math.min(tile/im.width,tile/im.height),w=im.width*k,h=im.height*k;ctx.fillStyle="#fff";ctx.fillRect(x,y,cellW,cellH);ctx.fillStyle="#f6f7f8";ctx.fillRect(x,y,cellW,tile);ctx.drawImage(im.source,x+(tile-w)/2,y+(tile-h)/2,w,h);ctx.fillStyle="#202630";ctx.font="600 14px system-ui";let name=group[i].item.name;while(ctx.measureText(name).width>cellW-20&&name.length>12)name=name.slice(0,-6)+"…";ctx.fillText(name,x+10,y+tile+10,cellW-20);ctx.fillStyle="#707987";ctx.font="10px system-ui";ctx.fillText(im.width+" × "+im.height+" px",x+10,y+tile+27,cellW-20);}const blob=await canvasBlob(canvas,opt.mime,.91);if(blob.size>opt.limit){if(group.length>1){const mid=Math.ceil(group.length/2);await drawGroup(group.slice(0,mid),scale);await drawGroup(group.slice(mid),scale);return;}if(scale>.35){await drawGroup(group,scale*.75);return;}throw new Error("A single image sheet exceeds the selected file-size target. Increase the target or lower image detail.");}const extn=blob.type==="image/jpeg"?".jpg":".png";addOutput("image-contact-sheet-"+String(seq++).padStart(2,"0")+extn,blob,group.length,"Labeled image contact sheet","image");}try{if(decoded.length)await drawGroup(decoded,1);}finally{decoded.forEach(x=>x.image.close());}if(failedNames.length)toast("Could not decode "+failedNames.length+" image"+(failedNames.length===1?"":"s")+": "+failedNames.slice(0,3).join(", "));return failed;}
function splitTextParts(parts,maxBytes,title){const out=[];let current="";for(const part of parts){const block="\\n\\n"+"=".repeat(78)+"\\nSOURCE: "+part.name+"\\nPATH: "+part.path+"\\n"+"=".repeat(78)+"\\n\\n"+part.text;if(new Blob([block]).size<=maxBytes){if(current&&new Blob([current,block]).size>maxBytes){out.push(current);current="";}current+=block;continue;}if(current){out.push(current);current="";}const maxChars=Math.max(1024,Math.floor(maxBytes*.72));let offset=0,partNo=1;while(offset<part.text.length){let stop=Math.min(part.text.length,offset+maxChars);if(stop<part.text.length){const boundary=part.text.lastIndexOf("\\n",stop);if(boundary>offset+Math.floor(maxChars*.45))stop=boundary+1;}const slice=part.text.slice(offset,stop);out.push("SOURCE: "+part.path+" (continued, segment "+partNo+")\\n\\n"+slice);offset=stop;partNo++;}}if(current)out.push(current);return out.map((body,i)=>new Blob([title+"\\nOUTPUT PART: "+(i+1)+" of "+out.length+"\\n"+body],{type:"text/plain;charset=utf-8"}));}
async function makeTextBundle(items){const limit=smartTextLimitBytes(),parts=[];const skippedIds=new Set(),skippedNames=[];for(let i=0;i<items.length;i++){const item=items[i];if(item.file.size>60*1048576){skippedIds.add(item.id);skippedNames.push(item.name+" (over 60 MB)");continue;}try{parts.push({name:item.name,path:item.path,text:await item.file.text()});}catch(e){skippedIds.add(item.id);skippedNames.push(item.name+" (could not read)");}setProgress(22+16*(i+1)/Math.max(1,items.length),"Reading text and code · "+(i+1)+" of "+items.length);}const blobs=splitTextParts(parts,limit,"CHATGPT FILE PREPPER · TEXT & CODE BUNDLE");blobs.forEach((blob,i)=>addOutput("text-code-bundle-"+String(i+1).padStart(2,"0")+".txt",blob,parts.length,"Readable text and code","text"));if(skippedNames.length)toast("Skipped text extraction for "+skippedNames.length+" large or unreadable file(s).");return skippedIds;}
async function extractOneDocument(item){const e=ext(item.name);if(e==="pdf"){await loadScript("https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js");if(!window.pdfjsLib)throw new Error("PDF text extractor did not initialize.");window.pdfjsLib.GlobalWorkerOptions.workerSrc="https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";const pdf=await window.pdfjsLib.getDocument({data:await item.file.arrayBuffer()}).promise;const pages=[];for(let n=1;n<=pdf.numPages;n++){const page=await pdf.getPage(n),content=await page.getTextContent();pages.push("\n--- PAGE "+n+" ---\n"+content.items.map(x=>x.str||"").join(" "));}return "PDF: "+item.path+"\nPAGES: "+pdf.numPages+"\n"+pages.join("\n");}if(e==="docx"){await loadScript("https://cdn.jsdelivr.net/npm/mammoth@1.9.0/mammoth.browser.min.js");if(!window.mammoth)throw new Error("Word document extractor did not initialize.");const result=await window.mammoth.extractRawText({arrayBuffer:await item.file.arrayBuffer()});return "WORD DOCUMENT: "+item.path+"\n"+result.value;}if(["xlsx","xls","ods"].includes(e)){await loadScript("https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js");if(!window.XLSX)throw new Error("Spreadsheet extractor did not initialize.");const wb=window.XLSX.read(await item.file.arrayBuffer(),{type:"array"});let sections=[];wb.SheetNames.forEach(name=>{sections.push("\nSHEET: "+name+"\n"+window.XLSX.utils.sheet_to_csv(wb.Sheets[name]));});return "SPREADSHEET: "+item.path+"\n"+sections.join("\n");}return null;}
async function makeDocumentExtracts(items){const parts=[],failed=[],failedIds=new Set();for(let i=0;i<items.length;i++){const item=items[i];try{const text=await extractOneDocument(item);if(text)parts.push({name:item.name,path:item.path,text});else failedIds.add(item.id);}catch(e){failed.push(item.name+": "+e.message);failedIds.add(item.id);}setProgress(42+18*(i+1)/Math.max(1,items.length),"Extracting document text · "+(i+1)+" of "+items.length);}const blobs=splitTextParts(parts,smartTextLimitBytes(),"AI FILE PREPPER · EXTRACTED DOCUMENT TEXT");blobs.forEach((blob,i)=>addOutput("document-text-"+String(i+1).padStart(2,"0")+".txt",blob,parts.length,"Extracted PDF, Word and spreadsheet text","text"));if(failed.length){const detail=failed.slice(0,4).join(" · ");addOutput("document-extraction-notes.txt",new Blob(["Some documents could not be extracted. Their original files are retained when Keep original files is enabled.\n\n"+failed.join("\n")],{type:"text/plain;charset=utf-8"}),failed.length,"Extraction status and skipped files","text");toast("Some documents could not be extracted: "+detail);}return failedIds;}
async function consolidateTextOutputs(){
 const parts=state.outputs.filter(x=>x.kind==="text");
 if(parts.length<=1)return;
 const sections=[];
 for(const item of parts)sections.push("\n\n"+"=".repeat(72)+"\nSECTION: "+item.name+"\n"+"=".repeat(72)+"\n\n"+await item.blob.text());
 const combined=sections.join("");
 const blobs=splitTextParts([{name:"Combined text, code and extracted documents",path:"combined-context",text:combined}],smartTextLimitBytes(),"AI FILE PREPPER · COMBINED CONTEXT");
 state.outputs=state.outputs.filter(x=>x.kind!=="text");
 blobs.forEach((blob,i)=>addOutput("context-bundle-"+String(i+1).padStart(2,"0")+".txt",blob,parts.reduce((n,x)=>n+x.sourceCount,0),"Combined text, code and extracted document content","text"));
}
function waitEvent(target,event,errorEvent,timeout){return new Promise((resolve,reject)=>{let done=false;const finish=(fn,value)=>{if(done)return;done=true;clearTimeout(timer);target.removeEventListener(event,onOk);if(errorEvent)target.removeEventListener(errorEvent,onErr);fn(value);};const onOk=()=>finish(resolve);const onErr=()=>finish(reject,new Error("Media could not be decoded by this browser."));const timer=setTimeout(()=>finish(reject,new Error("Media preview timed out.")),timeout||12000);target.addEventListener(event,onOk,{once:true});if(errorEvent)target.addEventListener(errorEvent,onErr,{once:true});});}
async function makeVideoStoryboards(items){const perClip=Number($("videoFrameCount").value)||3,frames=[],failed=[],failedIds=new Set();for(let i=0;i<items.length;i++){const item=items[i],url=URL.createObjectURL(item.file),video=document.createElement("video");try{video.muted=true;video.preload="metadata";video.playsInline=true;video.src=url;const meta=waitEvent(video,"loadedmetadata","error",14000);video.load();await meta;const duration=video.duration;if(!Number.isFinite(duration)||duration<=0)throw new Error("No readable duration.");for(let f=0;f<perClip;f++){const time=duration*(f+1)/(perClip+1);const seek=waitEvent(video,"seeked","error",10000);video.currentTime=time;await seek;const scale=Math.min(1,700/Math.max(video.videoWidth,video.videoHeight)),canvas=document.createElement("canvas");canvas.width=Math.max(1,Math.round(video.videoWidth*scale));canvas.height=Math.max(1,Math.round(video.videoHeight*scale));canvas.getContext("2d").drawImage(video,0,0,canvas.width,canvas.height);frames.push({name:item.name,time,canvas});}}catch(e){failed.push(item.name+" ("+e.message+")");failedIds.add(item.id);}finally{video.pause();video.removeAttribute("src");video.load();URL.revokeObjectURL(url);}setProgress(60+12*(i+1)/Math.max(1,items.length),"Building video storyboard frames · "+(i+1)+" of "+items.length);}if(!frames.length){if(failed.length)toast("No video frames could be read.");return failedIds;}let sequence=1;for(let start=0;start<frames.length;start+=6){const group=frames.slice(start,start+6),cols=2,cellW=560,cellH=350,pad=22,gap=18,rows=Math.ceil(group.length/cols),canvas=document.createElement("canvas");canvas.width=pad*2+cols*cellW+gap;canvas.height=pad*2+rows*cellH+(rows-1)*gap;const ctx=canvas.getContext("2d");ctx.fillStyle="#edf0f3";ctx.fillRect(0,0,canvas.width,canvas.height);group.forEach((frame,i)=>{const x=pad+(i%cols)*(cellW+gap),y=pad+Math.floor(i/cols)*(cellH+gap),k=Math.min((cellW-20)/frame.canvas.width,(cellH-62)/frame.canvas.height),w=frame.canvas.width*k,h=frame.canvas.height*k;ctx.fillStyle="#fff";ctx.fillRect(x,y,cellW,cellH);ctx.drawImage(frame.canvas,x+(cellW-w)/2,y+8+(cellH-62-h)/2,w,h);ctx.fillStyle="#202630";ctx.font="600 12px system-ui";ctx.fillText(frame.name.slice(0,72),x+9,y+cellH-38,cellW-18);ctx.fillStyle="#66707c";ctx.font="11px system-ui";ctx.fillText("Frame at "+frame.time.toFixed(1)+" sec",x+9,y+cellH-19,cellW-18);});addOutput("video-storyboard-"+String(sequence++).padStart(2,"0")+".jpg",await canvasBlob(canvas,"image/jpeg",.9),group.length,"Video frame preview · originals unchanged","image");}if(failed.length)toast("Skipped "+failed.length+" video preview(s) that the browser could not decode.");return failedIds;}
function buildManifest(bundleItems,omitted,partIndex){
 const p=profileNow(),plan=p.plans.find(x=>x[0]===selectedPlan());
 const lines=["AI FILE PREPPER · HANDOFF BUNDLE","Created: "+new Date().toLocaleString(),"Platform: "+p.name,"Plan: "+(plan?plan[1]:selectedPlan()),"ZIP part: "+partIndex,"","BUNDLED CONTENT"];
 bundleItems.forEach(x=>lines.push("- "+x.name+" | "+bytes(x.blob.size)+" | "+x.description));
 lines.push("","SOURCE FILES");selectedFiles().forEach(x=>lines.push("- "+x.path+" | "+labelKind(x.kind)+" | "+bytes(x.file.size)));
 if(omitted&&omitted.length)lines.push("","NOT INCLUDED: this platform's ZIP rules exclude audio/video",...omitted.map(x=>"- "+x.name+" | "+bytes(x.blob.size)));
 lines.push("","All processing happened locally in your browser. No source files were sent to an AI service.");
 return lines.join("\n");
}
async function copyTextToClipboard(text,success){try{await navigator.clipboard.writeText(text);toast(success); }catch(e){const ta=document.createElement("textarea");ta.value=text;document.body.appendChild(ta);ta.select();const ok=document.execCommand("copy");ta.remove();toast(ok?success:"Clipboard access was blocked by this browser.");}}
async function copyManifest(){await copyTextToClipboard(buildManifest(),"Manifest copied to clipboard.");}
function buildHandoffPrompt(){const p=profileNow(),plan=p.plans.find(x=>x[0]===selectedPlan());return "I prepared a local file bundle for "+p.name+".\nPlan profile: "+(plan?plan[1]:"Unspecified")+"\n\nPlease read the included handoff manifest first. Then inspect every attached file that is relevant to my request. Keep filenames and source paths attached to your observations, identify missing or unreadable material, and distinguish direct evidence from inference. Do not claim to have inspected a file that is not attached or readable. If the bundle has multiple parts, tell me which parts you used and what remains. Ask one focused question only if the files do not establish the task.\n\nMy task: [write what you want done here].";}
async function copyPrompt(){await copyTextToClipboard(buildHandoffPrompt(),"AI handoff prompt copied.");}
async function loadZip(){await loadScript("https://cdn.jsdelivr.net/npm/jszip@3.10.1/dist/jszip.min.js");if(!window.JSZip)throw new Error("ZIP library did not initialize.");return window.JSZip;}
function archiveItemOverhead(item){return 1024+item.name.length*4;}
function archiveSafetyMargin(){return Math.max(MB,Math.min(5*MB,Math.round(archiveCap()*.01)));}
function manifestReserveBytes(){if(!updateIncludeManifest())return 4096;return Math.max(65536,selectedFiles().reduce((n,x)=>n+x.path.length*4+100,16384));}
async function createZipBlob(items,JSZip,omitted,partIndex){
 const zip=new JSZip();
 items.forEach(item=>zip.file(item.name,item.blob,{compression:"STORE"}));
 if(updateIncludeManifest()){
  const startText=buildManifest(items,omitted,partIndex)+"\n\n"+buildHandoffPrompt();
  let startName="START-HERE.txt",suffix=2;
  while(items.some(item=>item.name.toLowerCase()===startName.toLowerCase()))startName="START-HERE-"+suffix+++".txt";
  zip.file(startName,startText,{compression:"STORE"});
 }
 return await zip.generateAsync({type:"blob",streamFiles:true,compression:"STORE"},meta=>{
  setProgress(86+12*meta.percent/100,"Writing ZIP · "+Math.round(meta.percent)+"%");
 });
}
function planArchiveGroups(items){
 const includeStart=updateIncludeManifest(),reserve=manifestReserveBytes(),limit=Math.max(1,archiveCap()-archiveSafetyMargin());
 const entryLimit=profileNow().name==="Google Gemini"?(includeStart?9:10):Number.POSITIVE_INFINITY;
 const groups=[],sidecars=[];let current=[],estimated=reserve;
 for(const item of items){
  const next=item.blob.size+archiveItemOverhead(item);
  if(next+reserve>limit){sidecars.push(item);continue;}
  if(current.length&&(current.length>=entryLimit||estimated+next>limit)){
   groups.push(current);current=[];estimated=reserve;
  }
  current.push(item);estimated+=next;
 }
 if(current.length)groups.push(current);
 return {groups,sidecars};
}
async function buildArchiveParts(JSZip){
 const {eligible,omitted}=archiveEligibleOutputs();
 const planned=planArchiveGroups(eligible),parts=[];
 planned.sidecars.push(...omitted);
 const sidecarNotes=planned.sidecars;
 for(let i=0;i<planned.groups.length;i++){
  const group=planned.groups[i],blob=await createZipBlob(group,JSZip,sidecarNotes,parts.length+1);
  const limit=Math.max(1,archiveCap()-archiveSafetyMargin());
  if(blob.size>limit){
   if(group.length===1){planned.sidecars.push(group[0]);continue;}
   const midpoint=Math.ceil(group.length/2);
   for(const retry of [group.slice(0,midpoint),group.slice(midpoint)]){
    const retryBlob=await createZipBlob(retry,JSZip,sidecarNotes,parts.length+1);
    if(retryBlob.size>limit){
     if(retry.length===1){planned.sidecars.push(retry[0]);continue;}
     throw new Error("A ZIP part exceeded the safety limit. Lower the ZIP size in Advanced and try again.");
    }
    parts.push({blob:retryBlob,items:retry});
   }
   continue;
  }
  parts.push({blob,items:group});
 }
 return {parts,sidecars:planned.sidecars};
}
async function prepareArchiveDownloads(){
 clearArchiveDownloads();
 const JSZip=await loadZip(),{parts,sidecars}=await buildArchiveParts(JSZip);
 parts.forEach((part,i)=>state.archiveDownloads.push({
  name:parts.length===1?"ai-file-prepper-bundle.zip":"ai-file-prepper-bundle-part-"+String(i+1).padStart(2,"0")+".zip",
  url:URL.createObjectURL(part.blob),
  label:parts.length===1?"↓ Save ZIP bundle":"↓ Save ZIP part "+(i+1)+" of "+parts.length
 }));
 sidecars.forEach(item=>state.archiveDownloads.push({
  name:item.name,url:URL.createObjectURL(item.blob),label:"↓ Save separately · "+item.name
 }));
 renderDownloadLinks();
 return {parts:parts.length,sidecars:sidecars.length};
}
function makeSourceManifest(items){return ["CHATGPT FILE PREPPER · SOURCE INDEX","Files selected: "+items.length,""].concat(items.map((x,i)=>(i+1)+". "+x.path+" | "+labelKind(x.kind)+" | "+bytes(x.file.size))).join("\n");}
function updateIncludeManifest(){return $("includeManifest").checked;}
async function runPrep(){
 const items=selectedFiles();if(!items.length||state.busy)return;
 clearArchiveDownloads();
 state.busy=true;lockPrepSettings(true);state.outputProfileKey=profileKey();
 $("runPrep").disabled=true;$("runPrep").innerHTML='<span class="button-symbol">◌</span> Bundling…';
 state.outputs=[];renderOutputs();setProgress(1,"Checking selected files…");
 const diagnostics=checkSelectedFiles(items);
 if(diagnostics.zero.length)toast(diagnostics.zero.length+" empty file(s) selected; they contain no data.");
 if(diagnostics.oversize.length)toast(diagnostics.oversize.length+" file(s) are over this destination's recommended per-file size.");
 try{
  const imageItems=items.filter(x=>x.kind==="image"),textItems=items.filter(x=>x.kind==="text"),docItems=items.filter(x=>x.kind==="document"&&["pdf","docx","xlsx","xls","ods"].includes(ext(x.name))),videoItems=items.filter(x=>x.kind==="video");
  const doImages=$("bundleImages").checked,doText=$("bundleText").checked,doDocs=$("extractDocs").checked,doVideo=$("videoFrames").checked;
  const processed=new Set(),issues=[];
  if(doImages&&imageItems.length){
   setProgress(4,"Combining images into contact sheets…");
   try{const failed=await makeContactSheets(imageItems);imageItems.forEach(x=>{if(!failed.has(x.id))processed.add(x.id);});}
   catch(e){issues.push("Image combining: "+e.message);}
  }
  if(doText&&textItems.length){
   setProgress(20,"Combining text and code…");
   try{const skipped=await makeTextBundle(textItems);textItems.forEach(x=>{if(!skipped.has(x.id))processed.add(x.id);});}
   catch(e){issues.push("Text/code bundling: "+e.message);}
  }
  if(doDocs&&docItems.length){
   setProgress(40,"Extracting document text…");
   try{const failed=await makeDocumentExtracts(docItems);docItems.forEach(x=>{if(!failed.has(x.id))processed.add(x.id);});}
   catch(e){issues.push("Document extraction: "+e.message);}
  }
  if(doVideo&&videoItems.length){
   setProgress(60,"Creating video storyboard sheets…");
   try{await makeVideoStoryboards(videoItems);}
   catch(e){issues.push("Video storyboard: "+e.message);}
   // A storyboard is only a preview; it never replaces the source video.
  }
  if(issues.length)addOutput("preparation-notes.txt",new Blob([issues.join("\n")],{type:"text/plain;charset=utf-8"}),issues.length,"Preparation warnings and fallback details","text");
  await consolidateTextOutputs();
  const keep=$("keepOriginals").checked;
  items.forEach(item=>{
   const represented=processed.has(item.id),keepMedia=item.kind==="video"||item.kind==="audio";
   if(keep||!represented||keepMedia)addOutput(item.name,item.file,1,represented?"Original source retained by request":"Original retained because no combined version was created",item.kind);
  });
  setProgress(80,"Preparing ZIP download…");renderOutputs();
  const result=await prepareArchiveDownloads();
  setProgress(100,result.parts===1?"ZIP ready to save.":result.parts+" ZIP parts ready to save.");
  $("outputPrivacy").textContent="Your bundle is ready. Tap its Save link to download. Save links stay available until you clear or rebuild the bundle.";
  toast(result.parts===1?"Your ZIP bundle is ready to save.":result.parts+" ZIP parts are ready to save.");
 }catch(e){
  clearArchiveDownloads();setProgress(100,"Bundle error: "+e.message);renderOutputs();toast("Bundle error: "+e.message);
 }finally{
  state.busy=false;lockPrepSettings(false);
  $("runPrep").innerHTML='<span class="button-symbol">✦</span> Bundle files <span>→</span>';
  updateSummary();renderOutputs();
 }
}
function clearLibrary(){if(!state.files.length)return;clearArchiveDownloads();state.files=[];state.selected.clear();state.outputs=[];state.outputProfileKey=null;renderLibrary();renderOutputs();setProgress(0,"Waiting for files");toast("Files cleared from this session.");}
function wire(){
 $("filePicker").addEventListener("change",e=>{addFiles(e.target.files);e.target.value="";});
 $("folderPicker").addEventListener("change",e=>{addFiles(e.target.files);e.target.value="";});
 const dz=$("dropzone");
 ["dragenter","dragover"].forEach(name=>dz.addEventListener(name,e=>{e.preventDefault();dz.classList.add("over");}));
 ["dragleave","drop"].forEach(name=>dz.addEventListener(name,e=>{e.preventDefault();dz.classList.remove("over");}));
 dz.addEventListener("drop",e=>addFiles(e.dataTransfer.files));
 document.addEventListener("dragover",e=>e.preventDefault());
 document.addEventListener("drop",e=>{if(e.target!==dz&&!dz.contains(e.target))e.preventDefault();});
 $("clearLibrary").onclick=clearLibrary;
 $("runPrep").onclick=runPrep;
 $("clearOutputs").onclick=()=>{clearArchiveDownloads();state.outputs=[];state.outputProfileKey=null;renderOutputs();setProgress(0,"Waiting for files");};
 $("providerProfile").addEventListener("change",updateProvider);
 $("planProfile").addEventListener("change",updatePlan);
 $("contextTarget").addEventListener("change",()=>{const n=Math.max(1000,Math.min(1000000,Number($("contextTarget").value)||32000));$("contextTarget").value=n;updateProfileUI(false);});
 $("archiveLimit").addEventListener("change",()=>{saveProfilePreferences();renderOutputs();});
 $("claudeMode").addEventListener("change",()=>{saveProfilePreferences();updateProfileUI(false);});
 $("themeToggle").onclick=()=>{document.body.classList.toggle("light");localStorage.setItem("cfp-theme",document.body.classList.contains("light")?"light":"dark");};
 const theme=localStorage.getItem("cfp-theme");if(theme==="light")document.body.classList.add("light");
 loadZip().catch(()=>{});
 let savedProfile=null;try{savedProfile=JSON.parse(localStorage.getItem("cfp-profile")||"null");if(savedProfile&&providerProfiles[savedProfile.provider])$("providerProfile").value=savedProfile.provider;}catch(e){}
 updateProvider();
 if(savedProfile){const p=profileNow();if(p.plans.some(x=>x[0]===savedProfile.plan))$("planProfile").value=savedProfile.plan;if(savedProfile.version!==3){$("archiveLimit").value=String(p.archiveMB);}else{$("archiveLimit").value=savedProfile.archiveLimit||$("archiveLimit").value;}$("contextTarget").value=savedProfile.contextTarget||$("contextTarget").value;$("claudeMode").value=savedProfile.claudeMode||"chat";updateProfileUI(false);saveProfilePreferences();}
 renderLibrary();renderOutputs();
}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",wire);else wire();
})();