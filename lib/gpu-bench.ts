/**
 * A real benchmark on the visitor's GPU: an n x n single precision matrix
 * multiply (SGEMM) in a WebGPU compute shader, timed, then checked against a
 * double precision CPU reference on randomly sampled entries.
 *
 * WebGPU's types are not in this project's lib config, so the few calls used
 * here are described by the small interfaces below.
 */

type GPUBufferLike = {
  mapAsync(mode: number): Promise<void>;
  getMappedRange(): ArrayBuffer;
  unmap(): void;
  destroy(): void;
};
type GPUDeviceLike = {
  createBuffer(d: { size: number; usage: number; mappedAtCreation?: boolean }): GPUBufferLike;
  createShaderModule(d: { code: string }): unknown;
  createComputePipeline(d: { layout: "auto"; compute: { module: unknown; entryPoint: string } }): {
    getBindGroupLayout(i: number): unknown;
  };
  createBindGroup(d: {
    layout: unknown;
    entries: { binding: number; resource: { buffer: GPUBufferLike } }[];
  }): unknown;
  createCommandEncoder(): {
    beginComputePass(): {
      setPipeline(p: unknown): void;
      setBindGroup(i: number, g: unknown): void;
      dispatchWorkgroups(x: number, y: number): void;
      end(): void;
    };
    copyBufferToBuffer(
      a: GPUBufferLike,
      ao: number,
      b: GPUBufferLike,
      bo: number,
      size: number
    ): void;
    finish(): unknown;
  };
  queue: {
    writeBuffer(b: GPUBufferLike, offset: number, data: ArrayBufferView): void;
    submit(cmds: unknown[]): void;
    onSubmittedWorkDone(): Promise<void>;
  };
  destroy(): void;
};
type AdapterInfoLike = {
  vendor?: string;
  architecture?: string;
  description?: string;
  device?: string;
};
type GPUAdapterLike = {
  info?: AdapterInfoLike;
  requestAdapterInfo?: () => Promise<AdapterInfoLike>;
  requestDevice(): Promise<GPUDeviceLike>;
};
type NavigatorGPU = {
  gpu?: { requestAdapter(o?: { powerPreference?: string }): Promise<GPUAdapterLike | null> };
};

// GPUBufferUsage and GPUMapMode bits, from the WebGPU spec
const MAP_READ = 0x0001;
const COPY_SRC = 0x0004;
const COPY_DST = 0x0008;
const UNIFORM = 0x0040;
const STORAGE = 0x0080;
const MODE_READ = 0x0001;

const TILE = 16;
const WGSL = /* wgsl */ `
struct Dims { n: u32 }
@group(0) @binding(0) var<storage, read> A: array<f32>;
@group(0) @binding(1) var<storage, read> B: array<f32>;
@group(0) @binding(2) var<storage, read_write> C: array<f32>;
@group(0) @binding(3) var<uniform> dims: Dims;
var<workgroup> As: array<array<f32, ${TILE}>, ${TILE}>;
var<workgroup> Bs: array<array<f32, ${TILE}>, ${TILE}>;

@compute @workgroup_size(${TILE}, ${TILE})
fn main(@builtin(global_invocation_id) gid: vec3<u32>, @builtin(local_invocation_id) lid: vec3<u32>) {
  let n = dims.n;
  var acc = 0.0;
  for (var t = 0u; t < n / ${TILE}u; t = t + 1u) {
    As[lid.y][lid.x] = A[gid.y * n + t * ${TILE}u + lid.x];
    Bs[lid.y][lid.x] = B[(t * ${TILE}u + lid.y) * n + gid.x];
    workgroupBarrier();
    for (var k = 0u; k < ${TILE}u; k = k + 1u) {
      acc = acc + As[lid.y][k] * Bs[k][lid.x];
    }
    workgroupBarrier();
  }
  C[gid.y * n + gid.x] = acc;
}`;

/** Deterministic random numbers in [-1, 1), so a run can be repeated. */
export function fillRandom(a: Float32Array, seed: number) {
  let s = seed >>> 0 || 1;
  for (let i = 0; i < a.length; i++) {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    a[i] = ((s >>> 0) / 4294967296) * 2 - 1;
  }
}

/**
 * Compare sampled entries of C = A x B with a float64 reference. The error is
 * scaled by sum |a_ik * b_kj|, the size of the terms being added, which is the
 * standard bound for a dot product in floating point.
 */
export function verifySamples(
  A: Float32Array,
  B: Float32Array,
  C: Float32Array,
  n: number,
  samples: number,
  seed = 7
) {
  let s = seed;
  const next = () => {
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    return s / 0x7fffffff;
  };
  let maxErr = 0;
  for (let q = 0; q < samples; q++) {
    const i = Math.floor(next() * n);
    const j = Math.floor(next() * n);
    let ref = 0;
    let mag = 0;
    for (let k = 0; k < n; k++) {
      const p = A[i * n + k] * B[k * n + j];
      ref += p;
      mag += Math.abs(p);
    }
    const err = Math.abs(C[i * n + j] - ref) / Math.max(mag, 1e-30);
    if (!Number.isFinite(err)) return Infinity;
    maxErr = Math.max(maxErr, err);
  }
  return maxErr;
}

export type BenchStep =
  | { kind: "adapter"; text: string }
  | { kind: "progress"; text: string }
  | { kind: "result"; msPerIter: number; gflops: number; iters: number }
  | { kind: "verify"; samples: number; maxErr: number; tol: number; pass: boolean };

export function hasWebGPU() {
  return typeof navigator !== "undefined" && !!(navigator as unknown as NavigatorGPU).gpu;
}

export async function runBench(onStep: (s: BenchStep) => void, n = 1024): Promise<void> {
  const gpu = (navigator as unknown as NavigatorGPU).gpu;
  if (!gpu) throw new Error("no-webgpu");
  const adapter = await gpu.requestAdapter({ powerPreference: "high-performance" });
  if (!adapter) throw new Error("no-adapter");
  let info: AdapterInfoLike | undefined = adapter.info;
  if (!info && adapter.requestAdapterInfo)
    info = await adapter.requestAdapterInfo().catch(() => undefined);
  const name = [info?.vendor, info?.architecture, info?.description]
    .filter((x) => x && x.trim())
    .join(" · ");
  onStep({ kind: "adapter", text: name || "(your browser keeps the name private)" });

  const device = await adapter.requestDevice();
  try {
    const bytes = n * n * 4;
    const A = new Float32Array(n * n);
    const B = new Float32Array(n * n);
    fillRandom(A, 42);
    fillRandom(B, 1337);
    const bufA = device.createBuffer({ size: bytes, usage: STORAGE | COPY_DST });
    const bufB = device.createBuffer({ size: bytes, usage: STORAGE | COPY_DST });
    const bufC = device.createBuffer({ size: bytes, usage: STORAGE | COPY_SRC });
    const bufN = device.createBuffer({ size: 16, usage: UNIFORM | COPY_DST });
    const read = device.createBuffer({ size: bytes, usage: MAP_READ | COPY_DST });
    device.queue.writeBuffer(bufA, 0, A);
    device.queue.writeBuffer(bufB, 0, B);
    device.queue.writeBuffer(bufN, 0, new Uint32Array([n, 0, 0, 0]));
    onStep({ kind: "progress", text: `uploaded 2 × ${(bytes / 1048576).toFixed(1)} MiB` });

    const shader = device.createShaderModule({ code: WGSL });
    const pipeline = device.createComputePipeline({
      layout: "auto",
      compute: { module: shader, entryPoint: "main" },
    });
    const group = device.createBindGroup({
      layout: pipeline.getBindGroupLayout(0),
      entries: [bufA, bufB, bufC, bufN].map((buffer, binding) => ({
        binding,
        resource: { buffer },
      })),
    });
    const run = async (iters: number) => {
      const enc = device.createCommandEncoder();
      const pass = enc.beginComputePass();
      pass.setPipeline(pipeline);
      pass.setBindGroup(0, group);
      for (let i = 0; i < iters; i++) pass.dispatchWorkgroups(n / TILE, n / TILE);
      pass.end();
      const t0 = performance.now();
      device.queue.submit([enc.finish()]);
      await device.queue.onSubmittedWorkDone();
      return performance.now() - t0;
    };

    await run(2);
    const probe = await run(4);
    onStep({ kind: "progress", text: "compiled and warmed up" });
    // aim for about half a second of work, whatever the GPU
    const iters = Math.max(4, Math.min(60, Math.round((500 / Math.max(probe, 1)) * 4)));
    const ms = await run(iters);
    const msPerIter = ms / iters;
    const gflops = (2 * n * n * n) / (msPerIter * 1e6);
    onStep({ kind: "result", msPerIter, gflops, iters });

    const enc = device.createCommandEncoder();
    enc.copyBufferToBuffer(bufC, 0, read, 0, bytes);
    device.queue.submit([enc.finish()]);
    await read.mapAsync(MODE_READ);
    const C = new Float32Array(read.getMappedRange().slice(0));
    read.unmap();
    const samples = 96;
    const tol = 1e-4;
    const maxErr = verifySamples(A, B, C, n, samples);
    onStep({ kind: "verify", samples, maxErr, tol, pass: maxErr <= tol });
    for (const b of [bufA, bufB, bufC, bufN, read]) b.destroy();
  } finally {
    device.destroy();
  }
}
