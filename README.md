# Yincan Hong · Volcano Island

Open [index.html](index.html) in a browser to explore the island, play the game and view the original prints offline. New posts use the separate Plog service.

## Around the island

- [About me](index.html#about) includes [Education](index.html#education). Tap the mountain for an eruption, press and hold for a larger burst, or drag to turn the island. Tap the moon for night and select **Scorpio** to reveal a constellation.
- [Hobbies](index.html#hobbies) is a ring of seven objects. Swipe or press the arrow keys to turn it. Select the front object to find its photograph. The [KUN collectible](index.html#hobbies/kun) links to the [concert photo](index.html#plog/kun).
- [Plog](index.html#plog) has a moving film strip, a grid and a full-size viewer. Swipe or use the arrow keys. Escape closes the viewer.

## Sharing photos

Choose **Yincan** or **[Guests](index.html#plog/guests)**, select **New post**, pick media and enter the password for that album. Add a caption and an optional guest name. Only the owner can remove an upload. The original prints stay in the project.

- Choose a photo, GIF or animated WebP. The film strip and grid show small covers. Open a print to see the full image or animation.
- To post a Live Photo, select the still and motion clip together or add the clip after selecting a still. On iPhone, **Save as Video** in Photos also works. Supported Android Motion Photos with an embedded MP4 open directly. Tap **Live** in the viewer to play. Playback depends on browser codec support.
- Each post can contain up to 20 MB. The picker accepts clips up to 15 seconds. The site renders still photos at up to 3840 pixels on the long side. Original animations and videos may retain location metadata.
- [plog.js](js/plog.js) prepares the cover and connects to the upload service. The local preview uses only its loopback server, with a separate database. Opening the static checkout alone doesn't connect to the public album.

## Volcano Run

Select Kuromi on her ledge or **Play Volcano Run**. The camera shifts and the course rises out of the water. The first movement starts the run.

Use the arrow keys or A and D to move. Press Space, W or the up arrow to jump and press again for a second jump. On touchscreens, hold a direction with one finger and tap Jump with the other. Watch the landing marks for rocks, pass the flags to set checkpoints and collect up to 17 cakes. P pauses, and Escape or **Home** takes you back to the island.

Finishing a run leaves a flag and cake on the island and adds a print to Plog. The print is a local capture of the game's canvases. The page never accesses the device camera. The latest finish, best score and nighttime preference stay in the browser when local storage is available.

## Sound

The first tap starts the music, tide and effects. The waveform button on the homepage and in the game shares one mute setting. The site remembers that choice when local storage is available. Returning to the tab resumes playback when the browser allows it. Tap again if the browser requires a new gesture.

## Edit the site

- [index.html](index.html) contains the biography, schools and inline avatar. [style.css](style.css), [plog.css](plog.css) and [game.css](game.css) handle the layout, typography and controls.
- [album.js](js/album.js) contains the hobbies and 10 prints. The last number on each hobby picks a photo, starting at zero. To use a personal photo, add the file in [images](images) and replace the corresponding entry in the pictures list with a title, caption, alternative text and file path. Update its matching thumbnail in the thumbs list if it has one.

```js
['An evening walk', 'Just before the tide turned.', 'Moon over the pier', 'images/walk.jpg'],
```

The viewer preserves each photograph’s aspect ratio. The [photography series](index.html#plog/photography) starts with three personal photos followed by a concert still. The other six entries are illustrations.

The [KUN figurine](images/kun.webp) is a new cartoon with a light sign, made with Imagegen using the concert still and a facial reference from [Cai Xukun in 2018](https://commons.wikimedia.org/wiki/File:Cai_Xukun_in_2018.jpg) by Rosethron丨蔡徐坤, cropped by Masdggg, licensed under [CC BY 2.5](https://creativecommons.org/licenses/by/2.5/).

## Rendering and controls

- [volcano.js](js/volcano.js) coordinates a single camera transition. [studio.js](js/studio.js), [island.js](js/island.js), [kuromi.js](js/kuromi.js) and [course.js](js/course.js) build the models from geometry. [illustrations.js](js/illustrations.js) paints water, sky, stars and erupting lava. [paper.js](js/paper.js) draws a simplified version for browsers without WebGL.
- [game.js](js/game.js) handles keyboard and touch input, collisions and the fixed simulation step. [app.js](js/app.js) handles navigation and preferences. [audio.js](js/audio.js) synthesizes the original 16-bar music loop, tide and effects locally.
- The runtime and fonts are bundled with their licenses for [Three.js 0.160.1](vendor/three-LICENSE.txt), [DM Sans](fonts/DMSans-OFL.txt), [Instrument Serif](fonts/Instrument-OFL.txt) and [Caveat](fonts/Caveat-OFL.txt).
