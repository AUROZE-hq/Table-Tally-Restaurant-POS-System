<#
Table Tally till agent (runs on the cashier Windows PC).

Listens on http://127.0.0.1:9101 and opens the cash drawer when the POS page
(served from Railway) asks. Uses the same raw ESC/POS command as the official
"Printer Test V3.5C": 1B 70 00 1E FF.

Run:  powershell -ExecutionPolicy Bypass -File TillAgent.ps1 -AllowedOrigin https://your-app.up.railway.app -PrinterName POS-80C
#>
param(
    [string]$PrinterName = '',
    [Parameter(Mandatory = $true)][string]$AllowedOrigin,
    [int]$Port = 9101
)

Add-Type -TypeDefinition @"
using System;
using System.Runtime.InteropServices;

public class EscPosRawPrinter {
    [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Ansi)]
    public class DOCINFOA {
        [MarshalAs(UnmanagedType.LPStr)] public string pDocName;
        [MarshalAs(UnmanagedType.LPStr)] public string pOutputFile;
        [MarshalAs(UnmanagedType.LPStr)] public string pDataType;
    }

    [DllImport("winspool.drv", EntryPoint = "OpenPrinterA", SetLastError = true, CharSet = CharSet.Ansi)]
    public static extern bool OpenPrinter(string pPrinterName, out IntPtr phPrinter, IntPtr pDefault);

    [DllImport("winspool.drv", SetLastError = true)]
    public static extern bool ClosePrinter(IntPtr hPrinter);

    [DllImport("winspool.drv", EntryPoint = "StartDocPrinterA", SetLastError = true, CharSet = CharSet.Ansi)]
    public static extern bool StartDocPrinter(IntPtr hPrinter, int level, [In] DOCINFOA di);

    [DllImport("winspool.drv", SetLastError = true)]
    public static extern bool EndDocPrinter(IntPtr hPrinter);

    [DllImport("winspool.drv", SetLastError = true)]
    public static extern bool StartPagePrinter(IntPtr hPrinter);

    [DllImport("winspool.drv", SetLastError = true)]
    public static extern bool EndPagePrinter(IntPtr hPrinter);

    [DllImport("winspool.drv", SetLastError = true)]
    public static extern bool WritePrinter(IntPtr hPrinter, IntPtr pBytes, int dwCount, out int dwWritten);

    public static void SendBytes(string printerName, byte[] data) {
        IntPtr hPrinter;
        if (!OpenPrinter(printerName, out hPrinter, IntPtr.Zero)) {
            throw new Exception("OpenPrinter failed: " + Marshal.GetLastWin32Error());
        }
        try {
            DOCINFOA di = new DOCINFOA();
            di.pDocName = "Cash drawer";
            di.pDataType = "RAW";
            if (!StartDocPrinter(hPrinter, 1, di)) {
                throw new Exception("StartDocPrinter failed: " + Marshal.GetLastWin32Error());
            }
            StartPagePrinter(hPrinter);
            IntPtr p = Marshal.AllocHGlobal(data.Length);
            try {
                Marshal.Copy(data, 0, p, data.Length);
                int written;
                if (!WritePrinter(hPrinter, p, data.Length, out written) || written < data.Length) {
                    throw new Exception("WritePrinter failed: " + Marshal.GetLastWin32Error());
                }
            } finally {
                Marshal.FreeHGlobal(p);
            }
            EndPagePrinter(hPrinter);
            EndDocPrinter(hPrinter);
        } finally {
            ClosePrinter(hPrinter);
        }
    }
}
"@

function Resolve-TillPrinter([string]$Name) {
    $printers = @(Get-CimInstance -ClassName Win32_Printer)
    $ignored = 'OneNote|PDF|XPS|Fax|AnyDesk|Canon|LBP|Office|Microsoft'

    if ($Name) {
        $exact = $printers | Where-Object { $_.Name -eq $Name } | Select-Object -First 1
        if ($exact) {
            return $exact.Name
        }

        $partial = $printers | Where-Object { $_.Name -like "*$Name*" } | Select-Object -First 1
        if ($partial) {
            return $partial.Name
        }
    }

    $preferred = $printers | Where-Object {
        $_.Name -match 'POS|Receipt|Thermal|Till|Cash|MUNBYN|Xprinter|XP-|TM-|Birch|CP-Q|80mm' -and
        $_.Name -notmatch $ignored
    } | Select-Object -First 1

    if ($preferred) {
        return $preferred.Name
    }

    throw "USB till printer not found. Installed printers: $(($printers | ForEach-Object { $_.Name }) -join ', '). Set CASH_DRAWER_PRINTER_NAME to the Windows name (this PC uses POS-80C, not CP-Q1T)."
}

function Resolve-TillPrinter([string]$Name) {
    $printers = @(Get-CimInstance -ClassName Win32_Printer)
    $ignored = 'OneNote|PDF|XPS|Fax|AnyDesk|Canon|LBP|Office|Microsoft'

    if ($Name) {
        $exact = $printers | Where-Object { $_.Name -eq $Name } | Select-Object -First 1
        if ($exact) {
            return $exact.Name
        }

        $partial = $printers | Where-Object { $_.Name -like "*$Name*" } | Select-Object -First 1
        if ($partial) {
            return $partial.Name
        }
    }

    $preferred = $printers | Where-Object {
        $_.Name -match 'POS|Receipt|Thermal|Till|Cash|MUNBYN|Xprinter|XP-|TM-|Birch|CP-Q|80mm' -and
        $_.Name -notmatch $ignored
    } | Select-Object -First 1

    if ($preferred) {
        return $preferred.Name
    }

    throw "USB till printer not found. Installed printers: $(($printers | ForEach-Object { $_.Name }) -join ', '). Set CASH_DRAWER_PRINTER_NAME to the Windows name (this PC uses POS-80C, not CP-Q1T)."
}

$kickBytes = [byte[]](0x1B,0x70,0x00,0x1E,0xFF,0x1B,0x70,0x01,0x1E,0xFF)
$allowed = $AllowedOrigin.TrimEnd('/')

$listener = New-Object System.Net.HttpListener
$listener.Prefixes.Add("http://127.0.0.1:$Port/")
$listener.Start()
Write-Host "Till agent listening on http://127.0.0.1:$Port (origin $allowed)"

while ($listener.IsListening) {
    $ctx = $listener.GetContext()
    $req = $ctx.Request
    $res = $ctx.Response
    $origin = $req.Headers['Origin']
    $status = 200
    $body = '{"ok":true}'

    try {
        if ($origin -and $origin.TrimEnd('/') -ne $allowed) {
            $status = 403
            $body = '{"ok":false,"error":"origin not allowed"}'
        } else {
            if ($origin) {
                $res.Headers.Add('Access-Control-Allow-Origin', $origin)
                $res.Headers.Add('Access-Control-Allow-Methods', 'POST, GET, OPTIONS')
                $res.Headers.Add('Access-Control-Allow-Headers', 'Content-Type')
                $res.Headers.Add('Access-Control-Allow-Private-Network', 'true')
                $res.Headers.Add('Vary', 'Origin')
            }
            if ($req.HttpMethod -eq 'OPTIONS') {
                $status = 204
                $body = ''
            } elseif ($req.HttpMethod -eq 'GET' -and $req.Url.AbsolutePath -eq '/health') {
                $body = '{"ok":true,"agent":"till"}'
            } elseif ($req.HttpMethod -eq 'POST' -and $req.Url.AbsolutePath -eq '/kick') {
                $target = Resolve-TillPrinter $PrinterName
                [EscPosRawPrinter]::SendBytes($target, $kickBytes)
                Write-Host "$(Get-Date -Format s) drawer kicked via $target"
                $body = '{"ok":true}'
            } else {
                $status = 404
                $body = '{"ok":false,"error":"not found"}'
            }
        }
    } catch {
        $status = 500
        $msg = ($_.Exception.Message -replace '["\\]', ' ' -replace '[\r\n]+', ' ')
        $body = '{"ok":false,"error":"' + $msg + '"}'
        Write-Host "ERROR: $msg"
    }

    $res.StatusCode = $status
    $res.ContentType = 'application/json'
    $bytes = [System.Text.Encoding]::UTF8.GetBytes($body)
    $res.ContentLength64 = $bytes.Length
    if ($bytes.Length -gt 0) { $res.OutputStream.Write($bytes, 0, $bytes.Length) }
    $res.Close()
}
