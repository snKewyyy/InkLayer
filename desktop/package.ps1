param([Parameter(Mandatory=$true)][string]$Directory)
$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.IO.Compression.FileSystem
$dir=(Resolve-Path -LiteralPath $Directory).Path
if(!(Test-Path -LiteralPath "$dir/InkLayer.exe")){throw 'Build the desktop host first.'}
$build=Split-Path $dir -Leaf
if($build -notmatch '^InkLayer-\d{8}-\d{6}$'){throw 'Expected timestamped build directory'}
$zip="$dir-win-x64.zip"
[IO.Compression.ZipFile]::CreateFromDirectory($dir,$zip)
$id="$dir-version.cs"
('static class Build {public const string Id="'+$build+'";}')|Set-Content -Encoding ASCII $id
$setup="$dir-Setup.exe"
& "$env:WINDIR/Microsoft.NET/Framework64/v4.0.30319/csc.exe" /nologo /codepage:65001 /target:winexe /platform:x64 /optimize+ /out:"$setup" /win32icon:"$dir/app.ico" /win32manifest:"$PSScriptRoot/app.manifest" /r:System.IO.Compression.dll /r:Microsoft.CSharp.dll "/resource:$zip,application.zip" "$id" "$PSScriptRoot\Setup.cs"
if($LASTEXITCODE){throw 'Setup compilation failed'}
. "$PSScriptRoot/icons.ps1"
Test-InkLayerIcon $setup
Write-Output $setup
