import { getFunctions, httpsCallable } from "firebase/functions";
import { app } from "./firebase";

const PADDLE_SCRIPT_URL = "https://cdn.paddle.com/paddle/v2/paddle.js";

let scriptPromise;
let initializedToken;

function loadPaddleScript() {
  if (window.Paddle) return Promise.resolve(window.Paddle);
  if (scriptPromise) return scriptPromise;

  scriptPromise = new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = PADDLE_SCRIPT_URL;
    script.async = true;
    script.onload = () => {
      if (window.Paddle) resolve(window.Paddle);
      else reject(new Error("Paddle checkout could not be loaded."));
    };
    script.onerror = () => {
      scriptPromise = undefined;
      reject(new Error("Paddle checkout could not be loaded."));
    };
    document.head.appendChild(script);
  });

  return scriptPromise;
}

export async function openPaddleCheckout({ priceId, user }) {
  const token = import.meta.env.VITE_PADDLE_CLIENT_TOKEN;
  const environment = import.meta.env.VITE_PADDLE_ENVIRONMENT;
  if (!token || !priceId) {
    throw new Error(
      "Paddle is not configured. Add the client token and plan price IDs to the app environment."
    );
  }
  if (environment !== "sandbox" && environment !== "production") {
    throw new Error("Set VITE_PADDLE_ENVIRONMENT to sandbox or production.");
  }
  if (!user?.uid) {
    throw new Error("Please sign in before choosing a subscription.");
  }

  const createCheckout = httpsCallable(
    getFunctions(app),
    "createPaddleCheckout"
  );
  const transaction = await createCheckout({ priceId });
  const transactionId = transaction.data?.transactionId;
  if (typeof transactionId !== "string" || !transactionId) {
    throw new Error("Paddle could not create a checkout transaction.");
  }

  const paddle = await loadPaddleScript();
  if (initializedToken !== token) {
    if (environment === "sandbox") paddle.Environment.set("sandbox");
    paddle.Initialize({ token });
    initializedToken = token;
  }

  paddle.Checkout.open({
    transactionId,
    settings: { displayMode: "overlay", theme: "light" },
  });
}
