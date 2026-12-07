# Fieldfare — Local Farmer Marketplace

Fieldfare is a local farmer-to-consumer marketplace built for connecting people with fresh produce near them. Buyers can browse and search listings, add available crops to a cart, reserve a pickup date and time, and pay the farmer directly with Cash on Pickup. Farmers can manage their profiles and crop listings, respond to orders, and update order status. An administrator can review farmers and listings.

The frontend uses HTML, CSS, and vanilla JavaScript. A Node.js and Express server serves the website and its REST API. Application data is stored in SQLite using `better-sqlite3`; uploaded crop photos are stored in `backend/uploads`. **MySQL, a separate database server, React, and a frontend build tool are not required.**

## Requirements

Install these on the computer that will run the application:

- **Node.js 20 LTS or newer**, including npm. Download it from [nodejs.org](https://nodejs.org/). npm is included with the standard Node.js installer.
- **Git**, only if you plan to clone or update the project from GitHub. Download it from [git-scm.com](https://git-scm.com/).
- A modern web browser, such as Chrome, Firefox, Edge, or Safari.

No MySQL installation, database account, frontend development server, or additional global npm packages are needed. `better-sqlite3` is a native Node module; on most supported systems npm installs its prebuilt binary. If npm reports that it cannot find a prebuilt binary and tries to compile it, install the platform's C/C++ build tools and retry `npm install`.

## Deploying on Vercel

The repository includes a Vercel Express entry point (`index.js`), `vercel.json`, and a build script that copies the existing frontend into Vercel's static `public/` output. In the Vercel project settings, set the **Root Directory** to the project root (the folder containing this README, `index.js`, and `vercel.json`), not `backend/`. Commit and push these files, then redeploy from Vercel or let its Git integration deploy the new commit. Set `ADMIN_USER` and a strong `ADMIN_PASSWORD` in the Vercel project's Environment Variables before redeploying.

**Vercel persistence limitation:** Vercel Functions only have writable temporary storage. On Vercel, Fieldfare places SQLite data and uploaded photos under `/tmp/fieldfare` so requests do not fail trying to write into the read-only deployment. This temporary data can disappear when the function is recreated and is not shared reliably between function instances. Use Vercel for a public preview/demo with placeholder listings; do not rely on it to retain user accounts, listings, orders, or uploads. Durable application data requires connecting a persistent database and file store and adapting the backend to use them.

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
