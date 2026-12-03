/**
 * The Node build of the main entry, chosen automatically by the "node" export
 * condition: identical API, but emoji are drawn with resvg instead of a canvas.
 */
import { setRasterizer } from './load.js';
import { rasterizer } from './rasterize/node.js';

setRasterizer(rasterizer);

export * from './index.js';
