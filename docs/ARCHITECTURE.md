# Architecture

How the parts fit together, in pictures. No coding knowledge is needed for the first two.

## 1. The whole thing

Everything happens inside the visitor's browser. The web host only hands over the files, like a shop that sells you a camera and never sees your photos.

```mermaid
flowchart LR
    H["Web host<br/>(Netlify)"] -- "sends the app's files, once" --> B
    subgraph B["The visitor's own device"]
        direction LR
        I["Photo<br/>Words<br/>Message<br/>Song"] --> A["ASCII Pixels<br/>in the browser"]
        A --> O["Video<br/>Photo<br/>Poster<br/>Website<br/>Link"]
    end
```

There is no arrow going back to the host. The page carries a rule (`connect-src 'none'`) that tells the browser to refuse any attempt by its code to send data.

## 2. From photo to picture made of words

Think of a stadium crowd holding up coloured cards. Each person (letter) knows their seat and their colour. Here, they also run in from outside.

```mermaid
flowchart TD
    P["You choose a photo"] --> L["Measure it<br/>How bright is each part?<br/>Where is the face?"]
    W["You type words"] --> S["Draw each word once<br/>and note where its letters are"]
    L --> Lay["Give every letter a seat<br/>line by line across the photo"]
    S --> Lay
    Lay --> F["Animate<br/>letters fly from far away to their seats"]
    F --> C["Colour<br/>each letter takes the photo's colour at its seat"]
    C --> D["The picture on screen"]
```

## 3. The files

An arrow means "uses".

```mermaid
flowchart TD
    subgraph pages["Pages people open"]
        IX["index.html<br/>the app"]
        VW["view.html<br/>opens a shared link"]
    end
    IX --> APP["app.js<br/>buttons, photo, song, preview"]
    VW --> VJ["view.js<br/>unpacks the link"]
    APP --> EN["engine.js<br/>draws the letters"]
    APP --> EX["export.js<br/>makes the downloads"]
    APP --> SA["sample.js<br/>the balloon picture"]
    EX --> EN
    EX --> PG["page.js<br/>the page people receive"]
    EX --> MX["mp4-muxer.js<br/>packs the video file"]
    VJ --> EN
    VJ --> PG
```

`engine.js` is the heart. It draws the preview, the video, the photo, the poster, the saved website and the shared link, so they all look the same.

## 4. What happens when you press Video

```mermaid
sequenceDiagram
    actor You
    participant App as app.js
    participant Ex as export.js
    participant En as engine.js
    participant Mx as mp4-muxer.js
    You->>App: press Video
    App->>En: make a second, hidden drawing surface
    App->>Ex: make a video of this scene
    opt a song was added
        Ex->>Mx: add 13 seconds of sound
    end
    loop 390 pictures (13 seconds, 30 each second)
        Ex->>En: draw this moment
        En-->>Ex: finished picture
        Ex->>Mx: add the compressed picture
    end
    Mx-->>Ex: one MP4 file
    Ex-->>App: the file
    App-->>You: saved to your downloads
```

If the browser cannot compress video this way, `export.js` plays the animation once and records it instead.

## 5. What happens with a shared link

```mermaid
sequenceDiagram
    actor Sender
    actor Friend
    participant Host as Web host
    participant View as view.html on the friend's device
    Sender->>Sender: Link packs a small photo and the words<br/>into the address, after a hash sign
    Sender->>Friend: sends the address
    Friend->>Host: asks for view.html, without the packed part
    Host-->>View: the empty page
    View->>View: unpacks the photo and words from the address
    Friend->>View: taps Open
    View-->>Friend: the words fly in
```

Browsers never send the part after `#` to the server. That is why links work without storing anybody's photo.

## Next

[High-level design](HLD.md) explains why it was built this way. [Code tour](CODE-TOUR.md) shows where to change things.
