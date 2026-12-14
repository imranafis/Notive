import { useState } from "react";
import { auth } from "../../lib/firebase";
import { openPaddleCheckout } from "../../lib/paddle";
import { useSubscription } from "../../lib/subscription";
import "./BillingPanel.css";

const PLANS = [
  {
    id: "monthly",
    name: "Monthly",
    price: "$2",
    interval: "per month",
    priceId: import.meta.env.VITE_PADDLE_MONTHLY_PRICE_ID,
  },
  {
    id: "yearly",
    name: "Yearly",
    price: "$20",
    interval: "per year",
    priceId: import.meta.env.VITE_PADDLE_YEARLY_PRICE_ID,
    note: "Save $4 per year",
  },
];

function BillingPanel({ onClose }) {
  const { subscription, isSubscribed, loading, error: subscriptionError } =
    useSubscription();
  const [checkoutError, setCheckoutError] = useState("");
  const [startingCheckout, setStartingCheckout] = useState(false);

  const handleSubscribe = async (priceId) => {
    setCheckoutError("");
    setStartingCheckout(true);
    try {
      await openPaddleCheckout({ priceId, user: auth.currentUser });
    } catch (error) {
      setCheckoutError(error.message);
    } finally {
      setStartingCheckout(false);
    }
  };

  return (
    <div
      className="billingBackdrop"
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        className="billingDialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="billing-title"
      >
        <button className="billingClose" onClick={onClose} aria-label="Close">
          &times;
        </button>
        <p className="billingEyebrow">NOTIVE PLUS</p>
        <h2 id="billing-title">A little more focus, in your style.</h2>
        <p className="billingIntro">
          Subscribe to unlock dark mode and support Notive. Prices are in USD.
        </p>

        <div className="billingStatus" aria-live="polite">
          {loading
            ? "Checking your subscription…"
            : isSubscribed
              ? `Your subscription is ${subscription.status}. Dark mode is unlocked.`
              : "Dark mode is available with an active subscription."}
        </div>

        {!isSubscribed && (
          <div className="billingPlans">
            {PLANS.map((plan) => (
              <article className="billingPlan" key={plan.id}>
                <h3>{plan.name}</h3>
                <p className="billingPrice">
                  {plan.price} <span>{plan.interval}</span>
                </p>
                {plan.note && <p className="billingPlanNote">{plan.note}</p>}
                <button
                  type="button"
                  className="billingSubscribe"
                  disabled={startingCheckout || loading}
                  onClick={() => handleSubscribe(plan.priceId)}
                >
                  {startingCheckout ? "Opening checkout…" : "Choose plan"}
                </button>
              </article>
            ))}
          </div>
        )}

        <p className="billingMethods">
          Secure checkout is provided by Paddle. Available payment methods can
          include cards, PayPal and Google Pay; bank payment options and
          availability vary by country and Paddle account settings.
        </p>
        {(subscriptionError || checkoutError) && (
          <p className="billingError" role="alert">
            {subscriptionError || checkoutError}
          </p>
        )}
      </section>
    </div>
  );
}

export default BillingPanel;
