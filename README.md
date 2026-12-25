# Owe You One

A playful, vintage-style IOU promissory slip for phones, tablets, and desktop browsers. Write a small, real promise (or pick a gentle daily preset), stamp your faint personal seal, share via a URL hash, and let your recipient slide along the dotted line to tear off the claim stub — revealing **Redeem anytime** on the reverse with a crisp paper-tear sound and high-resolution PNG export.

- Live app: https://peterkuo.github.io/owe-you-one/
- Public directory: https://peterkuo.github.io/webApps/

## Features

- **Gentle, pressure-free presets**: six everyday templates such as a phone-free dinner, an impromptu walk, going first with an honest apology, a weekend family meal, remote-control rights for the night, or a favorite drink.
- **Personal seal stamping**: pick a 1–2 character seal mark (square or round), press to stamp with subtle angle jitter and muted vermilion ink texture.
- **Tear-off claim stub**: recipients drag the perforation handle (or use arrow keys / Enter / Space) to tear along the dotted line with synthesized Web Audio paper sounds, flipping the stub to reveal **Redeem anytime** and saving the torn timestamp locally.
- **PNG keepsake export**: render a crisp 2× vintage receipt and serrated claim stub directly on an HTML5 Canvas with zero external fonts or servers.
- **Zero-upload privacy**: every voucher field lives strictly inside the URL fragment (`#v=...`). Nothing is sent to a backend or included in page-view analytics.

## Page views

On the official site, [GoatCounter](https://www.goatcounter.com/help/privacy) counts online page visits under the fixed path `/owe-you-one/`. The request uses a fixed title and a random cache buster. It excludes URL parameters, fragments (`#v=...`), user input, and actions. Local previews, offline launches, and downloaded HTML files skip counting.

## Updates and offline use

Browser tabs check for a new release each time you open or reload the page. An installed app keeps a separate copy; open **? → Check for updates and install** inside the installed app to upgrade it. If you have an unsaved draft or preview open, the update applies the next time you reopen the app. Both modes work offline using their last complete cached copy.

With the page focused, press **Ctrl+S** / **⌘S** or use **? → Download offline HTML** to save a standalone single-file copy that stays on that exact release even when online.

- **iPhone / iPad**: open the live site in Safari, tap **Share** → **Add to Home Screen** → **Add**.
- **Android**: open the live site in Chrome, tap the **⋮** menu, and choose **Install** or **Add to Home screen**.

## Languages

Automatic mode uses the browser’s primary language, falling back to English if unsupported. Includes full UI and preset translations for 18 languages (`en`, `zh-TW`, `zh-CN`, `ja`, `ko`, `es`, `pt`, `fr`, `de`, `it`, `ru`, `tr`, `ar` RTL, `hi`, `bn`, `id`, `vi`, `th`). Only your language preference, sound preference, and torn-stub timestamps are saved locally in your browser.

## Version history

Open **?** and expand **Version history** while online to inspect or download older fixed releases in isolated tabs. Unsafe or unverified releases can be excluded via `tools/blocked-versions.json`.

## Limitations

- Because voucher contents are encoded inside the URL fragment, very long links or opening `offline.html` directly over `file://` may be less convenient for cross-device sharing; use the live HTTPS URL when sending links to others.
- Torn timestamps are stored solely in the recipient’s own browser (`localStorage`), not synced between devices.
- Sound effects use Web Audio API synthesized noise and respect device mute switches and the in-app **?** sound toggle. No silent background audio loops are used.

## Development

Use Node.js 22.15+ or 24+ and Git. Run from the project root:

```sh
node tools/icons.mjs
node tools/prepare-preview.mjs
node --test tools/verify.mjs
node tools/preview.mjs
```

Open [http://127.0.0.1:4173/](http://127.0.0.1:4173/) to preview locally. Fill all 18 display names in `tools/directory-names.json` before publishing. On a clean `main` branch after authorization, run `node tools/publish.mjs` (or from the sibling `webapp-kit`, `node tools/publish-app.mjs owe-you-one --publish --auto-queue`).

## Author and license

I write under the pen name TaiOne, which sounds like Taiwan. If these little tools make your day a bit easier, I hope they’ll bring Taiwan a little closer to your heart.

[MIT License](LICENSE) · [Handoff](docs/HANDOFF.md)
