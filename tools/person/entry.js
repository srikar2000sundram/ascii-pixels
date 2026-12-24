// Finds the person in a picture, on the device. Loaded only when "Stand out" is chosen.
// Model: MediaPipe Selfie Segmentation (Google, Apache 2.0), run with TensorFlow.js (Google, Apache 2.0).
import * as tf from '@tensorflow/tfjs-core';
import '@tensorflow/tfjs-backend-cpu';
import { loadGraphModel } from '@tensorflow/tfjs-converter';
import topology from './general.json';
import weights from './w.bin';
let model = null;
const bytes = weights;
window.findPerson = async source => { // a canvas in, a 256 by 256 list of 0..1 out
  if (!model) { await tf.setBackend('cpu');
    model = await loadGraphModel({ load: async () => ({ modelTopology: topology.modelTopology, weightSpecs: topology.weightsManifest.flatMap(g => g.weights), weightData: bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), format: topology.format, generatedBy: topology.generatedBy, convertedBy: topology.convertedBy, signature: topology.signature }) }); }
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.drawImage(source, 0, 0, 256, 256); const d = x.getImageData(0, 0, 256, 256).data, f = new Float32Array(196608);
  for (let i = 0; i < 65536; i++) for (let k = 0; k < 3; k++) f[i * 3 + k] = d[i * 4 + k] / 255;
  const out = tf.tidy(() => model.predict(tf.tensor4d(f, [1, 256, 256, 3]))), t = Array.isArray(out) ? out[0] : out, v = await t.data(); t.dispose(); return v.filter((_, i) => i % 2);
};
