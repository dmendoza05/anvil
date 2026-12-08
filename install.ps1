# Install Anvil and start it, on Windows. In PowerShell:
#
#   irm https://raw.githubusercontent.com/dmendoza05/Anvil/main/install.ps1 | iex
#
# What it does:
#   1. Checks that Node.js 22.13 or newer is installed.
#   2. Checks that pnpm is installed (it doesn't install it for you).
#   3. Downloads Anvil into .\Anvil (with git if you have it, otherwise as a zip), or
#      updates it if it's already there.
#   4. Installs the dependencies and starts Anvil at http://localhost:5173.
#
# Options, set before running it:
#   $env:ANVIL_DIR = "C:\path"   where to put Anvil (default: .\Anvil)
#   $env:ANVIL_NO_START = "1"    install only; don't start it
#
# It runs inside a script block and never calls exit, so an error doesn't close your
# PowerShell window.

& {
  $ErrorActionPreference = "Stop"
  # Windows PowerShell 5.1 may default to old TLS versions that GitHub refuses.
  [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12

  $repo = "dmendoza05/Anvil"
  $branch = "main"
  $minNode = [version]"22.13.0"
  $dir = if ($env:ANVIL_DIR) { $env:ANVIL_DIR } else { Join-Path (Get-Location).Path "Anvil" }

  function Step($text) { Write-Host ""; Write-Host "==> " -ForegroundColor Green -NoNewline; Write-Host $text }
  function Note($text) { Write-Host "    $text" -ForegroundColor DarkGray }
  function Fail($text) { throw $text }
  # Programs only (.exe, .cmd), never .ps1 shims, which the execution policy can block.
  function Find($name) { Get-Command $name -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1 }
  # Run a program quietly, reporting only whether it worked. Going through cmd keeps
  # Windows PowerShell 5.1 from turning its stderr into errors.
  function Try-Run($commandLine) { cmd /c "$commandLine >nul 2>&1"; return $LASTEXITCODE -eq 0 }

  try {
    Write-Host "Installing Anvil" -ForegroundColor White

    # 1. Node.js -----------------------------------------------------------------------
    Step "Checking Node.js"
    $nodeHelp = "Install it from https://nodejs.org (LTS), or run: winget install OpenJS.NodeJS.LTS`nThen open a new PowerShell window and run this installer again."
    if (-not (Find "node")) { Fail "Node.js isn't installed. Anvil needs version $minNode or newer.`n$nodeHelp" }
    $nodeVersion = [version]((& node -p "process.versions.node").Trim())
    if ($nodeVersion -lt $minNode) { Fail "Node.js $nodeVersion is too old. Anvil needs $minNode or newer.`n$nodeHelp" }
    Note "Node.js $nodeVersion"

    # 2. pnpm --------------------------------------------------------------------------
    Step "Checking pnpm"
    # If pnpm comes from Corepack, it may download the version Anvil asks for; let it do
    # that without a question.
    $env:COREPACK_ENABLE_DOWNLOAD_PROMPT = "0"
    $pnpm = Find "pnpm"
    if (-not $pnpm -or -not (Try-Run "`"$($pnpm.Source)`" --version")) {
      Fail ("pnpm isn't installed. Anvil needs it to install and run.`n" +
        "Install it with one of these, then open a new PowerShell window and run this installer again:`n" +
        "  npm install -g pnpm`n" +
        "  corepack enable        (Node.js 24 or older; needs an administrator PowerShell)`n" +
        "More ways: https://pnpm.io/installation")
    }
    $pnpm = $pnpm.Source
    Note "pnpm $((& $pnpm --version).Trim())"

    # 3. Download Anvil ----------------------------------------------------------------
    $git = Find "git"
    $packageJson = Join-Path $dir "package.json"
    if (Test-Path (Join-Path $dir ".git")) {
      Step "Updating Anvil in $dir"
      if (-not $git) { Fail "$dir is a git checkout, but git isn't installed." }
      & git -C $dir pull --ff-only
      if ($LASTEXITCODE -ne 0) { Fail "Couldn't update $dir. If you changed files in it, commit or undo them first." }
    } elseif ((Test-Path $packageJson) -and (Select-String -Path $packageJson -Pattern '"name": "anvil"' -Quiet)) {
      Step "Anvil is already in $dir"
      Note "It was downloaded without git, so it isn't updated. Delete the folder to get the latest (back up data\ first)."
    } elseif ((Test-Path $dir) -and (Get-ChildItem -Force $dir | Select-Object -First 1)) {
      Fail "$dir already exists and isn't Anvil. Pick another folder: `$env:ANVIL_DIR = `"C:\some\path`""
    } elseif ($git) {
      Step "Downloading Anvil into $dir"
      & git clone --depth 1 --branch $branch "https://github.com/$repo.git" $dir
      if ($LASTEXITCODE -ne 0) { Fail "Couldn't download Anvil with git." }
    } else {
      Step "Downloading Anvil into $dir"
      Note "git isn't installed, so downloading a zip. Install git (winget install Git.Git) to update Anvil later with git pull."
      $temp = Join-Path ([IO.Path]::GetTempPath()) ("anvil-" + [guid]::NewGuid())
      New-Item -ItemType Directory -Path $temp | Out-Null
      try {
        $zip = Join-Path $temp "anvil.zip"
        $ProgressPreference = "SilentlyContinue" # the progress bar makes downloads very slow in 5.1
        Invoke-WebRequest "https://codeload.github.com/$repo/zip/refs/heads/$branch" -OutFile $zip -UseBasicParsing
        Expand-Archive $zip -DestinationPath $temp
        $extracted = Get-ChildItem $temp -Directory | Select-Object -First 1
        New-Item -ItemType Directory -Force -Path $dir | Out-Null
        Get-ChildItem -Force $extracted.FullName | Move-Item -Destination $dir
      } finally {
        Remove-Item -Recurse -Force $temp -ErrorAction SilentlyContinue
      }
    }

    # 4. Install and start -------------------------------------------------------------
    Set-Location $dir
    Step "Installing dependencies (this takes a minute the first time)"
    & $pnpm install
    if ($LASTEXITCODE -ne 0) { Fail "pnpm install failed (see above)." }

    Write-Host ""
    Write-Host "Anvil is installed in $dir" -ForegroundColor Green
    Note "To start it later: cd `"$dir`"; pnpm dev"

    if ($env:ANVIL_NO_START -ne "1") {
      Step "Starting Anvil at http://localhost:5173 (press Ctrl+C to stop)"
      & $pnpm dev --open
    }
  } catch {
    Write-Host ""
    Write-Host "Error: " -ForegroundColor Red -NoNewline
    Write-Host $_.Exception.Message
  }
}
