const crypto = require("node:crypto");
const { initializeApp } = require("firebase-admin/app");
const { getFirestore, FieldValue } = require("firebase-admin/firestore");
const { defineSecret, defineString } = require("firebase-functions/params");
const { HttpsError, onCall, onRequest } = require("firebase-functions/v2/https");

initializeApp();

const db = getFirestore();
const paddleWebhookSecret = defineSecret("PADDLE_WEBHOOK_SECRET");
const paddleApiKey = defineSecret("PADDLE_API_KEY");
const monthlyPriceId = defineString("PADDLE_MONTHLY_PRICE_ID");
const yearlyPriceId = defineString("PADDLE_YEARLY_PRICE_ID");
const paddleEnvironment = defineString("PADDLE_ENVIRONMENT");

function isValidPaddleSignature(signature, rawBody, secret) {
  if (!signature || !rawBody || !secret) return false;

  const parts = signature.split(";").reduce((values, part) => {
    const [key, value] = part.trim().split("=", 2);
    if (key && value) values[key] = value;
    return values;
  }, {});
  if (!parts.ts || !parts.h1 || !/^\d+$/.test(parts.ts)) return false;
  const timestamp = Number(parts.ts);
  if (
    !Number.isSafeInteger(timestamp) ||
    Math.abs(Date.now() / 1000 - timestamp) > 5 * 60
  ) {
    return false;
  }

  const expected = crypto
    .createHmac("sha256", secret)
    .update(`${parts.ts}:${rawBody.toString("utf8")}`)
    .digest();
  let received;
  try {
    received = Buffer.from(parts.h1, "hex");
  } catch {
    return false;
  }

  return (
    received.length === expected.length &&
    crypto.timingSafeEqual(received, expected)
  );
}

function getPlan(priceId) {
  if (priceId === monthlyPriceId.value()) return "monthly";
  if (priceId === yearlyPriceId.value()) return "yearly";
  return null;
}

exports.createPaddleCheckout = onCall(
  { secrets: [paddleApiKey] },
  async (request) => {
    if (!request.auth) {
      throw new HttpsError(
        "unauthenticated",
        "Sign in before starting a subscription."
      );
    }

    const priceId = request.data?.priceId;
    if (!getPlan(priceId)) {
      throw new HttpsError("invalid-argument", "Unknown subscription plan.");
    }

    const environment = paddleEnvironment.value();
    if (environment !== "sandbox" && environment !== "production") {
      throw new HttpsError(
        "failed-precondition",
        "Paddle environment must be sandbox or production."
      );
    }

    const apiBase =
      environment === "sandbox"
        ? "https://sandbox-api.paddle.com"
        : "https://api.paddle.com";

    try {
      const response = await fetch(`${apiBase}/transactions`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${paddleApiKey.value()}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          items: [{ price_id: priceId, quantity: 1 }],
          custom_data: { user_id: request.auth.uid },
          collection_mode: "automatic",
        }),
      });
      const result = await response.json();

      if (!response.ok || typeof result.data?.id !== "string") {
        console.error("Paddle transaction creation failed:", {
          status: response.status,
          error: result.error,
        });
        throw new HttpsError(
          "internal",
          "Paddle could not start checkout. Please try again."
        );
      }

      return { transactionId: result.data.id };
    } catch (error) {
      if (error instanceof HttpsError) throw error;
      console.error("Unable to create Paddle transaction:", error);
      throw new HttpsError(
        "unavailable",
        "Paddle checkout is temporarily unavailable."
      );
    }
  }
);

exports.paddleWebhook = onRequest(
  { secrets: [paddleWebhookSecret] },
  async (req, res) => {
    if (req.method !== "POST") {
      res.set("Allow", "POST").status(405).send("Method not allowed");
      return;
    }

    if (
      !isValidPaddleSignature(
        req.get("Paddle-Signature"),
        req.rawBody,
        paddleWebhookSecret.value()
      )
    ) {
      res.status(401).send("Invalid Paddle signature");
      return;
    }

    let event;
    try {
      event = JSON.parse(req.rawBody.toString("utf8"));
    } catch (error) {
      console.error("Paddle webhook contained invalid JSON:", error);
      res.status(400).send("Invalid JSON");
      return;
    }

    const eventType = event.event_type;
    if (typeof eventType !== "string" || !eventType.startsWith("subscription.")) {
      res.status(200).send("Event ignored");
      return;
    }

    const data = event.data || {};
    let userId = data.custom_data?.user_id;
    let subscriptionRef;

    if (typeof data.id !== "string" || data.id.length === 0) {
      res.status(400).send("Missing Paddle subscription ID");
      return;
    }

    if (typeof userId === "string" && userId.length > 0) {
      subscriptionRef = db.collection("subscriptions").doc(userId);
    } else if (typeof data.id === "string") {
      const match = await db
        .collection("subscriptions")
        .where("paddleSubscriptionId", "==", data.id)
        .limit(1)
        .get();
      if (!match.empty) {
        subscriptionRef = match.docs[0].ref;
        userId = match.docs[0].id;
      }
    }

    if (!subscriptionRef) {
      console.error("Paddle subscription event did not identify a Notive user", {
        eventId: event.event_id,
        eventType,
        subscriptionId: data.id,
      });
      res.status(202).send("Subscription user not found");
      return;
    }

    const occurredAt = event.occurred_at || new Date().toISOString();
    const occurredAtMs = Date.parse(occurredAt);
    if (!Number.isFinite(occurredAtMs)) {
      res.status(400).send("Invalid event timestamp");
      return;
    }

    const firstItem = Array.isArray(data.items) ? data.items[0] : undefined;
    const priceId = firstItem?.price?.id;
    const eventPlan = getPlan(priceId);
    const status =
      data.status === "active" || data.status === "trialing"
        ? data.status
        : "inactive";
    let unrecognizedPlan = false;

    try {
      await db.runTransaction(async (transaction) => {
        const existing = await transaction.get(subscriptionRef);
        const existingData = existing.data();
        const plan =
          eventPlan ||
          (existingData?.paddleSubscriptionId === data.id
            ? existingData.plan
            : null);
        if (!plan) {
          unrecognizedPlan = true;
          return;
        }

        const lastEventMs = Date.parse(
          existingData?.paddleOccurredAt || "1970-01-01T00:00:00.000Z"
        );
        if (lastEventMs >= occurredAtMs) return;

        transaction.set(
          subscriptionRef,
          {
            status,
            plan,
            paddleSubscriptionId: data.id || null,
            paddleCustomerId: data.customer_id || null,
            paddleOccurredAt: occurredAt,
            updatedAt: FieldValue.serverTimestamp(),
          },
          { merge: true }
        );
      });
      if (unrecognizedPlan) {
        console.error("Paddle subscription used an unconfigured price", {
          eventId: event.event_id,
          subscriptionId: data.id,
          priceId,
        });
        res.status(400).send("Unconfigured subscription price");
        return;
      }
      res.status(200).send("Subscription updated");
    } catch (error) {
      console.error("Unable to persist Paddle subscription:", error);
      res.status(500).send("Unable to update subscription");
    }
  }
);
