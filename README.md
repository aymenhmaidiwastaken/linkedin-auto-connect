<p align="center">
  <img src="icons/icon128.png" alt="LinkedIn Auto Connect" width="80">
</p>

<h1 align="center">LinkedIn Auto Connect</h1>

<p align="center">
  <strong>Automatically send connection requests on LinkedIn from My Network or Search results.</strong>
</p>

LinkedIn Auto Connect is a Chrome extension that automatically finds and clicks "Connect" buttons on LinkedIn, sending connection requests with smart delays to grow your professional network effortlessly.

---

## Features

- **Two connection modes** — Connect from the **My Network** suggestions page or from **Search results** for targeted outreach.
- **Smart button detection** — Finds connect buttons across LinkedIn's dynamic UI, including SPA-rendered elements and iframes.
- **Configurable delays** — Set minimum and maximum delay between requests to stay under LinkedIn's radar.
- **Fast mode** — Disable delays entirely for rapid connecting when needed.
- **Session limits** — Set a maximum number of connections per session to stay in control.
- **Weekly tracking** — Tracks how many connections you've sent this week with automatic weekly reset.
- **Live activity log** — See real-time updates of who you're connecting with, right in the popup.
- **Invitation limit detection** — Automatically stops when LinkedIn's weekly invitation limit is reached.
- **Safe & local** — Runs entirely in your browser. No data is ever sent anywhere.

---

## Installation

1. Download or clone this repository.
2. Open Chrome and go to `chrome://extensions`.
3. Enable **Developer mode** (toggle in the top-right corner).
4. Click **Load unpacked** and select the extension folder.
5. The extension icon will appear in your toolbar.

---

## How to Use

1. Click the **LinkedIn Auto Connect** extension icon in your toolbar.
2. Choose your connection mode:
   - **My Network** — Connects with suggested people on your My Network page.
   - **Search** — First search for people on LinkedIn, then start connecting from the results.
3. (Optional) Adjust settings:
   - Toggle **No delay (fast mode)** for rapid connecting.
   - Set **min** and **max** delay between requests (default: 3–7 seconds).
   - Set **max connections per session** (default: 50).
4. Click **Start Connecting**.
5. The extension navigates to the correct LinkedIn page and begins sending connection requests.
6. Monitor progress in the **Activity Log** and stats bar.
7. Click **Stop** at any time to pause the process.

---

## Screenshots

<p align="center">
  <img src="screenshots/1.png" alt="Extension popup" width="100%">
</p>

<p align="center">
  <img src="screenshots/2.png" alt="Extension in action" width="100%">
</p>

<p align="center">
  <img src="screenshots/3.png" alt="Features overview" width="100%">
</p>

---

## Privacy & Security

- **No data collection** — The extension does not collect, store, or transmit any personal data.
- **Runs locally** — All processing happens entirely within your browser. No external servers are contacted.
- **Open source** — The full source code is available for review. What you see is what you get.
- **Minimal permissions** — Only requests the permissions needed to function on LinkedIn pages.

---

## FAQ

**Q: Will this send messages along with connection requests?**
A: No. The extension clicks "Send without a note" by default. No custom messages are sent.

**Q: What happens when I hit LinkedIn's weekly limit?**
A: The extension automatically detects the invitation limit dialog and stops. You'll see a notification in the activity log.

**Q: Can I target specific people?**
A: Yes — use **Search mode**. Search for people on LinkedIn using any filters (location, industry, company, etc.), then start the extension to connect with everyone in the results.

**Q: How many connections can I send per week?**
A: LinkedIn typically allows around 100–200 invitations per week, but this varies by account. Use the weekly tracker to stay within limits.

**Q: What if the extension stops working?**
A: LinkedIn occasionally updates their UI. Check for extension updates or report an issue on GitHub.

**Q: Does it work on Firefox or other browsers?**
A: Currently, this extension is designed for Chromium-based browsers (Chrome, Edge, Brave, etc.) using Manifest V3.

---

## License

This project is licensed under the [MIT License](LICENSE).

---

## Disclaimer

- This extension interacts with LinkedIn's web interface, which may change at any time. Updates may be required to maintain functionality.
- Using automation tools may violate LinkedIn's Terms of Service. Use this extension at your own risk.
- LinkedIn may impose rate limits or restrictions on accounts that send too many connection requests. Use reasonable delay settings (3 seconds or more) to minimize risk.
- The authors are not responsible for any consequences resulting from the use of this extension, including but not limited to account restrictions or bans.
