param(
    [string]$InputFile = (Join-Path (Split-Path $PSScriptRoot -Parent) 'data/raw/PhiUSIIL_Phishing_URL_Dataset.csv'),
    [string]$OutDir = (Join-Path (Split-Path $PSScriptRoot -Parent) 'data/processed')
)
$ErrorActionPreference = 'Stop'
$labels = [Collections.Generic.Dictionary[string,int]]::new([StringComparer]::Ordinal)
$rows = 0
$empty = 0
$invalid = 0
$counts = @(0,0)
$duplicates = 0
Import-Csv -LiteralPath $InputFile -Encoding UTF8 | ForEach-Object {
    $rows++
    if ($rows -eq 1 -and (!($_.PSObject.Properties['URL']) -or !($_.PSObject.Properties['label']))) { throw 'Missing URL or label column' }
    $urlText = $_.URL
    $validLabel = $_.label -in @('0','1')
    if ($validLabel) { $counts[[int]$_.label]++ } else { $invalid++ }
    if ([string]::IsNullOrWhiteSpace($urlText)) { $empty++ }
    elseif ($validLabel) {
        $bit = 1 -shl [int]$_.label
        if ($labels.ContainsKey($urlText)) {
            if ($labels[$urlText] -band $bit) { $duplicates++ }
            $labels[$urlText] = $labels[$urlText] -bor $bit
        } else { $labels.Add($urlText, $bit) }
    }
}
$conflicts = @($labels.Keys | Where-Object { $labels[$_] -eq 3 })
$work = Join-Path $OutDir 'phiusiil-url-label.csv'
$labels.GetEnumerator() | Where-Object { $_.Value -ne 3 } | ForEach-Object {
    [pscustomobject]@{url=$_.Key; label=($_.Value - 1)}
} | Export-Csv -NoTypeInformation -Encoding UTF8 -LiteralPath $work
$conflictPath = Join-Path $OutDir 'phiusiil-url-mau-thuan.csv'
'"url","labels"' | Set-Content -LiteralPath $conflictPath -Encoding UTF8
$conflicts | ForEach-Object {
    [pscustomobject]@{url=$_; labels='0|1'}
} | Export-Csv -NoTypeInformation -Append -Encoding UTF8 -LiteralPath $conflictPath
[ordered]@{
    source_file=(Get-Item -LiteralPath $InputFile).Name
    sha256=(Get-FileHash -LiteralPath $InputFile).Hash
    total_rows=$rows; phishing_label_0=$counts[0]; legitimate_label_1=$counts[1]
    blank_url_rows=$empty; invalid_label_rows=$invalid; repeated_url_label_rows=$duplicates
    conflicting_distinct_urls=$conflicts.Count; clean_rows=$labels.Count-$conflicts.Count
} | ConvertTo-Json | Set-Content -Encoding UTF8 -LiteralPath (Join-Path $OutDir 'phiusiil-thong-ke.json')