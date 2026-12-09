import { FilesetResolver, ObjectDetector } from './vision_bundle.mjs';
self.onmessage = async event => {
  const bitmap = event.data;
  let detector;
  try {
    const vision = await FilesetResolver.forVisionTasks('/assets/tracer/wasm');
    detector = await ObjectDetector.createFromOptions(vision, {
      baseOptions: { modelAssetPath: '/assets/tracer/efficientdet_lite0.tflite', delegate:'CPU' },
      runningMode: 'IMAGE', scoreThreshold: 0.2, maxResults: 100,
    });
    const result = detector.detect(bitmap);
    self.postMessage({detections:result.detections});
  } catch {
    self.postMessage({error:true});
  } finally {
    bitmap.close();
    detector?.close();
  }
};
