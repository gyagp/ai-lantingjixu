$ErrorActionPreference = 'Stop'
if (!$env:SPEECH_KEY -and $env:SPEECH_RESOURCE_GROUP -and $env:SPEECH_ACCOUNT) {
    $env:SPEECH_KEY = az cognitiveservices account keys list --resource-group $env:SPEECH_RESOURCE_GROUP --name $env:SPEECH_ACCOUNT --query key1 -o tsv
}
if (!$env:SPEECH_KEY) { throw "Azure Speech key unavailable" }
$python = if (Test-Path -LiteralPath 'work/env/Scripts/python.exe') { 'work/env/Scripts/python.exe' } else { 'python' }
& $python tools/recite.py @args
exit $LASTEXITCODE
