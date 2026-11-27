try {
  const canvas = new OffscreenCanvas(1, 1);
  const context = canvas.getContext('webgl2', { failIfMajorPerformanceCaveat: true, powerPreference: 'low-power' });
  const debug = context?.getExtension('WEBGL_debug_renderer_info');
  const name = debug ? context.getParameter(debug.UNMASKED_RENDERER_WEBGL) : '';
  postMessage(Boolean(context) && !/swiftshader|llvmpipe|softpipe|software rasterizer|microsoft basic render driver/i.test(name));
} catch {
  postMessage(null);
}
close();
