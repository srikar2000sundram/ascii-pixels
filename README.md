# ASCII Pixels

**Your words fly in and become your photo.**

Choose a photo. Type a name, a message or a line from a song. Thousands of tiny letters fly across the screen, each one lands in its own place, and together they become the photo.

**Try it now: [eloquent-cranachan-d716b5.netlify.app](https://eloquent-cranachan-d716b5.netlify.app)** (updated by hand, so it can be a step behind this page)

![The words scattered, then flying in, then forming a picture of a hot-air balloon](docs/images/flight.jpg)

## Use it in five steps

1. Type a name under **Who is it for?** and choose an occasion. The words fill themselves in, and you can change them.
2. Press **Choose a photo**. A close-up of one face works best.
3. If you like, add more photos, a **message at the end**, and a **song** or your **voice**.
4. Open the **Design** tab to change how it looks, or press **Surprise me**.
5. Choose a download at the bottom.

![The app: the picture on the left, the controls on the right](docs/images/app.jpg)

## Design every part

Open the **Design** tab and choose a part. The picture changes while you move the controls. **Undo** goes back a step and **Reset** starts the design again.

| Part | What you can change |
| --- | --- |
| **Letters** | Lettering, colour, how many, thickness, shimmer, brightness, capitals |
| **Person** | Make the person stand out from what is behind them, with their own colours |
| **Background** | Any colour, how much of the photo shows through, space around the picture |
| **Movement** | Words fly in, or the camera pulls back from one word. Direction, curve, speed, drift |
| **Message** | Place, colour, lettering, size |
| **First screen** | What people read first, and the button they tap |
| **Frame** | Shape and zoom |

![The Design tab, with a light background](docs/images/design.jpg)

## Ask friends for words

Press **Ask friends for words** and send one link to everyone. Each person adds a line, and all their words build the picture. This needs a site with the small server part (see [below](#put-your-own-copy-online)).

## What you can download

| Button | What you get | Good for |
| --- | --- | --- |
| **Video** | An MP4 with your song or voice. 13 seconds for one photo, longer for more | WhatsApp, Instagram, anywhere |
| **Photo** | A PNG of the finished picture | Sharing, wallpapers |
| **Website** | One `index.html` file with everything inside it | Giving someone their own web page |
| **Poster** | A large JPEG, up to A2 at 300 dots an inch (A3 on phones) | Printing |
| **Link** | A short link or a private link, explained below | Sending without a file |

### The two kinds of link

| | Short link | Private link |
| --- | --- | --- |
| Length | Short | Very long, so some chat apps may cut it |
| Shows a picture in chats | Yes | No |
| Holds | Up to six photos, words, your recorded voice | One photo and the words |
| Where the picture is | Stored on the site for 30 days, 90 days or a year. You can delete it sooner | Inside the link itself. Nothing is stored |
| Songs | Not included | Not included |

If the site has no server part, **Link** makes a private link.

## Is my photo private?

Your photo, words and sound stay on your own device. The browser makes everything there, including finding the person in the photo. There are two exceptions, and both happen only when you press their button:

- **Short link** stores your photos, words and recorded voice on the site until the date you choose, or until you delete them. The delete button is under **Link**, in the same browser that made the link. Anyone who opens the link can press **Report**, which hides it from everyone at once.
- **Ask friends for words** stores the name and your friends' lines for 30 days, or until you delete them. Your photo is not stored.

Anyone who has a link can see what is in it, whichever kind it is. The same is true of a **Website** once you put it online.

## Run it on your computer

There is nothing to install.

1. On this page press the green **Code** button, then **Download ZIP**.
2. Unzip it.
3. Double-click `public/index.html`.

That is all. Only **Link** and **Ask friends for words** need more. To try those on your own computer, install [Node.js](https://nodejs.org), open a terminal in the project folder, run `node tools/dev-server.mjs` and open the address it prints. What you store that way goes in a folder named `.data`, which you can delete.

## Put your own copy online

**With everything, on Netlify.** Short links and friends' words need a small server part, which Netlify runs for you:

1. Copy this repository to your own GitHub account with the **Fork** button.
2. On Netlify choose **Add new project → Import an existing project → GitHub** and pick your copy.
3. Press **Deploy**. The settings are already in `netlify.toml`.

Your site will then hold other people's photos and words, so you are responsible for them. Read [what that means](docs/HLD.md#8-if-you-run-your-own-copy) first.

**Without short links and friends' words.** Everything else works, and nothing is ever stored. Only the `public` folder goes online:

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

It needs a recent browser with WebGL 2, which means current Chrome, Edge, Safari or Firefox. It has been tested in Chrome on Windows, at desktop and phone screen sizes. Safari, Firefox and real phones have not been tested yet, and neither has the server part on Netlify itself: it has been tested with the local server.

## If something goes wrong

| What you see | What to do |
| --- | --- |
| "This browser cannot draw the letters" | Update the browser, or turn on hardware acceleration in its settings |
| "This browser cannot open HEIC photos" | Save the iPhone photo as JPG first |
| The face is hard to recognise | Use a closer photo, or under **Design** tick **Make the person stand out**, or raise **How many** and **Zoom** |
| The name misses the face | Click the face in the picture |
| "This link is incomplete" | An app cut the private link short. Make a short link, or send the video |
| "This picture is no longer here" | The short link has ended, or its maker deleted it |
| "This picture was reported and is hidden" | Someone pressed **Report** on it. Whoever runs the site can [show it again](docs/HLD.md#8-if-you-run-your-own-copy) |
| There is no **Ask friends for words** button | This copy of the site has no server part |
| "The microphone is not available" | Allow the microphone for this site in the browser |
| The website has no sound at first | Browsers only allow sound after a tap. Press **Open** or **Sound on** |

## Credits

- [mp4-muxer](https://github.com/Vanilagy/mp4-muxer) (MIT) puts the video file together.
- [TensorFlow.js](https://github.com/tensorflow/tfjs) and the MediaPipe Selfie Segmentation model, both by Google (Apache 2.0), find the person in the photo.
- [@netlify/blobs](https://github.com/netlify/primitives) (MIT) stores short links and friends' words.
- Typefaces, all under the SIL Open Font License: [Archivo](https://github.com/Omnibus-Type/Archivo), [Caveat](https://github.com/googlefonts/caveat), [Courier Prime](https://github.com/quoteunquoteapps/CourierPrime) and [Playfair Display](https://github.com/clauseggers/Playfair-Display).

Their licences are next to the files, in `public/vendor` and `public/assets`.

## Licence

[MIT](LICENSE). You may use, change and share this code, even in paid products, as long as you keep the copyright notice. The typefaces, mp4-muxer, TensorFlow.js and the MediaPipe model keep their own licences.
