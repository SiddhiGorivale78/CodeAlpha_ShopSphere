# ShopSphere – Full Stack E-commerce Store (CodeAlpha Internship, Task 1)

**Stack:** HTML, CSS, JavaScript (frontend) · Node.js + Express.js (backend) · SQLite (database)

## Features
- Product listing with category filter, search and sorting
- Product details page with stock status and quantity selector
- Shopping cart (quantity update, remove, shipping calculation)
- User registration / login (bcrypt password hashing + JWT)
- Order processing: prices, shipping, totals and stock are validated on the server inside a DB transaction
- Order history page; database stores products, users and orders

## Run in VS Code
1. Install Node.js 18+ from nodejs.org
2. Extract the zip, open the folder in VS Code (File > Open Folder)
3. Open terminal (Ctrl + `) and run:
```
npm install
npm start
```
4. Open http://localhost:3000

The database (`shopsphere.db`) and 12 sample products are created automatically on first run.

## Project structure
```
server.js        Express API + SQLite database + seed data
public/index.html, style.css, app.js   Frontend (single-page, hash routing)
```
## API
`GET /api/products` · `GET /api/products/:id` · `POST /api/register` · `POST /api/login` · `POST /api/orders` (auth) · `GET /api/orders` (auth)

## CodeAlpha submission checklist
Repo name: `CodeAlpha_ShopSphere` · Post a video walkthrough on LinkedIn tagging @CodeAlpha · Submit via the form.
