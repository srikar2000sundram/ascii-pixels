# High-level design

What ASCII Pixels must do, how it does it, and why these choices were made. For step-by-step diagrams of the video and the shared link, see [Architecture](ARCHITECTURE.md).

## 1. The goal

Anyone can turn a photo into an animation in which their own words fly in and build the picture, and can keep or share the result. They should not need an account, an installation or any technical knowledge.

### It must

- accept a photo by button, drag and drop, or paste
- build the photo from typed words in any language, or from keyboard characters when nothing is typed
- allow different words on the face, a closing message and a song
- produce a video, a photo, a print file, a website and a link
- keep photos, words and songs on the visitor's device
- run as plain files on any web host, with no build step

### It does not

- store anything, or have accounts, a server or a database
- edit photos beyond cropping, brightness and contrast
- put music in shared links

## 2. The system at a glance

Read it from top to bottom. Everything inside the large box runs on the visitor's own device.

```mermaid
flowchart TD
    U(["Visitor"]) -->|"photo, words, message, song"| UI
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
    OUT --> FILES(["Video, Photo, Poster, Website, Link"])
```

| Part | Its one job |
| --- | --- |
| Part 1: Screen and controls | Takes what the visitor chooses and shows the live preview |
| Part 2: Drawing engine | Draws any moment of the animation |
| Part 3: Download maker | Turns moments into files |
| Part 4: Page people receive | Plays the animation for someone who opens a website or link |

## 3. The main idea

There is one engine and it can draw any moment of the animation on request: "show me second 4.2". The preview asks for the current moment 60 times a second. The video asks for 390 moments in order. The photo and poster ask for one finished moment. Nothing is drawn by a second, slightly different piece of code.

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

### Preparing the words

1. Each word is drawn once, as a whole, onto a hidden sheet. Drawing whole words keeps joined scripts such as Hindi and Arabic joined.
2. The sheet is turned into a *distance field*: every dot stores how far it is from the edge of a letter. This keeps letters sharp at poster size, and lets strokes grow thicker in bright areas and thinner in dark ones.

With nothing typed, the engine compares each small patch of the photo with the shapes of 95 keyboard characters and picks the closest one.

### Giving letters their seats

The words are repeated in lines across the picture. Around the face, whole words of the second text are used instead. Letters that would fall on near-black areas are left out.

### Flying

The graphics chip moves all letters at once. Each letter's position is calculated from the time alone: it starts far away, sweeps round in one of six streams and slows into its seat. The part that matters most is filled first.

### The video's timeline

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
| Video | 390 moments, compressed with the browser's own encoder (WebCodecs) and packed by mp4-muxer. Older browsers record the animation live |
| Poster | One finished moment drawn in tiles and joined, because it is larger than a graphics chip draws comfortably in one go |
| Website | One HTML file with the photo, the drawn words, up to 90 seconds of the song and a copy of the engine inside it |
| Link | A photo shrunk to a few kilobytes, plus the words and settings, written into the address after `#` |

## 5. Decisions and their price

| Decision | Why | What it costs |
| --- | --- | --- |
| No server | Private, free to run, nothing to maintain | Links are long, because the picture has to be inside them |
| No framework or build step | The files you read are the files that run | Fewer ready-made parts |
| Drawing on the graphics chip (WebGL 2) | Tens of thousands of letters move smoothly | Very old browsers cannot run it, and are told so |
| The saved website contains drawn words, not fonts | Any language looks right on any device | The words cannot be edited in the saved file |
| One engine for everything | Preview and downloads always match | `engine.js` is a dense file |

## 6. Privacy and safety

- **Nothing can be sent.** Each page has a Content Security Policy with `connect-src 'none'`, and only scripts that come with the site may run.
- **Links are not trusted.** `view.js` limits every number and text length it reads from a link, and shows text as text, never as code.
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
| No AAC sound encoder | The video uses Opus sound, and the website carries the original song file |
| Not enough memory for a poster | A smaller poster is made |
| The visitor prefers reduced motion | The finished picture is shown at once |

## 8. Limits and ideas

- Songs must be under 15 minutes, because the whole song is held in memory while choosing where it starts.
- Emoji inside the picture become single-colour shapes. In the closing message they keep their colours.
- Tested in Chrome on Windows only. Safari, Firefox and real phones come next.
- Short links would need photos to be stored on a server, with running costs and a way to delete them.
- Several photos, one after another, would be the next large feature.

## 9. Words used here

| Word | Meaning |
| --- | --- |
| WebGL | The browser's way of drawing with the graphics chip |
| Shader | A small program that runs on the graphics chip |
| Atlas | One sheet holding all the drawn words |
| Distance field | A picture that stores distance from an edge instead of colour, so shapes stay sharp when enlarged |
| Encoder | The part that compresses pictures or sound |
| Muxer | The part that packs pictures and sound into one video file |
| Content Security Policy | Rules a page gives the browser about what it may load and send |
