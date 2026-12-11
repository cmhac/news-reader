# Install News reader on your own devices

Spec 031. These are private builds for Chris's own Mac, PC, Android devices and iPhone, with no app store. They use the dev environment (the dev Supabase project) until phase 4. Each build is named `News-reader-<version>-<commit>-…`, so you can always tell which one you have.

Where builds come from:

- **Dev channel** (push a tag like `v0.3.0-dev.1` on `main`: `git tag v0.3.0-dev.1 && git push origin v0.3.0-dev.1`): a pre-release at [Releases](https://github.com/cmhac/news-reader/releases) with all three files, pointing at dev. Use it to try a build before a full release. Raise the last number for each new dev build.
- **Full release** (push a plain tag like `v0.3.0` on `main`): a normal release with all three files. Only these tags start the prod deploy steps, which stay skipped until prod exists (phase 4); until then the builds still use the dev settings.
- Both kinds of tag also run the iOS simulator check, the only place it runs besides **Run workflow** under [Actions › Native iOS](https://github.com/cmhac/news-reader/actions/workflows/native-ios-scheduled.yml). The release title shows the channel, for example `News reader 0.3.0-dev.1 (dev)`.
- **Build by hand** (any branch): [Actions › Device builds › Run workflow](https://github.com/cmhac/news-reader/actions/workflows/device-builds.yml). When it finishes, the files are under **Artifacts** at the bottom of the run page (kept 14 days; GitHub delivers each as a zip with the file inside).

The repository is private, so sign in to GitHub in the browser you download with, including on your phone.

## One-time setup (your hands)

- [ ] **Android signing key** (once, about 3 minutes, on your Mac). Without it every APK is signed with a one-off key, named `-not-updatable`, and you must uninstall before installing the next one.
  1. `keytool -genkeypair -v -storetype PKCS12 -keystore newsreader.p12 -alias newsreader -keyalg RSA -keysize 2048 -validity 10000` (choose a password; the name questions can be anything).
  2. `base64 -i newsreader.p12 | pbcopy`, then add it as the secret **ANDROID_KEYSTORE_BASE64** at [Settings › Secrets › Actions](https://github.com/cmhac/news-reader/settings/secrets/actions).
  3. Add the password as **ANDROID_KEYSTORE_PASSWORD** on the same page.
  4. Keep `newsreader.p12` and its password somewhere safe (a password manager). If it is lost, the next APK needs one uninstall.
- [ ] **iPhone tools on your Mac** (only for the iPhone):
  1. Install **Xcode** from the Mac App Store (a large download), open it once and let it install the iOS platform.
  2. Xcode › Settings › Accounts › **+** › Apple ID: sign in. It appears as "(Personal Team)".
  3. Node 24 and pnpm: `brew install node@24`, then `echo 'export PATH="/opt/homebrew/opt/node@24/bin:$PATH"' >> ~/.zshrc`, open a new terminal, and run `corepack enable`.
  4. `git clone https://github.com/cmhac/news-reader.git && cd news-reader && pnpm install`.
  5. Create `apps/client/.env.device` (git ignores it) with two lines: `VITE_SUPABASE_URL=https://qsbqhqliqrcvonscupyd.supabase.co` and `VITE_SUPABASE_PUBLISHABLE_KEY=<key>`, copying the **publishable** key from [the dev project's API keys](https://supabase.com/dashboard/project/qsbqhqliqrcvonscupyd/settings/api-keys).
  6. On the iPhone (iOS 16 or later): Settings › Privacy & Security › **Developer Mode** › on. The phone restarts; confirm Turn On.
- [ ] **USB installs to Android** (optional): `brew install --cask android-platform-tools`, and on the phone Settings › About phone › tap Build number 7 times, then Settings › System › Developer options › **USB debugging** on.

## Mac

1. Download `News-reader-…-mac-universal.dmg` (works on Apple silicon and Intel Macs).
2. Open the disk image and drag **News reader** to Applications.
3. Open News reader from Applications. macOS says it cannot verify the app; click **Done** (not Move to Trash).
4. Open System Settings › Privacy & Security, scroll down to "News reader was blocked…", click **Open Anyway**, then enter your password. Apple only shows this button for about an hour after step 3; if it is gone, repeat step 3.
5. The app opens on the sign-in page. From now on it opens normally.

**Update**: quit News reader, drag the new version to Applications and choose Replace. If macOS blocks it again, repeat steps 3 and 4. You stay signed in.

**Which version?** News reader menu › About News reader shows the version, with the commit in parentheses.

If macOS ever says the app is "damaged", the download was altered; download it again. (Builds are ad-hoc signed so Apple silicon accepts them; they are not notarized.)

## Windows

1. Download `News-reader-…-windows-x64-setup.exe` and open it.
2. Windows shows "Windows protected your PC". Click **More info**, then **Run anyway**. (If there is no Run anyway: right-click the file › Properties › tick **Unblock** › OK, and open it again.)
3. It installs for your user only (no admin prompt), adds News reader to the Start menu and opens it.

**Update**: run the newer installer the same way; it replaces the old version and keeps your sign-in. Each new version shows the SmartScreen screen once.

**Which version?** Help › About News reader.

## Android (phone and e-ink tablet)

**From the phone's browser**

1. On the phone, open the release page (signed in to GitHub) and tap `News-reader-…-android.apk`.
2. When Android asks, allow your browser to install unknown apps (Settings › Apps › Special app access › Install unknown apps › your browser › Allow), then go back.
3. Tap **Install**, then **Open**.

**Over USB** (from your Mac, with USB debugging on): `adb install -r ~/Downloads/News-reader-…-android.apk` (accept the prompt on the phone the first time).

**Update**: install the newer APK the same way; Android updates in place and you stay signed in. If Android says the app conflicts with an existing package, one of the two was a `-not-updatable` build: uninstall News reader, then install.

**Which version?** Long-press the News reader icon › App info: the version shows as `<version> (<commit>)`.

## iPhone (built on your Mac, free Apple ID)

A free Apple ID signs apps for 7 days. After that the app stops opening until you repeat "Install or reinstall". Apple allows up to 3 such apps per device.

**Install or reinstall** (about 5 minutes):

1. Plug the iPhone into the Mac with a cable and unlock it; tap **Trust** if asked.
2. In the repository: `git pull && pnpm install && pnpm native:ios:device`. It builds the app with the dev settings and opens Xcode.
3. First time only: in Xcode click **App** in the left column › Signing & Capabilities › Team › your **(Personal Team)**. If Xcode says the bundle identifier is taken, change it to something unique such as `io.chrishacker.newsreader.chris` (do not commit that change).
4. At the top of the Xcode window choose your iPhone as the run destination, then press **Run** (▶).
5. First time only: if the iPhone says "Untrusted Developer", open Settings › General › VPN & Device Management › your Apple ID › **Trust**, then open News reader.

**Which version?** The build you made from the commit you pulled (`git log -1 --oneline`).

## Check-off list

- [ ] Mac: opens, signs in, survives an update.
- [ ] Windows: installs, signs in, survives an update.
- [ ] Android phone: installs from the browser, signs in, updates in place.
- [ ] Android e-ink device: installs and signs in.
- [ ] iPhone: installs from Xcode, signs in, reinstalls after 7 days.
