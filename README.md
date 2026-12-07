# Fieldfare — Local Farmer Marketplace

Fieldfare is a local farmer-to-consumer marketplace built for connecting people with fresh produce near them. Buyers can browse and search listings, add available crops to a cart, reserve a pickup date and time, and pay the farmer directly with Cash on Pickup. Farmers can manage their profiles and crop listings, respond to orders, and update order status. An administrator can review farmers and listings.

The frontend uses HTML, CSS, and vanilla JavaScript. A Node.js and Express server serves the website and its REST API. Application data is stored in SQLite using `better-sqlite3`; uploaded crop photos are stored in `backend/uploads`. **MySQL, a separate database server, React, and a frontend build tool are not required.**

## Requirements

Install these on the computer that will run the application:

- **Node.js 20 LTS or newer**, including npm. Download it from [nodejs.org](https://nodejs.org/). npm is included with the standard Node.js installer.
- **Git**, only if you plan to clone or update the project from GitHub. Download it from [git-scm.com](https://git-scm.com/).
- A modern web browser, such as Chrome, Firefox, Edge, or Safari.

No MySQL installation, database account, frontend development server, or additional global npm packages are needed. `better-sqlite3` is a native Node module; on most supported systems npm installs its prebuilt binary. If npm reports that it cannot find a prebuilt binary and tries to compile it, install the platform's C/C++ build tools and retry `npm install`.

## Deploy to Cloudflare

The Cloudflare setup keeps the HTML/CSS/vanilla JavaScript frontend and uses a Cloudflare Worker running the existing Express-style API, D1 for persistent relational data, and R2 for persistent crop photos. D1 is SQLite-compatible, but the Worker API uses D1's asynchronous API; it cannot run the local `better-sqlite3` native driver. The local Express + SQLite run instructions above remain unchanged.

### One-time setup

Install the root Cloudflare dependencies and authenticate Wrangler:

```sh
npm install
npx wrangler login
npx wrangler d1 create fieldfare
npx wrangler r2 bucket create fieldfare-uploads
```

Copy the D1 `database_id` printed by the create command into `wrangler.jsonc` under the `DB` binding (replace the all-zero placeholder). If the database already exists, find its ID in **Cloudflare Dashboard → Storage & databases → D1 SQL Database → fieldfare**. The ID must be the actual database ID from your account; a placeholder UUID causes deployment error 10181. Keep the binding name `DB` and the bucket name `fieldfare-uploads` as configured.

Apply the initial schema and sample placeholder listings, then set the administrator secrets:

```sh
npx wrangler d1 migrations apply fieldfare --remote
npx wrangler secret put ADMIN_PASSWORD
npx wrangler secret put ADMIN_TOKEN_SECRET
```

Enter a strong admin password and a separate long random token-signing secret when prompted. `ADMIN_USER` is `admin` by default in `wrangler.jsonc`.

### Build, preview, deploy

```sh
npx wrangler d1 migrations apply fieldfare --local
npm run cf:dev
```

Wrangler starts a local Cloudflare preview, usually at `http://localhost:8787`. The preview uses a local D1 database initialized by the first command.

When the preview works, deploy with:

```sh
npm run cf:deploy
```

Wrangler prints the public `workers.dev` URL. The Worker serves API requests and Cloudflare serves the built frontend assets. `/api/health` checks the Worker and D1 connection.

### Cloudflare free usage and data notes

- D1's Workers Free allowance currently includes 5 GB total database storage, 5 million rows read per day, and 100,000 rows written per day. If a daily D1 limit is reached, D1 queries fail until the daily reset; they do not silently continue on the free plan. [D1 pricing and free limits](https://developers.cloudflare.com/d1/platform/pricing/)
- Workers Free currently includes 100,000 requests per day. [Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/)
- R2 Standard currently includes 10 GB-month storage, 1 million Class A operations, and 10 million Class B operations monthly; internet egress is free. Usage beyond included amounts can be billed, so monitor the Cloudflare dashboard to keep the project at ₹0. [R2 pricing](https://developers.cloudflare.com/r2/pricing/)
- The initial D1 migration creates the tables and placeholder marketplace listings. It does not automatically copy existing users, farmer listings, orders, or photos from `backend/database/fieldfare.db` or `backend/uploads/`. The local database remains untouched; migrate records only if you want them online.
- Cloudflare does not receive the local `.env` file. Set secrets with `wrangler secret put` or in the dashboard, and never commit credentials.

## Get the project

If you already have the project folder, open a terminal in that folder. Otherwise, clone the GitHub repository and enter it:

```sh
git clone https://github.com/anvit421/Fieldfare-Local-Farmer-Market-Information-System.git
cd Fieldfare-Local-Farmer-Market-Information-System
```

Make sure you are using the project version that includes the `backend/` directory.

## Install and run

Open a terminal at the project root (the folder containing `index.html` and `backend/`), then run:

```sh
cd backend
npm install
npm start
```

When the terminal reports that Fieldfare is available, open **http://localhost:5000** in your browser. Keep the terminal window open while using the site; stopping the server also stops the website.

The first start creates `backend/database/fieldfare.db`, creates or updates its SQLite tables, and loads the placeholder marketplace listings. The database and uploaded crop images persist on that computer across server restarts. They are local files and are not automatically shared with another computer.

To stop the server, focus its terminal and press **Ctrl+C**.

### Windows PowerShell example

```powershell
Set-Location C:\path\to\Fieldfare
Set-Location backend
npm install
npm start
```

### macOS or Linux example

```sh
cd /path/to/Fieldfare/backend
npm install
npm start
```

Use `npm run dev` instead of `npm start` if you want Node's watch mode during development. It restarts the server when backend files change.

## Configuration

The server reads optional settings from `backend/.env`. To create it, copy the example file in `backend/` and edit the values:

**Windows PowerShell:**

```powershell
Copy-Item .env.example .env
```

**macOS or Linux:**

```sh
cp .env.example .env
```

Available settings:

```dotenv
PORT=5000
ADMIN_USER=admin
ADMIN_PASSWORD=pass
```

The defaults are for local development. Before exposing the app to other people or the public internet, change `ADMIN_PASSWORD` to a strong, unique password and keep `.env` private. Do not commit it to GitHub. If port 5000 is already in use, set `PORT` to another available port and open that port in your browser, for example `http://localhost:5050`.

## Using the application

- Choose English, Hindi, or Kannada using the language selector. Language and theme preferences are stored in the browser.
- Create buyer or farmer profiles through the site's registration flow. Farmer sign-in can use the registered phone number and the local verification code `123456`, or the FRUITS ID saved to the farmer profile.
- Use **Switch account** to view and switch between accounts created in that browser/application database.
- Admin sign-in uses the `ADMIN_USER` and `ADMIN_PASSWORD` values configured above.
- Placeholder marketplace listings are available for browsing, but are not linked to farmer accounts and cannot be ordered. Submitted crop listings go through review before becoming publicly visible.
- Checkout uses **Cash on Pickup**. No online payment or delivery service is configured.

## Data and files

- SQLite database: `backend/database/fieldfare.db` (created automatically; do not delete it if you want to keep local records).
- SQLite schema: `backend/database/schema.sql`.
- Uploaded crop photos: `backend/uploads/`.
- Static website images: `assets/img/`.

Back up the database and `backend/uploads/` folder together to preserve local data and photos. The database contains application records and should not be published to GitHub if it contains personal information.

## Cart, pickup orders, and stock

Buyer carts, cart items, orders, order item snapshots, and pickup details are stored in SQLite. Buyers can add approved crops from verified farmers, adjust quantities, choose a listed pickup location with a date and time for each farmer, and place an order using Cash on Pickup. A cart containing crops from multiple farmers creates one pickup order per farmer under a shared checkout confirmation.

Checkout reserves stock in a SQLite transaction and rolls back if any item is no longer available. Farmer actions move orders through Pending, Accepted, Ready for Pickup, Completed, or Cancelled. Rejected or cancelled orders return reserved stock to the listing. Placeholder listings cannot be ordered because they are not connected to farmer accounts.

## REST API

The frontend and API use the same origin. API endpoints return JSON except multipart image uploads. Admin endpoints require a bearer token returned by `POST /api/admin/login`.

| Method | Route | Purpose |
| --- | --- | --- |
| GET | `/api/health` | Check the server and SQLite connection |
| GET | `/api/bootstrap` | Load users, submitted crops, listings, and statistics |
| GET | `/api/users`, `/api/users/:id` | List and retrieve profiles |
| POST, PUT | `/api/users`, `/api/users/:id` | Create or update a profile |
| GET | `/api/farmers`, `/api/farmers/:id` | List or retrieve farmers |
| GET | `/api/farmers/:id/crops` | List a farmer's crops |
| GET | `/api/crops` | Search and filter public listings |
| GET | `/api/crops/:id` | Retrieve a listing and seller details |
| POST, PUT, DELETE | `/api/crops`, `/api/crops/:id` | Create, update, or remove listings |
| GET | `/api/orders/cart/:customerId` | Retrieve a buyer's cart and totals |
| POST | `/api/orders/cart/:customerId/items` | Add an item to the cart |
| PUT, DELETE | `/api/orders/cart/:customerId/items/:cropId` | Change quantity or remove a cart item |
| POST | `/api/orders/checkout` | Reserve stock and create farmer pickup orders atomically |
| GET | `/api/orders/customer/:customerId` | Retrieve buyer order history |
| GET | `/api/orders/customer/:customerId/checkout/:checkoutId` | Retrieve a checkout confirmation |
| GET | `/api/orders/farmer/:farmerId` | Retrieve farmer orders |
| PUT | `/api/orders/:orderId/status` | Update an order's status |
| PUT | `/api/orders/:orderId/cancel` | Cancel a buyer's pending order |
| POST | `/api/uploads` | Upload a JPG, PNG, or WebP image (5 MB maximum) |
| POST | `/api/admin/login` | Sign in as administrator |
| GET, DELETE | `/api/admin/session` | Check or end the current admin session |
| GET | `/api/admin/dashboard` | Retrieve database-calculated statistics |
| GET | `/api/admin/farmers`, `/api/admin/crops` | Review farmer and crop submissions |
| PUT | `/api/admin/farmers/:id/approve` or `/reject` | Update farmer verification |
| PUT | `/api/admin/crops/:id/approve` or `/reject` | Review crop listings |
| DELETE | `/api/admin/crops/:id` | Remove a listing |
| GET, PUT | `/api/market-info` | Read or update market settings |
| POST | `/api/contacts` | Save a consumer enquiry |

Marketplace search accepts `q`, `category`, `location`, `minPrice`, `maxPrice`, `distance`, `availableOnly=1`, and `sort=price-asc|price-desc`. Public results include approved listings from verified farmers and the separate placeholder market listings.

## Project layout

```text
assets/img/                              Existing image assets
css/styles.css                           Responsive styles
js/app.js                                Frontend interactions and API integration
js/i18n.js                               English, Hindi, and Kannada translations
js/store.js                              API-backed state and browser preferences
backend/config/                          SQLite connection and database initialization
backend/database/schema.sql              SQLite schema and indexes
backend/database/placeholder-listings.json Placeholder marketplace listings
backend/database/fieldfare.db            Created automatically when the server starts
backend/controllers/                     API handlers
backend/routes/                           Express REST routes
backend/middleware/                       Validation and admin session checks
backend/uploads/                          Uploaded crop images
backend/server.js                          Express server and static frontend hosting
index.html                                Website entry point
README.md                                 Project and setup guide
```
