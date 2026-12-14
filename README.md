# React + Vite

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react/README.md) uses [Babel](https://babeljs.io/) for Fast Refresh
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react-swc) uses [SWC](https://swc.rs/) for Fast Refresh
# Notive

## Paddle subscriptions and dark mode

Notive uses Paddle Billing for checkout and a Firebase Cloud Function webhook
to verify subscription changes. The browser never grants itself a subscription;
the signed webhook updates the read-only `subscriptions/{userId}` document.
Dark mode is available only while that document has an `active` or `trialing`
status.

### Public Paddle review pages

The site includes public pricing, terms, privacy, and refund pages. After
deploying, verify that each page opens over HTTPS without signing in, then use
the corresponding URLs for your configured domain:

- `https://YOUR_DOMAIN/pricing/`
- `https://YOUR_DOMAIN/terms/`
- `https://YOUR_DOMAIN/privacy/`
- `https://YOUR_DOMAIN/refund/`

The current GitHub Pages project deployment uses the `/Notive/` path, so its
page URLs are under `https://imranafis.github.io/Notive/`. Configure and verify
your own custom domain in the hosting provider before entering that domain in
Paddle. The Vite build uses relative asset paths so it can be served from the
project path or a custom domain root.

### Configure Paddle

1. In Paddle, create monthly and yearly recurring prices in USD at **$2/month**
   and **$20/year**, then copy their Price IDs. Verify your live domain and
   enable the payment methods you want Paddle to offer for recurring checkout.
2. Set `VITE_PADDLE_CLIENT_TOKEN`, `VITE_PADDLE_ENVIRONMENT`,
   `VITE_PADDLE_MONTHLY_PRICE_ID`, and `VITE_PADDLE_YEARLY_PRICE_ID` in the
   frontend build environment. Locally,
   copy `.env.example` to `.env.local`. Set the environment to `sandbox` for
   sandbox credentials or `production` for live credentials; do not commit
   environment files.
3. Select the Firebase project with `firebase use --add`. Configure
   `PADDLE_MONTHLY_PRICE_ID` and `PADDLE_YEARLY_PRICE_ID` for the
   Firebase Functions deployment. Copy `functions/.env.example` to
   `functions/.env.YOUR_FIREBASE_PROJECT_ID` and set the matching Paddle
   environment (`sandbox` or `production`) and price IDs. Save the matching
   environment's Paddle API key with
   `firebase functions:secrets:set PADDLE_API_KEY`.
4. Create a Paddle notification destination pointing to
   `https://us-central1-YOUR_FIREBASE_PROJECT_ID.cloudfunctions.net/paddleWebhook`.
   Subscribe it to `subscription.created`, `subscription.updated`,
   `subscription.paused`, `subscription.resumed`, and `subscription.canceled`.
   Save the destination's signing secret with
   `firebase functions:secrets:set PADDLE_WEBHOOK_SECRET`.
5. Install the Functions dependencies with `npm install --prefix functions`,
   then deploy the webhook and Firestore rules with
   `firebase deploy --only functions,firestore:rules`.

The rules allow users to read their own subscription status, deny client-side
subscription writes, and allow access to the existing per-user data collections.
If the Firebase project already has custom Firestore rules, merge
`firestore.rules` into those rules before deploying rather than replacing them.

Paddle presents the payment methods available for the buyer's country and
account configuration. Cards, PayPal and Google Pay may be available; bank
payment options are not guaranteed in every region. Verify the methods and both
prices in Paddle sandbox before switching the app to production credentials.
