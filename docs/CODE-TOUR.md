# Code tour

Every file, and where to change things. There is no build step: edit a file, save it, and refresh the page.

## The folders

```text
ASCII-PIXELS
├── README.md              start here
├── LICENSE                what others may do with the code
├── docs/                  these explanations
├── public/                the app: the only folder that goes online
│   ├── index.html         the app's page
│   ├── view.html          the page that opens shared links
│   ├── css/
│   │   ├── style.css      how the app looks
│   │   └── fonts.css      which font files to load
│   ├── js/
│   │   ├── engine.js      draws the letters (the heart)
│   │   ├── app.js         buttons, photo, song, live preview
│   │   ├── export.js      video, photo, poster, website, link
│   │   ├── page.js        the page people receive
│   │   ├── view.js        unpacks a shared link
│   │   └── sample.js      the balloon picture shown at first
│   ├── vendor/            mp4-muxer, written by others
│   └── assets/            fonts and their licences
├── netlify.toml           settings for Netlify
├── vercel.json            settings for Vercel
└── .github/workflows/     publishing to GitHub Pages, started by hand
```

## Where do I change…

| I want to change | Go to |
| --- | --- |
| Text on the page | `public/index.html` |
| Colours of the page | the line starting `:root` in `public/css/style.css` |
| Letter colours (Photo, White, Gold, Green) | `INKS` in `engine.js` |
| Lettering choices | `LETTERING` in `engine.js`, with the font in `css/fonts.css` |
| Starting position of the sliders | `START` in `engine.js` |
| Speed and length | `LOOP`, `OPEN`, `ARRIVED` and `LEAVE` at the top of `engine.js` |
| How letters fly | `LETTERS` in `engine.js` |
| Picture shapes (Square, Story…) | `SHAPES` in `app.js` |
| The first screen people tap | `style` and `markup` in `page.js` |
| Video quality | `bitrate` in `codec`, in `export.js` |
| The first picture | the image in `sample.js` |

### Try it: add a pink letter colour

1. Open `public/js/engine.js` and find `const INKS`.
2. Add this line just above the `Green` line, with the comma at its end: `{ name: 'Pink', color: '#ff7ab8', chips: ['#ff7ab8'] },`
3. Refresh `public/index.html`. The new button is there, and it works in every download.

## The engine's main functions

| Function | What it does |
| --- | --- |
| `makeWords` | Draws the typed words on a sheet and remembers where each letter is |
| `makeMessage` | Draws the closing message in even lines |
| `findFocus` | Guesses where the face is |
| `compose` | Decides how much room the picture and the message get |
| `create` | Sets up a drawing surface and returns the functions below |
| `lay` (inside `create`) | Gives every letter its place |
| `render` (inside `create`) | Draws one moment |
| `moment` | Says what the video shows at a given second |

## Three rules that keep it working

1. **`makeEngine` in `engine.js` and `play` in `page.js` must not use anything defined outside themselves.** Their source is copied into the saved website, where the other files do not exist.
2. **Do not load anything from other websites.** The page's security rules block it, and it would weaken the privacy promise.
3. **If you change what a link contains, change both sides:** `link` in `export.js` writes it, and `view.js` reads it. Raise the version number `v` in both, or old links may open wrongly.

## Check your change

1. Open `public/index.html`, choose a photo, type some words and press **Replay**.
2. Make a video, a photo and a website, and open all three.
3. Run `npx serve public` and try **Link**.
4. Open the browser's console (F12). It should show no red errors.
