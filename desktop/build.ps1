$ErrorActionPreference='Stop'
Set-Location (Split-Path $PSScriptRoot)
$version='1.0.2903.40'
$hash='EF128016DD1E51C59178C827ED5B8AA3322C57AFA8675D930F8109505542AD74'
New-Item -ItemType Directory -Path build -Force | Out-Null
if(!(Test-Path build/sdk.zip)){
 Invoke-WebRequest -UseBasicParsing "https://api.nuget.org/v3-flatcontainer/microsoft.web.webview2/$version/microsoft.web.webview2.$version.nupkg" -OutFile build/sdk.zip
}
if((Get-FileHash build/sdk.zip).Hash -ne $hash){throw 'WebView2 SDK hash mismatch'}
$dir=(Join-Path $PWD 'build\InkLayer-')+(Get-Date -Format 'yyyyMMdd-HHmmss')
New-Item -ItemType Directory -Path $dir | Out-Null
Expand-Archive build/sdk.zip build/sdk -Force
Copy-Item build/sdk/lib/net462/Microsoft.Web.WebView2.Core.dll,build/sdk/lib/net462/Microsoft.Web.WebView2.WinForms.dll,build/sdk/runtimes/win-x64/native/WebView2Loader.dll -Destination $dir
Copy-Item build/sdk/LICENSE.txt "$dir/WebView2-LICENSE.txt"
Copy-Item build/sdk/NOTICE.txt "$dir/WebView2-NOTICE.txt"
Copy-Item LICENSE,NOTICE.md,"$PSScriptRoot/START.txt" -Destination $dir
Copy-Item dist "$dir/www" -Recurse
. "$PSScriptRoot/icons.ps1"
New-InkLayerIcon (Resolve-Path 'assets/branding/InkLayer_icon_v003.png').Path "$dir/app.ico"
& "$env:WINDIR/Microsoft.NET/Framework64/v4.0.30319/csc.exe" /nologo /codepage:65001 /target:winexe /win32manifest:"$PSScriptRoot\app.manifest" /platform:x64 /optimize+ /out:"$dir/InkLayer.exe" /win32icon:"$dir/app.ico" /r:"$dir/Microsoft.Web.WebView2.Core.dll" /r:"$dir/Microsoft.Web.WebView2.WinForms.dll" "$PSScriptRoot\InkLayer.cs"
if($LASTEXITCODE){throw 'C# build failed'}
Test-InkLayerIcon "$dir/InkLayer.exe"
Write-Output $dir
