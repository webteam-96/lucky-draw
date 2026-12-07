using ClosedXML.Excel;

namespace LuckyDraw.Api.Tests;

/// Builds an in-memory .xlsx shaped like the real registration report (no real data in the repo).
public static class Xlsx
{
    public static MemoryStream Build(params object?[][] rows)
    {
        using var wb = new XLWorkbook();
        var ws = wb.AddWorksheet("Sheet1");
        for (var r = 0; r < rows.Length; r++)
            for (var c = 0; c < rows[r].Length; c++)
                if (rows[r][c] is { } v)
                    ws.Cell(r + 1, c + 1).Value = v switch
                    {
                        double d => d,
                        int i => i,
                        _ => v.ToString(),
                    };
        var ms = new MemoryStream();
        wb.SaveAs(ms);
        ms.Position = 0;
        return ms;
    }

    /// N participants named P1..PN with unique mobiles, registration-report layout.
    public static MemoryStream People(int n) =>
        Build([["Added Time", "Name", "Mobile", "Club Name"],
            .. Enumerable.Range(1, n).Select(i => new object?[] { "01-01-2026", $"P{i}", 9000000000d + i, "Club" })]);
}
