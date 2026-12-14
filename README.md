# Yincan Hong · Volcano Island

Open [index.html](index.html) in a browser to explore the island, play the game and view the original prints offline. New posts use the separate Plog service.

## Around the island

- [About me](index.html#about) includes [Education](index.html#education). Tap the mountain for an eruption, press and hold for a larger burst, or drag to turn the island. Tap the moon for night and select **Scorpio** to reveal a constellation.
- [Hobbies](index.html#hobbies) is a ring of seven objects. Swipe or press the arrow keys to turn it. Select the front object to open the corresponding photograph, or the album if there’s no matching photo yet. The [KUN collectible](index.html#hobbies/kun) links to the [concert photo](index.html#plog/kun).
- [Plog](index.html#plog) has a moving film strip, a grid and a full-size viewer. Swipe or use the arrow keys. Escape closes the viewer.

## Sharing photos

Choose **Yincan** or **[Guests](index.html#plog/guests)**, select **New post**, pick media and enter the password for that album. Add a caption and an optional guest name. Only the owner can remove an upload. The original prints stay in the project.

- Choose a photo, GIF or animated WebP. The film strip and grid show small covers. Open a print to see the full image or animation.
- To post a Live Photo, select the still and motion clip together or add the clip after selecting a still. On iPhone, **Save as Video** in Photos also works. Supported Android Motion Photos with an embedded MP4 open directly. Tap **Live** in the viewer to play. Playback depends on browser codec support.
- Each post can contain up to 20 MB. The picker accepts clips up to 15 seconds. Still photos use up to 3072 pixels on the long side. For large transfers, the site also tries a 2400-pixel version and uses the smaller file. Original animations and videos may retain location metadata.
- If a transfer stalls, the site checks whether the post reached the album before retrying once. **Stop** interrupts the transfer and keeps the photo and caption in the open form. Use that same form to retry a post if its confirmation was lost.
- [plog.js](js/plog.js) prepares the cover and connects to the [Supabase album service](_plog/README.md). GitHub Pages serves the original prints and the website. Supabase stores new uploads, hearts and comments. The local preview uses only its loopback server, with a separate database. Opening the static checkout alone doesn't connect to the public album.

## Hearts and comments

Both albums use the same interaction controls. Tap a heart to add or remove your like. The count belongs to the print. The browser saves a random identifier so it can recognize its heart and guest avatar on the next visit.

A small clock on the heart means the change is waiting for a connection. With browser storage enabled, a pending like or unlike survives a reload. The page retries when reconnected or reopened. Each retry sends the last choice for that photo, so a lost reply cannot count the same like twice.

Select the comment bubble or open a print to join its conversation. Choose **Guest** or **Yincan** and enter the corresponding password before sending. The viewer forgets the verification when you close it, switch identities or select **Lock**. Guest comments from this browser appear on the right when using the guest identity. Other guests sharing the password remain separate. Yincan can remove comments from either album. A guest can remove their own messages.

The [conversation code](js/conversation.js) reads counts with the album and opens one thread at a time. The six original photos, the portrait and each uploaded post have separate threads. Local game finish prints share a Volcano Run conversation. The game capture stays on the device.

## Volcano Run

Select Kuromi on her ledge or **Play Volcano Run**. The camera shifts and the course rises out of the water. The first movement starts the run.

Use the arrow keys or A and D to move. Press Space, W or the up arrow to jump and press again for a second jump. On touchscreens, hold a direction with one finger and tap Jump with the other. Watch the landing marks for rocks, pass the flags to set checkpoints and collect up to 17 cakes. P pauses, and Escape or **Home** takes you back to the island.

Finishing a run leaves a flag and cake on the island and adds a print to Plog. The print is a local capture of the game's canvases. The page never accesses the device camera. The latest finish, best score and nighttime preference stay in the browser when local storage is available.

## Sound

The first tap starts the music, tide and effects. The waveform button on the homepage and in the game shares one mute setting. The site remembers that choice when local storage is available. Returning to the tab resumes playback when the browser allows it. Tap again if the browser requires a new gesture.

## Edit the site

- [index.html](index.html) contains the biography, schools and inline avatar. [style.css](style.css), [plog.css](plog.css), [conversation.css](conversation.css) and [game.css](game.css) handle the layout, typography and controls.
- [album.js](js/album.js) contains the hobbies, a portrait and six photos. Each photo’s first number is its permanent ID suffix, independent of its position in the album. Leave the retired illustration IDs 4, 7, 8 and 9 unused to preserve older conversations. The final number on a hobby links to its photo.

```js
[5, 'Matcha hour', 'Even the table matches my matcha.', 'Iced matcha', 'images/iced-matcha.jpg', 'images/iced-matcha-thumb.webp'],
```

The viewer preserves each photograph’s aspect ratio. The [photography series](index.html#plog/photography) starts with three personal photos followed by a concert still. Two café photos show [iced matcha](index.html#plog/matcha) and [a slice of cake with blueberries](index.html#plog/cake).

The [KUN figurine](images/kun.webp) is a new cartoon with a light sign, made with Imagegen using the concert still and a facial reference from [Cai Xukun in 2018](https://commons.wikimedia.org/wiki/File:Cai_Xukun_in_2018.jpg) by Rosethron丨蔡徐坤, cropped by Masdggg, licensed under [CC BY 2.5](https://creativecommons.org/licenses/by/2.5/).

## Rendering and controls

- [volcano.js](js/volcano.js) coordinates a single camera transition. [studio.js](js/studio.js), [island.js](js/island.js), [kuromi.js](js/kuromi.js) and [course.js](js/course.js) build the models from geometry. [illustrations.js](js/illustrations.js) paints water, sky, stars and erupting lava. [paper.js](js/paper.js) draws a simplified version for browsers without WebGL.
- [game.js](js/game.js) handles keyboard and touch input, collisions and the fixed simulation step. [app.js](js/app.js) handles navigation and preferences. [audio.js](js/audio.js) synthesizes the original 16-bar music loop, tide and effects locally.
- The runtime and fonts are bundled with their licenses for [Three.js 0.160.1](vendor/three-LICENSE.txt), [DM Sans](fonts/DMSans-OFL.txt), [Instrument Serif](fonts/Instrument-OFL.txt) and [Caveat](fonts/Caveat-OFL.txt).
