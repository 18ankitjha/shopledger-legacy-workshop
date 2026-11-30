# Repository Guidelines

## Project Structure

ShopLedger is a small Express app for billing, inventory, customer credit, and reports. `server.js` mounts the API routers in `routes/` and serves the browser UI from `public/`. Business rules live in `lib/`, settings in `config.js`, and local records in `data/db.json`. The UI consists of `public/index.html`, `public/js/app.js`, and `public/css/style.css`. Architecture reference: `docs/architecture.svg`. There is no test directory or test framework currently.

## Build, Test, and Development

- `npm start` runs the app at port 3000, or at the port set by `PORT`.
- `npm test` is a placeholder that exits with an error because no test suite is configured.
- There is no build step. Dependencies must already be installed before running the app.

Do not treat `data/db.json` as disposable test data. Running the app and using its write actions changes this file.

## Coding Style

Use the existing CommonJS style, two-space indentation, and descriptive camelCase names for functions and variables. Route files should define Express routers and export them with `module.exports`. Keep request handling in `routes/` and reusable business logic in `lib/`. Match nearby formatting and avoid unrelated rewrites. No formatter or linter is configured.

## Testing Guidelines

No automated tests or coverage requirements are configured. For changes to pricing, tax, stock, order cancellation, or khata balances, include focused tests when adding a test framework. Keep test files grouped by module or under a clearly named `test/` directory, and document the command needed to run them.

## Commits and Pull Requests

The history uses short, lowercase, descriptive commit subjects, for example `customer khata credit ledger and order cancellation`. Follow that pattern and describe the behavior changed. Pull requests should explain the user-visible or data impact, list validation performed, and include screenshots for UI changes. Call out changes to `data/db.json` or tax and coupon settings explicitly.

## Configuration and Data Safety

Review `config.js` before changing shop details, GST slabs, coupons, or the admin key. Do not add real credentials to source control. Changes to `data/db.json` affect local business records, so avoid using it for fixtures or temporary experiments.

Additional Rules
1. Never push to git always ask me before pushing 
   2. Always go through architecture before answering me