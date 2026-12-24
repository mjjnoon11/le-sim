# Local server: http on this PC only, https for the Quest 3 on the same Wi-Fi.
param([int]$HttpPort = 8080, [int]$HttpsPort = 443, [string]$Bind = '0.0.0.0', [switch]$LocalOnly)
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
Add-Type -ReferencedAssemblies System.Core -TypeDefinition @'
using System; using System.IO; using System.Net; using System.Net.Sockets; using System.Net.Security; using System.Text; using System.Threading;
using System.Security.Authentication; using System.Security.Cryptography; using System.Security.Cryptography.X509Certificates;
public static class SimServer {
  static string root;
  public static X509Certificate2 Cert(string path, string[] ips) {
    using (var rsa = new RSACng(2048)) {
      var rq = new CertificateRequest("CN=LE Training Simulator", rsa, HashAlgorithmName.SHA256, RSASignaturePadding.Pkcs1);
      var san = new SubjectAlternativeNameBuilder(); san.AddDnsName("localhost"); foreach (var ip in ips) san.AddIpAddress(IPAddress.Parse(ip));
      rq.CertificateExtensions.Add(san.Build());
      using (var c = rq.CreateSelfSigned(DateTimeOffset.Now.AddDays(-1), DateTimeOffset.Now.AddDays(365))) { string pw = Guid.NewGuid().ToString("N"); return new X509Certificate2(c.Export(X509ContentType.Pfx, pw), pw); }
    }
  }
  public static void Start(string dir, IPAddress ip, int port, X509Certificate2 cert) {
    root = Path.GetFullPath(dir).TrimEnd('\\') + "\\"; var l = new TcpListener(ip, port); l.Start();
    var t = new Thread(() => { while (true) { try { var c = l.AcceptTcpClient(); ThreadPool.QueueUserWorkItem(_ => Handle(c, cert)); } catch { Thread.Sleep(50); } } }); t.IsBackground = true; t.Start();
  }
  static void Handle(TcpClient c, X509Certificate2 cert) {
    try { using (c) { c.ReceiveTimeout = 10000; c.SendTimeout = 20000; Stream s = c.GetStream();
      if (cert != null) { var ssl = new SslStream(s, false); ssl.AuthenticateAsServer(cert, false, SslProtocols.Tls12, false); s = ssl; }
      using (s) { var sb = new StringBuilder(); int b; while (sb.Length < 16384 && (b = s.ReadByte()) >= 0) { sb.Append((char)b); if (b == 10 && sb.ToString().EndsWith("\r\n\r\n")) break; }
        var p = sb.ToString().Split('\n')[0].Split(' '); if (p.Length < 2) return;
        if (p[0] != "GET" && p[0] != "HEAD") { Send(s, 405, "text/plain", new byte[0], true); return; }
        string u = Uri.UnescapeDataString(p[1].Split('?')[0]); if (u == "/") u = "/index.html";
        bool allowed = u == "/index.html" || (u.StartsWith("/src/") && u.EndsWith(".js")) || u == "/voice/index.json" || u == "/sw.js" || u == "/manifest.webmanifest" || (u.StartsWith("/icons/") && u.EndsWith(".png")) || (u.StartsWith("/vendor/") && u.EndsWith(".js")) || (u.StartsWith("/voice/") && u.EndsWith(".mp3")); string f = null;
        if (allowed && u.IndexOf(':') < 0) f = Path.GetFullPath(Path.Combine(root, u.TrimStart('/').Replace('/', '\\')));
        if (f == null || !f.StartsWith(root, StringComparison.OrdinalIgnoreCase) || !File.Exists(f)) { Send(s, 404, "text/plain", Encoding.UTF8.GetBytes("Not found"), p[0] == "GET"); return; }
        Send(s, 200, f.EndsWith(".js") ? "text/javascript; charset=utf-8" : f.EndsWith(".mp3") ? "audio/mpeg" : f.EndsWith(".png") ? "image/png" : f.EndsWith(".json") || f.EndsWith(".webmanifest") ? "application/json; charset=utf-8" : "text/html; charset=utf-8", File.ReadAllBytes(f), p[0] == "GET"); if (cert == null) c.Client.Shutdown(SocketShutdown.Send); } } } catch { }
  }
  static void Send(Stream s, int code, string type, byte[] body, bool write) {
    var h = Encoding.ASCII.GetBytes("HTTP/1.1 " + code + " X\r\nContent-Type: " + type + "\r\nContent-Length: " + body.Length + "\r\nCache-Control: no-cache\r\nX-Content-Type-Options: nosniff\r\nConnection: close\r\n\r\n");
    s.Write(h, 0, h.Length); if (write) for (int i = 0; i < body.Length; i += 16384) s.Write(body, i, Math.Min(16384, body.Length - i)); s.Flush();
  }
}
'@
[SimServer]::Start($root, [Net.IPAddress]::Loopback, $HttpPort, $null)
Write-Host "`n  This PC:   http://localhost:$HttpPort" -ForegroundColor Green
if (-not $LocalOnly) {
  $ips = @([Net.NetworkInformation.NetworkInterface]::GetAllNetworkInterfaces() | Where-Object { $_.OperationalStatus -eq 'Up' } | ForEach-Object { $_.GetIPProperties() } |
    Where-Object { @($_.GatewayAddresses | Where-Object { $_.Address.AddressFamily -eq 'InterNetwork' }).Count } | ForEach-Object { $_.UnicastAddresses } |
    Where-Object { $_.Address.AddressFamily -eq 'InterNetwork' } | ForEach-Object { $_.Address.ToString() } | Select-Object -Unique)
  if (-not $ips.Count) { Write-Host '  No Wi-Fi/LAN connection found. Connect to the network and start again.' -ForegroundColor Yellow }
  $cert = [SimServer]::Cert('', [string[]]$ips)
  # 443 gives a short link without a port; use 8443 if another program holds it
  try { [SimServer]::Start($root, [Net.IPAddress]::Parse($Bind), $HttpsPort, $cert) }
  catch { if ($HttpsPort -ne 443) { throw }; $HttpsPort = 8443; [SimServer]::Start($root, [Net.IPAddress]::Parse($Bind), $HttpsPort, $cert) }
  $suffix = if ($HttpsPort -eq 443) { '' } else { ":$HttpsPort" }
  foreach ($ip in $ips) { Write-Host "  Quest 3:   https://$ip$suffix" -ForegroundColor Cyan }
  Write-Host "`n  Quest browser shows a certificate warning once: Advanced > Proceed."
}
Write-Host "  Keep this window open. Press Ctrl+C to stop.`n"
while ($true) { Start-Sleep -Seconds 3600 }
