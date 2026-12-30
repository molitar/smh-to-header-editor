# Window for Merge_to_HeaderEditor.bat. The work is done by merge_to_headereditor.js.
Add-Type -AssemblyName System.Windows.Forms, System.Drawing
[System.Windows.Forms.Application]::EnableVisualStyles()
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8

$here = $PSScriptRoot
$tool = Join-Path $here 'merge_to_headereditor.js'
$title = 'SMH to Header Editor'

if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
  [void][System.Windows.Forms.MessageBox]::Show("Node.js was not found. Install it from nodejs.org, or open SMH_to_HeaderEditor.html instead.", $title)
  exit 1
}

# The folder last browsed to is remembered, because browsers often save somewhere other than Windows' Downloads.
$memory = Join-Path $here 'downloads-folder.txt'
$script:downloads = ''
if (Test-Path -LiteralPath $memory) { $script:downloads = ([IO.File]::ReadAllText($memory)).Trim() }
if (-not $script:downloads -or -not (Test-Path -LiteralPath $script:downloads)) {
  $script:downloads = (New-Object -ComObject Shell.Application).Namespace('shell:Downloads').Self.Path
}

$form = New-Object System.Windows.Forms.Form -Property @{
  Text = $title; ClientSize = '760,470'; MinimumSize = '600,400'; StartPosition = 'CenterScreen'
  Font = (New-Object System.Drawing.Font 'Segoe UI', 10); AutoScaleMode = 'Dpi'
}

function Add-FileRow($label, $top) {
  $form.Controls.Add((New-Object System.Windows.Forms.Label -Property @{ Text = $label; Left = 14; Top = $top; Width = 730; Height = 22 }))
  $box = New-Object System.Windows.Forms.TextBox -Property @{ Left = 14; Top = $top + 24; Width = 630; Anchor = 'Top,Left,Right' }
  $button = New-Object System.Windows.Forms.Button -Property @{ Text = 'Browse...'; Left = 652; Top = $top + 22; Width = 94; Height = 30; Anchor = 'Top,Right' }
  $form.Controls.AddRange(@($box, $button))
  return $box, $button
}
$listBox, $listBrowse = Add-FileRow 'New list from Downloads (Imagus zip or SMH_RULES .conf)' 12
$oldBox, $oldBrowse = Add-FileRow 'Previous Header Editor file (leave empty to only convert)' 74

$clean = New-Object System.Windows.Forms.CheckBox -Property @{
  Text = 'Afterwards, move the used files to the Recycle Bin'; Checked = $true; Left = 14; Top = 138; Width = 420; Height = 26
}
$create = New-Object System.Windows.Forms.Button -Property @{ Text = 'Create import file'; Left = 586; Top = 134; Width = 160; Height = 34; Anchor = 'Top,Right' }
$log = New-Object System.Windows.Forms.TextBox -Property @{
  Left = 14; Top = 180; Width = 732; Height = 276; Multiline = $true; ReadOnly = $true; ScrollBars = 'Vertical'; Anchor = 'Top,Bottom,Left,Right'
}
$form.Controls.AddRange(@($clean, $create, $log))
$form.AcceptButton = $create

function Select-File($box, $folder, $filter) {
  $dialog = New-Object System.Windows.Forms.OpenFileDialog -Property @{ InitialDirectory = $folder; Filter = $filter }
  if ($dialog.ShowDialog($form) -ne 'OK') { return $false }
  $box.Text = $dialog.FileName
  return $true
}
function Update-Files {
  $found = & node $tool --find $script:downloads.TrimEnd('\') | ConvertFrom-Json
  $listBox.Text = $found.list
  $oldBox.Text = $found.previous
  if ($found.already) {
    $log.Text = "$(Split-Path -Leaf $found.already) is already merged into your previous file, so there is nothing to do.`r`nTo merge it again anyway, pick it with Browse."
  } elseif (-not $found.list) {
    $log.Text = "No new list found in $($script:downloads).`r`nDownload the new Imagus zip and open this window again, or use Browse."
  }
}

$listBrowse.Add_Click({
  if (Select-File $listBox $script:downloads 'Imagus zip or SMH rules|*.zip;*.conf|All files|*.*') {
    $picked = Split-Path -Parent $listBox.Text
    if ($picked -ne $here) { $script:downloads = $picked; [IO.File]::WriteAllText($memory, $picked) }
  }
})
$oldBrowse.Add_Click({ [void](Select-File $oldBox $here 'Header Editor file or SMH config|*.json;*.conf|All files|*.*') })

$create.Add_Click({
  $arguments = @($tool, '--list', $listBox.Text.Trim())
  if ($oldBox.Text.Trim()) { $arguments += '--previous', $oldBox.Text.Trim() }
  if (-not $clean.Checked) { $arguments += '--keep' }
  if (-not $listBox.Text.Trim()) { $log.Text = 'Choose the new Imagus zip or SMH_RULES file first.'; return }
  $form.UseWaitCursor = $true; $create.Enabled = $false
  $lines = @(& node $arguments)
  $ok = $LASTEXITCODE -eq 0
  if ($ok) { Update-Files }
  $log.Text = $lines -join "`r`n"
  $form.UseWaitCursor = $false; $create.Enabled = $true
})

$form.Add_Shown({ Update-Files; $form.Activate(); [void]$create.Focus() })
[void]$form.ShowDialog()
