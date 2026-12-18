# Khumly Agent API quickstart for PowerShell (Windows PowerShell 5.1 and PowerShell 7):
# run, send + stream, upload an image then ask about it.
# Needs: $env:KHUMLY_API_KEY (my.khumly.com -> "API and SDK").
# Usage: .\quickstart.ps1 [-Image .\receipt.jpg]
param([string]$Image = "")

$ErrorActionPreference = "Stop"
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
if (-not $env:KHUMLY_API_KEY) { throw "Set KHUMLY_API_KEY first (my.khumly.com -> API and SDK)" }
$Base = if ($env:KHUMLY_BASE_URL) { $env:KHUMLY_BASE_URL } else { "https://agent.khumly.com/v1" }

Add-Type -AssemblyName System.Net.Http
$Http = New-Object System.Net.Http.HttpClient
$Http.Timeout = [TimeSpan]::FromMinutes(11)
$Http.DefaultRequestHeaders.Authorization = New-Object System.Net.Http.Headers.AuthenticationHeaderValue("Bearer", $env:KHUMLY_API_KEY)

function New-KhumlyRequest([string]$Method, [string]$Path, $Body) {
  $req = New-Object System.Net.Http.HttpRequestMessage ([System.Net.Http.HttpMethod]::new($Method)), ($Base + $Path)
  if ($null -ne $Body) {
    $json = ConvertTo-Json -InputObject $Body -Depth 10 -Compress
    $req.Content = New-Object System.Net.Http.StringContent($json, [System.Text.Encoding]::UTF8, "application/json")
  }
  return $req
}

# JSON in, JSON out (UTF-8 both ways, so non-English text survives Windows PowerShell 5.1).
function Invoke-Khumly([string]$Method, [string]$Path, $Body = $null) {
  $res = $Http.SendAsync((New-KhumlyRequest $Method $Path $Body)).GetAwaiter().GetResult()
  $text = $res.Content.ReadAsStringAsync().GetAwaiter().GetResult()
  if (-not $res.IsSuccessStatusCode) { throw "Khumly API $([int]$res.StatusCode): $text" }
  return $text | ConvertFrom-Json
}

# Server-sent events: prints text as it comes, returns the `done` data.
function Invoke-KhumlyStream([string]$Path, $Body) {
  $req = New-KhumlyRequest "POST" $Path $Body
  $req.Headers.Accept.ParseAdd("text/event-stream")
  $res = $Http.SendAsync($req, [System.Net.Http.HttpCompletionOption]::ResponseHeadersRead).GetAwaiter().GetResult()
  if (-not $res.IsSuccessStatusCode) { throw "Khumly API $([int]$res.StatusCode): $($res.Content.ReadAsStringAsync().GetAwaiter().GetResult())" }
  $reader = New-Object System.IO.StreamReader($res.Content.ReadAsStreamAsync().GetAwaiter().GetResult(), [System.Text.Encoding]::UTF8)
  $event = "message"; $data = @()
  try {
    while ($true) {
      $line = $reader.ReadLine()
      if ($null -eq $line) { break }
      if ($line.StartsWith(":")) { continue }                      # ": ping"
      if ($line.StartsWith("event:")) { $event = $line.Substring(6).Trim(); continue }
      if ($line.StartsWith("data:")) { $data += $line.Substring(5).TrimStart(); continue }
      if ($line -eq "" -and $data.Count -gt 0) {                   # one event is complete
        $d = ($data -join "`n") | ConvertFrom-Json
        switch ($event) {
          "text"    { Write-Host $d.text }
          "status"  { Write-Host "[status: $($d.status)]" -ForegroundColor DarkGray }
          "brain"   { Write-Host "[agent: $($d.state)]" -ForegroundColor DarkGray }
          "approval" { if (-not $d.decision) { Write-Host "[the agent asks: $($d.body | ConvertTo-Json -Compress)]" -ForegroundColor Yellow } }
          "error"   { throw "stream error $($d.code): $($d.message)" }
          "done"    { return $d }
        }
        $event = "message"; $data = @()
      }
    }
  } finally { $reader.Dispose(); $res.Dispose() }
}

Write-Host "`n== 1. Who am I" -ForegroundColor Cyan
$me = Invoke-Khumly "GET" "/me"
Write-Host "user $($me.user_id), key '$($me.key.name)' ($($me.key.scopes -join ', ')), agent: $($me.brain)"

Write-Host "`n== 2. Run: one request, one answer" -ForegroundColor Cyan
$r = Invoke-Khumly "POST" "/run" @{ input = "Hi! Introduce yourself in two lines"; title = "PowerShell quickstart" }
Write-Host "state: $($r.state)  session: $($r.session_id)`n"
Write-Host $r.output_text

Write-Host "`n== 3. A session, then send a message and stream the turn" -ForegroundColor Cyan
$session = (Invoke-Khumly "POST" "/sessions" @{ title = "PowerShell stream" }).session
$done = Invoke-KhumlyStream "/sessions/$($session.id)/messages" @{ content = "Count from 1 to 5, then say done"; stream = $true }
Write-Host "[done: $($done.state)]"

if (-not $Image) {
  Write-Host "`n== 4. (skipped) pass -Image .\receipt.jpg to upload an image and ask about it" -ForegroundColor Cyan
  return
}

Write-Host "`n== 4. Upload an image, then ask about it" -ForegroundColor Cyan
$ext = [System.IO.Path]::GetExtension($Image).ToLowerInvariant()
$mime = switch ($ext) { ".png" { "image/png" } ".webp" { "image/webp" } ".gif" { "image/gif" } default { "image/jpeg" } }
$bytes = [System.IO.File]::ReadAllBytes((Resolve-Path $Image))
$req = New-Object System.Net.Http.HttpRequestMessage ([System.Net.Http.HttpMethod]::Post), ($Base + "/uploads")
$req.Content = New-Object System.Net.Http.ByteArrayContent(, $bytes)
$req.Content.Headers.ContentType = New-Object System.Net.Http.Headers.MediaTypeHeaderValue($mime)
$res = $Http.SendAsync($req).GetAwaiter().GetResult()
$text = $res.Content.ReadAsStringAsync().GetAwaiter().GetResult()
if (-not $res.IsSuccessStatusCode) { throw "upload failed $([int]$res.StatusCode): $text" }
$upload = $text | ConvertFrom-Json
Write-Host "uploaded $($upload.size) bytes as $($upload.r2_key)"

$answer = Invoke-Khumly "POST" "/run" @{
  session_id = $session.id
  timeout    = 180
  input      = @(
    @{ type = "text"; text = "What is in this picture? Keep it short" },
    @{ type = "image"; r2_key = $upload.r2_key; mime = $mime }
  )
}
Write-Host $answer.output_text
