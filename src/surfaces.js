const photos = {
  entrance: 'assets/bakery/前厅入口主视图.png',
  cabinet: 'assets/bakery/面包展示柜近景.png',
  passage: 'assets/bakery/前厅通往后厨视角.png',
  kitchen: 'assets/kitchen/后厨整体主视图.png',
  shelf: 'assets/kitchen/材料架近景.png',
  bench: 'assets/kitchen/操作台第一人称近景.png',
  oven: 'assets/kitchen/烤箱近景.png',
};

const sources = new Map();
function loadImage(source) {
  if (!sources.has(source)) {
    const image = new Image();
    image.src = photos[source];
    sources.set(source, image.decode().then(() => image));
  }
  return sources.get(source);
}

// Transfer a small piece of source material into the texture of a solid object.
export function photoSurface(texture, source, crop, { mirror = false, saturation = 1, brightness = 1, opacity = 1 } = {}) {
  void loadImage(source).then((image) => {
    const {width, height} = texture.image;
    const ctx = texture.image.getContext('2d');
    const [x,y,w,h] = crop;
    ctx.save();
    ctx.filter = `brightness(${brightness}) saturate(${saturation})`;
    ctx.globalAlpha = opacity;
    const columns = mirror ? 2 : 1;
    for (let j = 0; j < columns; j++) {
      for (let i = 0; i < columns; i++) {
        ctx.save();
        ctx.translate(i * width / columns, j * height / columns);
        ctx.translate(i ? width / columns : 0, j ? height / columns : 0);
        ctx.scale(i ? -1 : 1, j ? -1 : 1);
        ctx.drawImage(image, x * image.width, y * image.height, w * image.width, h * image.height,
          0, 0, width / columns, height / columns);
        ctx.restore();
      }
    }
    ctx.restore();
    texture.needsUpdate = true;
  }).catch(() => { /* The solid material remains available while offline. */ });
}
