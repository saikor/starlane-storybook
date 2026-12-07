# Offline prototype instructions. Requires Windows Chinese desktop TTS; no microphone/network.
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Speech
$taskManifest = (& node (Join-Path $PSScriptRoot 'invitation-voice-manifest.js')) | ConvertFrom-Json
$taskDirectory = Join-Path $PSScriptRoot '../miniprogram/assets/audio/invitations'
New-Item -ItemType Directory -Force $taskDirectory | Out-Null
$taskSynth = [System.Speech.Synthesis.SpeechSynthesizer]::new()
try {
    $taskVoices = @($taskSynth.GetInstalledVoices() | Where-Object { $_.Enabled -and $_.VoiceInfo.Culture.Name -eq 'zh-CN' })
    if (-not $taskVoices.Count) { throw 'No enabled zh-CN desktop voice.' }
    $taskSynth.SelectVoice($taskVoices[0].VoiceInfo.Name)
    $taskSynth.Rate = -1
    $taskFormat = [System.Speech.AudioFormat.SpeechAudioFormatInfo]::new(8000, [System.Speech.AudioFormat.AudioBitsPerSample]::Eight, [System.Speech.AudioFormat.AudioChannel]::Mono)
    foreach ($taskEntry in $taskManifest) {
        if ($taskEntry.id -notmatch '^[a-z0-9_]+$') { throw 'Invalid audio id' }
        $taskFile = Join-Path $taskDirectory ($taskEntry.id + '.wav')
        $taskSynth.SetOutputToWaveFile($taskFile, $taskFormat)
        $taskSynth.Speak($taskEntry.text)
        $taskSynth.SetOutputToNull()
    }
    Write-Output "Generated $($taskManifest.Count) local prompts with $($taskVoices[0].VoiceInfo.Name). Adult listening review is required."
} finally { $taskSynth.Dispose() }
