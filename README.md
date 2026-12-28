# ZMK Studio

Initial work on the ZMK Studio UI.

## This fork

For the [ReThink keyboards](https://github.com/Ziemniaczenka/rethink-zmk-config), on top of upstream's `main`:

- Labels on every key: [zmk-studio#180](https://github.com/zmkfirmware/zmk-studio/pull/180) by idesignstuff, with PC names for the modifiers and sizes that fit the key.
- Mod-morphs: the key names the modifiers that change it, the panel below lists what each one does (`src/keyboard/mod-morph.ts`). Needs ReThink's firmware; with any other it works as upstream.
- A Settings page for keyboards that describe their settings (`src/settings/`, messages in `src/settings/proto/`), over cormoran's custom subsystems (`src/rpc/custom-subsystem.ts`). The page has nothing of a keyboard's in it; how a setting travels is only in `settings-rpc.ts`. Save, Discard and Undo are for the keymap and the settings together.
- A Diagnostics page (`src/diagnostics/`), built the same way: the keyboard words what it shows and names the tests it can run.
- `client/`: a copy of [zmk-studio-ts-client](https://github.com/zmkfirmware/zmk-studio-ts-client) 0.0.18 (MIT) whose messages have the ReThink fields. The npm package stays a dependency for the two libraries it brings.

- Its own name and icon, so it isn't taken for the official one, and no link to upstream's download page (`download.html` isn't built).
- `.github/workflows/pages.yml` in place of upstream's workflows, which need ZMK's secrets: a push to `rethink` builds and publishes to GitHub Pages. In the repository's settings, `rethink` has to be the default branch and Pages' source "GitHub Actions".

Run it with `npm ci`, then `npm run dev`. `npm run build` writes `dist/`, which works from any folder of a web server (HTTPS, or Web Serial is off).

After a change to `client/proto/*.proto` (keep it equal to the firmware's `patches/modules/msgs/zmk-studio-messages`) or `src/settings/proto/settings.proto` (the firmware's `proto/rethink/settings.proto`; likewise `src/diagnostics/proto/diag.proto`), generate the `.ts` files again with ts-proto 1.181 and the options `env=browser,useOptionals=messages`.
