// All interface glyphs share a 16 px grid.
const paths={
 compare:'M3 1h3v1h1v4H6v1H2V6H1V2h1V1h1ZM10 1h4v1h1v4h-1v1h-4V6H9V2h1V1ZM2 8h4v1h1v6H0v-5h1V9h1ZM10 8h4v1h1v1h1v5H9V9h1Z',
 neutral:'M5 1h6v1h2v2h1v6h-1v2h-2v1H9v3H7v-3H5v-1H3v-2H2V4h1V2h2ZM5 3v1H4v6h1v1h6v-1h1V4h-1V3Z',
 male:'M9 1h6v6h-2V4h-1v1h-1v1h-1v2h1v5H9v2H3v-2H1V7h2V5h5V4h1V3H9zM4 7v1H3v4h1v1h4v-1h1V8H8V7Z',
 female:'M5 0h6v1h1v1h1v6h-1v1h-1v1H9v1h2v2H9v3H7v-3H5v-2h2v-1H5V9H4V8H3V2h1V1h1zm1 2v1H5v4h1v1h4V7h1V3h-1V2z',
 turn:'M7 1v3h5v1h2v2h1v4h-1v2h-2v1H5v-2h6v-1h2V7h-2V6H7v3H6V8H5V7H4V6H3V5H2V4h1V3h1V2h1V1h1V0h1Z',
 idle:'M6 1h4v4H6zM5 6h6v1h1v5h-2V9H9v6H7v-4H6v4H4v-3H3V7h2Z',
 walk:'M9 0h3v3H9zM7 4h4v3h3v2h-4V8H9v2h2v1h1v5h-2v-4H8v-1H7v2H6v1H5v1H2v-2h2v-1h1v-2h1V7H5v1H4v2H2V7h1V6h1V5h3Z',
 pause:'M3 2h4v12H3zM10 2h4v12h-4Z', play:'M4 1h2v1h2v1h1v1h2v1h1v1h2v4h-2v1h-1v1H9v1H8v1H6v1H4Z',
 reset:'M7 1h5v1h2v2h1v2h1v5h-1v2h-2v1h-2v1H6v-1H4v-1H3v-2h2v1h2v1h4v-1h1v-1h1V6h-1V4h-2V3H7v1H5v1H4v1h3v2H0V1h2v3h1V3h1V2h3z',
 dice:'M3 1h10v1h1v1h1v10h-1v1h-1v1H3v-1H2v-1H1V3h1V2h1zm1 3v2h2V4zm6 0v2h2V4zM7 7v2h2V7zM4 10v2h2v-2zm6 0v2h2v-2z',
 download:'M7 1h2v6h3v1h-1v1h-1v1H9v1H7v-1H6V9H5V8H4V7h3zM1 10h2v3h10v-3h2v5H1z',
 close:'M2 2h2v2H2zM4 4h2v2H4zM6 6h4v4H6zM10 4h2v2h-2zM12 2h2v2h-2zM4 10h2v2H4zM2 12h2v2H2zM10 10h2v2h-2zM12 12h2v2h-2z',
 check:'M1 7h2v2h2v2h2V9h2V7h2V5h2V3h2v3h-2v2h-2v2H9v2H7v2H5v-1H4v-1H3v-1H2v-1H1Z',
 hat:'M5 3h6v1h1v1h1v5h2v1h1v2H0v-2h1v-1h2V5h1V4h1zm1 1v1H5v1H4v2h8V6h-1V5h-1V4zm-2 6v1H2v1h12v-1h-2v-1z',
 plus:'M7 3h2v4h4v2H9v4H7V9H3V7h4Z'
}
const details={
 book:'<path fill="#dfa96d" d="M0 3h2V2h4v1h4V2h4v1h2v11h-6v1H6v-1H0z"/><path fill="#583544" d="M1 4h6v9H1zm8 0h6v9H9z"/><path fill="#ffdf9c" d="M2 2h4v1h1v9H6v-1H2zm8 0h4v9h-4v1H9V3h1z"/><path fill="#ae6955" d="M3 5h3v1H3zm0 2h3v1H3zm7-2h3v1h-3zm0 2h3v1h-3z"/>',
 lantern:'<path fill="#ab603a" d="M6 0h4v1h1v3h1v1h1v1h1v2h-1v6h1v1h-4v1H6v-1H2v-1h1V8H2V6h1V5h1V4h1V1h1z"/><path fill="#261c37" d="M7 1h2v2H7zM4 7h8v7H4z"/><path fill="#ffbc4d" d="M5 4h6v1H5zM3 6h10v1H3zM5 8h6v5H5zm-1 6h8v1H4z"/><path fill="#ffef93" d="M6 9h4v4H6zM7 7h2v3H7zM5 5h3v1H5z"/><path fill="#fffadc" d="M7 10h2v3H7z"/>',
 spark:'<path fill="#eeaf5e" d="M5 2h2v3h1v2h2v1h2v2h-2v1H8v2H7v3H5v-3H4v-2H2v-1H0V8h2V7h2V5h1zM12 0h1v2h2v1h-2v2h-1V3h-2V2h2zM14 11h1v1h1v1h-1v2h-1v-2h-1v-1h1z"/><path fill="#fff8c2" d="M5 5h2v3h2v2H7v3H5v-3H3V8h2z"/>',
 chest:'<path fill="#ac5c35" d="M0 5h1V3h2V2h10v1h2v2h1v9H0Z"/><path fill="#eda655" d="M1 5h14v2H1zM3 3h10v1H3zM1 9h14v4H1z"/><path fill="#7e3740" d="M1 7h14v2H1zm2-3h1v9H3zm9 0h1v9h-1zM4 11h8v2H4z"/><path fill="#ffe78b" d="M6 6h4v5H6zm-5 4h1v2H1zm13 0h1v2h-1z"/><path fill="#552738" d="M7 8h2v2H7z"/>',
 corner:'<path fill="#543852" d="M0 0H20V1H7V3H6V5H5V6H3V7H1V20H0Z"/><path fill="#c89158" d="M0 0H20V1H6V3H4V5H3V6H1V20H0Z"/><path fill="#ffe4a1" d="M0 0h4v1H1v3H0zM4 3h1v1H4zM3 4h1v1H3zM1 1h2v2H1z"/><path fill="#b17049" d="M1 1h1v1H1z"/>'
}
export function icon(key){
 const art=details[key]||'<path fill="currentColor" fill-rule="evenodd" d="'+paths[key]+'"/>'
 return '<svg aria-hidden="true" viewBox="0 0 '+(key==='corner'?'20 20':'16 16')+'" shape-rendering="crispEdges">'+art+'</svg>'
}
export function decorate(){
 for(const target of document.querySelectorAll('[data-icon]'))target.innerHTML=icon(target.dataset.icon)
 for(const frame of document.querySelectorAll('.frame')){
   for(let i=0;i<4;i++){
     const corner=document.createElement('i')
     corner.className='corner c'+i
     corner.innerHTML=icon('corner')
     frame.appendChild(corner)
   }
 }
}
