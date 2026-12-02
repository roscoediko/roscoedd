# Starting the Heroes of Azeroth app

A quick card for game night. The app lives in the `roscoedd\app` folder inside Documents (wherever you cloned it).

## Start it

**Windows**
1. Open **File Explorer** and go to **Documents → roscoedd → app**.
2. Click the address bar at the top, type `cmd` and press **Enter**.
3. In the black window, type `npm start` and press **Enter**.

**Mac**
1. Open **Terminal** (Cmd + Space, type `Terminal`, Enter).
2. Type `cd ~/Documents/roscoedd/app` and press **Enter**.
3. Type `npm start` and press **Enter**.

If the laptop has internet, it updates itself first (lines starting with `[update]`). Then it shows the address and a QR code.

## Let players join

- Players connect to the **same Wi-Fi or hotspot** as the laptop.
- They scan the **QR code**, or type the `http://192.168…:3000` address shown under "On the Wi-Fi".
- On your own laptop you can use `http://localhost:3000`.
- Ignore any address marked **VPN (Tailscale)** unless the players are on Tailscale too.

## During the game

- **Keep the terminal window open.** You can minimize it, but closing it stops the app for everyone.
- **Don't let the laptop sleep.** Set it to never sleep while plugged in (Windows: Settings → System → Power; Mac: System Settings → Battery).
- If a phone says "Reconnecting…", check the terminal is still open, then refresh the page on the phone.

## Stop it

Press **Ctrl + C** in the terminal (on Windows, answer `Y` if it asks), or just close the window. Everything is already saved.

## If something goes wrong

| Problem | Fix |
|---|---|
| Phones can't load the page | Same Wi-Fi as the laptop? On Windows, allow **Node.js** through the firewall for **Private** networks, and set the Wi-Fi to **Private network**. Some phone hotspots block devices from seeing each other: try the laptop's own hotspot. |
| `[update] Couldn't update` | No internet, that's fine. It starts the version you have. |
| `'npm' is not recognized` | Node.js isn't installed on this computer. Install the LTS version from nodejs.org, then open a new terminal. |
| `Port 3000 is already in use` | The app is already running in another window. Use that one, or close it and start again. |
| Anything else | Copy what the terminal says and send it to Claude. |

## Backups

Accounts and characters are in the `app\campaign` folder. Copy that folder somewhere safe now and then (a USB stick or cloud drive). To restore, put it back in the same place.
