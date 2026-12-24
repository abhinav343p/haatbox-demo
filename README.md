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
| `prompt.js` | Sahay's instructions for Claude |
| `api/chat.js` | Server function that calls Claude on Vercel |
| `vercel.json` | Vercel settings for that function |
| `tests/` | Catalogue and server function checks |

## Live AI and guided mode

- **Guided mode** works everywhere. Questions and recommendations follow the rules in `assistant.js`.
- **Live AI on Vercel:** `api/chat.js` is a server function that sends the shopper's message to Claude. The browser never sees the API key. It is off until you add a key.
- **Live AI as a Claude artifact:** the page uses the artifact's built-in Claude access instead.

If live AI is off or fails, Sahay switches to guided mode for that message. The chat header shows which mode is on.

### Turn on live AI on Vercel

1. Create an API key in the [Claude Console](https://console.anthropic.com/) and set a monthly spend limit there.
2. In your Vercel project, open **Settings > Environment Variables** and add `ANTHROPIC_API_KEY` with the key as its value.
3. Redeploy. The chat header then reads "Live AI, powered by Claude".

Never put the key in these files or commit it: anyone can read files the site serves.

Optional settings, as more environment variables:

| Variable | Default | What it does |
| --- | --- | --- |
| `ANTHROPIC_MODEL` | `claude-sonnet-5-6` | Which Claude model writes Sahay's replies |
| `SAHAY_RATE_LIMIT` | `15` | Messages per minute allowed from one visitor |

The visitor limit is best effort, so the Console spend limit is your real cap. The browser sends only the message and a little chat state. The function writes Sahay's instructions itself, so the endpoint can't be used for other prompts. To try it on your computer, run `vercel dev`.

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
