# High-level design

What ASCII Pixels must do, how it does it, and why these choices were made. For step-by-step diagrams of the video and the shared link, see [Architecture](ARCHITECTURE.md).

## 1. The goal

Anyone can turn a photo into an animation in which their own words fly in and build the picture, and can keep or share the result. They should not need an account, an installation or any technical knowledge.

### It must

- accept a photo by button, drag and drop, or paste
- build the photo from typed words in any language, or from keyboard characters when nothing is typed
- hold up to six photos, one after another, with a closing message and a song or a recorded voice
- let the visitor design every part, and see each change at once
- let friends add words from their own devices
- produce a video, a photo, a print file, a website and a link
- keep everything on the visitor's device, unless they ask for a short link or for words from friends
- run as plain files on any web host, with no build step. Only short links and friends' words need the small server part

### It does not

- have accounts
- edit photos beyond cropping, brightness and contrast
- put songs in shared links, so the site never hands out other people's music

## 2. The system at a glance

Read it from top to bottom. Everything inside the large box runs on the visitor's own device. The dotted arrows happen only when the visitor presses the button for them.

```mermaid
flowchart TD
    U(["Visitor"]) -->|"photos, words, message,<br/>sound, design"| UI
    HOST["Web host<br/>only hands over the app's files"] -.->|"files"| DEVICE
    subgraph DEVICE["The visitor's browser"]
        UI["Part 1<br/>Screen and controls<br/>index.html, app.js"]
        ENG["Part 2<br/>Drawing engine<br/>engine.js"]
        OUT["Part 3<br/>Download maker<br/>export.js"]
        PAGE["Part 4<br/>Page people receive<br/>page.js, view.html, view.js"]
        GPU["Graphics chip<br/>WebGL 2"]
        COD["Browser's video and sound encoders<br/>WebCodecs"]
        UI -->|"draw this moment"| ENG
        UI -->|"make a file"| OUT
        OUT -->|"draw this moment"| ENG
        OUT -->|"compress"| COD
        OUT -->|"put inside a website"| PAGE
        PAGE -->|"draw this moment"| ENG
        ENG --> GPU
    end
    OUT --> FILES(["Video, Photo, Poster,<br/>Website, Private link"])
    OUT -.->|"only for a short link"| SRV["Part 5<br/>Small server part<br/>netlify/"]
    FR(["Friends"]) -.->|"one line each"| SRV
    SRV <-.-> ST[("Storage<br/>deleted after its date")]
```

| Part | Its one job |
| --- | --- |
| Part 1: Screen and controls | Takes what the visitor chooses and shows the live preview |
| Part 2: Drawing engine | Draws any moment of the animation |
| Part 3: Download maker | Turns moments into files |
| Part 4: Page people receive | Plays the animation for someone who opens a website or link |
| Part 5: Small server part | Keeps short links and friends' words until their date. The app works without it |

## 3. The main idea

There is one engine and it can draw any moment of the animation on request: "show me second 4.2". The preview asks for the current moment 60 times a second. The video asks for 30 moments for every second, in order. The photo and poster ask for one finished moment. Nothing is drawn by a second, slightly different piece of code.

## 4. How each part works

```mermaid
flowchart LR
    P["Photo"] --> P1["Shrink it and<br/>measure brightness"] --> P2["Find the face"] --> SEAT
    W["Words"] --> W1["Draw each word<br/>once"] --> W2["Store the distance<br/>to each letter's edge"] --> SEAT
    SEAT["Give every letter<br/>its place"] --> FLY["Work out where each<br/>letter is right now"] --> COL["Colour it from<br/>the photo"] --> PIC["One finished<br/>moment"]
```

### Preparing the photo

1. The photo is shrunk to at most 2560 pixels on its long side.
2. Its darkest and brightest levels are measured, so dull photos can be stretched to full contrast.
3. `findFocus` guesses the part that matters most: it looks for skin tones and detail, with a lean towards the middle. A click on the picture corrects the guess.

### Finding the person

When the visitor ticks **Make the person stand out**, a small ready-made model marks which parts of the photo are a person. It runs in the browser and is loaded only then, about 360 KB. The person gets the normal, small letters. Everything behind gets larger, dimmer ones.

### Preparing the words

1. Each word is drawn once, as a whole, onto a hidden sheet. Drawing whole words keeps joined scripts such as Hindi and Arabic joined.
2. The sheet is turned into a *distance field*: every dot stores how far it is from the edge of a letter. This keeps letters sharp at poster size, and lets strokes grow thicker in bright areas and thinner in dark ones.

With nothing typed, the engine compares each small patch of the photo with the shapes of 95 keyboard characters and picks the closest one.

### Giving letters their seats

The words are repeated in lines across the picture. Around the face, whole words of the second text are used instead. Letters that would fall on near-black areas are left out.

### Flying

The graphics chip moves all letters at once. Each letter's position is calculated from the time alone: it starts far away, sweeps round in one of six streams and slows into its seat. The part that matters most is filled first.

In the other opening, **From one word**, the letters are already home. A camera starts so close that one word fills the screen, then pulls back until the whole picture is visible.

### The design

Everything a visitor can change is one short list of numbers and colours, called the *look*. Every control changes one entry, and the engine draws whatever the look says. That is why a design also appears in the video, the poster and the links.

```mermaid
flowchart LR
    C["A control<br/>in the Design tab"] --> L["The look<br/>numbers and colours"]
    L --> E["Engine"]
    E --> P["Preview"]
    E --> D["Downloads"]
    L --> K["Links and<br/>saved websites"]
    L --> U["Undo<br/>remembers old looks"]
```

On a light background the brightness is turned round: dark parts of the photo get the thick strokes, as ink does on paper.

### The video's timeline

This is one photo at normal speed. More photos, another speed or a longer voice message change the times.

```mermaid
flowchart LR
    A["0 to 1.1 s<br/>Finished picture"] --> B["1.1 to 3.0 s<br/>Words fly apart"] --> C["3.0 to 8.6 s<br/>Words build the picture"] --> D["8.8 to 10.2 s<br/>Message appears"] --> E["10.2 to 13 s<br/>Everything holds"]
    E -->|"loops"| A
```

| Seconds | What is on screen |
| --- | --- |
| 0 to 1.1 | The finished picture, so the preview image in chat apps is not black |
| 1.1 to 3.0 | The words fly apart |
| 3.0 to 8.6 | The words fly in and build the picture |
| 8.8 to 10.2 | The closing message appears |
| 10.2 to 13 | Everything holds, then it loops back to the start |

### The downloads

| Download | How it is made |
| --- | --- |
| Photo | One finished moment, up to 2160 pixels on the short side |
| Video | 30 moments a second, compressed with the browser's own encoder (WebCodecs) and packed by mp4-muxer. Older browsers record the animation live |
| Poster | One finished moment drawn in tiles and joined, because it is larger than a graphics chip draws comfortably in one go |
| Website | One HTML file with the photo, the drawn words, up to 90 seconds of the sound and a copy of the engine inside it |
| Private link | A photo shrunk to a few kilobytes, plus the words and the look, written into the address after `#` |
| Short link | The photos, words, look and recorded voice, stored by the server part, with a preview picture for chat apps |

### Short links and friends' words

```mermaid
flowchart TD
    A["Visitor makes a short link<br/>or an invitation"] --> B["Server checks sizes<br/>and that files are really<br/>pictures or sound"]
    B --> C["It is stored under<br/>a random name"]
    C --> D["Visitor's browser keeps<br/>a secret key"]
    C --> E{"What happens next?"}
    E -->|"the date passes"| F["A daily clean-up<br/>removes it"]
    E -->|"someone presses Report"| H["It is hidden from everyone<br/>until its date"]
    E -->|"the visitor presses Delete"| G["The key is checked<br/>and it is removed"]
```

## 5. Decisions and their price

| Decision | Why | What it costs |
| --- | --- | --- |
| The server part is small and optional | The app stays private and works on any host | Two kinds of link to explain |
| One report hides a picture at once | Harm stops without anyone having to watch the site | Someone with the link can hide a picture as a joke. The maker can make a new link |
| No accounts: a secret key in the browser proves who made a link | Nothing to sign up for, no passwords to protect | If the browser's data is cleared, a link can no longer be deleted by hand. It still ends on its date |
| Finding the person happens on the device | The photo is not uploaded for it | About 360 KB to load, the first time it is used |
| No framework or build step | The files you read are the files that run | Fewer ready-made parts |
| Drawing on the graphics chip (WebGL 2) | Tens of thousands of letters move smoothly | Very old browsers cannot run it, and are told so |
| The saved website contains drawn words, not fonts | Any language looks right on any device | The words cannot be edited in the saved file |
| One engine for everything | Preview and downloads always match | `engine.js` is a dense file |

## 6. Privacy and safety

- **Data can only go to the site itself.** Each page has a Content Security Policy. The app may contact its own site and nowhere else (`connect-src 'self'`), and does so only to ask whether the server part exists, and for short links and friends' words. The page for private links may contact nobody (`connect-src 'none'`). Only scripts that come from the site's own address may run. On free plans Netlify adds a small badge script of its own there.
- **Links are not trusted.** `clean` in `engine.js` and `view.js` limit every number, colour and text length read from a link, and text is shown as text, never as code.
- **Uploads are not trusted.** The server part accepts at most 5.5 MB, recognises pictures and sound by how the file begins, and limits how often one address can ask.
- **Names cannot be guessed.** A short link has 16 random characters. Only a scrambled form of the delete key is stored.
- **Cut-off links are noticed.** The link stores the size of its photo, so a shortened link gives a clear message.
- **Limits.** Anyone with a link or a published website can see what is in it. A web host may also add its own script to pages; Netlify does this on its free plan.

## 7. When something fails

The app checks what the browser can do and always tries a simpler way before giving up.

```mermaid
flowchart TD
    S["Visitor presses Video"] --> Q1{"Can the browser<br/>compress video itself?"}
    Q1 -->|"yes"| V1["Make it picture by picture<br/>best quality"]
    Q1 -->|"no, or it fails"| Q2{"Can it record<br/>the screen drawing?"}
    Q2 -->|"yes"| V2["Play the animation once<br/>and record it"]
    Q2 -->|"no"| V3["Explain it, and offer<br/>photo and website instead"]
```

| Problem | What happens |
| --- | --- |
| No WebGL 2 | The app explains it. A received page shows the plain photo |
| Slow device | Fewer pixels are drawn, and the movement stays the same |
| No video encoder | The animation is recorded live |
| No server part, or it does not answer | The buttons that need it are hidden, and **Link** makes a private link |
| The person cannot be found | The app says so and leaves the picture as it was |
| No AAC sound encoder | The video uses Opus sound, and the website carries the original song file |
| Not enough memory for a poster | A smaller poster is made |
| The visitor prefers reduced motion | The finished picture is shown at once |

## 8. If you run your own copy

With the server part, your site stores photos, voices and words from people you do not know. Before many people use it:

- **Reports work by themselves.** Every short link has a **Report** button. One report hides the picture from everyone at once, and it is deleted on its normal date. You do not have to do anything, but you are not sent a message either.
- **Look at the reports now and then.** In Netlify, open the project's **Blobs** and the store `gifts`. Each report is an entry named `report/ABC`, with the reason. If a report was a joke, delete that entry and the picture is back.
- **Know how to remove something yourself.** In the same place, a link that ends in `/g/ABC` is stored as `gift/ABC` and `preview/ABC`. Delete both.
- **Check the privacy rules where you live,** and say on the page who runs the site.
- **Watch the usage.** Storage and traffic count towards your Netlify plan.

To avoid all of this, publish only the `public` folder. Then nothing is stored.

## 9. Limits and ideas

- Songs must be under 15 minutes, because the whole song is held in memory while choosing where it starts.
- Emoji inside the picture become single-colour shapes. In the closing message they keep their colours.
- Tested in Chrome on Windows only. Safari, Firefox and real phones come next. The server part has been tested on Netlify.
- Videos with several photos are large: about 57 MB for three.
- An invitation holds 60 lines, and a picture uses the first 1,600 characters of all words together.
- Ideas: an email when something is reported, smaller videos, printed posters by post.

## 10. Words used here

| Word | Meaning |
| --- | --- |
| Look | The list of numbers and colours that describes a design |
| Server part | A small program that runs at the web host instead of on the visitor's device |
| WebGL | The browser's way of drawing with the graphics chip |
| Shader | A small program that runs on the graphics chip |
| Atlas | One sheet holding all the drawn words |
| Distance field | A picture that stores distance from an edge instead of colour, so shapes stay sharp when enlarged |
| Encoder | The part that compresses pictures or sound |
| Muxer | The part that packs pictures and sound into one video file |
| Content Security Policy | Rules a page gives the browser about what it may load and send |
