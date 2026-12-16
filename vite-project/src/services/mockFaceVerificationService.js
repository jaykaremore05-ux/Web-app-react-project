export const demoEmployee = Object.freeze({
  id: "demo-surveyor",
  name: "Demo Surveyor",
  employee_code: "SURV-001",
});

export async function verifyDemoEmployee(capturedFaceImage) {
  if (!capturedFaceImage) {
    throw new Error("Capture a face image before verifying.");
  }

  await new Promise((resolve) => window.setTimeout(resolve, 400));
  return demoEmployee;
}
