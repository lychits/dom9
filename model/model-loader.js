'use strict';
// Keep decompression, parsing and section-index preparation off the UI thread.
self.onmessage=async ({data})=>{
 try{
  let buf = data.bytes;
  if (data.compressed) {
    if (typeof DecompressionStream === 'function') {
      buf = await new Response(new Blob([data.bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
    } else {
      importScripts('vendor/pako_inflate.min.js');
      const result = self.pako.ungzip(new Uint8Array(data.bytes));
      buf = result.buffer.slice(result.byteOffset, result.byteOffset + result.byteLength);
    }
  }
  const size=new DataView(buf).getUint32(0,true);
  if(size>buf.byteLength-4)throw Error('Повреждён заголовок модели');
  const meta=JSON.parse(new TextDecoder().decode(new Uint8Array(buf,4,size))),vo=4+size,io=vo+meta.vertices*16;
  if(io+meta.indices*4!==buf.byteLength)throw Error('Модель загружена не полностью');
  const vertex=buf.slice(vo,io),indices=buf.slice(io);
  self.postMessage({meta,vertex,indices},[vertex,indices]);
 }catch(e){self.postMessage({error:e.message||String(e)})}
};
