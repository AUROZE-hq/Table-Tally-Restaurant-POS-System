# Till agent (cashier Windows PC)

The POS runs on Railway, which cannot reach a USB printer. This agent runs on the
cashier PC, listens on `127.0.0.1:9101`, and opens the drawer when the POS page asks.
It sends the command used by the official Printer Test V3.5C: `1B 70 00 1E FF`.

1. Copy `TillAgent.ps1` to the cashier PC.
2. Run (replace the URL and printer name; `Get-Printer` lists names):
   `powershell -ExecutionPolicy Bypass -File TillAgent.ps1 -AllowedOrigin https://YOUR-APP.up.railway.app -PrinterName POS-80C`
3. To start at login, put that command in a shortcut in `shell:startup`.
4. Check: open `http://127.0.0.1:9101/health` in the browser.

If the agent is not running, the POS falls back to the server kick and the bill still prints.
