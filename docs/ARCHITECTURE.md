# Architecture

How the parts fit together, in pictures. No coding knowledge is needed for the first two.

## 1. The whole thing

Almost everything happens inside the visitor's browser. The web host hands over the files, like a shop that sells you a camera and never sees your photos.

```mermaid
flowchart LR
    H["Web host<br/>(Netlify)"] -- "sends the app's files, once" --> B
    subgraph B["The visitor's own device"]
        direction LR
        I["Photos<br/>Words<br/>Message<br/>Sound<br/>Design"] --> A["ASCII Pixels<br/>in the browser"]
        A --> O["Video<br/>Photo<br/>Poster<br/>Website<br/>Private link"]
    end
    A -. "only when you press<br/>Make a short link" .-> K["Small server part<br/>keeps it until its date"]
    F["Friends' phones"] -. "one line of words each" .-> K
```

The dotted arrows are the only times anything leaves the device, and each needs a press of a button. A rule in the page (`connect-src 'self'`) tells the browser to refuse any attempt to send data to another site.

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
        VW["view.html<br/>opens a private link"]
        G["/g/…<br/>opens a short link"]
        JN["join.html<br/>friends add words"]
    end
    IX --> APP["app.js<br/>buttons, photos, sound,<br/>design, preview"]
    VW --> VJ["view.js<br/>unpacks the link"]
    G --> VJ
    JN --> JJ["join.js"]
    APP --> EN["engine.js<br/>draws the letters"]
    APP --> EX["export.js<br/>makes the downloads"]
    APP -.->|"only when needed"| PF["person.js<br/>finds the person"]
    EX --> EN
    EX --> PG["page.js<br/>the page people receive"]
    EX --> MX["mp4-muxer.js<br/>packs the video file"]
    VJ --> EN
    VJ --> PG
    APP -.-> SV["netlify/<br/>small server part"]
    VJ -.-> SV
    JJ --> SV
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
    opt a song or voice was added
        Ex->>Mx: add the sound
    end
    loop 30 pictures for each second (390 for one photo)
        Ex->>En: draw this moment
        En-->>Ex: finished picture
        Ex->>Mx: add the compressed picture
    end
    Mx-->>Ex: one MP4 file
    Ex-->>App: the file
    App-->>You: saved to your downloads
```

If the browser cannot compress video this way, `export.js` plays the animation once and records it instead.

## 5. What happens with a private link

```mermaid
sequenceDiagram
    actor Sender
    actor Friend
    participant Host as Web host
    participant View as view.html on the friend's device
    Sender->>Sender: the app packs a small photo and the words<br/>into the address, after a hash sign
    Sender->>Friend: sends the address
    Friend->>Host: asks for view.html, without the packed part
    Host-->>View: the empty page
    View->>View: unpacks the photo and words from the address
    Friend->>View: taps Open
    View-->>Friend: the words fly in
```

Browsers never send the part after `#` to the server. That is why private links work without storing anybody's photo.

## 6. What happens with a short link

```mermaid
sequenceDiagram
    actor Sender
    actor Friend
    participant Srv as Server part
    participant Store as Storage
    Sender->>Srv: photos, words, design, preview picture
    Srv->>Srv: checks sizes and file types
    Srv->>Store: keeps them until the chosen date
    Srv-->>Sender: a short address and a secret delete key
    Sender->>Friend: sends the address
    Friend->>Srv: opens it
    Srv-->>Friend: the page, then the picture
    opt anyone presses Report
        Friend->>Srv: the reason
        Srv->>Store: marks it as hidden, for everyone
    end
    opt the sender presses Delete
        Sender->>Srv: the secret key
        Srv->>Store: removes everything
    end
```

## 7. How friends add words

```mermaid
sequenceDiagram
    actor You
    participant Srv as Server part
    actor Friends
    You->>Srv: make an invitation for Maya
    Srv-->>You: an invitation link and a secret key
    You->>Friends: send the link
    Friends->>Srv: one line each
    You->>Srv: any new words? (with the secret key)
    Srv-->>You: all the lines
    You->>You: the words build the picture
```

Friends cannot read each other's lines. Only the browser with the secret key can, and it can remove a line or delete everything.

## Next

[High-level design](HLD.md) explains why it was built this way. [Code tour](CODE-TOUR.md) shows where to change things.
