export const PRECISION = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
`;

function compile(gl: WebGLRenderingContext, type: number, src: string): WebGLShader | null {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, src);
  gl.compileShader(shader);
  if (gl.getShaderParameter(shader, gl.COMPILE_STATUS)) return shader;
  if (import.meta.env.DEV && !gl.isContextLost()) console.warn('gempa shader:', gl.getShaderInfoLog(shader));
  gl.deleteShader(shader);
  return null;
}

export function link(gl: WebGLRenderingContext, vert: string, frag: string): WebGLProgram | null {
  const vs = compile(gl, gl.VERTEX_SHADER, vert);
  const fs = compile(gl, gl.FRAGMENT_SHADER, frag);
  const program = vs && fs ? gl.createProgram() : null;
  if (program && vs && fs) {
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
  }
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (program && gl.getProgramParameter(program, gl.LINK_STATUS)) return program;
  if (import.meta.env.DEV && program && !gl.isContextLost()) console.warn('gempa program:', gl.getProgramInfoLog(program));
  gl.deleteProgram(program);
  return null;
}

type Values<Name extends string> = Record<Name, WebGLUniformLocation | null>;

export const uniforms = <Name extends string>(gl: WebGLRenderingContext, program: WebGLProgram, names: readonly Name[]) =>
  Object.fromEntries(names.map((name) => [name, gl.getUniformLocation(program, name)])) as Values<Name>;

/** One interleaved float buffer. `layout` lists the attributes in order with their sizes. */
export function vertices(gl: WebGLRenderingContext, program: WebGLProgram, layout: Record<string, number>) {
  const buffer = gl.createBuffer();
  const floats = Object.values(layout).reduce((sum, size) => sum + size, 0);
  let offset = 0;
  const slots = Object.entries(layout).map(([name, size]) => {
    const slot = { at: gl.getAttribLocation(program, name), size, offset: offset * 4 };
    offset += size;
    return slot;
  }).filter((slot) => slot.at >= 0);
  let count = 0;
  return {
    get count() {
      return count;
    },
    fill(data: number[]) {
      count = data.length / floats;
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
    },
    /** Attributes are switched off again afterwards, so other programs start clean. */
    use(draw: () => void) {
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      for (const { at, size, offset } of slots) {
        gl.enableVertexAttribArray(at);
        gl.vertexAttribPointer(at, size, gl.FLOAT, false, floats * 4, offset);
      }
      draw();
      for (const { at } of slots) gl.disableVertexAttribArray(at);
    },
    dispose: () => gl.deleteBuffer(buffer),
  };
}
