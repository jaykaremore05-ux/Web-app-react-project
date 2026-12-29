import {
  FaceLandmarker,
  FilesetResolver,
  HandLandmarker,
} from "@mediapipe/tasks-vision";

let faceLandmarker;
let faceInitializationPromise;
let handLandmarker;
let handInitializationPromise;
let visionTasks;
let visionInitializationPromise;

function initializeVisionTasks() {
  if (visionTasks) return Promise.resolve(visionTasks);

  if (!visionInitializationPromise) {
    visionInitializationPromise = FilesetResolver.forVisionTasks(
      "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision/wasm",
    )
      .then((vision) => {
        visionTasks = vision;
        return vision;
      })
      .catch((error) => {
        visionInitializationPromise = undefined;
        throw error;
      });
  }

  return visionInitializationPromise;
}

export async function initializeMediaPipe() {
  if (faceLandmarker) return faceLandmarker;

  if (!faceInitializationPromise) {
    faceInitializationPromise = (async () => {
      const vision = await initializeVisionTasks();
      faceLandmarker = await FaceLandmarker.createFromOptions(vision, {
        baseOptions: {
          modelAssetPath:
            "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/latest/face_landmarker.task",
        },
        outputFaceBlendshapes: false,
        runningMode: "VIDEO",
        numFaces: 1,
      });

      return faceLandmarker;
    })().catch((error) => {
      faceInitializationPromise = undefined;
      throw error;
    });
  }

  return faceInitializationPromise;
}

export async function initializeHandLandmarker() {
  if (handLandmarker) return handLandmarker;

  if (!handInitializationPromise) {
    handInitializationPromise = (async () => {
      const vision = await initializeVisionTasks();
      handLandmarker = await HandLandmarker.createFromOptions(vision, {
        baseOptions: {
          modelAssetPath:
            "https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task",
        },
        runningMode: "VIDEO",
        numHands: 1,
        minHandDetectionConfidence: 0.6,
        minTrackingConfidence: 0.6,
      });

      return handLandmarker;
    })().catch((error) => {
      handInitializationPromise = undefined;
      throw error;
    });
  }

  return handInitializationPromise;
}
