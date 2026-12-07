using System.Globalization;
using System.Security.Cryptography;
using System.Text;
using System.Text.RegularExpressions;
using ClosedXML.Excel;

namespace LuckyDraw.Api.Events;

public record ImportEntry(string DisplayId, string Name, string? MobileHash);
public record ImportSkip(int Row, string Name, string Reason);
public record ImportResult(int RowsRead, List<ImportEntry> Entries, List<ImportSkip> Skipped, string? Error);

/// Reads a registration report (.xlsx) into draw entries. Rules (PRD FR-10..13):
/// header found by an exact "Name" cell; any cell saying REFUNDED skips the row (the real report keeps
/// that marker in an unnamed column); same name + same mobile is one person; IDs are numbered in file order
/// unless an "ID" column is filled on every row.
public static partial class ParticipantImporter
{
    const int HeaderSearchRows = 10;

    public static ImportResult Read(Stream xlsx)
    {
        XLWorkbook wb;
        try { wb = new XLWorkbook(xlsx); }
        catch (Exception) { return Fail("This isn't an Excel (.xlsx) file. Save it as .xlsx and try again."); }

        using (wb)
        {
            var ws = wb.Worksheets.First();
            var used = ws.RangeUsed();
            if (used is null) return Fail("The sheet is empty.");
            int lastRow = used.LastRow().RowNumber(), lastCol = used.LastColumn().ColumnNumber();

            int headerRow = 0, nameCol = 0, mobileCol = 0, idCol = 0;
            for (var r = 1; r <= Math.Min(HeaderSearchRows, lastRow) && nameCol == 0; r++)
                for (var c = 1; c <= lastCol; c++)
                {
                    var h = Text(ws.Cell(r, c)).ToLowerInvariant();
                    if (h == "name") { headerRow = r; nameCol = c; }
                    else if (h is "mobile" or "phone") mobileCol = c;
                    else if (h == "id") idCol = c;
                }
            if (nameCol == 0) return Fail("No \"Name\" column found. Check the first row of the sheet has a column called Name.");

            var rowsRead = 0;
            var kept = new List<(string Name, string? OwnId, string? MobileHash)>();
            var skipped = new List<ImportSkip>();
            var seen = new HashSet<string>();

            for (var r = headerRow + 1; r <= lastRow; r++)
            {
                var cells = Enumerable.Range(1, lastCol).Select(c => Text(ws.Cell(r, c))).ToArray();
                if (cells.All(string.IsNullOrEmpty)) continue;
                rowsRead++;

                var name = Spaces().Replace(cells[nameCol - 1], " ");
                if (cells.Any(v => v.Equals("REFUNDED", StringComparison.OrdinalIgnoreCase)))
                { skipped.Add(new(r, name, "Refunded")); continue; }
                if (name.Length == 0) { skipped.Add(new(r, "", "No name")); continue; }

                var digits = mobileCol > 0 ? new string(cells[mobileCol - 1].Where(char.IsAsciiDigit).ToArray()) : "";
                if (digits.Length > 10) digits = digits[^10..]; // drop country code so +91 and plain numbers match
                if (digits.Length > 0 && !seen.Add(name.ToLowerInvariant() + "|" + digits))
                { skipped.Add(new(r, name, "Duplicate")); continue; }

                var hash = digits.Length > 0 ? Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(digits))) : null;
                kept.Add((name, idCol > 0 ? cells[idCol - 1] : null, hash));
            }

            var useOwnIds = idCol > 0 && kept.All(k => !string.IsNullOrEmpty(k.OwnId))
                            && kept.Select(k => k.OwnId).Distinct().Count() == kept.Count;
            var width = Math.Max(4, kept.Count.ToString(CultureInfo.InvariantCulture).Length);
            var entries = kept.Select((k, i) => new ImportEntry(
                useOwnIds ? k.OwnId! : (i + 1).ToString(CultureInfo.InvariantCulture).PadLeft(width, '0'),
                k.Name, k.MobileHash)).ToList();

            return new ImportResult(rowsRead, entries, skipped, null);
        }
    }

    static ImportResult Fail(string error) => new(0, [], [], error);

    static string Text(IXLCell c) => c.Value.ToString(CultureInfo.InvariantCulture).Trim();

    [GeneratedRegex(@"\s+")]
    private static partial Regex Spaces();
}
