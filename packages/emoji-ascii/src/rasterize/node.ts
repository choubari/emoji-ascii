import type { Rasterizer } from './types.js';

type ResvgModule = typeof import('@resvg/resvg-js');
let resvg: Promise<ResvgModule> | null = null;

/**
 * Node rasterizer, backed by resvg (a Rust SVG renderer). It is an optional
 * peer dependency so browser users never download a native binary.
 */
export const rasterizer: Rasterizer = {
  async drawSvg(svg, size) {
    resvg ??= import('@resvg/resvg-js').catch((cause: unknown) => {
      resvg = null;
      throw new Error(
        'Rendering emoji in Node needs the optional dependency @resvg/resvg-js. Install it: npm i @resvg/resvg-js',
        { cause },
      );
    });
    const { Resvg } = await resvg;
    const image = new Resvg(svg, { fitTo: { mode: 'width', value: size } }).render();
    return { width: image.width, height: image.height, data: image.pixels };
  },
};
