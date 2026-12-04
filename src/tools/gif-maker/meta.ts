import type { ToolMeta } from '../../kit/types';

export const meta: ToolMeta = {
  slug: 'gif-maker',
  added: '2026-12-04',
  name: 'GIF maker',
  category: 'image',
  summary: 'Turn a set of images into an animated GIF or animated WebP: drag them into order, set the frame delay, loop and size, and preview it live.',
  keywords: ['gif maker', 'images to gif', 'make a gif', 'animated gif', 'photos to gif', 'png to gif', 'jpg to gif', 'slideshow gif', 'animated webp', 'frame animation', 'stop motion'],
  accepts: ['image/*', '.jpg', '.jpeg', '.png', '.webp', '.avif', '.gif', '.bmp', '.heic', '.heif', '.tif', '.tiff', '.svg', '.jxl'],
  outputs: ['image/gif', 'image/webp'],
  wave: 2,
  steps: ['Drop two or more images and drag them into the order they should play.', 'Pick the width, frame delay, fit and loop; the preview plays as you change them.', 'Press Make GIF and download it.'],
  faq: [
    { q: 'Why does my 10 ms delay play slower?', a: 'GIF delays are stored in hundredths of a second, and browsers play delays of 0 or 10 ms at 100 ms. This tool keeps every delay at 20 ms or more so it plays as written.' },
    { q: 'What happens to images of different sizes?', a: 'The animation takes the shape of the first image. Every other image is fitted whole with bars in the background colour, filled and cropped, or stretched, as you choose under Fit.' },
    { q: 'Why do some colours look grainy?', a: 'Each GIF frame can hold at most 256 colours, so photos with smooth gradients lose some detail. Animated WebP keeps full colour and is offered when your browser can encode WebP.' },
  ],
  browsers: { needs: 'Canvas', note: 'GIF works in every current browser. Animated WebP appears only where the browser can encode WebP images.' },
};
