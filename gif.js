// Keep the compressed file and a rolling composite, not a full set of bitmaps.
// Each render target advances independently, including faster-than-real-time exports.
let gifScene = null;
let imageRequest = 0;

function makeGifScene(bytes) {
  const reader = new GifReader(bytes);
  const {width, height} = reader;
  const count = reader.numFrames();
  if (!count || !width || !height) throw Error('Empty GIF');
  if (count === 1) return null;
  if (width*height > 16777216) throw Error('GIF dimensions exceed 16 megapixels');
  let duration = 0;
  const ends = [];
  for (let i=0;i<count;i++) {
    const frame = reader.frameInfo(i);
    if (frame.x+frame.width>width || frame.y+frame.height>height) throw Error('Invalid GIF frame');
    // Match typical browser playback for missing or tiny delays.
    duration += frame.delay < 2 ? 100 : frame.delay*10;
    ends.push(duration);
  }
  const players = new WeakMap();
  function player() {
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    const image = ctx.createImageData(width,height);
    const pixels = image.data;
    let previous, backup, index = -1;
    return target => {
      if (target === index) return canvas;
      if (target < index) {
        pixels.fill(0);
        index = -1;
        previous = null;
      }
      while (index < target) {
        if (previous?.disposal === 2) {
          const {x,y,width:w,height:h} = previous;
          for (let row=y;row<y+h;row++) {
            const start = (row*width+x)*4;
            pixels.fill(0,start,start+w*4);
          }
        } else if (previous?.disposal === 3) {
          pixels.set(backup);
        }
        previous = reader.frameInfo(++index);
        if (previous.disposal === 3) {
          backup ??= new Uint8ClampedArray(pixels.length);
          backup.set(pixels);
        }
        reader.decodeAndBlitFrameRGBA(index,pixels);
      }
      ctx.putImageData(image,0,0);
      return canvas;
    };
  }
  return {
    count, duration, start:performance.now()/1000,
    frame(ctx,seconds) {
      if (!players.has(ctx)) players.set(ctx,player());
      const time = Math.floor(Math.max(0,seconds)*1000+.0001)%duration;
      let lo=0,hi=count-1;
      while(lo<hi) {
        const mid=(lo+hi)>>1;
        if (ends[mid]<=time) lo=mid+1;
        else hi=mid;
      }
      return players.get(ctx)(lo);
    }
  };
}
