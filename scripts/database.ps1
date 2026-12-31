param([ValidateSet('dev','test')][string]$Mode='dev', [switch]$Stop,
      [string]$PgBin = 'C:\Program Files\PostgreSQL\18\bin')
$ErrorActionPreference = 'Stop'
Set-Location (Split-Path $PSScriptRoot)
$port = if ($Mode -eq 'dev') {55432} else {55433}
$configFile = if ($Mode -eq 'dev') {'.env'} else {'.env.test'}
$db = "unihub_$Mode"
$base = Join-Path $PWD ".local/$Mode"
$dataDir = Join-Path $base 'pgdata'
function Invoke-Pg($program, [string[]]$arguments) {
    & (Join-Path $PgBin "$program.exe") @arguments
    if ($LASTEXITCODE -ne 0) { throw "$program failed ($LASTEXITCODE)" }
}
if ($Stop) {
    Invoke-Pg pg_ctl @('-D',$dataDir,'-m','fast','-w','stop')
    return
}
if (!(Test-Path $configFile)) {
    if (Test-Path $dataDir) {throw "Restore $configFile for this existing cluster."}
    $secret = [guid]::NewGuid().ToString('N')
    $demo = [guid]::NewGuid().ToString('N')
    @("UNIHUB_DATABASE_URL=postgresql+psycopg://unihub:$secret@127.0.0.1:$port/$db",
      "UNIHUB_SEED_PASSWORD=$demo") | Set-Content -Encoding ascii $configFile
}
$url = ((Get-Content $configFile | Where-Object {$_ -match '^UNIHUB_DATABASE_URL='}) -replace '^UNIHUB_DATABASE_URL=postgresql\+psycopg:', 'postgresql:')
$uri = [uri]$url
if ($uri.Host -ne '127.0.0.1' -or $uri.Port -ne $port -or $uri.AbsolutePath -ne "/$db" -or !$uri.UserInfo.StartsWith('unihub:')) {throw "Expected isolated local $db URL in $configFile"}
New-Item -ItemType Directory -Force $base | Out-Null
if (!(Test-Path (Join-Path $dataDir 'PG_VERSION'))) {
    $pw = Join-Path $base 'init-password'
    try {
        $uri.UserInfo.Substring(7) | Set-Content -Encoding ascii $pw
        Invoke-Pg initdb @('-D',$dataDir,'-U','unihub','--pwfile',$pw,'-A','scram-sha-256','-E','UTF8','--locale=C')
    } finally {Remove-Item -ErrorAction SilentlyContinue -LiteralPath $pw}
}
& (Join-Path $PgBin 'pg_ctl.exe') -D $dataDir status | Out-Null
if ($LASTEXITCODE -ne 0) {
    Invoke-Pg pg_ctl @('-D',$dataDir,'-l',(Join-Path $base 'postgres.log'),'-o',"-h 127.0.0.1 -p $port",'-w','start')
}
$oldPassword = $env:PGPASSWORD
try {
    $env:PGPASSWORD = $uri.UserInfo.Substring(7)
    $conn = @('-h','127.0.0.1','-p',"$port",'-U','unihub','-d','postgres','-At','-v','ON_ERROR_STOP=1')
    $exists = Invoke-Pg psql ($conn + @('-c',"SELECT 1 FROM pg_database WHERE datname='$db'"))
    if ($exists -ne '1') {Invoke-Pg psql ($conn + @('-c',"CREATE DATABASE $db"))}
} finally {$env:PGPASSWORD = $oldPassword}
Write-Output "$db ready on 127.0.0.1:$port"
