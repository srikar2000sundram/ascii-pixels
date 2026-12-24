# Code tour

Every file, and where to change things. There is no build step: edit a file, save it, and refresh the page.

## The folders

```text
ASCII-PIXELS
├── README.md              start here
├── LICENSE                what others may do with the code
├── docs/                  these explanations
├── public/                the app itself
│   ├── index.html         the app's page
│   ├── view.html          the page that opens private links
│   ├── join.html          the page where friends add words
│   ├── css/
│   │   ├── style.css      how the app looks
│   │   └── fonts.css      which font files to load
│   ├── js/
│   │   ├── engine.js      draws the letters (the heart)
│   │   ├── app.js         buttons, photos, sound, design, live preview
│   │   ├── export.js      video, photo, poster, website, links
│   │   ├── page.js        the page people receive
│   │   ├── view.js        opens both kinds of link
│   │   ├── join.js        sends a friend's words
│   │   └── sample.js      the balloon picture shown at first
│   ├── vendor/            written by others: mp4-muxer, and person.js, which finds the person
│   └── assets/            fonts and their licences
├── netlify/               the small server part
│   ├── lib/server.mjs     all of its rules: short links, friends' words, clean-up
│   ├── lib/blobs.mjs      connects it to Netlify's storage
│   └── functions/         tells Netlify when to run it
├── tools/
│   ├── dev-server.mjs     runs everything on your own computer
│   └── person/            how person.js was made
├── package.json           names the one package the server part needs
├── netlify.toml           settings for Netlify
├── vercel.json            settings for Vercel
└── .github/workflows/     publishing to GitHub Pages, started by hand
```

## Where do I change…

| I want to change | Go to |
| --- | --- |
| Text on the page | `public/index.html` |
| Colours of the page | the line starting `:root` in `public/css/style.css` |
| The colours offered for a part | `data-options` next to its `data-colour` in `index.html` |
| What a design can hold, and its limits | `FIELDS` and `COLORS` in `engine.js` |
| The mixes behind **Surprise me** | `MOODS` in `app.js` |
| The occasions and their words | `OCCASIONS` in `app.js` |
| Lettering choices | `LETTERING` in `engine.js`, with the font in `css/fonts.css` |
| Where a slider starts | the third number of its line in `FIELDS` |
| Speed and length | `OPEN`, `ARRIVED` and `LEAVE` at the top of `engine.js`, and `plan` near its end |
| How letters fly | `LETTERS` in `engine.js` |
| Picture shapes (Square, Story…) | `SHAPES` in `app.js` |
| The first screen people tap | `style` and `markup` in `page.js` |
| Video quality | `bitrate` in `codec`, in `export.js` |
| The first picture | the image in `sample.js` |
| How long short links last | the list with `30 days` in `app.js`, and the same numbers in `server.mjs` |
| Size limits for uploads | `server.mjs` |

### Try it: add a pink letter colour

1. Open `public/index.html` and find `data-colour="color"`.
2. In the same line, change `#5dffa0 Green` to `#5dffa0 Green|#ff7ab8 Pink`.
3. Refresh the page and open **Design**. The new button is there, and it works in every download.

### Try it: add a slider

1. In `engine.js`, add a line to `FIELDS`: a name, then lowest, highest and usual value.
2. In `index.html`, copy a line with `class="slide"` and put your name in `data-field`.
3. Use `look.yourname` in `render`. Undo, Reset, links and downloads already know about it.

## The engine's main functions

| Function | What it does |
| --- | --- |
| `makeWords` | Draws the typed words on a sheet and remembers where each letter is |
| `clean` | Turns any list of numbers and colours into a safe design |
| `makeMessage` | Draws the closing message in even lines |
| `findFocus` | Guesses where the face is |
| `compose` | Decides how much room the picture and the message get |
| `create` | Sets up a drawing surface and returns the functions below |
| `lay` (inside `create`) | Gives every letter its place |
| `render` (inside `create`) | Draws one moment |
| `show` (inside `create`) | Draws one photo of a set, by calling `render` |
| `plan` | Says which photo is on screen at a given second, and how |

## Three rules that keep it working

1. **`makeEngine` in `engine.js` and `play` in `page.js` must not use anything defined outside themselves.** Their source is copied into the saved website, where the other files do not exist.
2. **Do not load anything from other websites.** The page's security rules block it, and it would weaken the privacy promise.
3. **If you change what a link contains, change both sides:** `describe`, `link` and `gift` in `export.js` write it, and `view.js` reads it. A new entry in `FIELDS` needs nothing more. Links that people have already sent must keep working.

## Check your change

1. Open `public/index.html`, choose a photo, type some words and press **Replay**.
2. Make a video, a photo and a website, and open all three.
3. Run `node tools/dev-server.mjs`, open the address it prints, and try both kinds of **Link** and **Ask friends for words**.
4. Open the browser's console (F12). It should show no red errors.
