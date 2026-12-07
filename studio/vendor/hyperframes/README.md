# Vendored HyperFrames

Unedited copies of `@hyperframes/*@0.10.15` from npm (HeyGen, Apache-2.0), unpacked from the registry tarballs. Each
package keeps its own `LICENSE`. Nothing in this folder is ever edited: our code lives in `studio/film/`.

| package | tarball sha256 |
|---|---|
| core | 515e3c76d29dc7cb6e218173c15ff3044c824097a097b38458df692fa277d66d |
| lint | f1f8949788ea94cf0fe14aac8504aecc01f0214e0ec0ab8434f28331cf710a49 |
| parsers | 434ddf1854e1d27db9240c19fad6b42ec887e3b670bd3ff8519198efc6bb054f |
| player | 0d320eaef1a9aa25b3d78aa0e5cb22b4d92e6967c370a2dfac96158746d131ed |
| sdk | 174e574c388a9cadd7afc9bf14d2d05332950fb0ea5bba0bc6432c4edc6f2e16 |
| shader-transitions | f6beb44ab2dfb3e89d7577af68ac9e6f6d9f01a82cedb0c333eced19fa36f538 |
| share | d164b4e2c07233dcfd53cc7e6deae81039e28ce6db5c40b103e15b601675c2a5 |
| studio | 4c2edf6d0843634b901708d289c1caadb5393d637677aa00d0c404b2183e1228 |
| studio-server | d60ef9bcf7cfdc3c4a0f17077b786cf1cf010b74d8c67810428624053fba560b |

`studio` is the prebuilt app (`dist/`), served as is. `core`, `lint`, `parsers`, `share` and `studio-server` run in our
server; `studio/package.json` lists them as npm workspaces, so `@hyperframes/*` resolves here and their third-party
dependencies install at the versions they pin. `player`, `sdk` and `shader-transitions` are bundled inside the app and
are kept only so the set matches the release.

## Upgrade

```sh
node studio/vendor/fetch.mjs 0.10.16 --check   # what differs from what is vendored (writes nothing)
node studio/vendor/fetch.mjs 0.10.16           # download, unpack, print the new sha256 values
(cd studio && npm install)                     # refresh studio/package-lock.json
```

Paste the new sha256 values and version above, then run `node --test test/unit/studio-film.test.mjs`.
