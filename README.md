# Fieldfare — Local Farmer Market Information System

Frontend-only prototype for a hyperlocal farmer–consumer marketplace. No shopping cart, payments or delivery. Buyers contact farmers and arrange pickup directly.

## Run locally

Open `index.html` in a browser, or from this folder:

```bash
python -m http.server 8080
```

Then visit http://localhost:8080

## First screen

Every fresh page load starts with a language picker (English, हिन्दी, ಕನ್ನಡ), before the rest of the site appears. The choice is stored in `localStorage` and can be changed from the navbar at any time. Interface numbers and currency stay in English numerals (₹28 / kg).

## Demo accounts

| Role | How to sign in |
| --- | --- |
| Farmer (FRUITS) | `KA-FRUITS-8821` (Ramesh Gowda) |
| Farmer (OTP) | Any 10-digit number, OTP `123456`. Sample: `9876543210` |
| Consumer | Sign in with any 10-digit number and OTP `123456` |
| Admin | Username `admin` / password `fieldfare` |

This prototype does **not** connect to the FRUITS government system or send real SMS.

## Data

All users, crops and sessions are stored in the browser (`localStorage`). Use **Reset demo data** in the footer to restore sample listings.

Later this UI can be wired to Node.js, Express and MySQL without changing the page structure.

