# UI Automation reads only the current foreground selection. It does not send keys
# or change the clipboard.
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding($false)
Add-Type -AssemblyName UIAutomationClient
Add-Type -AssemblyName UIAutomationTypes
Add-Type -Namespace Qonsona -Name SelectionWindow -MemberDefinition '[System.Runtime.InteropServices.DllImport("user32.dll")] public static extern System.IntPtr GetForegroundWindow();'

function Read-Range($element) {
    $pattern = $null
    if ($element.TryGetCurrentPattern([System.Windows.Automation.TextPattern]::Pattern, [ref]$pattern)) {
        $ranges = $pattern.GetSelection()
        if ($ranges.Length -eq 1) { return $ranges[0].GetText(257) }
    }
    return ''
}

function Read-ForegroundSelection($root) {
    $focus = [System.Windows.Automation.AutomationElement]::FocusedElement
    if ($null -ne $focus -and $focus.Current.IsPassword) { return '' }
    $element = $focus
    for ($i = 0; $null -ne $element -and $i -lt 24; $i++) {
        if ($root.Current.ProcessId -ne $element.Current.ProcessId) { break }
        if ($element.Current.IsPassword) { return '' }
        $selected = Read-Range $element
        if ($selected) { return $selected }
        if ($element.Current.ControlType -eq [System.Windows.Automation.ControlType]::Window) { break }
        $element = $walker.GetParent($element)
    }
    # After mouse selection a browser may leave focus on its outer window or pane.
    # Don't return a page selection when the user is editing an address / text field.
    if ($null -ne $focus -and $focus.Current.ControlType -in @(
        [System.Windows.Automation.ControlType]::Edit, [System.Windows.Automation.ControlType]::ComboBox
    )) { return '' }
    foreach ($doc in $root.FindAll([System.Windows.Automation.TreeScope]::Descendants, $documents)) {
        if (!$doc.Current.IsOffscreen -and !$doc.Current.IsPassword) {
            $selected = Read-Range $doc
            if ($selected) { return $selected }
        }
    }
    return ''
}

$walker = [System.Windows.Automation.TreeWalker]::ControlViewWalker
$documents = New-Object System.Windows.Automation.PropertyCondition(
    [System.Windows.Automation.AutomationElement]::ControlTypeProperty,
    [System.Windows.Automation.ControlType]::Document
)
$handle = [Qonsona.SelectionWindow]::GetForegroundWindow()
if ($handle -eq [IntPtr]::Zero) { return }
$root = [System.Windows.Automation.AutomationElement]::FromHandle($handle)
# Chromium enables its document accessibility provider on demand.
for ($attempt = 0; $attempt -lt 5; $attempt++) {
    if ($handle -ne [Qonsona.SelectionWindow]::GetForegroundWindow()) { return }
    $selected = Read-ForegroundSelection $root
    if ($selected) {
        if ($selected.Length -le 256 -and $handle -eq [Qonsona.SelectionWindow]::GetForegroundWindow()) {
            [Console]::Write($selected)
        }
        return
    }
    if ($attempt -lt 4) { Start-Sleep -Milliseconds 120 }
}
