# Haatbox demo store

A demo online marketplace with **Sahay**, an AI shopping assistant. It is a prototype: every product, brand, seller and review is invented, and no payment is taken.

## What it shows

- **Storefront:** search by text or voice, filters, product pages (sellers, offers, specifications, bundles, comparison, reviews), wishlist, cart, sample checkout, account and support.
- **Sahay, specific product:** "I want a pop-up toaster" leads to a few questions, then picks, comparison, feature explanations and review summaries.
- **Sahay, broad need:** "I am setting up a new kitchen" leads to a full item list, a checklist, then shopping item by item or all at once.

## Run it

There is nothing to install or build. Open `index.html` in a browser, or serve the folder:

```sh
npm start        # needs Python 3, then open http://localhost:8000
```

Voice search needs a browser with speech recognition, and works most reliably over https or localhost.

## Files

| File | What it holds |
| --- | --- |
| `index.html` | Page structure and styles |
| `catalog.js` | Products, categories, specifications, room checklists, sample reviews |
| `art.js` | Product illustrations, drawn as SVG |
| `app.js` | Search, pages, cart, account, voice input |
| `assistant.js` | Sahay: questions, matching, checklists, live AI |
| `tests/` | Catalogue checks |

## Live AI and guided mode

- **Guided mode** works everywhere. Questions and recommendations follow the rules in `assistant.js`.
- **Live AI** works only when the page runs as a Claude artifact with the `sample` capability. On any other host the page falls back to guided mode.

To use live AI on your own host, add a small server that calls an AI provider and use it in `handle()` in `assistant.js`. Keep the API key on the server, never in these files, because visitors can read them.

## Change the catalogue

Add a row to a category in `catalog.js`:

```
brand|model|price|MRP|colour|rating|spec values separated by ~|matching use numbers
```

Use a colour listed in `HUES` in `art.js`. A new category also needs a drawing in `DRAW`. Then run the tests.

## Test

```sh
npm test         # needs Node.js 20 or newer, no packages to install
```

## Data

The cart, addresses and chat are saved in the visitor's own browser. The page loads its fonts from Google Fonts.
