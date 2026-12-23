# Tailwind is now pre-compiled (7 Dec 2026)

The website used the Tailwind **CDN** script. That is a ~350 KB JavaScript compiler that ran inside every visitor's browser before the page could show anything. It was the biggest reason the site felt slow on phones.

Now `style-tailwind.css` (about 8 KB) is built once and loaded like any other stylesheet. The look is the same.

## When you need to rebuild
Only if you add a **new Tailwind class** (for example `md:grid-cols-4`) to `index.html` or a `script-*.js` file and it does not show up. On your computer, in the project folder:

```
npx tailwindcss@3 -c tailwind.config.js -i tailwind-input.css -o style-tailwind.css --minify
```
Then upload/push `style-tailwind.css`. (Needs Node.js. Normal custom CSS in `style*.css` never needs this.)

## Go back to the CDN (if something ever looks wrong)
In `index.html` replace the line `<link rel="stylesheet" href="style-tailwind.css?v=...">` with
```
<script src="https://cdn.tailwindcss.com"></script>
<script src="script-tailwind-config.js"></script>
```
