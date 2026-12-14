import { Link } from "react-router-dom";
import "./MarketingPage.css";

function MarketingPage() {
  return (
    <div className="marketingPage">
      <header className="marketingHeader">
        <Link className="marketingBrand" to="/">
          Notive
        </Link>
        <nav aria-label="Main navigation">
          <a href={`${import.meta.env.BASE_URL}pricing/`}>Pricing</a>
          <Link className="marketingSignIn" to="/login">
            Sign in
          </Link>
        </nav>
      </header>

      <main>
        <section className="marketingHero">
          <p className="marketingEyebrow">Make space for what matters</p>
          <h1>A calmer place to plan your day and collect your thoughts.</h1>
          <p className="marketingDescription">
            Notive brings your notes, tasks, goals, daily planning and bullet
            journal together in one focused workspace, so you can organize life
            at your own pace.
          </p>
          <Link className="marketingPrimaryAction" to="/login">
            Get started
          </Link>
        </section>

        <section className="marketingFeatures" aria-label="Notive features">
          <article>
            <h2>Capture ideas</h2>
            <p>Keep notes and journal entries together in one thoughtful space.</p>
          </article>
          <article>
            <h2>Find your focus</h2>
            <p>Turn goals into manageable tasks and plan each day with clarity.</p>
          </article>
          <article>
            <h2>Make it yours</h2>
            <p>Choose a calm, light workspace or unlock dark mode with Notive Pro.</p>
          </article>
        </section>
      </main>

      <footer className="marketingFooter">
        <span>© {new Date().getFullYear()} Notive</span>
        <nav aria-label="Policies">
          <a href={`${import.meta.env.BASE_URL}terms/`}>Terms</a>
          <a href={`${import.meta.env.BASE_URL}privacy/`}>Privacy</a>
          <a href={`${import.meta.env.BASE_URL}refund/`}>Refunds</a>
        </nav>
      </footer>
    </div>
  );
}

export default MarketingPage;
