# ASCII Pixels

**Your words fly in and become your photo.**

Choose a photo. Type a name, a message or a line from a song. Thousands of tiny letters fly across the screen, each one lands in its own place, and together they become the photo.

**Try it now: [eloquent-cranachan-d716b5.netlify.app](https://eloquent-cranachan-d716b5.netlify.app)**

![The words scattered, then flying in, then forming a picture of a hot-air balloon](docs/images/flight.jpg)

## Use it in five steps

1. Open the site and press **Choose a photo**. A close-up of one face works best.
2. Type your words under **Build it from your words**. Any language works.
3. If you like, add a **message at the end** and a **song**.
4. Press **Replay** to watch it again.
5. Choose a download at the bottom.

![The app: the picture on the left, the controls on the right](docs/images/app.jpg)

## What you can download

| Button | What you get | Good for |
| --- | --- | --- |
| **Video** | A 13 second MP4, with your song | WhatsApp, Instagram, anywhere |
| **Photo** | A PNG of the finished picture | Sharing, wallpapers |
| **Website** | One `index.html` file with everything inside it | Giving someone their own web page |
| **Poster** | A large JPEG, up to A2 at 300 dots an inch (A3 on phones) | Printing |
| **Link** | A long web address with the picture inside it | Sending without a file. It has no music |

## Is my photo private?

Yes. Your photo, words and song are never uploaded. Everything is made by the browser on your own device, and there is no server and no database behind the app.

The **Link** button is the one to think about. The picture is hidden inside the address itself, so anyone who has the link can see it. The same is true of a **Website** once you put it online.

## Run it on your computer

There is nothing to install.

1. On this page press the green **Code** button, then **Download ZIP**.
2. Unzip it.
3. Double-click `public/index.html`.

That is all. The **Link** button is the only part that needs the app to be online. To try links on your own computer, run `npx serve public` (this needs [Node.js](https://nodejs.org)) and open the address it prints.

## Put your own copy online

Only the `public` folder goes online. Pick one:

- **Netlify:** open [app.netlify.com/drop](https://app.netlify.com/drop) and drag the `public` folder onto the page.
- **Vercel:** open [vercel.com/drop](https://vercel.com/drop) and drag the `public` folder onto the page.
- **GitHub Pages:** in your repository choose **Settings → Pages → Source → GitHub Actions**. Then open the **Actions** tab, choose **Publish to GitHub Pages** and press **Run workflow**.

## How does it work?

In one breath: the app looks at how bright each part of your photo is, lays your words across it in lines, colours each letter from the photo underneath, and then animates every letter from far away to its place.

| Read this | If you want |
| --- | --- |
| [Architecture](docs/ARCHITECTURE.md) | The pictures: what the parts are and how they connect |
| [High-level design](docs/HLD.md) | The whole design on one page, with diagrams: what it must do, how, and why it was built this way |
| [Code tour](docs/CODE-TOUR.md) | To change something: every file explained, with a "where do I change…" list |

## Which browsers?

It needs a recent browser with WebGL 2, which means current Chrome, Edge, Safari or Firefox. It has been tested in Chrome on Windows, at desktop and phone screen sizes. Safari, Firefox and real phones have not been tested yet.

## If something goes wrong

| What you see | What to do |
| --- | --- |
| "This browser cannot draw the letters" | Update the browser, or turn on hardware acceleration in its settings |
| "This browser cannot open HEIC photos" | Save the iPhone photo as JPG first |
| The face is hard to recognise | Use a closer photo, or move **Zoom** and **Letters** to the right under **Fine-tune** |
| The name misses the face | Click the face in the picture |
| "This link is incomplete" | An app cut the long link short. Send it another way, or send the video |
| The website has no sound at first | Browsers only allow sound after a tap. Press **Open** or **Sound on** |

## Credits

- [mp4-muxer](https://github.com/Vanilagy/mp4-muxer) (MIT) puts the video file together.
- Typefaces, all under the SIL Open Font License: [Archivo](https://github.com/Omnibus-Type/Archivo), [Caveat](https://github.com/googlefonts/caveat), [Courier Prime](https://github.com/quoteunquoteapps/CourierPrime) and [Playfair Display](https://github.com/clauseggers/Playfair-Display).

Their licences are next to the files, in `public/vendor` and `public/assets`.

## Licence

[MIT](LICENSE). You may use, change and share this code, even in paid products, as long as you keep the copyright notice. The typefaces and mp4-muxer keep their own licences.
