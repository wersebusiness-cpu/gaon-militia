# Gaon Militia — Multiplayer Hosting & Store Publishing Guide

## 1. Run Locally (PC + Mobile on Same Wi-Fi)
Double-click `start_game.bat` OR run in PowerShell/Terminal:
```bash
python server.py
```
Then open:
- **PC:** `http://localhost:8080`
- **Friends on same Wi-Fi (Phone/Laptop):** `http://<YOUR_LAN_IP>:8080` (printed automatically in terminal!)

Create a Room to get a 4-letter Room Code — friends enter that code and join live!

---

## 2. Important Note on Play Store & App Store Publishing
I **cannot** directly upload or publish apps to Google Play or Apple App Store from here because publishing requires:
1. **Your own paid developer accounts:**
   - **Google Play Console:** \$25 one-time fee
   - **Apple Developer Program:** \$99/year fee (plus macOS/Xcode or cloud CI like Codemagic/EAS)
2. **Original IP & Copyright safety (VERY IMPORTANT!):**
   - Do **not** use the name "Mini Militia", copied game files/assets, or copyrighted TV show names/logos/actor photos (like CID / Prime Video) in a commercial store listing — both Google Play and Apple App Store will reject or remove the app for copyright/trademark infringement.
   - This project already uses original code, stylized parody-friendly names (**Gaon Militia**, **Inspector Boss**, **Agent Darwaza**, **Agent Cap**), and custom-drawn vector graphics/audio. Before publishing publicly, review your art/names to ensure they remain clearly original.
3. **Store requirements:** App signing keystore, privacy policy URL, content rating questionnaire, landscape screenshots, and a live hosted HTTPS/WSS multiplayer server.

---

## 3. Hosting Online Multiplayer Server (Free/Low-Cost)
Deploy `server.py` + `public/` to any Python/WebSocket host such as **Render**, **Railway**, or **Fly.io** (set start command to `python server.py`, port from `PORT` env var). It automatically supports `wss://` over HTTPS!

---

## 4. Packaging as Android (.AAB / .APK) & iOS (.IPA) with Capacitor
Once you install Node.js locally:
```bash
npm init -y
npm install @capacitor/core @capacitor/cli @capacitor/android @capacitor/ios
npx cap init "Gaon Militia" "com.yourstudio.gaonmilitia" --web-dir=public
npx cap add android
npx cap add ios
npx cap sync
```
- **Android:** Run `npx cap open android` → Build → Generate Signed App Bundle (`.aab`) → Upload to Google Play Console.
- **iOS:** On a Mac (or Codemagic CI), run `npx cap open ios` → Archive in Xcode → Upload to App Store Connect / TestFlight.
- Note: For online multiplayer inside a mobile app, point the WebSocket URL in `public/js/game.js` (`wsUrl()`) to your deployed `wss://your-server-domain.com/ws` address.
