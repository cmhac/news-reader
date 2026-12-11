# Quickstart: Images banner when a sender's images are hidden

Prerequisites: `corepack enable && pnpm install`; in cloud threads `PW_CHROMIUM_PATH=/opt/pw-browsers/chromium`.

1. `pnpm dev:web`, open `http://localhost:5173/feed/letter/demo-letter-1` (demo data, images hidden).
   - Expect: under the bar, the banner "Remote images and trackers are hidden until you load them." with Load images and Always for this sender; no images button in the bar.
2. Click Load images. Expect: pictures load, the banner goes, the bar shows "Images loaded for this newsletter" (button), whose menu offers Always for this sender.
3. Open `demo-letter-2` (sender always loads). Expect: no banner; images button "Images always load from …"; its menu Stop brings the banner back.
4. Resize to 390 × 844. Expect: one compact row "Images hidden." + Load images + Always, at most 57 px tall including its line; at 320 × 568 the two buttons wrap together, nothing cut.
5. Add `?mode=dark` and `?mode=eink`: ink only, no accent; true black in dark.
6. Automated: `pnpm --filter @news-reader/ui test`, `pnpm --filter client test`, `pnpm exec playwright test apps/client/tests/ui/letter.spec.ts` (from `apps/client`), `pnpm gate snug`.
7. Phone apps (by hand, on a device build): tap an "Image hidden" box. Expect: focus moves to the banner's Load images; nothing loads by itself.
