# How `public/vendor/person.js` was made

You never need to do this. It is written down so anyone can check it or repeat it.

1. In an empty folder, run `npm install @tensorflow/tfjs-core@4.22.0 @tensorflow/tfjs-converter@4.22.0 @tensorflow/tfjs-backend-cpu@4.22.0 esbuild`.
2. Copy `entry.js` there.
3. Download the two model files of MediaPipe Selfie Segmentation (general) and save them as `general.json` and `w.bin`:
   - `https://tfhub.dev/mediapipe/tfjs-model/selfie_segmentation/general/1/model.json?tfjs-format=file`
   - `https://tfhub.dev/mediapipe/tfjs-model/selfie_segmentation/general/1/group1-shard1of1.bin?tfjs-format=file`
4. Run `npx esbuild entry.js --bundle --minify --format=iife --loader:.bin=binary --platform=browser --outfile=person.js`.
