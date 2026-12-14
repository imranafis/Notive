import React, { useState, useEffect } from "react";
// import Header from "./Header.jsx";
import { useNavigate } from "react-router-dom";
import ActionPanel from "../ActionPanel.jsx";
import DisplayPanel from "../DisplayPanel.jsx";
import "./LandingPage.css";
import { useFullScreen } from "../../lib/FullScreenContext.jsx";

import { ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import BillingPanel from "./BillingPanel.jsx";
import { useSubscription } from "../../lib/subscription.js";

function LandingPage() {
  const [showBilling, setShowBilling] = useState(false);
  const [isDarkMode, setIsDarkMode] = useState(
    () => localStorage.getItem("notive-dark-mode") === "enabled"
  );
  const { isSubscribed, loading: subscriptionLoading } = useSubscription();

  useEffect(() => {
    const enabled =
      isSubscribed &&
      !subscriptionLoading &&
      localStorage.getItem("notive-dark-mode") === "enabled";
    setIsDarkMode(enabled);
    document.body.classList.toggle("notive-dark-mode", enabled);
  }, [isSubscribed, subscriptionLoading]);

  useEffect(
    () => () => document.body.classList.remove("notive-dark-mode"),
    []
  );

  const toggleDarkMode = () => {
    if (!isSubscribed) {
      setShowBilling(true);
      return;
    }
    const enabled = !isDarkMode;
    setIsDarkMode(enabled);
    localStorage.setItem("notive-dark-mode", enabled ? "enabled" : "disabled");
    document.body.classList.toggle("notive-dark-mode", enabled);
  };

  useEffect(() => {
    const handleOnLoad = (e) => {
      const userLevel = localStorage.getItem("userLevel");
      const userID = localStorage.getItem("userID");
      if (userLevel == "Beginner") {
        navigate("/Domain");
      } else if (userLevel == "Intermediate" || userID) {
        navigate("/Landing");
      } else {
        navigate("/");
      }
    };

    handleOnLoad();
  }, []);

  const navigate = useNavigate();
  const [activeSection, setActiveSection] = useState("");
  const [defaultCategory, setDefaultCategory] = useState("");

  const [addSection, setAddSection] = useState("");
  const { isFullScreen, toggleFullScreen } = useFullScreen();

  useEffect(() => {
    const handleKeyPress = (e) => {
      if (e.ctrlKey && e.key === "f") {
        e.preventDefault();
        toggleFullScreen();
      }
    };

    document.addEventListener("keydown", handleKeyPress);

    return () => {
      document.removeEventListener("keydown", handleKeyPress);
    };
  }, [toggleFullScreen]);

  return (
    <>
      {/* <Header /> */}
      <div className={`actionPanel ${isFullScreen ? "active" : ""}`}>
        <ActionPanel
          activeSection={activeSection}
          setActiveSection={setActiveSection}
          addSection={addSection}
          setAddSection={setAddSection}
          onOpenBilling={() => setShowBilling(true)}
          isDarkMode={isDarkMode}
          isSubscribed={isSubscribed}
          onToggleDarkMode={toggleDarkMode}
        />
      </div>
      <div className={`contentPanel ${isFullScreen ? "active" : ""}`}>
        <DisplayPanel
          activeSection={activeSection}
          addSection={addSection}
          setAddSection={setAddSection}
          defaultCategory={defaultCategory}
          setDefaultCategory={setDefaultCategory}
        />
        <ToastContainer />
      </div>
      {showBilling && <BillingPanel onClose={() => setShowBilling(false)} />}
    </>
  );
}

export default LandingPage;
