# Encode the original logo directly. Icon.FromHandle(...).Save() can lose the alpha channel.
Add-Type -AssemblyName System.Drawing
function New-InkLayerIcon([string]$SourcePath,[string]$OutputPath) {
    $sizes = @(16,20,24,32,40,48,64,96,128,256)
    $source = [Drawing.Bitmap]::new($SourcePath)
    $writer = [IO.BinaryWriter]::new([IO.File]::Open($OutputPath,[IO.FileMode]::CreateNew))
    try {
        $writer.Write([uint16]0)
        $writer.Write([uint16]1)
        $writer.Write([uint16]$sizes.Count)
        $offset = 6 + 16 * $sizes.Count
        $frames = [Collections.Generic.List[byte[]]]::new()
        foreach ($size in $sizes) {
            $frame = [Drawing.Bitmap]::new($size,$size,[Drawing.Imaging.PixelFormat]::Format32bppArgb)
            $g = [Drawing.Graphics]::FromImage($frame)
            $stream = [IO.MemoryStream]::new()
            try {
                $g.CompositingMode = [Drawing.Drawing2D.CompositingMode]::SourceCopy
                $g.InterpolationMode = [Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
                $g.PixelOffsetMode = [Drawing.Drawing2D.PixelOffsetMode]::HighQuality
                $g.DrawImage($source,0,0,$size,$size)
                $frame.Save($stream,[Drawing.Imaging.ImageFormat]::Png)
                $bytes = $stream.ToArray()
                $frames.Add($bytes)
                # ICONDIR encodes 256 as zero. The PNG payload keeps full RGBA.
                $writer.Write([byte]($size % 256))
                $writer.Write([byte]($size % 256))
                $writer.Write([uint16]0)
                $writer.Write([uint16]1)
                $writer.Write([uint16]32)
                $writer.Write([uint32]$bytes.Length)
                $writer.Write([uint32]$offset)
                $offset += $bytes.Length
            } finally {
                $stream.Dispose()
                $g.Dispose()
                $frame.Dispose()
            }
        }
        foreach ($bytes in $frames) { $writer.Write([byte[]]$bytes) }
    } finally {
        $writer.Dispose()
        $source.Dispose()
    }
}

function Test-InkLayerIcon([string]$File) {
    $icon = [Drawing.Icon]::ExtractAssociatedIcon($File)
    if (!$icon) {throw "Missing icon in $File"}
    $image = $icon.ToBitmap()
    try {
        $visible=0
        for ($y=0;$y -lt $image.Height;$y++){
            for ($x=0;$x -lt $image.Width;$x++){
                if ($image.GetPixel($x,$y).A -gt 127) { $visible++ }
            }
        }
        $ratio = $visible / ($image.Width * $image.Height)
        if ($ratio -lt 0.45 -or $ratio -gt 0.95) { throw "Unexpected logo coverage $ratio in $File" }
    } finally {
        $image.Dispose()
        $icon.Dispose()
    }
}
