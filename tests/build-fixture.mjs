process.env.VITE_PARTNER_WORKER_URL = "https://mock.workers.dev";
import { build } from "vite";

// Use a separate bundle so mobile tests never use a real Firebase project.
process.env.VITE_FIREBASE_API_KEY = "fake-local-test";
process.env.VITE_FIREBASE_APP_ID = "1:111:web:111";
process.env.VITE_FIREBASE_PROJECT_ID = "demo-attune";
await build({
  build: { outDir: ".preview/firebase-test" },
  plugins: [{
    name: "mock-ota",
    transform(code, id) {
      if (!id.endsWith("/src/lib/updates.ts")) return;
      return code + `
        window.addEventListener("fixture-ready", () => {
          updates.set(readyMessage);
          updateReady.set(true);
        });
        window.addEventListener("fixture-installed", () => {
          updateReady.set(false);
          celebration.set(updateNotice({currentBundleId: "18", previousBundleId: "17", rollback: false}));
        });
      `;
    },
  }],
});
