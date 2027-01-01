$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot
$branch = git -C $root symbolic-ref -q HEAD
if ($LASTEXITCODE -ne 0 -or $branch -cne 'refs/heads/main') {
    throw 'Switch to main before installing UniHub hooks.'
}
git -C $root config --get core.hooksPath | Out-Null
if ($LASTEXITCODE -ne 1) {
    throw 'Check your custom core.hooksPath and integrate the UniHub hooks manually.'
}
$hooks = git -C $root rev-parse --path-format=absolute --git-path hooks
if ($LASTEXITCODE -ne 0) { throw 'Cannot locate the Git hooks directory.' }

# Copy outside the working tree so the checks survive a switch to an older branch.
$pending = foreach ($name in 'pre-commit', 'pre-push') {
    $source = Join-Path $PSScriptRoot "git-hooks/$name"
    $target = Join-Path $hooks $name
    if (Test-Path -LiteralPath $target) {
        if ([IO.File]::ReadAllText($source) -cne [IO.File]::ReadAllText($target)) {
            throw "Preserving existing hook at $target. Integrate the UniHub check manually."
        }
    } else {
        $name
    }
}
[IO.Directory]::CreateDirectory($hooks) | Out-Null
foreach ($name in $pending) {
    [IO.File]::Copy((Join-Path $PSScriptRoot "git-hooks/$name"), (Join-Path $hooks $name))
}
Write-Output 'UniHub main checks installed for this checkout.'
