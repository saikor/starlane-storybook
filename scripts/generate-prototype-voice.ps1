# Optional Windows-only regeneration. Running the mini program does not need this script.
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Speech
$taskSynth = [System.Speech.Synthesis.SpeechSynthesizer]::new()
try {
    $taskVoices = @($taskSynth.GetInstalledVoices() | Where-Object { $_.Enabled -and $_.VoiceInfo.Culture.Name -eq 'zh-CN' })
    if (-not $taskVoices.Count) { throw 'No enabled zh-CN desktop speech voice is installed.' }
    $taskSynth.SelectVoice($taskVoices[0].VoiceInfo.Name)
    $taskSynth.Rate = -1
    $taskOutput = Join-Path $PSScriptRoot '../miniprogram/assets/audio/welcome.wav'
    $taskSynth.SetOutputToWaveFile($taskOutput)
    $taskSynth.Speak('欢迎来到星星街。选一个朋友，摆出你的小世界。')
    $taskSynth.SetOutputToNull()
    Write-Output "Generated prototype greeting with $($taskVoices[0].VoiceInfo.Name)."
} finally {
    $taskSynth.Dispose()
}
