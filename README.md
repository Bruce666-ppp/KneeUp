<!-- site-address:launch:start -->
## [**🚀 Launch KneeUp Interactive Website**](https://bruce666-ppp.github.io/KneeUp/)
<!-- site-address:launch:end -->

# KneeUp — Pneumatic Wearable & Interactive Showcase

KneeUp is a pneumatic knee wearable prototype that explores physical feedback for prolonged sitting and interactive movement training. It brings together muscle sensing, pneumatic actuation, wearable interaction design and a browser-based interactive showcase. The website includes 3D product exploration, simulated sensor feedback and training demonstrations.

This is a static HTML/CSS/ES-module website. No installation, build step, backend or API key is required for deployment. Three.js, Draco, Chart.js, MediaPipe runtime/model files and the original CAD GLB are included.

## Research V2

[Release and analysis package](https://github.com/Bruce666-ppp/KneeUp/releases/tag/research-v2.0.0) · [Study results](https://bruce666-ppp.github.io/KneeUp/lab/research.html#results) · [Delivery index](research/phase-05/ARCHIVE.md)

研究版提供 36 次运动试验回放、三个算法对照、12 个场景、受试者层面统计区间及中英文说明。详见[研究审计](research/phase-05/AUDIT.md)。

## Pages

| Entry | Contents |
| --- | --- |
| `index.html` | Project showcase, embedded apps and 3D, 13-slide deck, pipeline, English media and QR |
| `apps.html` | Patient, Coach, AI Dashboard, Assist Level, Training Game entry and Body Map |
| `3d.html` | Product, wearing relationship, procedural internal anatomy and heat-map modes |
| `demo.html#demo` | Full original training game and simulated/camera demo |
| `meniscus/index.html` | On-device pose demo, local video input and simulated secondary channel |

## Data and hardware

The web sensor demonstration uses **simulated data**. Real-time Arduino-to-website integration is **not implemented or validated**. BLE, Web Serial and M5 code are experimental interfaces, not evidence of a connected prototype. Camera pose estimation is a separate on-device input option; camera and microphone features require permission and supporting browser APIs.

Calculations, thresholds, scenario keys, storage namespaces, JSON schemas, simulated streams, game logic, CSS, vendor code, firmware and the CAD model are preserved. English speech commands map to the original parser's actions. Localisation does not establish clinical efficacy or hardware validation.

## GitHub Pages

Destination: [Bruce666-ppp/KneeUp](https://github.com/Bruce666-ppp/KneeUp).

The active GitHub Actions workflow in [.github/workflows/dual-pages.yml](.github/workflows/dual-pages.yml) publishes main at the root and the preserved research-v2 branch under /research-v2/. Keep Pages configured for GitHub Actions. The research-v2.0.0 release tag is separate from that legacy branch.

`site.config.json` defines the official public URL. The checked-in website QR, visitor link, sharing metadata, presentation links and launch link are generated from it. After an address change, run `npm ci`, `npm run build`, and `npm test`, then commit the generated files with the config change. GitHub Pages serves those static files from `main`; it needs no npm build step.

For browser uploads, unzip the archive first. Uploading the ZIP itself does not publish its contents. GitHub's uploader accepts up to 100 files per batch and 25 MiB per file; preserve the folder tree when batching. See the official [upload guide](https://docs.github.com/en/repositories/working-with-files/managing-files/adding-a-file-to-a-repository) and [Pages source guide](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site).

## Local preview and tests

Serve this directory over HTTP; `file://` commonly blocks modules/models. For example, run `python -m http.server 8080` here and open `http://localhost:8080/`.

```sh
npm ci
npm test
```

Original internal test labels/comments are retained. See `docs/ENGLISH-LOCALISATION.md` and the JSON media manifests for scope, source hashes and editing provenance.

## Attribution

Complete current-site source: [KINGKAZMAX/kneeup-web](https://github.com/KINGKAZMAX/kneeup-web), commit `f505cf1378a072ddf6635b1be62a7798506d83e2`. The separately supplied [reference repository](https://github.com/KINGKAZMAX/kneeup-aix-origin-2026-vital) contains earlier project materials; its application differs from the current static showcase.

The project owner states that the author authorised copying and modification. Original project, design and third-party credits are retained; no new licence is asserted for upstream assets. No changes were submitted to either KINGKAZMAX repository.

## Research updates

[Research Lab](https://bruce666-ppp.github.io/KneeUp/lab/research.html) · [Revised English manuscript](research/phase-04/Manuscript_EN.md) · [Reproduce Phase 04](research/phase-04/README.md) · [Progress](research/PROGRESS.md)

The dashboard separates 12 participants' recorded motion from simulated confidence and virtual pressure. V1 changed in all 36 trials. Both gated models abstained on motion alone. Nominal simulated inputs produced higher variation in V2 than V1 Common. No hardware or clinical effectiveness was evaluated in this analysis.
