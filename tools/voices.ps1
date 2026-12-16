# Optional source step. The three processed cues are included in public/audio.
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Speech
$work = New-Item -ItemType Directory -Force -Path (Join-Path $PSScriptRoot '..\.work')
$voice = [System.Speech.Synthesis.SpeechSynthesizer]::new()
try {
    $voice.SelectVoice('Microsoft Zira Desktop')
    $voice.Rate = 1
    $lines = @{
        second = 'Tracking active.'
        last = 'Final wave.'
        complete = 'Range clear.'
    }
    foreach ($pair in $lines.GetEnumerator()) {
        $voice.SetOutputToWaveFile((Join-Path $work.FullName ($pair.Key + '.wav')))
        $voice.Speak($pair.Value)
        $voice.SetOutputToNull()
    }
} finally {
    $voice.Dispose()
}
