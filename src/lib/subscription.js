import { useEffect, useState } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { doc, onSnapshot } from "firebase/firestore";
import { auth, db } from "./firebase";

export function useSubscription() {
  const [subscription, setSubscription] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let unsubscribeSubscription;

    const unsubscribeAuth = onAuthStateChanged(auth, (user) => {
      if (unsubscribeSubscription) unsubscribeSubscription();
      setError("");

      if (!user) {
        setSubscription(null);
        setLoading(false);
        return;
      }

      setLoading(true);
      unsubscribeSubscription = onSnapshot(
        doc(db, "subscriptions", user.uid),
        (snapshot) => {
          setSubscription(snapshot.exists() ? snapshot.data() : null);
          setLoading(false);
        },
        (subscriptionError) => {
          console.error("Unable to load subscription:", subscriptionError);
          setError("Unable to check your subscription. Please try again.");
          setSubscription(null);
          setLoading(false);
        }
      );
    });

    return () => {
      unsubscribeAuth();
      if (unsubscribeSubscription) unsubscribeSubscription();
    };
  }, []);

  return {
    subscription,
    isSubscribed:
      subscription?.status === "active" || subscription?.status === "trialing",
    loading,
    error,
  };
}
